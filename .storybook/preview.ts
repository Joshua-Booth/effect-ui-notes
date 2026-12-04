import a11y from "@storybook/addon-a11y";
import vitest from "@storybook/addon-vitest";

import { i18n, locales } from "#shared/i18n";

import { closeMountedCases } from "#.storybook/cases";
import { definePreview } from "#.storybook/define-preview";
import { applyTheme, checkOtherThemes, type Theme } from "#.storybook/themes";

void import("virtual:stylex:runtime");

const themeOf = (globals: Record<string, unknown>): Theme => ({
  scheme: globals.scheme === "dark" ? "dark" : "light",
  contrast: globals.contrast === "more" ? "more" : "standard",
});

export default definePreview({
  addons: [a11y(), vitest()],
  parameters: {
    a11y: {
      test: "error",
      // Off in axe by default: a name must hold the visible text, so voice
      // control users can say what they see.
      config: {
        rules: [{ id: "label-content-name-mismatch", enabled: true }],
      },
    },
  },
  globalTypes: {
    scheme: {
      description: "Colour scheme",
      toolbar: {
        title: "Scheme",
        icon: "mirror",
        dynamicTitle: true,
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
      },
    },
    contrast: {
      description: "Contrast",
      toolbar: {
        title: "Contrast",
        icon: "contrast",
        dynamicTitle: true,
        items: [
          { value: "standard", title: "Standard contrast" },
          { value: "more", title: "More contrast" },
        ],
      },
    },
    locale: {
      description: "Language",
      toolbar: {
        title: "Language",
        icon: "globe",
        dynamicTitle: true,
        items: locales.map((value) => ({
          value,
          title: value === "en-XA" ? "Pseudo-locale" : "English",
        })),
      },
    },
  },
  initialGlobals: { scheme: "light", contrast: "standard", locale: "en" },
  loaders: [
    async ({ globals }) => {
      await i18n.changeLanguage(String(globals.locale));
      return {};
    },
  ],
  decorators: [
    (story, { globals }) => {
      applyTheme(themeOf(globals));
      return story();
    },
  ],
  beforeEach: () => closeMountedCases,
  afterEach: async ({ canvasElement, globals, parameters }) => {
    if (parameters.a11y?.test !== "off") {
      await checkOtherThemes(canvasElement, themeOf(globals));
    }
  },
});
