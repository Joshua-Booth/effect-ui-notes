import { defineRule } from "@oxlint/plugins";

import { entries, literalValue, methodName, type Node } from "./ast.ts";

const setsTitle = ([first]: ReadonlyArray<Node>) =>
  first !== undefined &&
  (literalValue(first) === "title" ||
    entries(first).some(([key]) => key === "title"));

export const noTitleAttribute = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "No title attributes: the browser's tooltip is slow, can't be styled and never shows on focus.",
    },
    messages: {
      title:
        "Don't set a title attribute. The browser's tooltip is slow, can't be styled and never shows on focus. Give an icon-only button a tooltip with withTip from #shared/ui.",
    },
  },
  create: (context) => ({
    CallExpression: (node) => {
      const method = methodName(node);
      if (
        node.callee.type === "MemberExpression" &&
        (method === "attr" || method === "attrs") &&
        setsTitle(node.arguments)
      ) {
        context.report({ node: node.callee.property, messageId: "title" });
      }
    },
  }),
});
