import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { LedgerReason, OrderStatus, Role, Prisma, Product } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateOrderDto, UpdateOrderItemsDto, OrderQueryDto } from './dto/order.schemas';

// Legal forward transitions. CANCELLED is reachable from any non-terminal status (handled separately).
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.NEW]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PACKING, OrderStatus.CANCELLED],
  [OrderStatus.PACKING]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.CANCELLED],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

const STAFF_ROLES: Role[] = [Role.STAFF, Role.OWNER, Role.SUPER_ADMIN];

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private inventory: InventoryService,
    private auditLog: AuditLogService,
    private notifications: NotificationsService,
  ) {}

  private generateOrderNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    return `CM-${datePart}-${randomPart}`;
  }

  async create(userId: string, dto: CreateOrderDto) {
    const address = await this.prisma.address.findUnique({ where: { id: dto.addressId } });
    if (!address || address.userId !== userId) {
      throw new BadRequestException('Address does not belong to this user');
    }

    const productIds = dto.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({ where: { id: { in: productIds } } });

    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more products could not be found');
    }

    for (const item of dto.items) {
      const product = products.find((p: Product) => p.id === item.productId)!;
      if (!product.isActive) {
        throw new BadRequestException(`${product.name} is no longer available`);
      }
      if (product.availability === 'OUT_OF_STOCK') {
        throw new BadRequestException(`${product.name} is currently out of stock`);
      }
    }

    const total = dto.items.reduce((sum, item) => {
      const product = products.find((p: Product) => p.id === item.productId)!;
      return sum + Number(product.price) * item.quantity;
    }, 0);

    const order = await this.prisma.order.create({
      data: {
        orderNumber: this.generateOrderNumber(),
        userId,
        addressId: dto.addressId,
        notes: dto.notes,
        scheduledFor: dto.scheduledFor,
        total,
        items: {
          create: dto.items.map((item) => {
            const product = products.find((p: Product) => p.id === item.productId)!;
            return {
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: product.price,
            };
          }),
        },
      },
      include: { items: { include: { product: true } }, address: true },
    });

    await this.auditLog.record({
      actorId: userId,
      action: 'ORDER_PLACED',
      entityType: 'Order',
      entityId: order.id,
    });

    await this.notifications.notifyOrderEvent(order, 'NEW');
    await this.notifications.notifyAdmins(
      `New order ${order.orderNumber} placed — ₦${total.toLocaleString()}`,
    );

    return order;
  }

  async listMine(userId: string, query: OrderQueryDto) {
    return this.paginatedList({ userId, status: query.status }, query);
  }

  async listForAdmin(query: OrderQueryDto) {
    return this.paginatedList({ status: query.status }, query);
  }

  private async paginatedList(
    where: { userId?: string; status?: OrderStatus },
    query: OrderQueryDto,
  ) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { createdAt: 'desc' },
        include: { items: { include: { product: true } }, address: true, user: true },
      }),
      this.prisma.order.count({ where }),
    ]);
    return {
      items,
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async findOne(id: string, requester: { id: string; role: Role }) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { items: { include: { product: true } }, address: true, user: true },
    });
    if (!order) throw new NotFoundException('Order not found');

    const isOwner = order.userId === requester.id;
    const isStaff = STAFF_ROLES.includes(requester.role);
    if (!isOwner && !isStaff) {
      throw new ForbiddenException('You do not have access to this order');
    }
    return order;
  }

  /** Staff-only: adjust quantities before an order is packed (e.g. an item turned out unavailable). */
  async updateItems(id: string, actorId: string, dto: UpdateOrderItemsDto) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw new NotFoundException('Order not found');

    const editableStatuses: OrderStatus[] = [OrderStatus.NEW, OrderStatus.CONFIRMED];
    if (!editableStatuses.includes(order.status)) {
      throw new BadRequestException('Items can only be edited before packing begins');
    }

    const productIds = dto.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({ where: { id: { in: productIds } } });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more products could not be found');
    }

    const total = dto.items.reduce((sum, item) => {
      const product = products.find((p: Product) => p.id === item.productId)!;
      return sum + Number(product.price) * item.quantity;
    }, 0);

    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.orderItem.deleteMany({ where: { orderId: id } });
      return tx.order.update({
        where: { id },
        data: {
          total,
          items: {
            create: dto.items.map((item) => {
              const product = products.find((p: Product) => p.id === item.productId)!;
              return {
                productId: item.productId,
                quantity: item.quantity,
                unitPrice: product.price,
              };
            }),
          },
        },
        include: { items: { include: { product: true } }, address: true },
      });
    });

    await this.auditLog.record({
      actorId,
      action: 'ORDER_ITEMS_EDITED',
      entityType: 'Order',
      entityId: id,
    });

    return updated;
  }

  async updateStatus(
    id: string,
    actor: { id: string; role: Role },
    nextStatus: OrderStatus,
    cancelReason?: string,
  ) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw new NotFoundException('Order not found');

    const isOwner = order.userId === actor.id;
    const isStaff = STAFF_ROLES.includes(actor.role);

    if (nextStatus === OrderStatus.CANCELLED) {
      // Customers may only self-cancel while the order hasn't been confirmed yet.
      if (isOwner && !isStaff && order.status !== OrderStatus.NEW) {
        throw new ForbiddenException('Order can no longer be cancelled — contact the store');
      }
      if (!isOwner && !isStaff) {
        throw new ForbiddenException('You do not have access to this order');
      }
    } else if (!isStaff) {
      throw new ForbiddenException('Only store staff can update order status');
    }

    const allowed = ALLOWED_TRANSITIONS[order.status];
    if (!allowed.includes(nextStatus)) {
      throw new BadRequestException(`Cannot move order from ${order.status} to ${nextStatus}`);
    }

    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Stock is only ever decremented on DELIVERED — never at order placement — per product spec.
      if (nextStatus === OrderStatus.DELIVERED) {
        for (const item of order.items) {
          await this.inventory.applyStockChange(
            {
              productId: item.productId,
              change: -item.quantity,
              reason: LedgerReason.ORDER_DELIVERED,
              refId: order.id,
            },
            tx,
          );
        }
      }

      return tx.order.update({
        where: { id },
        data: {
          status: nextStatus,
          cancelReason: nextStatus === OrderStatus.CANCELLED ? cancelReason : undefined,
        },
        include: { items: { include: { product: true } }, address: true, user: true },
      });
    });

    await this.auditLog.record({
      actorId: actor.id,
      action: `ORDER_STATUS_${nextStatus}`,
      entityType: 'Order',
      entityId: id,
    });

    await this.notifications.notifyOrderEvent(updated, nextStatus);

    return updated;
  }
}