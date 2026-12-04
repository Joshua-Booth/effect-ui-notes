import { defineMain } from "@storybook/html-vite/node";

export default defineMain({
  framework: "@storybook/html-vite",
  stories: ["../src/**/*.stories.ts"],
  addons: [
    "@storybook/addon-vitest",
    "@storybook/addon-a11y",
    "@storybook/addon-mcp",
  ],
});
