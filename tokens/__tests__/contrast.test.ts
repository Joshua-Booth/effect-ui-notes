import type { Color } from "../resolver.ts";

import ColorJs from "colorjs.io";
import { describe, expect, it } from "vitest";

import { resolveTheme, themes } from "../build.ts";

type Rule =
  | { readonly decorative: true }
  | {
      readonly minimum: number;
      readonly moreContrastMinimum?: number;
      readonly against: ReadonlyArray<string>;
    };

const extensionKey = "nz.joshuabooth.contrast";

const toColor = ({ colorSpace, components }: Color) =>
  new ColorJs(colorSpace, [...components]);

const contrast = (a: Color, b: Color) =>
  toColor(a).contrast(toColor(b), "WCAG21");

const reference = (value: string) => value.replace(/^\{|\}$/g, "");

const rules = new Map(
  [...resolveTheme(themes.standard.light)]
    .filter(
      ([path, token]) => token.type === "color" && path.startsWith("color.")
    )
    .map(([path, token]) => [
      path,
      token.raw.$extensions?.[extensionKey] as Rule | undefined,
    ])
);

const cases = Object.entries(themes).flatMap(([level, schemes]) =>
  Object.values(schemes).flatMap((theme) => {
    const tokens = resolveTheme(theme);
    const color = (path: string) => {
      const token = tokens.get(path);
      if (token?.type !== "color") {
        throw new Error(`${path} isn't a colour in ${theme}`);
      }
      return token.value;
    };
    return [...rules].flatMap(([path, rule]) =>
      rule === undefined || "decorative" in rule
        ? []
        : rule.against.map((against) => {
            const minimum =
              level === "moreContrast"
                ? (rule.moreContrastMinimum ?? rule.minimum)
                : rule.minimum;
            return {
              name: `${theme}: ${path} on ${reference(against)}`,
              ratio: contrast(color(path), color(reference(against))),
              minimum,
              alpha: color(path).alpha ?? 1,
            };
          })
    );
  })
);

describe("colour contrast", () => {
  it("gives every colour outside color.surface a contrast rule", () => {
    const missing = [...rules]
      .filter(([path, rule]) => !path.startsWith("color.surface.") && !rule)
      .map(([path]) => path);
    expect(
      missing,
      'Give each colour a $extensions["nz.joshuabooth.contrast"] rule naming the surfaces it must stand out against, or "decorative": true if nothing depends on seeing it'
    ).toEqual([]);
  });

  it.each(cases)("$name", ({ ratio, minimum, alpha }) => {
    expect(
      alpha,
      'A colour with alpha can only be "decorative": contrast needs an opaque colour to measure'
    ).toBe(1);
    expect(
      ratio,
      `${ratio.toFixed(2)}:1 is below ${minimum}:1`
    ).toBeGreaterThanOrEqual(minimum);
  });
});
