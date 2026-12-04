import { noTitleAttribute } from "../rules/no-title-attribute.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("no-title-attribute", noTitleAttribute, {
  valid: [
    'h.button.attr("aria-label", "Pin")',
    'h.time.attr("datetime", when)',
    'h.div.attrs({ role: "status" })',
    'h.title.children("Notes")',
    'element.setAttribute("title", "x")',
  ],
  invalid: [
    {
      code: 'h.button.attr("title", "Pin")',
      errors: [{ messageId: "title", line: 1, column: 9 }],
    },
    {
      code: "h.time.attr(`title`, when)",
      errors: [{ messageId: "title" }],
    },
    {
      code: 'h.span.attrs({ title: "Pin", role: "img" })',
      errors: [{ messageId: "title" }],
    },
  ],
});
