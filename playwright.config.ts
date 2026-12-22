import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { type AddressInfo, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

const freePort = () =>
  new Promise<string>((resolve, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(String(port)));
    });
  });

// Playwright loads this file again in each worker. The first load picks the
// ports and a folder for the build and the database, and the workers inherit
// them through the environment, so every test talks to the same two servers.
// The servers make the folder, so loading the config to list tests leaves
// nothing behind.
process.env.E2E_API_PORT ??= await freePort();
process.env.E2E_WEB_PORT ??= await freePort();
process.env.E2E_DIR ??= join(tmpdir(), `notes-e2e-${randomUUID()}`);

const api = process.env.E2E_API_PORT;
const web = process.env.E2E_WEB_PORT;
const node = `"${process.execPath}"`;
const vite = `${node} node_modules/vite/bin/vite.js`;
const app = `"${join(process.env.E2E_DIR, "app")}"`;
const baseURL = `http://127.0.0.1:${web}`;

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  outputDir: "reports/e2e/results",
  fullyParallel: true,
  forbidOnly: process.env.CI !== undefined,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "reports/e2e/html" }],
  ],
  globalTeardown: "./e2e/teardown.ts",
  use: {
    baseURL,
    trace: "retain-on-failure",
    contextOptions: { reducedMotion: "reduce" },
  },
  // `readme` runs first, while the database holds only the sample notes, and
  // photographs the app for the README. `long-list` runs last, as its many
  // notes would push the other tests' notes off the screen.
  projects: [
    {
      name: "readme",
      testMatch: "readme-screenshot.e2e.ts",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium",
      testIgnore: ["readme-screenshot.e2e.ts", "long-list.e2e.ts"],
      dependencies: ["readme"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "long-list",
      testMatch: "long-list.e2e.ts",
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  // The production build, as users get it, against its own API and a
  // database of sample notes. Nothing here touches `pnpm dev` or `.data/`.
  webServer: [
    {
      command: `${node} src/app/entrypoint/node.server.ts`,
      env: {
        API_PORT: api,
        DATA_DIR: join(process.env.E2E_DIR, "data"),
        FAKE_LATENCY_MS: "0",
        SAMPLE_NOTES: "true",
      },
      url: `http://127.0.0.1:${api}/api/notes`,
    },
    {
      // The Playwright extension keeps its servers running between runs, and
      // Vite refuses a second preview of a project without --bypass-lock.
      // Each run builds into its own folder, so two runs can't clash.
      command: `${vite} build --outDir ${app} --emptyOutDir --logLevel error && ${vite} preview --bypass-lock --outDir ${app} --port ${web} --strictPort --host 127.0.0.1`,
      env: { API_PORT: api },
      url: baseURL,
    },
  ],
});
