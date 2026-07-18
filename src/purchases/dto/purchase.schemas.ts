import { z } from 'zod';

export const CreatePurchaseSchema = z.object({
  supplierId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
  cost: z.number().positive(),
  date: z.coerce.date().optional(),
});
export type CreatePurchaseDto = z.infer<typeof CreatePurchaseSchema>;
