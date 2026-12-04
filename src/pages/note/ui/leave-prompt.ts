import type { Unsaved } from "../model/draft.ts";

import * as stylex from "@stylexjs/stylex";
import { Html } from "effect/ui/html";

import { color, focus, fontSize, radius, space } from "#shared/tokens.stylex";
import { button, sx } from "#shared/ui";

import { NoteEditorMessage } from "../model/messages.ts";
import { t } from "./copy.ts";

type H = Html.H<NoteEditorMessage>;

export const LeavePromptRef = Html.ref("NoteEditor.leavePrompt", "div");

const copy = (unsaved: Unsaved) =>
  ({
    changes: { title: t("leaveChanges"), hint: t("leaveChangesHint") },
    tag: { title: t("leaveTag"), hint: t("leaveTagHint") },
  })[unsaved];

const titleId = "leave-prompt-title";
const hintId = "leave-prompt-hint";

export const LeavePrompt = (h: H, unsaved: Unsaved) =>
  h.div
    .ref(LeavePromptRef)
    .attr("role", "group")
    .attr("aria-labelledby", titleId)
    .attr("aria-describedby", hintId)
    .attr("tabindex", "-1")
    .class(sx(styles.panel))
    .children(
      h.p.id(titleId).class(sx(styles.title)).children(copy(unsaved).title),
      h.p.id(hintId).class(sx(styles.text)).children(copy(unsaved).hint),
      h.div
        .class(sx(styles.actions))
        .children(
          button(h, "primary")
            .on("click", NoteEditorMessage.ClickedStay())
            .children(t("stay")),
          button(h, "secondary")
            .on("click", NoteEditorMessage.ClickedLeaveWithoutSaving())
            .children(t("leaveWithoutSaving"))
        )
    );

const styles = stylex.create({
  panel: {
    display: "flex",
    flexDirection: "column",
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.borderWarning,
    backgroundColor: color.surfaceWarning,
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 2,
  },
  title: {
    margin: 0,
    fontWeight: 600,
  },
  text: {
    margin: 0,
    fontSize: fontSize.sm,
    color: color.textMuted,
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: space.sm,
    marginTop: space.xs,
  },
});
