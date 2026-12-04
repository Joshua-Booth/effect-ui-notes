#!/usr/bin/env node
// Launches, drives and tears down an isolated copy of the notes app, on its
// own ports, database and browser, so it never touches the user's `pnpm dev`.
// `pnpm verify` with no command prints how to use it.
import { execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runsDir = join(root, ".verify", "runs");

const [command, ...rest] = process.argv.slice(2);
// Flags that may stand alone, and the value they mean then.
const bare = { "forced-colors": "active", offline: true, online: true };
const flags = {};
const positional = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith("--")) {
    const name = rest[i].slice(2);
    const next = rest[i + 1];
    if (name in bare && (next === undefined || next.startsWith("--"))) {
      flags[name] = bare[name];
    } else {
      flags[name] = next;
      i++;
    }
  } else {
    positional.push(rest[i]);
  }
}

const fail = (message) => {
  console.error(`FAIL ${message}`);
  process.exit(1);
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const freePort = () =>
  new Promise((done, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => done(port));
    });
  });

const statePath = (runId) => join(runsDir, runId, "state.json");

const loadState = () => {
  const runId = flags.run ?? process.env.VERIFY_RUN;
  if (!runId) fail("pass --run <id> (printed by `launch`)");
  if (!existsSync(statePath(runId))) fail(`no run named ${runId}`);
  return JSON.parse(readFileSync(statePath(runId), "utf8"));
};

const saveState = (state) =>
  writeFileSync(statePath(state.runId), JSON.stringify(state, null, 2));

const artifactPath = (state, path) => {
  const full = isAbsolute(path) ? path : join(state.dirs.artifacts, path);
  mkdirSync(dirname(full), { recursive: true });
  return full;
};

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const listenerGroup = (port) => {
  try {
    const pid = execFileSync(
      "lsof",
      ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"],
      { encoding: "utf8" }
    )
      .trim()
      .split("\n")[0];
    return Number(
      execFileSync("ps", ["-o", "pgid=", "-p", pid], {
        encoding: "utf8",
      }).trim()
    );
  } catch {
    return null;
  }
};

const startApi = (state) => {
  const log = openSync(join(state.dirs.logs, "api.log"), "a");
  const child = spawn(process.execPath, ["src/app/entrypoint/node.server.ts"], {
    cwd: root,
    detached: true,
    stdio: ["ignore", log, log],
    env: {
      ...process.env,
      API_PORT: String(state.ports.api),
      DATA_DIR: state.dirs.data,
      FAKE_LATENCY_MS: String(state.latency),
    },
  });
  child.unref();
  return child.pid;
};

const stopGroup = async (pid) => {
  if (!pid || !alive(pid)) return;
  try {
    process.kill(-pid, "SIGTERM");
  } catch {}
  for (let i = 0; i < 50 && alive(pid); i++) await sleep(100);
  if (alive(pid)) {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {}
  }
};

const waitFor = async (what, check, timeoutMs = 60_000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check().catch(() => false)) return;
    await sleep(250);
  }
  fail(`timed out waiting for ${what}`);
};

const apiAnswers = (state) => async () =>
  (await fetch(`${state.base}/api/notes`)).status === 200;

// Media emulation, keyed by flag. `key` is the page.emulateMedia option that
// state.json stores it under.
const mediaFlags = {
  scheme: { key: "colorScheme", values: ["light", "dark"] },
  contrast: { key: "contrast", values: ["more", "no-preference"] },
  "forced-colors": { key: "forcedColors", values: ["active", "none"] },
  "reduced-motion": {
    key: "reducedMotion",
    values: ["reduce", "no-preference"],
  },
};

const readEmulation = (current = {}) => {
  const next = { ...current };
  for (const [flag, { key, values }] of Object.entries(mediaFlags)) {
    const value = flags[flag];
    if (value === undefined) continue;
    if (!values.includes(value)) {
      fail(`--${flag} takes ${values.join(" or ")}, not ${value}`);
    }
    next[key] = value;
  }
  return next;
};

