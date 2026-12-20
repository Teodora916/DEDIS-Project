import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { getLocale } from "@/i18n/config"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatRSD(amount: number): string {
  return new Intl.NumberFormat(getLocale(), {
    style: 'currency',
    currency: 'RSD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatKwh(kwh: number): string {
  return new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(kwh) + ' kWh';
}

export function formatPercent(decimal: number): string {
  return new Intl.NumberFormat(getLocale(), {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(decimal);
}

export function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function calculatePaybackMonths(investment: number, annualSavings: number): number {
  if (annualSavings <= 0) return -1;
  const monthlySavings = annualSavings / 12;
  return Number((investment / monthlySavings).toFixed(1));
}

/** yyyy-MM-dd as a local date at noon, so formatting never shifts it to another day. */
export const parseDay = (iso: string) => new Date(`${iso}T12:00:00`);
