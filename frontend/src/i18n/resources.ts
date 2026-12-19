import commonEn from './locales/en/common.json';
import homeEn from './locales/en/home.json';
import aboutEn from './locales/en/about.json';
import authEn from './locales/en/auth.json';
import accountEn from './locales/en/account.json';
import calculatorEn from './locales/en/calculator.json';
import shopEn from './locales/en/shop.json';
import ordersEn from './locales/en/orders.json';
import adminEn from './locales/en/admin.json';

import commonSr from './locales/sr/common.json';
import homeSr from './locales/sr/home.json';
import aboutSr from './locales/sr/about.json';
import authSr from './locales/sr/auth.json';
import accountSr from './locales/sr/account.json';
import calculatorSr from './locales/sr/calculator.json';
import shopSr from './locales/sr/shop.json';
import ordersSr from './locales/sr/orders.json';
import adminSr from './locales/sr/admin.json';

const en = { common: commonEn, home: homeEn, about: aboutEn, auth: authEn, account: accountEn, calculator: calculatorEn, shop: shopEn, orders: ordersEn, admin: adminEn };
const sr = { common: commonSr, home: homeSr, about: aboutSr, auth: authSr, account: accountSr, calculator: calculatorSr, shop: shopSr, orders: ordersSr, admin: adminSr };

// Both checks fail the build if a key exists in one language but not in the other.
export const resources = {
  en: en satisfies typeof sr,
  sr: sr satisfies typeof en,
};

export type Language = keyof typeof resources;
export type Resources = typeof en;

export const SUPPORTED_LANGUAGES = Object.keys(resources) as Language[];
export const DEFAULT_LANGUAGE: Language = 'en';
