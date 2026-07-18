import { z } from 'zod';
import { Role } from '@prisma/client';

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
});
export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>;

export const SetRoleSchema = z.object({
  role: z.nativeEnum(Role),
});
export type SetRoleDto = z.infer<typeof SetRoleSchema>;
