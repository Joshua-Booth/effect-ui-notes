import { iconButtonTip } from "../rules/icon-button-tip.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("icon-button-tip", iconButtonTip, {
  valid: [
    `withTip(h, "tip", tip, (trigger) =>
      trigger(h.button).class(sx(iconButton.root, states.layer))
    )`,
    `const trigger = (h, menu, tipTrigger: TipTrigger) =>
      menu.trigger({ element: tipTrigger(h.button).class(sx(iconButton.root)) });`,
    `function trigger(tipTrigger: TipTrigger) {
      return tipTrigger(h.button).class(sx(iconButton.root));
    }`,
    `tipped(h, "tip", tip, (part, popup) => part(h.button).class(sx(iconButton.root)))`,
    "h.button.class(sx(button.root))",
    "h.span.class(sx(iconButton.icon))",
  ],
  invalid: [
    {
      code: `const dismiss = (h) =>
        h.button.attr("aria-label", "Dismiss").class(sx(iconButton.root, states.layer));`,
      errors: [{ messageId: "noTip", line: 2 }],
    },
    {
      code: `const trigger = (tipTrigger: Trigger) =>
        tipTrigger(h.button).class(sx(iconButton.root));`,
      errors: [{ messageId: "noTip" }],
    },
  ],
});