const readViewport = (current) => {
  const value = flags.viewport;
  if (value === undefined) return current;
  if (value === "none") return undefined;
  const match = /^(\d+)x(\d+)$/.exec(value);
  if (!match) fail(`--viewport takes WIDTHxHEIGHT, like 390x844, or none`);
  return { width: Number(match[1]), height: Number(match[2]) };
};

const describeEmulation = (emulation = {}) => {
  const parts = Object.entries(mediaFlags)
    .filter(([, { key }]) => emulation[key] !== undefined)
    .map(([flag, { key }]) => `--${flag} ${emulation[key]}`);
  return parts.length > 0
    ? parts.join(" ")
    : "none (headless Chromium: light, no-preference, none)";
};

const mediaQueries = [
  "(prefers-color-scheme: dark)",
  "(prefers-contrast: more)",
  "(forced-colors: active)",
  "(prefers-reduced-motion: reduce)",
];

// Chromium drops media emulation when a CDP client disconnects, and every
// command is its own client. So each one puts the run's emulation back from
// state.json before it touches the page.
const withPage = async (state, use) => {
  const browser = await chromium.connectOverCDP(
    `http://127.0.0.1:${state.ports.cdp}`
  );
  try {
    const context = browser.contexts()[0];
    const page = context.pages()[0] ?? (await context.newPage());
    page.on("dialog", (dialog) =>
      dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss()
    );
    page.setDefaultTimeout(Number(flags.timeout ?? 10_000));
    if (Object.keys(state.emulation ?? {}).length > 0) {
      await page.emulateMedia(state.emulation);
    }
    if (state.viewport !== undefined) {
      await page.setViewportSize(state.viewport);
    }
    return await use(page);
  } finally {
    await browser.close();
  }
};

const hex = (value) => {
  const match = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(value);
  if (!match) return "";
  const rgb = match
    .slice(1, 4)
    .map((n) => Number(n).toString(16).padStart(2, "0"))
    .join("");
  return match[4] === undefined ? `#${rgb}` : `#${rgb} alpha ${match[4]}`;
};

const printLines = (state, lines) => {
  const text = lines.join("\n") + "\n";
  if (flags.save) writeFileSync(artifactPath(state, flags.save), text);
  process.stdout.write(text);
};

const locate = (page) => {
  if (!flags.role) fail("pass --role, and --name or --name-has if it has one");
  if (flags["name-has"] !== undefined) {
    return page.getByRole(flags.role, { name: flags["name-has"] });
  }
  if (flags.name !== undefined) {
    return page.getByRole(flags.role, { name: flags.name, exact: true });
  }
  return page.getByRole(flags.role);
};

// Chromium drops network emulation whenever a CDP client disconnects, and
// every command is its own client, so the page is told instead: `onLine`
// reads false and an `offline` event fires. The API stops too, so requests
// fail as they would. A full page load undoes the override.
const setOnLine = (state, onLine) =>
  withPage(state, (page) =>
    page.evaluate((onLine) => {
      if (onLine) {
        Reflect.deleteProperty(navigator, "onLine");
      } else {
        Object.defineProperty(navigator, "onLine", {
          configurable: true,
          get: () => false,
        });
      }
      dispatchEvent(new Event(onLine ? "online" : "offline"));
    }, onLine)
  );

const setNetwork = async (state) => {
  if (flags.offline !== undefined) {
    await setOnLine(state, false);
    await stopGroup(state.pids.api);
    return console.log("browser offline, API stopped");
  }
  if (flags.online === undefined) fail("pass --offline or --online");
  if (!alive(state.pids.api)) {
    state.pids.api = startApi(state);
    saveState(state);
    await waitFor("the API through Vite's proxy", apiAnswers(state));
  }
  await setOnLine(state, true);
  console.log("browser online, API running");
};

