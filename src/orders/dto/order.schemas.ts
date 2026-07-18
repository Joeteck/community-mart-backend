import { z } from 'zod';
import { OrderStatus } from '@prisma/client';

export const OrderItemInputSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
});

export const CreateOrderSchema = z.object({
  addressId: z.string().uuid(),
  items: z.array(OrderItemInputSchema).min(1, 'Order must contain at least one item'),
  notes: z.string().trim().max(500).optional(),
  scheduledFor: z.coerce.date().optional(),
});
export type CreateOrderDto = z.infer<typeof CreateOrderSchema>;

export const UpdateOrderItemsSchema = z.object({
  items: z.array(OrderItemInputSchema).min(1, 'Order must contain at least one item'),
});
export type UpdateOrderItemsDto = z.infer<typeof UpdateOrderItemsSchema>;

export const UpdateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  cancelReason: z.string().trim().max(300).optional(),
});
export type UpdateOrderStatusDto = z.infer<typeof UpdateOrderStatusSchema>;

export const OrderQuerySchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type OrderQueryDto = z.infer<typeof OrderQuerySchema>;
