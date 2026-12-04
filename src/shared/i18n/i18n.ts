import { createInstance } from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";

export const locales = ["en", "en-XA"] as const;
export type Locale = (typeof locales)[number];

export const i18n = createInstance();

void i18n.use(LanguageDetector).init({
  fallbackLng: "en",
  supportedLngs: locales,
  initAsync: false,
  resources: {},
  ns: [],
  defaultNS: false,
  interpolation: { escapeValue: false },
  detection: {
    order: ["querystring", "navigator"],
    lookupQuerystring: "locale",
    caches: [],
  },
});

export const currentDirection = () => i18n.dir(currentLocale());

export const currentLocale = (): Locale =>
  i18n.resolvedLanguage === "en-XA" ? "en-XA" : "en";
