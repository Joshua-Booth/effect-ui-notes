import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { ancestors, isMember, type Node } from "./ast.ts";

const tipFunctions = new Set(["withTip", "tipped"]);

const callsTip = (node: Node) =>
  node.type === "CallExpression" &&
  node.callee.type === "Identifier" &&
  tipFunctions.has(node.callee.name);

const typedTipTrigger = (param: ESTree.ParamPattern) => {
  const annotation =
    param.type === "Identifier"
      ? param.typeAnnotation?.typeAnnotation
      : undefined;
  return (
    annotation?.type === "TSTypeReference" &&
    annotation.typeName.type === "Identifier" &&
    annotation.typeName.name === "TipTrigger"
  );
};

// Inside withTip or tipped, or in a helper that's handed the tooltip's trigger.
const tipped = (node: Node) =>
  ancestors(node).some(
    (ancestor) =>
      callsTip(ancestor) ||
      ((ancestor.type === "ArrowFunctionExpression" ||
        ancestor.type === "FunctionDeclaration" ||
        ancestor.type === "FunctionExpression") &&
        ancestor.params.some(typedTipTrigger))
  );

export const iconButtonTip = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "An icon-only button shows its name in a tooltip, drawn through withTip.",
    },
    messages: {
      noTip:
        "An icon-only button needs a tooltip with its name. Draw it through withTip from #shared/ui, or in a helper that takes the TipTrigger.",
    },
  },
  create: (context) => ({
    MemberExpression: (node) => {
      if (isMember(node, "iconButton", "root") && !tipped(node)) {
        context.report({ node, messageId: "noTip" });
      }
    },
  }),
});
