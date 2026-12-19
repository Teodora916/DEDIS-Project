import { z } from 'zod';
import type { Resources } from '@/i18n/resources';
import type { AdminProductDto, CreateProductDto, SaveProductDto } from '@/api/admin';

type ValidationKey = keyof Resources['admin']['validation'];
/** Zod messages are translation keys of the admin namespace (pattern of pages/auth/validation.ts). */
export type AdminValidationKey = `validation.${ValidationKey}`;
export const v = (key: ValidationKey): AdminValidationKey => `validation.${key}`;

/** Number fields stay text in the form (an empty input is "not set"); they are converted in toProductDto. */
const parse = (s: string) => Number(s.trim().replace(',', '.'));

function numberText({ min, max, int = false, required = false }: { min: number; max: number; int?: boolean; required?: boolean }) {
  return z.string().superRefine((s, ctx) => {
    if (s.trim() === '') {
      if (required) ctx.addIssue({ code: 'custom', message: v('required') });
      return;
    }
    const n = parse(s);
    if (!Number.isFinite(n)) ctx.addIssue({ code: 'custom', message: v('number') });
    else if (int && !Number.isInteger(n)) ctx.addIssue({ code: 'custom', message: v('integer') });
    else if (n < min || n > max) ctx.addIssue({ code: 'custom', message: v('outOfRange') });
  });
}

const url = z
  .string()
  .trim()
  .max(500, v('tooLong'))
  .refine((s) => s === '' || (s.startsWith('/') && !s.startsWith('//')) || /^https?:\/\/\S+$/i.test(s), v('url'));

// Mirrors ProductFieldRules / CreateProductValidator on the server
export const productSchema = z
  .object({
    name: z.string().trim().min(1, v('required')).max(300, v('tooLong')),
    sku: z
      .string()
      .trim()
      .min(1, v('required'))
      .max(100, v('tooLong'))
      .regex(/^[A-Za-z0-9._/-]+$/, v('sku')),
    categoryId: z.string().min(1, v('required')),
    brand: z.string().trim().max(100, v('tooLong')),
    shortDescription: z.string().trim().max(300, v('tooLong')),
    description: z.string().trim().min(1, v('required')).max(5000, v('tooLong')),
    price: numberText({ min: 0.01, max: 9_999_999, required: true }),
    compareAtPrice: numberText({ min: 0.01, max: 9_999_999 }),
    lowStockThreshold: numberText({ min: 0, max: 10_000, int: true, required: true }),
    stockQuantity: numberText({ min: 0, max: 100_000, int: true, required: true }),
    isFeatured: z.boolean(),
    imageUrls: z.array(z.object({ value: url })).max(10),
    specifications: z.array(
      z.object({ key: z.string().trim().max(60, v('tooLong')), value: z.string().trim().max(200, v('tooLong')) }),
    ),
    bulbType: z.string(),
    socketType: z.string().trim().max(20, v('tooLong')),
    wattageOld: numberText({ min: 1, max: 500, int: true }),
    wattageLed: numberText({ min: 1, max: 200, int: true }),
    luminousFlux: numberText({ min: 1, max: 20_000, int: true }),
    colorTemperature: numberText({ min: 1500, max: 10_000, int: true }),
    cri: numberText({ min: 0, max: 100, int: true }),
    isDimmable: z.boolean(),
    isSmartDevice: z.boolean(),
    smartHomeCategory: z.string(),
    smartProtocol: z.string(),
    standbyWattage: numberText({ min: 0, max: 50 }),
  })
  .superRefine((f, ctx) => {
    const price = parse(f.price);
    const old = parse(f.compareAtPrice);
    if (f.compareAtPrice.trim() && Number.isFinite(old) && Number.isFinite(price) && old <= price)
      ctx.addIssue({ code: 'custom', path: ['compareAtPrice'], message: v('compareAtPrice') });

    const wOld = parse(f.wattageOld);
    const wLed = parse(f.wattageLed);
    if (f.wattageOld.trim() && f.wattageLed.trim() && wLed >= wOld)
      ctx.addIssue({ code: 'custom', path: ['wattageLed'], message: v('ledWattage') });

    if (f.isSmartDevice && !f.smartHomeCategory)
      ctx.addIssue({ code: 'custom', path: ['smartHomeCategory'], message: v('smartCategory') });

    f.specifications.forEach((s, i) => {
      if (s.value.trim() && !s.key.trim()) ctx.addIssue({ code: 'custom', path: ['specifications', i, 'key'], message: v('required') });
    });
  });

