import { noHoverBackground } from "../rules/no-hover-background.ts";
import { ruleTester } from "./rule-tester.ts";

const styles = (body: string) =>
  `const s = stylex.create({ root: { ${body} } });`;

ruleTester.run("no-hover-background", noHoverBackground, {
  valid: [
    // A fill with no states, as a control under states.layer has.
    { code: styles("backgroundColor: color.surfaceRaised") },
    // Text links change colour and underline on hover, not background.
    {
      code: styles(`color: { default: color.textMuted, ":hover": color.text }`),
    },
    // A background that changes with the theme or a data attribute.
    {
      code: styles(
        `backgroundColor: { default: color.surface, "@media (prefers-contrast: more)": color.surfaceRaised }`
      ),
    },
    // Not StyleX.
    {
      code: `const s = other.create({ root: { backgroundColor: { ":hover": "x" } } });`,
    },
  ],
  invalid: [
    {
      code: styles(
        `backgroundColor: { default: color.surface, ":hover": color.surfaceSubtle }`
      ),
      errors: [{ messageId: "ownTint" }],
    },
    {
      code: styles(
        `backgroundImage: { default: "none", ":active": \`linear-gradient(\${color.overlayPressed}, \${color.overlayPressed})\` }`
      ),
      errors: [{ messageId: "ownTint" }],
    },
    // Nested under a media query, as states.ts writes it.
    {
      code: styles(
        `background: { default: "none", "@media (hover: hover)": { ":hover": color.surfaceSubtle } }`
      ),
      errors: [{ messageId: "ownTint" }],
    },
    // A dynamic style, a function that returns the styles.
    {
      code: `const s = stylex.create({ root: (fill) => ({ backgroundColor: { default: fill, ":hover": color.surfaceSubtle } }) });`,
      errors: [{ messageId: "ownTint" }],
    },
  ],
});
