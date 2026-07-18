import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { LedgerReason, Availability, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AdjustStockDto } from './dto/inventory.schemas';

type Tx = Prisma.TransactionClient;

function computeAvailability(stock: number, lowStockAt: number): Availability {
  if (stock <= 0) return Availability.OUT_OF_STOCK;
  if (stock <= lowStockAt) return Availability.LOW_STOCK;
  return Availability.IN_STOCK;
}

@Injectable()
export class InventoryService {
  constructor(
    private prisma: PrismaService,
    private auditLog: AuditLogService,
  ) {}

  /**
   * Applies a stock change and writes the ledger entry atomically.
   * Accepts an optional transaction client so callers (e.g. OrdersService marking
   * an order DELIVERED) can compose this into their own transaction.
   */
  async applyStockChange(
    params: {
      productId: string;
      change: number;
      reason: LedgerReason;
      refId?: string;
      note?: string;
    },
    tx?: Tx,
  ) {
    const client = tx ?? this.prisma;

    const product = await client.product.findUnique({ where: { id: params.productId } });
    if (!product) throw new NotFoundException('Product not found');

    const newStock = product.stock + params.change;
    if (newStock < 0) {
      throw new BadRequestException(
        `Insufficient stock for ${product.name}: have ${product.stock}, tried to remove ${-params.change}`,
      );
    }

    await client.inventoryLedger.create({
      data: {
        productId: params.productId,
        change: params.change,
        reason: params.reason,
        refId: params.refId,
        note: params.note,
      },
    });

    return client.product.update({
      where: { id: params.productId },
      data: {
        stock: newStock,
        availability: computeAvailability(newStock, product.lowStockAt),
      },
    });
  }

  async adjustStock(actorId: string, dto: AdjustStockDto) {
    const result = await this.prisma.$transaction((tx: Tx) =>
      this.applyStockChange(
        {
          productId: dto.productId,
          change: dto.change,
          reason: LedgerReason.ADJUSTMENT,
          note: dto.note,
        },
        tx,
      ),
    );

    await this.auditLog.record({
      actorId,
      action: 'INVENTORY_ADJUSTMENT',
      entityType: 'Product',
      entityId: dto.productId,
      metadata: { change: dto.change, note: dto.note },
    });

    return result;
  }

  async ledgerForProduct(productId: string) {
    return this.prisma.inventoryLedger.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
