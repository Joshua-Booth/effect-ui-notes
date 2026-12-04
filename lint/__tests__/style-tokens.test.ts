import { styleTokens } from "../rules/style-tokens.ts";
import { ruleTester } from "./rule-tester.ts";

const styles = (body: string) =>
  `const styles = stylex.create({ x: { ${body} } });`;

ruleTester.run("style-tokens", styleTokens, {
  valid: [
    styles("gap: space.xs, padding: 0, marginInline: 'auto', margin: '0'"),
    styles("borderRadius: radius.md, borderTopLeftRadius: 0"),
    styles("borderRadius: 'inherit'"),
    styles("borderRadius: '50%'"),
    styles("color: color.text, backgroundColor: 'transparent'"),
    styles("fill: 'none', stroke: 'currentColor', borderColor: 'currentcolor'"),
    styles(
      "color: { default: color.text, '@media (forced-colors: active)': 'GrayText' }"
    ),
    styles("fontSize: fontSize.sm, lineHeight: lineHeight.sm"),
    styles("lineHeight: 1"),
    styles("marginBlock: `calc((${lineHeight.sm} - 1em) / 2)`"),
    styles("boxShadow: `0 4px 12px -4px ${color.shadowTooltip}`"),
    styles("width: 200, height: 32, outlineOffset: 1, zIndex: 2"),
    styles("gap: { default: space.xs, '@media (min-width: 721px)': space.sm }"),
    "const styles = stylex.create({ size: (width: number) => ({ width }) });",
    "const theme = stylex.defineVars({ gap: '2px', ink: '#000' });",
    "const notStyles = create({ x: { gap: 2 } });",
  ],
  invalid: [
    {
      code: styles("gap: 2"),
      errors: [
        {
          messageId: "notToken",
          data: { property: "gap", group: "space", value: "2" },
        },
      ],
    },
    {
      code: styles("paddingBlock: '6px', marginInlineStart: -4"),
      errors: [{ messageId: "notToken" }, { messageId: "notToken" }],
    },
    {
      code: styles(
        "columnGap: { default: space.xl, '@media (min-width: 721px)': 12 }"
      ),
      errors: [{ messageId: "notToken" }],
    },
    {
      code: styles("borderRadius: 6"),
      errors: [
        {
          messageId: "notToken",
          data: { property: "borderRadius", group: "radius", value: "6" },
        },
      ],
    },
    {
      code: styles("fontSize: 13, lineHeight: 1.6"),
      errors: [{ messageId: "notToken" }, { messageId: "notToken" }],
    },
    {
      code: styles("color: 'red'"),
      errors: [
        {
          messageId: "notToken",
          data: { property: "color", group: "color", value: '"red"' },
        },
      ],
    },
    {
      code: styles("backgroundColor: '#fff'"),
      errors: [{ messageId: "rawColour" }, { messageId: "notToken" }],
    },
    {
      code: styles("boxShadow: '0 8px 24px -6px rgb(0 0 0 / 0.16)'"),
      errors: [
        {
          messageId: "rawColour",
          data: {
            property: "boxShadow",
            value: "0 8px 24px -6px rgb(0 0 0 / 0.16)",
          },
        },
      ],
    },
    {
      code: styles(
        "backgroundImage: `linear-gradient(${color.surface}, oklch(0.9 0 0))`"
      ),
      errors: [{ messageId: "rawColour" }],
    },
    {
      code: "const styles = stylex.create({ size: (width: number) => ({ width, gap: 3 }) });",
      errors: [{ messageId: "notToken" }],
    },
  ],
});
