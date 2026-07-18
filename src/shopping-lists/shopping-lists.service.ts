import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ShoppingListItem } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateShoppingListDto, AddListItemDto } from './dto/shopping-list.schemas';

@Injectable()
export class ShoppingListsService {
  constructor(private prisma: PrismaService) {}

  create(userId: string, dto: CreateShoppingListDto) {
    return this.prisma.shoppingList.create({ data: { userId, name: dto.name } });
  }

  listForUser(userId: string) {
    return this.prisma.shoppingList.findMany({
      where: { userId },
      include: { items: { include: { product: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  private async assertOwnership(id: string, userId: string) {
    const list = await this.prisma.shoppingList.findUnique({ where: { id } });
    if (!list) throw new NotFoundException('Shopping list not found');
    if (list.userId !== userId) throw new ForbiddenException('Not your shopping list');
    return list;
  }

  async addItem(listId: string, userId: string, dto: AddListItemDto) {
    await this.assertOwnership(listId, userId);
    return this.prisma.shoppingListItem.upsert({
      where: { listId_productId: { listId, productId: dto.productId } },
      update: { quantity: dto.quantity },
      create: { listId, productId: dto.productId, quantity: dto.quantity },
    });
  }

  async removeItem(listId: string, itemId: string, userId: string) {
    await this.assertOwnership(listId, userId);
    return this.prisma.shoppingListItem.delete({ where: { id: itemId } });
  }

  async remove(id: string, userId: string) {
    await this.assertOwnership(id, userId);
    return this.prisma.shoppingList.delete({ where: { id } });
  }

  /** Returns the list's items in a shape ready to hand straight to order creation. */
  async toCartItems(listId: string, userId: string) {
    await this.assertOwnership(listId, userId);
    const items = await this.prisma.shoppingListItem.findMany({ where: { listId } });
    return items.map((i: ShoppingListItem) => ({ productId: i.productId, quantity: i.quantity }));
  }
}
