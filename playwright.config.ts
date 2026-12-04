import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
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
// ports and the database folder, and the workers inherit them through the
// environment, so every test talks to the same two servers.
process.env.E2E_API_PORT ??= await freePort();
process.env.E2E_WEB_PORT ??= await freePort();
process.env.E2E_DATA_DIR ??= mkdtempSync(join(tmpdir(), "notes-e2e-"));

const api = process.env.E2E_API_PORT;
const web = process.env.E2E_WEB_PORT;
const node = `"${process.execPath}"`;
const vite = `${node} node_modules/vite/bin/vite.js`;
const app = "reports/e2e/app";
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
  // photographs the app for the README.
  projects: [
    {
      name: "readme",
      testMatch: "readme-screenshot.e2e.ts",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium",
      testIgnore: "readme-screenshot.e2e.ts",
      dependencies: ["readme"],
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
        DATA_DIR: process.env.E2E_DATA_DIR,
        FAKE_LATENCY_MS: "0",
        SAMPLE_NOTES: "true",
      },
      url: `http://127.0.0.1:${api}/api/notes`,
    },
    {
      command: `${vite} build --outDir ${app} --emptyOutDir --logLevel error && ${vite} preview --outDir ${app} --port ${web} --strictPort --host 127.0.0.1`,
      env: { API_PORT: api },
      url: baseURL,
    },
  ],
});
