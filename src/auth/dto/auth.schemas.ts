import { z } from 'zod';

// Shared with mobile clients — keep this the single source of truth for the auth forms.
export const RequestOtpSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Enter a valid phone number in international format'),
});
export type RequestOtpDto = z.infer<typeof RequestOtpSchema>;

export const VerifyOtpSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Enter a valid phone number in international format'),
  code: z.string().trim().length(6, 'OTP code must be 6 digits'),
  name: z.string().trim().min(2).max(80).optional(),
});
export type VerifyOtpDto = z.infer<typeof VerifyOtpSchema>;

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(10),
});
export type RefreshTokenDto = z.infer<typeof RefreshTokenSchema>;
