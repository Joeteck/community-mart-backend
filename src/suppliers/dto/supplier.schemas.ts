import { z } from 'zod';

export const CreateSupplierSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Enter a valid phone number')
    .optional(),
});
export type CreateSupplierDto = z.infer<typeof CreateSupplierSchema>;