const commands = {
  async launch() {
    const runId =
      new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "") +
      "-" +
      Math.random().toString(36).slice(2, 6);
    const run = join(runsDir, runId);
    const state = {
      runId,
      latency: Number(flags.latency ?? 600),
      emulation: readEmulation(),
      ports: {
        api: await freePort(),
        web: await freePort(),
        devtools: await freePort(),
        cdp: await freePort(),
      },
      dirs: {
        run,
        artifacts: join(run, "artifacts"),
        logs: join(run, "artifacts", "logs"),
        instance: join(run, "instance"),
        data: join(run, "instance", "pglite"),
        chrome: join(run, "instance", "chrome"),
      },
      pids: {},
    };
    state.base = `http://127.0.0.1:${state.ports.web}`;
    mkdirSync(state.dirs.logs, { recursive: true });
    mkdirSync(state.dirs.chrome, { recursive: true });
    saveState(state);
    console.log(
      `run       ${runId} (if launch fails, run cleanup --run ${runId})`
    );

    state.pids.api = startApi(state);

    const webLog = openSync(join(state.dirs.logs, "web.log"), "a");
    const web = spawn(
      process.execPath,
      [
        join(root, "node_modules/vite/bin/vite.js"),
        "--port",
        String(state.ports.web),
        "--strictPort",
        "--host",
        "127.0.0.1",
        "--bypass-lock",
      ],
      {
        cwd: root,
        detached: true,
        stdio: ["ignore", webLog, webLog],
        env: {
          ...process.env,
          API_PORT: String(state.ports.api),
          DEVTOOLS_PORT: String(state.ports.devtools),
        },
      }
    );
    web.unref();
    state.pids.web = web.pid;

    const chrome = spawn(
      chromium.executablePath(),
      [
        "--headless=new",
        `--remote-debugging-port=${state.ports.cdp}`,
        `--user-data-dir=${state.dirs.chrome}`,
        "--no-first-run",
        "--no-default-browser-check",
        "--window-size=1280,900",
        "about:blank",
      ],
      {
        detached: true,
        stdio: ["ignore", "ignore", "ignore"],
      }
    );
    chrome.unref();
    state.pids.chrome = chrome.pid;
    saveState(state);

    await waitFor("the API through Vite's proxy", apiAnswers(state));
    await waitFor("Chromium's debugging port", async () => {
      const response = await fetch(
        `http://127.0.0.1:${state.ports.cdp}/json/version`
      );
      return response.ok;
    });
    await withPage(state, async (page) => {
      await page.goto(state.base);
      await page
        .getByRole("heading", { name: "Notes", level: 1, exact: true })
        .waitFor();
    });

    console.log(`app       ${state.base}`);
    console.log(`api       http://127.0.0.1:${state.ports.api}`);
    console.log(`devtools  http://127.0.0.1:${state.ports.devtools}/mcp`);
    console.log(`latency   ${state.latency}ms average per request`);
    console.log(`media     ${describeEmulation(state.emulation)}`);
    console.log(`artifacts ${relative(root, state.dirs.artifacts)}`);
    console.log(`READY     pass --run ${runId} to every other command`);
  },

  async doctor() {
    const state = loadState();
    let ok = true;
    const report = (pass, line) => {
      console.log(`${pass ? "ok  " : "FAIL"} ${line}`);
      ok &&= pass;
    };
    for (const [name, port] of [
      ["api", state.ports.api],
      ["web", state.ports.web],
      ["chrome", state.ports.cdp],
    ]) {
      const pid = state.pids[name];
      const group = listenerGroup(port);
      report(
        alive(pid) && group === pid,
        `${name}: pid ${pid} ${alive(pid) ? "running" : "gone"}, port ${port} ${group === pid ? "owned by this run" : `owned by ${group ?? "nobody"}`}`
      );
    }
    const response = await fetch(`${state.base}/api/notes`).catch(() => null);
    const body = response ? await response.json().catch(() => null) : null;
    report(
      response?.status === 200 && Array.isArray(body),
      `GET /api/notes through the app: ${response?.status ?? "no answer"}, ${Array.isArray(body) ? `${body.length} notes` : "not a list"}`
    );
    const html = await fetch(state.base)
      .then((r) => r.text())
      .catch(() => "");
    report(html.includes('id="app"'), `app shell served at ${state.base}`);
    const devtools = listenerGroup(state.ports.devtools) === state.pids.web;
    console.log(
      `${devtools ? "ok  " : "warn"} DevTools MCP on ${state.ports.devtools} ${devtools ? "running" : "not running, so `mcp` won't work"}`
    );
    console.log(`     data ${relative(root, state.dirs.data)}`);
    console.log(`     media ${describeEmulation(state.emulation)}`);
    process.exit(ok ? 0 : 1);
  },

  async seed() {
    const state = loadState();
    const notes = [
      { title: "Groceries", body: "Milk, eggs, bread", tags: ["shopping"] },
      { title: "Reading list", body: "", tags: [] },
    ];
    const send = async (method, path, body) => {
      const response = await fetch(`${state.base}${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        fail(
          `seed: ${method} ${path} answered ${response.status}: ${await response.text()}`
        );
      }
      return response.json();
    };
    for (const note of notes) {
      const created = await send("POST", "/api/notes", { title: note.title });
      if (note.body !== "" || note.tags.length > 0) {
        await send("PUT", `/api/notes/${created.id}`, {
          title: note.title,
          body: note.body,
          tags: note.tags,
          version: created.version,
        });
      }
      console.log(`${created.id}  ${note.title}`);
    }
  },

  async browser() {
    const state = loadState();
    const [action, arg] = positional;
    if (action === "network") return setNetwork(state);
    if (action === "emulate") {
      state.emulation = readEmulation(state.emulation);
      state.viewport = readViewport(state.viewport);
      saveState(state);
    }
    await withPage(state, async (page) => {
      switch (action) {
        case "emulate":
        case "media": {
          const matches = await page.evaluate(
            (queries) => queries.map((query) => matchMedia(query).matches),
            mediaQueries
          );
          return printLines(state, [
            `emulating ${describeEmulation(state.emulation)}`,
            `viewport  ${state.viewport === undefined ? "window size (1280x900)" : `${state.viewport.width}x${state.viewport.height}`}`,
            ...mediaQueries.map(
              (query, i) => `${query.padEnd(30)} ${matches[i]}`
            ),
          ]);
        }
        case "style": {
          const target =
            flags.descendant === undefined
              ? locate(page)
              : locate(page).locator(flags.descendant).first();
          const props = (
            flags.props ??
            "color,background-color,border-top-width,border-top-color"
          ).split(",");
          const values = await target.evaluate((element, props) => {
            const style = getComputedStyle(element);
            const found = props.map((prop) => [
              prop,
              style.getPropertyValue(prop),
            ]);
            // The first background at or above the element that isn't fully
            // transparent: the colour a user sees behind it.
            const clear = (at) =>
              /^rgba\(.*, 0\)$/.test(getComputedStyle(at).backgroundColor);
            let at = element;
            while (at.parentElement && clear(at)) at = at.parentElement;
            found.push([
              "backdrop",
              clear(at) ? "none" : getComputedStyle(at).backgroundColor,
            ]);
            return found;
          }, props);
          return printLines(
            state,
            values.map(([prop, value]) =>
              `${prop.padEnd(18)} ${value.padEnd(22)} ${hex(value)}`.trimEnd()
            )
          );
        }
        case "open":
          await page.goto(new URL(arg ?? "/", state.base).toString());
          return console.log(page.url());
        case "click":
          await locate(page).click();
          return;
        case "fill":
          await locate(page).fill(flags.value ?? "");
          return;
        case "type":
          await locate(page).pressSequentially(flags.value ?? "");
          return;
        case "press":
          await page.keyboard.press(flags.key);
          return;
        case "expect": {
          const target = locate(page);
          if (flags.text === undefined) {
            await target.waitFor({ state: "visible" });
            return console.log("ok visible");
          }
          // Several elements can share a role and have no name, such as the
          // sidebar's and the page's loading statuses, so look at all of them.
          const deadline = Date.now() + Number(flags.timeout ?? 10_000);
          let seen = [];
          while (Date.now() < deadline) {
            seen = (await target.allInnerTexts()).map((text) => text.trim());
            const match = seen.find((text) => text.includes(flags.text));
            if (match !== undefined) return console.log(`ok "${match}"`);
            await sleep(100);
          }
          fail(
            `expected "${flags.text}", saw ${seen.length === 0 ? "nothing" : seen.map((text) => `"${text}"`).join(", ")}`
          );
        }
        case "expect-gone": {
          const target =
            flags.text === undefined
              ? locate(page)
              : locate(page).filter({ hasText: flags.text });
          const timeout = Number(flags.timeout ?? 10_000);
          const deadline = Date.now() + timeout;
          const visible = () =>
            target.evaluateAll(
              (elements) =>
                elements.filter((element) => element.checkVisibility()).length
            );
          while ((await visible()) > 0) {
            if (Date.now() > deadline) {
              fail(`still visible after ${timeout}ms`);
            }
            await page.waitForTimeout(100);
          }
          return console.log("ok gone");
        }
        case "text":
          return console.log((await locate(page).innerText()).trim());
        case "value":
          return console.log(await locate(page).inputValue());
        case "url":
          return console.log(page.url());
        case "wait":
          await page.waitForTimeout(Number(flags.ms ?? 500));
          return;
        case "snapshot": {
          const snapshot = await page.locator("body").ariaSnapshot();
          if (!/heading|textbox|link/.test(snapshot)) {
            fail(`page has no headings, fields or links:\n${snapshot}`);
          }
          const path = artifactPath(state, flags.path ?? "snapshot.aria.yml");
          writeFileSync(path, snapshot + "\n");
          return console.log(relative(root, path));
        }
        case "screenshot": {
          const path = artifactPath(state, flags.path ?? "screenshot.png");
          if (flags.role) {
            const box = await locate(page).boundingBox();
            if (!box) fail("that element isn't on screen");
            const pad = Number(flags.pad ?? 12);
            const x = Math.max(0, box.x - pad);
            const y = Math.max(0, box.y - pad);
            await page.screenshot({
              path,
              clip: {
                x,
                y,
                width: box.x + box.width + pad - x,
                height: box.y + box.height + pad - y,
              },
            });
            return console.log(relative(root, path));
          }
          // Playwright's fullPage capture of a page taller than the viewport
          // loses Chromium's emulated forced colours. Growing the viewport to
          // the page and taking a plain capture keeps them.
          const size = await page.evaluate(() => ({
            width: innerWidth,
            height: Math.max(
              innerHeight,
              document.documentElement.scrollHeight
            ),
          }));
          await page.setViewportSize(size);
          await page.screenshot({ path });
          return console.log(relative(root, path));
        }
        default:
          fail(`unknown browser action ${action}`);
      }
    });
  },

  async api() {
    const state = loadState();
    const [method, path, body] = positional;
    const response = await fetch(new URL(path, state.base), {
      method,
      headers: body ? { "content-type": "application/json" } : {},
      body,
    });
    const text = await response.text();
    const line = `${method} ${path} -> ${response.status}\n${text}\n`;
    if (flags.save) writeFileSync(artifactPath(state, flags.save), line);
    process.stdout.write(line);
  },

  async mcp() {
    const state = loadState();
    const [tool, args] = positional;
    const url = `http://127.0.0.1:${state.ports.devtools}/mcp`;
    const post = async (body, session) => {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          ...(session ? { "mcp-session-id": session } : {}),
        },
        body: JSON.stringify(body),
      });
      const json = (await response.text())
        .split("\n")
        .map((line) => line.replace(/^data: /, ""))
        .filter((line) => line.startsWith("{"))
        .pop();
      return {
        session: response.headers.get("mcp-session-id"),
        json: json ? JSON.parse(json) : null,
      };
    };
    const { session } = await post({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "pnpm-verify", version: "1" },
      },
    });
    await post(
      { jsonrpc: "2.0", method: "notifications/initialized" },
      session
    );
    if (!tool || tool === "list") {
      const { json } = await post(
        { jsonrpc: "2.0", id: 2, method: "tools/list" },
        session
      );
      for (const t of json.result.tools) {
        console.log(`${t.name}: ${t.description.split("\n")[0]}`);
      }
      return;
    }
    const { json } = await post(
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: tool, arguments: JSON.parse(args ?? "{}") },
      },
      session
    );
    if (json.error) fail(JSON.stringify(json.error));
    const text = (json.result?.content ?? [])
      .map((c) => c.text ?? JSON.stringify(c))
      .join("\n");
    if (flags.save) writeFileSync(artifactPath(state, flags.save), text + "\n");
    console.log(text);
  },

  async "api-stop"() {
    const state = loadState();
    await stopGroup(state.pids.api);
    console.log(`stopped API pid ${state.pids.api}`);
  },

  async "api-start"() {
    const state = loadState();
    if (alive(state.pids.api)) fail(`API pid ${state.pids.api} still running`);
    if (flags.latency !== undefined) state.latency = Number(flags.latency);
    state.pids.api = startApi(state);
    saveState(state);
    await waitFor("the API through Vite's proxy", apiAnswers(state));
    console.log(
      `started API pid ${state.pids.api}, ${state.latency}ms average latency`
    );
  },

  async prune() {
    const keep = Number(flags.keep ?? 5);
    const runs = existsSync(runsDir)
      ? readdirSync(runsDir).sort().reverse()
      : [];
    for (const runId of runs.slice(keep)) {
      const state = existsSync(statePath(runId))
        ? JSON.parse(readFileSync(statePath(runId), "utf8"))
        : { pids: {} };
      const live = Object.values(state.pids ?? {}).filter(alive);
      if (live.length > 0) {
        console.log(`kept ${runId}: still running ${live.join(", ")}`);
        continue;
      }
      rmSync(join(runsDir, runId), { recursive: true, force: true });
      console.log(`removed ${runId}`);
    }
  },

  async cleanup() {
    const state = loadState();
    for (const name of ["chrome", "web", "api"]) {
      await stopGroup(state.pids[name]);
    }
    rmSync(state.dirs.instance, { recursive: true, force: true });
    const left = Object.entries(state.pids).filter(([, pid]) => alive(pid));
    if (left.length > 0) fail(`still running: ${JSON.stringify(left)}`);
    console.log(`stopped ${Object.keys(state.pids).join(", ")}`);
    console.log(`removed ${relative(root, state.dirs.instance)}`);
    const list = (dir) =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? list(path) : [path];
      });
    console.log(`kept evidence in ${relative(root, state.dirs.artifacts)}:`);
    for (const file of list(state.dirs.artifacts)) {
      console.log(`  ${relative(state.dirs.artifacts, file)}`);
    }
  },
};

