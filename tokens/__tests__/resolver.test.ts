import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { resolveTokens } from "../resolver.ts";

let dir = "";

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "resolver-test-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const write = (name: string, content: string) => {
  const file = join(dir, name);
  writeFileSync(file, content);
  return file;
};

const resolverFile = (resolver: Record<string, unknown>) =>
  write(
    "test.resolver.json",
    JSON.stringify({ version: "2025.10", ...resolver })
  );

const resolveSources = (...sources: ReadonlyArray<unknown>) =>
  resolveTokens(
    resolverFile({
      sets: { all: { sources } },
      resolutionOrder: [{ $ref: "#/sets/all" }],
    })
  );

const srgb = (...components: ReadonlyArray<number>) => ({
  colorSpace: "srgb",
  components,
});

const red = srgb(1, 0, 0);
const blue = srgb(0, 0, 1);
const px = (value: number) => ({ value, unit: "px" });

const palette = {
  palette: {
    $type: "color",
    gray: { 0: { $value: srgb(1, 1, 1) }, 900: { $value: srgb(0, 0, 0) } },
    red: { $value: red },
  },
};

const themeResolver = (theme: Record<string, unknown>) =>
  resolverFile({
    modifiers: {
      theme: {
        contexts: {
          light: [{ color: { $type: "color", surface: { $value: red } } }],
          dark: [{ color: { $type: "color", surface: { $value: blue } } }],
        },
        ...theme,
      },
    },
    resolutionOrder: [{ $ref: "#/modifiers/theme" }],
  });

describe("resolveTokens", () => {
  it("follows a chain of aliases to the value at the end", () => {
    const tokens = resolveSources(palette, {
      color: {
        $type: "color",
        brand: { $value: "{palette.red}" },
        accent: { $value: "{color.brand}" },
      },
    });

    expect(tokens.get("color.accent")).toMatchObject({
      type: "color",
      value: red,
      raw: { $value: "{color.brand}" },
    });
  });

  it("gives an alias without a $type its target's type", () => {
    const tokens = resolveSources(palette, {
      accent: { $value: "{palette.red}" },
    });

    expect(tokens.get("accent")).toMatchObject({ type: "color", value: red });
  });

  it("lets a later source override a token from an earlier one", () => {
    const tokens = resolveSources(
      { color: { $type: "color", brand: { $value: red } } },
      { color: { brand: { $value: blue } } }
    );

    expect(tokens.get("color.brand")?.value).toEqual(blue);
  });

  it("gives a token its nearest group's $type unless it has its own", () => {
    const tokens = resolveSources({
      size: { $type: "dimension", control: { height: { $value: px(36) } } },
      color: { $type: "color", gap: { $type: "dimension", $value: px(4) } },
    });

    expect(tokens.get("size.control.height")).toMatchObject({
      type: "dimension",
      value: px(36),
    });
    expect(tokens.get("color.gap")?.type).toBe("dimension");
  });

  it("resolves aliases after merging, so they see a later source's value", () => {
    const tokens = resolveSources(
      {
        ...palette,
        color: { $type: "color", accent: { $value: "{palette.red}" } },
      },
      { palette: { red: { $value: blue } } }
    );

    expect(tokens.get("color.accent")?.value).toEqual(blue);
  });

  it("uses a modifier's default context unless the input names another", () => {
    const file = themeResolver({ default: "light" });

    expect(resolveTokens(file).get("color.surface")?.value).toEqual(red);
    expect(
      resolveTokens(file, { theme: "dark" }).get("color.surface")?.value
    ).toEqual(blue);
  });

  describe("errors", () => {
    it.each([
      {
        loop: "two tokens",
        tokens: { a: { $value: "{color.b}" }, b: { $value: "{color.a}" } },
        message: "circular reference: color.a → color.b → color.a",
      },
      {
        loop: "a token and itself",
        tokens: { a: { $value: "{color.a}" } },
        message: "circular reference: color.a → color.a",
      },
    ])("shows a circular reference between $loop", ({ tokens, message }) => {
      expect(() =>
        resolveSources({ color: { $type: "color", ...tokens } })
      ).toThrow(message);
    });

    it("names the alias and the reference when the target doesn't exist", () => {
      expect(() =>
        resolveSources(palette, {
          color: { $type: "color", text: { $value: "{palette.grey.900}" } },
        })
      ).toThrow("color.text refers to {palette.grey.900}, which doesn't exist");
    });

    it("says so when a reference names a group, not a token", () => {
      expect(() =>
        resolveSources(palette, {
          color: { $type: "color", text: { $value: "{palette.gray}" } },
        })
      ).toThrow(
        "color.text refers to {palette.gray}, which is a group, not a token"
      );
    });

    it("rejects an alias whose $type differs from its target's", () => {
      expect(() =>
        resolveSources(palette, {
          size: { gap: { $type: "dimension", $value: "{palette.red}" } },
        })
      ).toThrow("size.gap is a dimension but refers to palette.red, a color");
    });

    it.each([
      {
        problem: "in another colour space",
        $value: { colorSpace: "display-p3", components: [1, 0, 0] },
      },
      { problem: "with a component above 1", $value: srgb(255, 0, 0) },
      { problem: "with a component below 0", $value: srgb(-0.1, 0, 0) },
      { problem: "with two components", $value: srgb(1, 0) },
      { problem: "with four components", $value: srgb(1, 0, 0, 1) },
      { problem: "written as a hex string", $value: "#ff0000" },
      {
        problem: "with alpha above 1",
        $value: { ...srgb(1, 0, 0), alpha: 26 },
      },
      {
        problem: "with alpha below 0",
        $value: { ...srgb(1, 0, 0), alpha: -0.1 },
      },
      {
        problem: "with alpha as a string",
        $value: { ...srgb(1, 0, 0), alpha: "0.1" },
      },
    ])("rejects a colour $problem", ({ $value }) => {
      expect(() =>
        resolveSources({ color: { $type: "color", brand: { $value } } })
      ).toThrow(
        'color.brand needs an sRGB colour: { "colorSpace": "srgb", "components": [r, g, b] } with each component, and alpha if given, from 0 to 1'
      );
    });

    it.each([
      { problem: "in em", $value: { value: 1, unit: "em" } },
      { problem: "with a string value", $value: { value: "4", unit: "px" } },
    ])("rejects a dimension $problem", ({ $value }) => {
      expect(() =>
        resolveSources({ size: { $type: "dimension", gap: { $value } } })
      ).toThrow(
        'size.gap needs a dimension: { "value": number, "unit": "px" | "rem" }'
      );
    });

    it("rejects a token with no $type on itself or a parent group", () => {
      expect(() =>
        resolveSources({ size: { gap: { $value: px(4) } } })
      ).toThrow("size.gap has no $type, on itself or a parent group");
    });

    it("rejects a $type it doesn't support", () => {
      expect(() =>
        resolveSources({
          motion: {
            fast: { $type: "duration", $value: { value: 100, unit: "ms" } },
          },
        })
      ).toThrow(`motion.fast has $type "duration", which isn't supported yet`);
    });

    it.each([
      { version: "1.0", label: '"1.0"' },
      { version: undefined, label: "missing" },
    ])("rejects a resolver whose version is $label", ({ version }) => {
      const file = resolverFile({
        version,
        sets: { all: { sources: [palette] } },
        resolutionOrder: [{ $ref: "#/sets/all" }],
      });

      expect(() => resolveTokens(file)).toThrow(
        `${file} must have "version": "2025.10"`
      );
    });

    it("asks for an input when a modifier has no default", () => {
      expect(() => resolveTokens(themeResolver({}))).toThrow(
        `modifier "theme" has no default, so it needs an input`
      );
    });

    it("lists a modifier's contexts when the input names another", () => {
      expect(() =>
        resolveTokens(themeResolver({ default: "light" }), { theme: "sepia" })
      ).toThrow(`"sepia" isn't a context of "theme". Use one of: light, dark`);
    });

    it.each([
      {
        source: { color: { brand: { $extends: "{color.base}" } } },
        at: "color.brand",
      },
      { source: { $extends: "{color}" }, at: "the top level" },
    ])("rejects a group that extends another, at $at", ({ source, at }) => {
      expect(() => resolveSources(source)).toThrow(
        `$extends in groups isn't supported (at ${at})`
      );
    });

    it("names the file when a source isn't valid JSON", () => {
      const file = write(
        "broken.tokens.json",
        '{ "color": { "$type": "color", } }'
      );

      expect(() => resolveSources({ $ref: "broken.tokens.json" })).toThrow(
        `${file} isn't valid JSON`
      );
    });
  });
});

