import { literalCopyKeys } from "../rules/literal-copy-keys.ts";
import { ruleTester } from "./rule-tester.ts";

const fromCopy = 'import { t } from "./copy.ts";\n';

ruleTester.run("literal-copy-keys", literalCopyKeys, {
  valid: [
    `${fromCopy}t("title");`,
    `${fromCopy}t("pin", { title });`,
    `${fromCopy}t(\`retry\`);`,
    'import { t as copy } from "../ui/copy.ts";\ncopy("title");',
    'import { t } from "./words.ts";\nt(key);',
    "t(key);",
  ],
  invalid: [
    {
      code: `${fromCopy}t(key);`,
      errors: [{ messageId: "dynamicKey", line: 2, column: 2 }],
    },
    {
      code: `${fromCopy}t(\`problem.\${code}\`);`,
      errors: [{ messageId: "dynamicKey" }],
    },
    {
      code: 'import { t as copy } from "../ui/copy.ts";\ncopy(problem === "long" ? "tooLong" : "empty");',
      errors: [{ messageId: "dynamicKey" }],
    },
    {
      code: `${fromCopy}t();`,
      errors: [{ messageId: "dynamicKey" }],
    },
  ],
});
