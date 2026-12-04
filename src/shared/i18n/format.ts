import { i18n } from "./i18n.ts";

export const formatCount = (count: number) =>
  new Intl.NumberFormat(i18n.resolvedLanguage).format(count);
