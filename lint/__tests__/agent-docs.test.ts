import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Agents follow what the root docs name. A path or script that's gone costs
// them a wasted command each time, so every one must exist.
const root = new URL("../../", import.meta.url);
const docs = ["CLAUDE.md", "AGENTS.md"];
const pnpmCommands = new Set(["add", "audit", "dlx", "exec", "install", "run"]);
const { scripts } = JSON.parse(
  readFileSync(new URL("package.json", root), "utf8")
) as { scripts: Record<string, string> };

// A path with a folder, like `src/shared/ui/base.css` or `.claude/rules/`, not
// a segment name like `ui/` or an import like `effect/ui`.
const isPath = (span: string) =>
  /^[\w./-]+$/.test(span) &&
  span.slice(0, -1).includes("/") &&
  (span.endsWith("/") || /\.\w+$/.test(span));

const codeSpans = (doc: string) =>
  [...readFileSync(new URL(doc, root), "utf8").matchAll(/`([^`\n]+)`/g)].map(
    ([, span = ""]) => span
  );

it.each(docs)("%s names only scripts package.json has", (doc) => {
  const named = codeSpans(doc).flatMap((span) =>
    [...span.matchAll(/\bpnpm (?!<)([\w:-]+)/g)].map(([, name = ""]) => name)
  );
  const missing = named.filter(
    (name) => !pnpmCommands.has(name) && !(name in scripts)
  );
  expect(missing, `${doc} runs scripts that package.json lacks`).toEqual([]);
});

it.each(docs)("%s names only files that exist", (doc) => {
  const text = readFileSync(new URL(doc, root), "utf8");
  const imports = [...text.matchAll(/^@(\S+)$/gm)].map(([, path = ""]) => path);
  const paths = codeSpans(doc).filter(isPath);
  const missing = [...imports, ...paths].filter(
    (path) => !existsSync(new URL(path, root))
  );
  expect(missing, `${doc} points at files that don't exist`).toEqual([]);
});
