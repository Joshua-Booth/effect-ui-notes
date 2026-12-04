import type { Html } from "effect/ui/html";

import { Trash2 } from "lucide";

import {
  icon,
  iconButton,
  press,
  states,
  sx,
  type Tip,
  withTip,
} from "#shared/ui";

import { t } from "./copy.ts";

interface DeleteNoteButton<M> {
  readonly title: string;
  readonly onClick: M;
  readonly tip: Omit<Tip<M>, "text">;
}

export const deleteNoteButton = <M>(
  h: Html.H<M>,
  { title, onClick, tip }: DeleteNoteButton<M>
) =>
  withTip(h, "delete-tip", { ...tip, text: t("tip") }, (trigger) =>
    trigger(h.button)
      .attr("type", "button")
      .attr("aria-label", t("delete", { title }))
      .class(sx(iconButton.root, states.layer, states.iconText, press.root))
      .on("click", onClick)
      .children(icon(h, Trash2, iconButton.icon))
  );
