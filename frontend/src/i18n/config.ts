import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { resources, SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } from './resources';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    // A stored "en-US" or "sr-Latn" resolves to "en" / "sr".
    load: 'languageOnly',
    nonExplicitSupportedLngs: true,
    ns: Object.keys(resources[DEFAULT_LANGUAGE]),
    defaultNS: 'common',
    interpolation: {
      escapeValue: false, // React already escapes rendered values
    },
    // Only an explicit choice from the language switcher is honoured; the browser
    // language is ignored, so a first-time visitor always gets the default (English).
    detection: {
      order: ['localStorage'],
      caches: ['localStorage'],
    },
  });

const syncHtmlLang = (lng: string) => {
  document.documentElement.lang = lng;
};
syncHtmlLang(i18n.resolvedLanguage ?? DEFAULT_LANGUAGE);
i18n.on('languageChanged', () => syncHtmlLang(i18n.resolvedLanguage ?? DEFAULT_LANGUAGE));

/** BCP 47 locale for Intl number/date formatting in the active language. */
export function getLocale(): string {
  return i18n.resolvedLanguage === 'sr' ? 'sr-Latn-RS' : 'en-US';
}

export default i18n;