const usage = `usage: pnpm verify <command> [--run <id>] ...

Starts a private copy of the app (API, Vite, PGlite, headless Chromium) on free
ports, drives it as a user would and keeps the evidence in .verify/runs/<id>/.
Write the whole command each time: no shell variables or functions.

  launch [--latency <ms>] [--scheme dark|light] [--contrast more]
         [--forced-colors] [--reduced-motion reduce]
                        Prints the run ID first and READY last. Default latency 600ms
  doctor --run <id>     Checks every process, the API and the app shell. Run it first when stuck
  seed --run <id>       Adds "Groceries" (tag shopping) and "Reading list", and prints their IDs
  cleanup --run <id>    Stops this run's processes and keeps artifacts/. Run it after every run
  prune [--keep 5]      Deletes old runs' evidence

  browser open <path> | click | fill --value <v> | type --value <v> | press --key <k>
          expect [--text <t>] | expect-gone | text | value | url | wait --ms <n>
          snapshot --path <f> | screenshot --path <f> [--pad <px>]
          emulate [--scheme ..] [--viewport 390x844] | media | style [--props a,b]
          network --offline | --online
                        Find elements with --role and --name (exact) or --name-has.
                        Paths are relative to the run's artifacts/
  api <METHOD> <path> ['<json>'] [--save <f>]   Calls /api as a second client
  api-stop / api-start [--latency <ms>]         Takes the API away and brings it back
  mcp <tool|list> ['<json>'] [--save <f>]       Calls the Effect UI DevTools MCP server,
                        such as find_instances, get_state, get_chain

Prove side effects with a second view, such as api GET after a save, and never
make a check pass through mcp or the database.`;

if (!commands[command]) {
  console.log(usage);
  process.exit(command ? 1 : 0);
}
await commands[command]();
