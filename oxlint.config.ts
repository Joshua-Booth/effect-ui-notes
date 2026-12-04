import playwright from "eslint-plugin-playwright";
import sonarjs from "eslint-plugin-sonarjs";
import storybook from "eslint-plugin-storybook";
import { defineConfig } from "oxlint";

type Rules = NonNullable<Parameters<typeof defineConfig>[0]["rules"]>;

const errors = (names: ReadonlyArray<string>): Rules =>
  Object.fromEntries(names.map((name) => [name, "error"]));

const sonarjsRecommended = sonarjs.configs?.recommended as { rules: Rules };
const playwrightRecommended = playwright.configs["flat/recommended"] as {
  rules: Rules;
};
const storybookRules = (name: string): Rules => {
  const config = storybook.configs["flat/recommended"].find(
    (part) => part.name === `storybook:recommended:${name}`
  );
  if (config?.rules === undefined) {
    throw new Error(`eslint-plugin-storybook has no ${name} config`);
  }
  return config.rules as Rules;
};

export default defineConfig({
  jsPlugins: [
    "@stylexjs/eslint-plugin",
    "eslint-plugin-sonarjs",
    "eslint-plugin-security",
    "eslint-plugin-depend",
    "@eslint-community/eslint-plugin-eslint-comments",
    "./lint/ui-plugin.ts",
  ],
  rules: {
    "unicorn/filename-case": ["error", { case: "kebabCase" }],
    "eslint/complexity": ["error", { max: 6 }],
    "eslint/max-depth": ["error", { max: 2 }],
    "eslint/max-nested-callbacks": ["error", { max: 3 }],
    "eslint/max-params": ["error", { max: 4 }],
    "unicorn/max-nested-calls": ["error", { max: 4 }],
    ...errors([
      "@stylexjs/valid-styles",
      "@stylexjs/valid-shorthands",
      "@stylexjs/no-unused",
      "@stylexjs/no-legacy-contextual-styles",
      "@stylexjs/no-lookahead-selectors",
      "@stylexjs/no-nonstandard-styles",
      "@stylexjs/no-conflicting-props",
    ]),

    ...sonarjsRecommended.rules,
    "sonarjs/todo-tag": "off",
    "sonarjs/deprecation": "off",
    // `void` marks a promise left running on purpose.
    "sonarjs/void-use": "off",

    ...errors([
      "security/detect-bidi-characters",
      "security/detect-buffer-noassert",
      "security/detect-child-process",
      "security/detect-disable-mustache-escape",
      "security/detect-eval-with-expression",
      "security/detect-invisible-characters",
      "security/detect-new-buffer",
      "security/detect-non-literal-regexp",
      "security/detect-non-literal-require",
      "security/detect-possible-timing-attacks",
      "security/detect-pseudoRandomBytes",
      "security/detect-unsafe-regex",
    ]),

    "depend/ban-dependencies": "error",

    ...errors([
      "ui/icon-button-tip",
      "ui/literal-copy-keys",
      "ui/no-title-attribute",
      "ui/style-tokens",
      "ui/tests-folder",
    ]),

    ...errors([
      "@eslint-community/eslint-comments/no-aggregating-enable",
      "@eslint-community/eslint-comments/no-duplicate-disable",
      "@eslint-community/eslint-comments/no-unlimited-disable",
      "@eslint-community/eslint-comments/no-unused-enable",
    ]),
    "@eslint-community/eslint-comments/disable-enable-pair": [
      "error",
      { allowWholeFile: true },
    ],
    "@eslint-community/eslint-comments/require-description": [
      "error",
      {
        additionalDirectives: [
          "oxlint-disable",
          "oxlint-disable-line",
          "oxlint-disable-next-line",
          "oxlint-enable",
        ],
      },
    ],
  },
  overrides: [
    {
      files: ["src/**/ui/*.ts"],
      rules: {
        "eslint/no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "#shared/api",
                importNames: ["Notes"],
                message:
                  "Components never call Notes. Do I/O through a Command.Service in the slice's api/ or a Query.Service in shared/api/queries/.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/**/model/*.ts"],
      rules: {
        "eslint/no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "#shared/i18n",
                allowTypeImports: true,
                message:
                  'model/ never produces words. Return a code such as "tooLong", and turn it into text in ui/.',
              },
            ],
            patterns: [
              {
                group: ["../ui/*", "**/copy.ts"],
                message:
                  'model/ never produces words. Return a code such as "tooLong", and turn it into text in ui/.',
              },
            ],
          },
        ],
      },
    },
    {
      files: ["**/__tests__/**"],
      rules: {
        "eslint/max-nested-callbacks": ["error", { max: 5 }],
        "security/detect-non-literal-regexp": "off",
      },
    },
    {
      files: ["e2e/**"],
      jsPlugins: ["eslint-plugin-playwright"],
      rules: {
        ...playwrightRecommended.rules,
        "eslint/max-nested-callbacks": ["error", { max: 5 }],
        "security/detect-non-literal-regexp": "off",
      },
    },
    {
      files: ["**/*.stories.ts"],
      jsPlugins: ["eslint-plugin-storybook"],
      rules: storybookRules("stories-rules"),
    },
    {
      files: [".storybook/main.ts"],
      jsPlugins: ["eslint-plugin-storybook"],
      rules: storybookRules("main-rules"),
    },
  ],
});
