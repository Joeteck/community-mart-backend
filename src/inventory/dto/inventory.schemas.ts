import { z } from 'zod';

export const AdjustStockSchema = z.object({
  productId: z.string().uuid(),
  change: z.number().int().refine((v) => v !== 0, 'Change cannot be zero'),
  note: z.string().trim().max(300).optional(),
});
export type AdjustStockDto = z.infer<typeof AdjustStockSchema>;
