import type { Context, ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { entries, isMember, literalValue, type Node } from "./ast.ts";

type Group = "color" | "space" | "radius" | "fontSize" | "lineHeight";

const groups: ReadonlyArray<readonly [RegExp, Group]> = [
  [
    /^(?:color|backgroundColor|fill|stroke|caretColor|accentColor|outlineColor|textDecorationColor|border\w*Color)$/,
    "color",
  ],
  [/^(?:margin\w*|padding\w*|gap|rowGap|columnGap)$/, "space"],
  [/^border\w*Radius$/, "radius"],
  [/^fontSize$/, "fontSize"],
  [/^lineHeight$/, "lineHeight"],
];

// Forced colours mode only offers system colours, so those stay as names.
const systemColours = [
  "AccentColor",
  "AccentColorText",
  "ButtonBorder",
  "ButtonFace",
  "ButtonText",
  "Canvas",
  "CanvasText",
  "Field",
  "FieldText",
  "GrayText",
  "Highlight",
  "HighlightText",
  "LinkText",
  "Mark",
  "MarkText",
  "SelectedItem",
  "SelectedItemText",
  "VisitedText",
];

const keywords: Record<Group, ReadonlySet<string | number>> = {
  color: new Set(
    ["transparent", "currentColor", "inherit", "none", ...systemColours].map(
      (name) => name.toLowerCase()
    )
  ),
  space: new Set([0, "0", "auto", "inherit"]),
  radius: new Set([0, "0", "inherit", "50%"]),
  fontSize: new Set(["inherit"]),
  // 1 sets no leading, for a chip or badge with a fixed height.
  lineHeight: new Set([1, "1", "inherit", "normal"]),
};

const colourLiteral =
  /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

const groupOf = (property: string) =>
  groups.find(([pattern]) => pattern.test(property))?.[1];

const texts = (value: Node) => {
  if (value.type === "Literal" && typeof value.value === "string") {
    return [value.value];
  }
  return value.type === "TemplateLiteral"
    ? value.quasis.map((quasi) => quasi.value.raw)
    : [];
};

const checkColours = (context: Context, property: string, value: Node) => {
  const found = texts(value).find((text) => colourLiteral.test(text));
  if (found !== undefined) {
    context.report({
      node: value,
      messageId: "rawColour",
      data: { property, value: found },
    });
  }
};

const checkToken = (context: Context, property: string, value: Node) => {
  const group = groupOf(property);
  const literal = literalValue(value);
  if (group === undefined || literal === undefined) {
    return;
  }
  const normal = typeof literal === "string" ? literal.toLowerCase() : literal;
  if (!keywords[group].has(normal)) {
    context.report({
      node: value,
      messageId: "notToken",
      data: { property, group, value: JSON.stringify(literal) },
    });
  }
};

// A property's value, or each value in its object of conditions.
const checkValue = (context: Context, property: string, value: Node) => {
  if (value.type === "ObjectExpression") {
    for (const [, condition] of entries(value)) {
      checkValue(context, property, condition);
    }
    return;
  }
  checkColours(context, property, value);
  checkToken(context, property, value);
};

// A namespace is an object of styles, or a function that returns one.
const checkStyles = (context: Context, namespace: Node) => {
  const styles =
    namespace.type === "ArrowFunctionExpression" ? namespace.body : namespace;
  for (const [property, value] of entries(styles)) {
    if (property !== undefined) {
      checkValue(context, property, value);
    }
  }
};

const namespacesOf = (call: ESTree.CallExpression) =>
  isMember(call.callee, "stylex", "create") ? entries(call.arguments[0]) : [];

export const styleTokens = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "StyleX colours, spacing, radii, font sizes and line heights come from tokens.stylex.",
    },
    messages: {
      notToken:
        "{{property}} takes a value from the {{group}} tokens in tokens.stylex, or a calc() built on one, not {{value}}.",
      rawColour:
        "Colours come from the color tokens in tokens.stylex, so each theme can set them. Found {{value}} in {{property}}.",
    },
  },
  create: (context) => ({
    CallExpression: (node) => {
      for (const [, namespace] of namespacesOf(node)) {
        checkStyles(context, namespace);
      }
    },
  }),
});
