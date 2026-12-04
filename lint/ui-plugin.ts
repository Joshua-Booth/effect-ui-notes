import { definePlugin } from "@oxlint/plugins";

import { iconButtonTip } from "./rules/icon-button-tip.ts";
import { literalCopyKeys } from "./rules/literal-copy-keys.ts";
import { noTitleAttribute } from "./rules/no-title-attribute.ts";
import { styleTokens } from "./rules/style-tokens.ts";
import { testsFolder } from "./rules/tests-folder.ts";

export default definePlugin({
  meta: { name: "ui" },
  rules: {
    "icon-button-tip": iconButtonTip,
    "literal-copy-keys": literalCopyKeys,
    "no-title-attribute": noTitleAttribute,
    "style-tokens": styleTokens,
    "tests-folder": testsFolder,
  },
});
