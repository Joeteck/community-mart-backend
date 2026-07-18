import { z } from 'zod';

export const CreateCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  imageUrl: z.string().url().optional(),
  sortOrder: z.number().int().min(0).optional(),
});
export type CreateCategoryDto = z.infer<typeof CreateCategorySchema>;

export const UpdateCategorySchema = CreateCategorySchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateCategoryDto = z.infer<typeof UpdateCategorySchema>;
