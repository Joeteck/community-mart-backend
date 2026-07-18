import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { OrderStatus, PushPlatform, Role, PushToken, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterPushTokenDto } from './dto/notification.schemas';

const CUSTOMER_STATUS_MESSAGES: Record<OrderStatus, string> = {
  NEW: 'We\u2019ve received your order.',
  CONFIRMED: 'Your order has been confirmed.',
  PACKING: 'Your order is being packed.',
  READY: 'Your order is ready for delivery.',
  OUT_FOR_DELIVERY: 'Your rider is on the way.',
  DELIVERED: 'Your order has been delivered. Thank you!',
  CANCELLED: 'Your order was cancelled.',
};

interface OrderLike {
  id: string;
  orderNumber: string;
  userId: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    @InjectQueue('notifications') private notificationsQueue: Queue,
  ) {}

  async registerPushToken(userId: string, dto: RegisterPushTokenDto) {
    return this.prisma.pushToken.upsert({
      where: { token: dto.token },
      update: { userId, platform: dto.platform as PushPlatform },
      create: { userId, token: dto.token, platform: dto.platform as PushPlatform },
    });
  }

  /** Notifies the customer who placed the order about a status change. */
  async notifyOrderEvent(order: OrderLike, status: OrderStatus) {
    const tokens = await this.prisma.pushToken.findMany({ where: { userId: order.userId } });
    if (tokens.length === 0) return;

    await this.notificationsQueue.add('push', {
      tokens: tokens.map((t: PushToken) => t.token),
      title: `Order ${order.orderNumber}`,
      body: CUSTOMER_STATUS_MESSAGES[status],
      data: { orderId: order.id, status },
    });
  }

  /** Notifies store staff/owners — used for new orders, low stock, etc. */
  async notifyAdmins(message: string) {
    const admins = await this.prisma.user.findMany({
      where: { role: { in: [Role.STAFF, Role.OWNER, Role.SUPER_ADMIN] } },
      include: { pushTokens: true },
    });
    const tokens = admins.flatMap((a: User & { pushTokens: PushToken[] }) => a.pushTokens.map((t: PushToken) => t.token));
    if (tokens.length === 0) return;

    await this.notificationsQueue.add('push', {
      tokens,
      title: 'Community Mart',
      body: message,
      data: {},
    });
  }
}
