import { defineRule } from "@oxlint/plugins";

import { literalValue } from "./ast.ts";

const copyModule = /(?:^|\/)copy\.ts$/;

export const literalCopyKeys = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Copy keys are written out, so the copy-keys test can find every key a slice uses.",
    },
    messages: {
      dynamicKey:
        "Write the copy key out in full, like t(\"title\"). The copy-keys test reads keys from the source and can't see one that's worked out.",
    },
  },
  create: (context) => {
    const lookups = new Set<string>();
    return {
      ImportDeclaration: (node) => {
        if (!copyModule.test(node.source.value)) {
          return;
        }
        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportSpecifier" &&
            literalOrName(specifier.imported) === "t"
          ) {
            lookups.add(specifier.local.name);
          }
        }
      },
      CallExpression: (node) => {
        const [key] = node.arguments;
        if (
          node.callee.type === "Identifier" &&
          lookups.has(node.callee.name) &&
          (key === undefined || typeof literalValue(key) !== "string")
        ) {
          context.report({ node: key ?? node, messageId: "dynamicKey" });
        }
      },
    };
  },
});

const literalOrName = (name: {
  type: string;
  name?: string;
  value?: unknown;
}) => (name.type === "Identifier" ? name.name : name.value);
