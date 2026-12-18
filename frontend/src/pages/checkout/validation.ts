import { z } from 'zod';
import type { Resources } from '@/i18n/resources';

/** Zod messages are translation keys of the orders namespace (same pattern as pages/auth/validation.ts). */
export type CheckoutValidationKey = `checkout.validation.${keyof Resources['orders']['checkout']['validation']}`;

const v = (key: keyof Resources['orders']['checkout']['validation']): CheckoutValidationKey => `checkout.validation.${key}`;

// Mirrors CheckoutValidator on the server
export const checkoutSchema = z.object({
  shippingFirstName: z.string().trim().min(1, v('required')).max(100, v('tooLong')),
  shippingLastName: z.string().trim().min(1, v('required')).max(100, v('tooLong')),
  shippingAddress: z.string().trim().min(1, v('required')).max(200, v('tooLong')),
  shippingCity: z.string().trim().min(1, v('required')).max(100, v('tooLong')),
  shippingPostalCode: z.string().trim().regex(/^\d{5}$/, v('postalCode')),
  shippingPhone: z.string().trim().regex(/^\+?[0-9 /-]{6,20}$/, v('phone')),
  notes: z.string().trim().max(500, v('tooLong')).optional(),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;
