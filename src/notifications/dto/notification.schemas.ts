import { z } from 'zod';

export const RegisterPushTokenSchema = z.object({
  token: z.string().trim().min(10),
  platform: z.enum(['IOS', 'ANDROID']),
});
export type RegisterPushTokenDto = z.infer<typeof RegisterPushTokenSchema>;
