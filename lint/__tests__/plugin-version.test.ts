import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { expect, it } from "vitest";

const manifest = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8")
) as { devDependencies: Record<string, string> };

it("keeps @oxlint/plugins on oxlint's exact version", () => {
  const { oxlint, "@oxlint/plugins": plugins } = manifest.devDependencies;
  expect(
    plugins,
    "oxlint loads the ui plugin through @oxlint/plugins, which must match it exactly"
  ).toBe(oxlint);
  expect(oxlint, "pin oxlint to an exact version").toMatch(/^\d+\.\d+\.\d+$/);
});

// prepare's `effect-tsgo patch --oxlint` refuses an oxlint it doesn't list,
// which fails `pnpm install` and leaves lint without the Effect diagnostics.
it("runs oxlint with the Effect patch", () => {
  const fromRoot = createRequire(
    new URL("../../package.json", import.meta.url)
  );
  const oxlintManifest = fromRoot.resolve("oxlint/package.json");
  const fromOxlint = createRequire(oxlintManifest);
  const { optionalDependencies } = JSON.parse(
    readFileSync(oxlintManifest, "utf8")
  ) as {
    optionalDependencies: Record<string, string>;
  };
  const installed = Object.keys(optionalDependencies).flatMap((binding) => {
    try {
      return [dirname(fromOxlint.resolve(`${binding}/package.json`))];
    } catch {
      return [];
    }
  });
  expect(installed).not.toHaveLength(0);
  for (const dir of installed) {
    expect(
      readdirSync(dir).some((file) => file.endsWith(".node.original")),
      `effect-tsgo didn't patch ${dir}. Move @effect/tsgo to a version that supports oxlint ${manifest.devDependencies.oxlint}, then run pnpm install`
    ).toBe(true);
  }
});
