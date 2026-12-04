import { pseudoLocalizeString } from "pseudo-localization";

const placeholder = /(\{\{[^{}]*\}\})/;

export const pseudoLocalize = (template: string) => {
  const parts = template
    .split(placeholder)
    .map((part, i) => (i % 2 === 0 ? pseudoLocalizeString(part) : part));
  return `[${parts.join("")}]`;
};

export const pseudoBundle = (en: Readonly<Record<string, string>>) =>
  Object.fromEntries(
    Object.entries(en).map(([key, template]) => [key, pseudoLocalize(template)])
  );
