import 'i18next';
import type { Resources } from './resources';

// Typed translation keys: t('missing.key') is a compile-time error.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: Resources;
  }
}
