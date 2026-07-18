import { Injectable } from '@nestjs/common';
import { LedgerReason, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreatePurchaseDto } from './dto/purchase.schemas';

@Injectable()
export class PurchasesService {
  constructor(
    private prisma: PrismaService,
    private inventory: InventoryService,
    private auditLog: AuditLogService,
  ) {}

  // Recording a purchase feeds the inventory ledger as a positive stock movement.
  async create(actorId: string, dto: CreatePurchaseDto) {
    const purchase = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const created = await tx.purchase.create({
        data: {
          supplierId: dto.supplierId,
          productId: dto.productId,
          quantity: dto.quantity,
          cost: dto.cost,
          date: dto.date ?? new Date(),
        },
      });

      await this.inventory.applyStockChange(
        {
          productId: dto.productId,
          change: dto.quantity,
          reason: LedgerReason.PURCHASE,
          refId: created.id,
        },
        tx,
      );

      return created;
    });

    await this.auditLog.record({
      actorId,
      action: 'PURCHASE_RECORDED',
      entityType: 'Purchase',
      entityId: purchase.id,
      metadata: { productId: dto.productId, quantity: dto.quantity },
    });

    return purchase;
  }

  findAll() {
    return this.prisma.purchase.findMany({
      include: { supplier: true, product: true },
      orderBy: { date: 'desc' },
      take: 200,
    });
  }
}
