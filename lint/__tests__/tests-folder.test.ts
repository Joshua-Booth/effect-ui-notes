import { testsFolder } from "../rules/tests-folder.ts";
import { ruleTester } from "./rule-tester.ts";

const code = "export {};";

ruleTester.run("tests-folder", testsFolder, {
  valid: [
    { code, filename: "src/pages/note/ui/__tests__/note-editor.story.test.ts" },
    { code, filename: "src/pages/note/ui/__tests__/note-editor.stories.ts" },
    { code, filename: "src/pages/note/ui/__tests__/note-editor.cases.ts" },
    { code, filename: "tokens/__tests__/contrast.test.ts" },
    { code, filename: "src/pages/note/ui/note-editor.ts" },
    { code, filename: ".storybook/cases.ts" },
    { code, filename: "e2e/notes.e2e.ts" },
  ],
  invalid: [
    {
      code,
      filename: "src/pages/note/ui/note-editor.story.test.ts",
      errors: [{ messageId: "outside" }],
    },
    {
      code,
      filename: "src/pages/note/ui/note-editor.stories.ts",
      errors: [{ messageId: "outside" }],
    },
    {
      code,
      filename: "src/entities/note/model/title.test.ts",
      errors: [{ messageId: "outside" }],
    },
    {
      code,
      filename: "src/pages/note/ui/note-editor.cases.ts",
      errors: [{ messageId: "outside" }],
    },
  ],
});
