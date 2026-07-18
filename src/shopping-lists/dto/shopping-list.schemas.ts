import { z } from 'zod';

export const CreateShoppingListSchema = z.object({
  name: z.string().trim().min(2).max(80),
});
export type CreateShoppingListDto = z.infer<typeof CreateShoppingListSchema>;

export const AddListItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive().default(1),
});
export type AddListItemDto = z.infer<typeof AddListItemSchema>;
