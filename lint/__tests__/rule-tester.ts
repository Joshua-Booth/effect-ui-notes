import { RuleTester } from "oxlint/plugins-dev";
import { describe, it } from "vitest";

RuleTester.describe = describe;
RuleTester.it = it;

// Oxlint counts columns from 0, unlike ESLint.
export const ruleTester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
});
