/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  vitest: { configFile: "vite.config.ts" },
  // Stryker rewrites this file's `extends` and `references` with the
  // TypeScript JS API, which TypeScript 7 doesn't have. Ours has neither,
  // so pointing it at no file skips a rewrite that would change nothing.
  tsconfigFile: "no-tsconfig-rewrite.json",
  mutate: [
    "src/**/model/*.ts",
    "!src/**/model/messages.ts",
    "src/shared/lib/*.ts",
    "src/shared/i18n/pseudo.ts",
    "tokens/resolver.ts",
  ],
  ignorePatterns: [
    ".claude",
    ".data",
    ".verify",
    "reports",
    "storybook-static",
  ],
  reporters: ["clear-text", "progress", "html"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  // Keeps results for files it no longer mutates: after changing `mutate`,
  // delete reports/stryker-incremental.json.
  incremental: true,
  incrementalFile: "reports/stryker-incremental.json",
  thresholds: { high: 95, low: 90, break: 90 },
};