describe("resolveTokens, edge cases", () => {
  it("replaces a token from an earlier source instead of merging into it", () => {
    const tokens = resolveSources(
      { a: { $type: "color", $value: red, $description: "old" } },
      { a: { $type: "color", $value: blue } }
    );
    expect(tokens.get("a")?.raw).toEqual({ $type: "color", $value: blue });
  });

  it("keeps a colour's alpha", () => {
    const overlay = { ...srgb(0, 0, 0), alpha: 0.1 };
    const tokens = resolveSources({
      color: { $type: "color", overlay: { $value: overlay } },
    });
    expect(tokens.get("color.overlay")).toMatchObject({ value: overlay });
  });

  it("accepts rem as well as px", () => {
    const rem = { value: 1.5, unit: "rem" };
    const tokens = resolveSources({
      size: { $type: "dimension", $value: rem },
    });
    expect(tokens.get("size")?.value).toEqual(rem);
  });

  it("treats only a whole {path} as a reference", () => {
    for (const $value of ["see {palette.red}", "{palette.red} and more"]) {
      expect(() =>
        resolveSources(palette, { x: { $type: "color", $value } })
      ).toThrow();
    }
  });

  it("rejects a colour component that isn't a number", () => {
    const $value = { colorSpace: "srgb", components: ["1", 0, 0] };
    expect(() => resolveSources({ c: { $type: "color", $value } })).toThrow();
  });

  it("names a set or modifier that doesn't exist", () => {
    const missing = (kind: string) =>
      resolveTokens(
        resolverFile({ resolutionOrder: [{ $ref: `#/${kind}/missing` }] })
      );
    expect(() => missing("sets")).toThrow('no set named "missing"');
    expect(() => missing("modifiers")).toThrow('no modifier named "missing"');
  });

  it("rejects a resolutionOrder reference to anything but a set or modifier", () => {
    for (const $ref of ["#/other/all", "file.json#/sets/all"]) {
      expect(() =>
        resolveTokens(
          resolverFile({
            sets: { all: { sources: [] } },
            resolutionOrder: [{ $ref }],
          })
        )
      ).toThrow(`not "${$ref}"`);
    }
  });

  it("rejects a source that isn't a token object", () => {
    expect(() => resolveSources(42)).toThrow("isn't a token object");
  });

  it("rejects $ref inside a group", () => {
    expect(() => resolveSources({ g: { $ref: "other.json" } })).toThrow(
      "$ref in groups isn't supported (at g)"
    );
  });

  it("rejects a member that's neither a token nor a group", () => {
    for (const member of ["red", null]) {
      expect(() => resolveSources({ g: { a: member } })).toThrow(
        "g.a is neither a token nor a group"
      );
    }
  });
});
