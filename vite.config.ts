import type { Plugin } from "vite";

import { DevToolsVite } from "@effect/ui-devtools/node";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import stylex from "@stylexjs/unplugin";
import { playwright } from "@vitest/browser-playwright";
import { Features } from "lightningcss";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  defineConfig,
  type TestProjectInlineConfiguration,
} from "vitest/config";

const serverOnly = (): Plugin => ({
  name: "server-only",
  enforce: "pre",
  load(id) {
    const file = id.split("?", 1)[0] ?? id;
    const serverOnly =
      file.endsWith(".server.ts") || file.includes("/src/shared/db/");
    if (serverOnly && this.environment.config.consumer === "client") {
      this.error(
        `${file} is server-only and can't be imported into browser code.`
      );
    }
  },
});

const tokensDir = fileURLToPath(new URL("./tokens/", import.meta.url));

const designTokens = (): Plugin => ({
  name: "design-tokens",
  apply: "serve",
  configureServer(server) {
    server.watcher.on("change", (file) => {
      if (file.startsWith(tokensDir) && file.endsWith(".json")) {
        execFile(
          process.execPath,
          [`${tokensDir}build.ts`],
          (error, _stdout, stderr) => {
            if (error) {
              server.config.logger.error(stderr || error.message);
            }
          }
        );
      }
    });
  },
});

const inStorybook = process.env.STORYBOOK === "true";
const mutating = process.env.STRYKER === "true";

const storybook: TestProjectInlineConfiguration = {
  extends: true,
  plugins: [
    storybookTest({
      configDir: fileURLToPath(new URL("./.storybook", import.meta.url)),
    }),
  ],
  test: {
    name: "storybook",
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({
        contextOptions: { reducedMotion: "reduce" },
      }),
      instances: [{ browser: "chromium" }],
    },
  },
};

export default defineConfig({
  plugins: [
    serverOnly(),
    designTokens(),
    stylex.vite({
      useCSSLayers: true,
      // Leave light-dark() alone. Lowering it needs `color-scheme` in the
      // same stylesheet, which StyleX's per-module CSS never has, so every
      // token colour would silently resolve to nothing.
      lightningcssOptions: { exclude: Features.LightDark },
      // StyleX reads the tokens file itself, so it has to follow the same
      // alias as TypeScript and Vite do. Keep in step with package.json.
      aliases: {
        "#shared/tokens.stylex": fileURLToPath(
          new URL("./src/shared/ui/tokens.stylex.ts", import.meta.url)
        ),
      },
    }),
    // Storybook and Stryker would race `pnpm dev` for the DevTools port. After
    // an edit here, Vite restarts and the new plugin can lose the port to the
    // old one ("could not start ... EADDRINUSE"): restart `pnpm dev`.
    !inStorybook &&
      !mutating &&
      DevToolsVite.plugin({
        port: Number(process.env.DEVTOOLS_PORT ?? 4774),
        dispatch: true,
        workbench: { cases: "/src/**/*.cases.ts" },
      }),
  ],
  server: {
    port: 5173,
    watch: {
      ignored: [
        "**/.data/**",
        "**/.verify/**",
        "**/.stryker-tmp/**",
        "**/reports/**",
      ],
    },
    proxy: { "/api": `http://localhost:${process.env.API_PORT ?? 4000}` },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: [
            "src/**/*.test.ts",
            "tokens/**/*.test.ts",
            "lint/**/*.test.ts",
          ],
          environment: "node",
        },
      },
      ...(mutating ? [] : [storybook]),
    ],
  },
});