export type ProductFormValues = z.infer<typeof productSchema>;

const text = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

export const emptyProductForm: ProductFormValues = {
  name: '',
  sku: '',
  categoryId: '',
  brand: '',
  shortDescription: '',
  description: '',
  price: '',
  compareAtPrice: '',
  lowStockThreshold: '5',
  stockQuantity: '0',
  isFeatured: false,
  imageUrls: [{ value: '' }],
  specifications: [],
  bulbType: '',
  socketType: '',
  wattageOld: '',
  wattageLed: '',
  luminousFlux: '',
  colorTemperature: '',
  cri: '',
  isDimmable: false,
  isSmartDevice: false,
  smartHomeCategory: '',
  smartProtocol: '',
  standbyWattage: '',
};

export function toProductForm(p: AdminProductDto): ProductFormValues {
  return {
    name: p.name,
    sku: p.sku,
    categoryId: p.categoryId,
    brand: p.brand ?? '',
    shortDescription: p.shortDescription ?? '',
    description: p.description,
    price: text(p.price),
    compareAtPrice: text(p.compareAtPrice),
    lowStockThreshold: text(p.lowStockThreshold),
    stockQuantity: text(p.stockQuantity),
    isFeatured: p.isFeatured,
    imageUrls: p.imageUrls.length > 0 ? p.imageUrls.map((value) => ({ value })) : [{ value: '' }],
    specifications: Object.entries(p.specifications).map(([key, value]) => ({ key, value })),
    bulbType: p.bulbType ?? '',
    socketType: p.socketType ?? '',
    wattageOld: text(p.wattageOld),
    wattageLed: text(p.wattageLed),
    luminousFlux: text(p.luminousFlux),
    colorTemperature: text(p.colorTemperature),
    cri: text(p.cri),
    isDimmable: p.isDimmable,
    isSmartDevice: p.isSmartDevice,
    smartHomeCategory: p.smartHomeCategory ?? '',
    smartProtocol: p.smartProtocol ?? '',
    standbyWattage: text(p.standbyWattage),
  };
}

const optional = (s: string) => (s.trim() === '' ? null : parse(s));
const optionalText = (s: string) => (s.trim() === '' ? null : s.trim());

/** Form values (already validated) to the request body. */
export function toProductDto(f: ProductFormValues): CreateProductDto {
  const dto: SaveProductDto = {
    name: f.name.trim(),
    sku: f.sku.trim(),
    categoryId: f.categoryId,
    brand: optionalText(f.brand),
    shortDescription: optionalText(f.shortDescription),
    description: f.description.trim(),
    price: parse(f.price),
    compareAtPrice: optional(f.compareAtPrice),
    lowStockThreshold: parse(f.lowStockThreshold),
    isFeatured: f.isFeatured,
    imageUrls: f.imageUrls.map((i) => i.value.trim()).filter(Boolean),
    specifications: Object.fromEntries(
      f.specifications.filter((s) => s.key.trim() && s.value.trim()).map((s) => [s.key.trim(), s.value.trim()]),
    ),
    bulbType: optionalText(f.bulbType),
    socketType: optionalText(f.socketType),
    wattageOld: optional(f.wattageOld),
    wattageLed: optional(f.wattageLed),
    luminousFlux: optional(f.luminousFlux),
    colorTemperature: optional(f.colorTemperature),
    cri: optional(f.cri),
    isDimmable: f.isDimmable,
    isSmartDevice: f.isSmartDevice,
    smartHomeCategory: f.isSmartDevice ? optionalText(f.smartHomeCategory) : null,
    smartProtocol: f.isSmartDevice ? optionalText(f.smartProtocol) : null,
    standbyWattage: f.isSmartDevice ? optional(f.standbyWattage) : null,
  };
  return { ...dto, stockQuantity: parse(f.stockQuantity) };
}
