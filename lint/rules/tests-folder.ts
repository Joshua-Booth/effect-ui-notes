import { defineRule } from "@oxlint/plugins";

const testFile = /\.(?:test|stories|cases)\.ts$/;

export const testsFolder = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Tests, stories and cases live in a __tests__ folder beside the code they cover.",
    },
    messages: {
      outside:
        "Move this file into a __tests__ folder beside the code it covers, so a segment like ui/ lists only the real files.",
    },
  },
  create: (context) => ({
    Program: (node) => {
      const path = context.filename.replaceAll("\\", "/");
      if (testFile.test(path) && !path.includes("/__tests__/")) {
        context.report({ node, messageId: "outside" });
      }
    },
  }),
});
