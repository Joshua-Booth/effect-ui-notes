import type { Namespace } from "i18next";

import { i18n } from "./i18n.ts";
import { pseudoBundle } from "./pseudo.ts";

export const defineNamespace = <const N extends Namespace & string>(
  namespace: N,
  en: Record<string, string>
) => {
  i18n.addResourceBundle("en", namespace, en, true, true);
  i18n.addResourceBundle("en-XA", namespace, pseudoBundle(en), true, true);
  return i18n.getFixedT(null, namespace);
};
