import type { Component, Renderer, View } from "effect/ui";
import type { Html } from "effect/ui/html";
import type { IconNode } from "lucide";

import * as stylex from "@stylexjs/stylex";
import { Menu } from "effect/ui/kit";
import { Check, Ellipsis } from "lucide";

import { color, fontSize, space } from "#shared/tokens.stylex";

import { iconButton } from "./icon-button.ts";
import { icon } from "./icon.ts";
import { popover } from "./popover.ts";
import { press } from "./press.ts";
import { states } from "./states.ts";
import { sx } from "./sx.ts";
import { type Tip, type TipTrigger, tipped } from "./tooltip.ts";

export interface ActionMenuItem {
  readonly value: string;
  readonly label: string;
  readonly icon: IconNode;
  readonly tone?: "danger";
}

export interface ActionMenuChoice<M> {
  readonly value: string;
  readonly label: string;
  readonly checked: boolean;
  readonly marker: View.Content<M>;
}

// One labelled set of choices, such as a colour, drawn above the actions.
interface ActionMenuChoices<M> {
  readonly label: string;
  readonly options: ReadonlyArray<ActionMenuChoice<M>>;
}

interface ActionMenuOptions<M> {
  readonly key: string;
  readonly label: string;
  readonly open: boolean;
  readonly triggerRef?: Renderer.Ref<HTMLButtonElement>;
  readonly finalFocus?: boolean;
  readonly choices?: ActionMenuChoices<M>;
  readonly items: ReadonlyArray<ActionMenuItem>;
  readonly tip: Tip<M>;
  readonly onOpen: () => M;
  readonly onClose: () => M;
  readonly onPick: (value: string) => M;
}

type Parts = Component.Headless.Parts<typeof Menu>;

const triggerButton = <M>(
  h: Html.H<M>,
  ref: Renderer.Ref<HTMLButtonElement> | undefined
) => (ref === undefined ? h.button : h.button.ref(ref));

const trigger = <M>(
  h: Html.H<M>,
  menu: Parts,
  tipTrigger: TipTrigger,
  { label, triggerRef }: ActionMenuOptions<M>
) =>
  menu
    .trigger({
      element: tipTrigger(triggerButton(h, triggerRef))
        .attr("type", "button")
        .attr("aria-label", label)
        .class(
          sx(
            iconButton.root,
            states.layer,
            states.iconText,
            press.root,
            menu.open && states.held,
            menu.open && styles.triggerOpen
          )
        ),
    })
    .children(icon(h, Ellipsis, iconButton.icon));

const itemStyles = (highlighted: boolean, danger: boolean) =>
  sx(
    popover.item,
    danger && styles.danger,
    highlighted && popover.highlighted,
    highlighted && danger && styles.highlightedDanger
  );

const menuItem = <M>(h: Html.H<M>, menu: Parts, item: ActionMenuItem) => {
  const highlighted = menu.highlighted === item.value;
  const danger = item.tone === "danger";
  return menu
    .item({
      element: h.div.class(itemStyles(highlighted, danger)),
      value: item.value,
    })
    .children(
      icon(h, item.icon, !highlighted && !danger && styles.muted),
      item.label
    );
};

const choiceItem = <M>(
  h: Html.H<M>,
  menu: Parts,
  choice: ActionMenuChoice<M>
) =>
  menu
    .radioItem({
      element: h.div.class(
        sx(
          popover.item,
          menu.highlighted === choice.value && popover.highlighted
        )
      ),
      value: choice.value,
      closeOnClick: true,
    })
    .children(
      h.span.class(sx(styles.marker)).children(choice.marker),
      h.span.class(sx(styles.choiceLabel)).children(choice.label),
      menu
        .radioItemIndicator({
          element: h.span.class(sx(styles.indicator)),
          value: choice.value,
        })
        ?.children(icon(h, Check, styles.checkIcon))
    );

const choiceGroup = <M>(
  h: Html.H<M>,
  menu: Parts,
  choices: ActionMenuChoices<M>
) => [
  menu
    .group({ element: h.div.class(sx(styles.group)), group: "choices" })
    .children(
      menu
        .groupLabel({
          element: h.div.class(sx(styles.groupLabel)),
          group: "choices",
        })
        .children(choices.label),
      ...choices.options.map((choice) => choiceItem(h, menu, choice))
    ),
  menu.separator(h.div.class(sx(styles.separator))),
];

const popup = <M>(
  h: Html.H<M>,
  menu: Parts,
  { choices, items }: ActionMenuOptions<M>
) =>
  menu
    .positioner(h.div.class(sx(popover.positioner)))
    .children(
      menu
        .popup(
          h.div.class(
            sx(
              popover.popup,
              menu.transitionStatus !== null && popover.away,
              menu.transitionStatus === "ending" && popover.leaving
            )
          )
        )
        .children(
          ...(choices === undefined ? [] : choiceGroup(h, menu, choices)),
          ...items.map((item) => menuItem(h, menu, item))
        )
    );

export const ActionMenu = <M>(h: Html.H<M>, options: ActionMenuOptions<M>) =>
  tipped(h, `${options.key}-tip`, options.tip, (tipTrigger, tip) =>
    menu(h, options, tipTrigger, tip)
  );

const menu = <M>(
  h: Html.H<M>,
  options: ActionMenuOptions<M>,
  tipTrigger: TipTrigger,
  tip: View.Content<M>
) =>
  Menu(h, {
    key: options.key,
    props: {
      open: options.open,
      items: [
        ...(options.choices?.options ?? []).map(
          ({ value, label, checked }) => ({ value, label, checked })
        ),
        ...options.items.map(({ value, label }) => ({ value, label })),
      ],
      side: "bottom",
      align: "end",
      sideOffset: 4,
      finalFocus: options.finalFocus ?? true,
    },
    onEmit: {
      RequestedOpen: () => options.onOpen(),
      RequestedClose: () => options.onClose(),
      Picked: ({ value }) => options.onPick(value),
      Highlighted: () => undefined,
      RequestedQuery: () => undefined,
      Settled: () => undefined,
    },
    view: (parts) =>
      h.span
        .class(sx(styles.root))
        .children(
          trigger(h, parts, tipTrigger, options),
          popup(h, parts, options),
          tip
        ),
  });

const forcedColors = "@media (forced-colors: active)";

const styles = stylex.create({
  root: {
    display: "inline-flex",
  },
  triggerOpen: {
    color: color.text,
  },
  danger: {
    color: color.textDanger,
  },
  highlightedDanger: {
    color: { default: color.textDanger, [forcedColors]: "HighlightText" },
  },
  muted: {
    color: color.textMuted,
  },
  group: {
    display: "flex",
    flexDirection: "column",
    gap: space.xxs,
  },
  groupLabel: {
    paddingInline: space.sm,
    paddingBlock: space.xs,
    color: color.textMuted,
    fontSize: fontSize.sm,
  },
  marker: {
    display: "inline-grid",
    placeItems: "center",
    width: 16,
    flexShrink: 0,
  },
  choiceLabel: {
    flexGrow: 1,
  },
  indicator: {
    display: "inline-grid",
    placeItems: "center",
  },
  checkIcon: {
    width: 16,
    height: 16,
  },
  separator: {
    height: 1,
    marginBlock: space.xs,
    marginInline: `calc(-1 * ${space.xs})`,
    backgroundColor: color.border,
  },
});
