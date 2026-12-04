import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { entries, isMember, type Node } from "./ast.ts";

const backgrounds = new Set([
  "background",
  "backgroundColor",
  "backgroundImage",
]);
const pointerStates = new Set([":hover", ":active"]);

// Whether a value's object of conditions has a :hover or :active branch, at
// any depth, as in `{ default: x, "@media …": { ":hover": y } }`.
const hasPointerState = (value: Node): boolean =>
  entries(value).some(
    ([condition, branch]) =>
      (condition !== undefined && pointerStates.has(condition)) ||
      hasPointerState(branch)
  );

const stylesOf = (namespace: Node) =>
  namespace.type === "ArrowFunctionExpression" ? namespace.body : namespace;

const namespacesOf = (call: ESTree.CallExpression) =>
  isMember(call.callee, "stylex", "create") ? entries(call.arguments[0]) : [];

// The background properties in a stylex.create call that take a pointer state.
const ownTints = (call: ESTree.CallExpression) =>
  namespacesOf(call).flatMap(([, namespace]) =>
    entries(stylesOf(namespace)).filter(
      ([property, value]) =>
        property !== undefined &&
        backgrounds.has(property) &&
        hasPointerState(value)
    )
  );

export const noHoverBackground = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Hover and press tints come from states.layer, never a background of a control's own.",
    },
    messages: {
      ownTint:
        "Give hover and press with states.layer (or states.hover on a row that holds buttons) from #shared/ui, and the fill with a plain backgroundColor. The tint then shows over any fill, and only where the pointer can hover.",
    },
  },
  create: (context) => ({
    CallExpression: (node) => {
      for (const [, value] of ownTints(node)) {
        context.report({ node: value, messageId: "ownTint" });
      }
    },
  }),
});
