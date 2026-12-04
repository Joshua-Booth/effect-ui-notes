import { definePlugin } from "@oxlint/plugins";

import { iconButtonTip } from "./rules/icon-button-tip.ts";
import { literalCopyKeys } from "./rules/literal-copy-keys.ts";
import { noHoverBackground } from "./rules/no-hover-background.ts";
import { noTitleAttribute } from "./rules/no-title-attribute.ts";
import { styleTokens } from "./rules/style-tokens.ts";
import { testsFolder } from "./rules/tests-folder.ts";

// Each rule's message says what to do. Report the part that's wrong, like a
// method's name: a whole method chain reports at its first line, out of reach
// of a disable comment written beside a later `.attr(...)`.
export default definePlugin({
  meta: { name: "ui" },
  rules: {
    "icon-button-tip": iconButtonTip,
    "literal-copy-keys": literalCopyKeys,
    "no-hover-background": noHoverBackground,
    "no-title-attribute": noTitleAttribute,
    "style-tokens": styleTokens,
    "tests-folder": testsFolder,
  },
});
