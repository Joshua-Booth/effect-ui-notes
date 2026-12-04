import type { Component } from "effect/ui";
import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";
import { Combobox, Field } from "effect/ui/kit";
import { Plus } from "lucide";

import {
  colorOf,
  RemovableTag,
  type TagColors,
  TagDot,
  tagProblemText,
} from "#entities/tag";

import {
  color,
  control,
  focus,
  fontSize,
  lineHeight,
  radius,
  space,
} from "#shared/tokens.stylex";
import { icon, popover, shake, sx } from "#shared/ui";

import { type NoteEditorModel, pendingTagProblem } from "../model/draft.ts";
import { NoteEditorMessage as Msg } from "../model/messages.ts";
import {
  type TagListNote,
  type TagSuggestion,
  tagListNote,
  tagSuggestions,
} from "../model/tag-suggestions.ts";
import { t } from "./copy.ts";

type H = Html.H<Msg>;
type Box = Component.Headless.Parts<typeof Combobox>;
type FieldParts = Component.Headless.Parts<typeof Field>;

const inputId = "note-tags";

interface Picker {
  readonly model: NoteEditorModel;
  readonly colors: TagColors;
  readonly invalid: boolean;
}

const asItem = ({ tag, isNew }: TagSuggestion) => ({
  value: tag,
  label: isNew ? t("createTag", { tag }) : tag,
});

const asList = (value: string | ReadonlyArray<string> | null) =>
  value === null ? [] : [value].flat();

const noteText = (note: TagListNote | null) =>
  note === "full" ? tagProblemText("tooMany") : t("tagsHint");

const addsTypedTag =
  (box: Box) =>
  ({ key }: { readonly key: string }) =>
    key === "Enter" && box.highlighted === null
      ? Msg.SubmittedTag()
      : undefined;

const chip = (h: H, box: Box, tag: string, colors: TagColors) =>
  RemovableTag(h, tag, colorOf(colors, tag), {
    chip: (element) => box.chip({ element, value: tag }),
    remove: (element) => box.chipRemove({ element, value: tag }),
  });

const tagInput = (h: H, field: FieldParts, box: Box) =>
  box.input(
    field.control(
      h.input
        .attr("placeholder", t("tagPlaceholder"))
        .class(sx(styles.input))
        .on("keydown", addsTypedTag(box), { preventDefault: true })
    )
  );

const tagControl = (h: H, field: FieldParts, box: Box, picker: Picker) => {
  const chips = picker.model.tags.map((tag) =>
    chip(h, box, tag, picker.colors)
  );
  return box
    .inputGroup(
      h.div.class(
        sx(
          styles.group,
          picker.invalid && styles.invalid,
          shake(picker.model.tagRefusals)
        )
      )
    )
    .children(
      box
        .chips(h.div.class(sx(styles.chips)))
        .children(chips, tagInput(h, field, box))
    );
};

const dot = (h: H, tagColor: string | null) =>
  tagColor !== null && TagDot(h, tagColor);

const marker = (h: H, tag: string, colors: TagColors) =>
  h.span
    .class(sx(styles.marker))
    .children(
      Object.hasOwn(colors, tag)
        ? dot(h, colorOf(colors, tag))
        : icon(h, Plus, styles.plus)
    );

const option = (
  h: H,
  box: Box,
  item: Box["items"][number],
  colors: TagColors
) =>
  box
    .item({
      element: h.div.class(
        sx(
          popover.item,
          styles.option,
          box.highlighted === item.value && popover.highlighted
        )
      ),
      value: item.value,
    })
    .children(marker(h, item.value, colors), item.label);

const popupLook = (box: Box) =>
  sx(
    popover.popup,
    styles.popup,
    box.transitionStatus !== null && popover.away,
    box.transitionStatus === "ending" && popover.leaving
  );

const options = (h: H, box: Box, colors: TagColors) =>
  box
    .list(h.div.attr("aria-label", t("tagSuggestions")).class(sx(styles.list)))
    .children(box.items.map((item) => option(h, box, item, colors)));

const listNote = (h: H, box: Box, note: TagListNote | null) =>
  box.empty(h.div.class(sx(styles.empty))).children(noteText(note));

const tagList = (h: H, box: Box, colors: TagColors, note: TagListNote | null) =>
  box
    .positioner(h.div.class(sx(popover.positioner)))
    .children(
      box
        .popup(h.div.class(popupLook(box)))
        .children(listNote(h, box, note), options(h, box, colors))
    );

const comboboxProps = (
  model: NoteEditorModel,
  suggestions: ReadonlyArray<TagSuggestion>,
  note: TagListNote | null
) => ({
  open: model.tagsOpen && (suggestions.length > 0 || note !== null),
  inputValue: model.tagInput,
  items: suggestions.map(asItem),
  value: model.tags,
  multiple: true,
  filter: "none" as const,
  autoHighlight: true,
  openOnInputClick: false,
  anchor: inputId,
  align: "start" as const,
  sideOffset: 6,
  dismissLabel: t("closeTagList"),
  removedLabel: t("tagRemoved"),
});

// Closing the popup asks to empty the text ("input-clear"), and Escape on a
// closed popup asks to drop every tag. The editor keeps both: a typed tag
// stays until it's added or cleared, and tags come off one at a time.
const picker = (h: H, field: FieldParts, state: Picker) => {
  const suggestions = tagSuggestions(
    Object.keys(state.colors),
    state.model.tags,
    state.model.tagInput
  );
  const note = tagListNote(state.model.tags, state.model.tagInput);
  return Combobox(h, {
    key: "tags",
    props: comboboxProps(state.model, suggestions, note),
    onEmit: {
      RequestedOpen: () => Msg.ToggledTagList({ open: true }),
      RequestedClose: () => Msg.ToggledTagList({ open: false }),
      Picked: ({ value, reason }) =>
        reason === "escape-key"
          ? undefined
          : Msg.PickedTags({ tags: asList(value) }),
      RequestedInputValue: ({ inputValue, reason }) =>
        reason === "input-clear"
          ? undefined
          : Msg.UpdatedTagInput({ value: inputValue }),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (box) =>
      h.div.children(
        tagControl(h, field, box, state),
        tagList(h, box, state.colors, note)
      ),
  });
};

const typedProblem = (model: NoteEditorModel) =>
  model.tagInput.trim() === ""
    ? null
    : tagProblemText(pendingTagProblem(model));

export const TagsField = (h: H, model: NoteEditorModel, colors: TagColors) => {
  const problem = typedProblem(model);
  return Field(h, {
    key: "tags",
    props: { invalid: problem !== null, described: false, id: inputId },
    view: (field) =>
      field
        .root(h.div.class(sx(styles.root)))
        .children(
          field.label(h.label.class(sx(styles.label))).children(t("tagsLabel")),
          picker(h, field, { model, colors, invalid: problem !== null }),
          field.error(h.p.class(sx(styles.error)))?.children(problem)
        ),
  });
};

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: space.xs,
    minWidth: 0,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: 500,
    color: color.text,
  },
  group: {
    display: "flex",
    alignItems: "center",
    boxSizing: "border-box",
    minHeight: control.height,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    borderRadius: radius.md,
    borderWidth: control.borderWidth,
    borderStyle: "solid",
    borderColor: color.borderControl,
    backgroundColor: color.surface,
    cursor: "text",
    outline: {
      default: "none",
      ":focus-within": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 1,
  },
  invalid: {
    borderColor: color.borderDanger,
  },
  chips: {
    display: "flex",
    flexGrow: 1,
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.xs,
    minWidth: 0,
  },
  input: {
    flexGrow: 1,
    flexBasis: 96,
    minWidth: 96,
    height: 28,
    paddingBlock: 0,
    paddingInline: space.xs,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: color.text,
    fontFamily: "inherit",
    fontSize: fontSize.base,
    outline: "none",
  },
  popup: {
    width: 256,
    maxWidth: "var(--available-width)",
    maxHeight: "min(248px, var(--available-height))",
    overflowY: "auto",
    boxSizing: "border-box",
  },
  option: {
    height: "auto",
    minHeight: 32,
    // Centres one line in a row as tall as the menu's items.
    paddingBlock: `calc((32px - ${lineHeight.sm}) / 2)`,
    boxSizing: "border-box",
    overflowWrap: "anywhere",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: space.xxs,
  },
  empty: {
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
  plus: {
    width: 14,
    height: 14,
    color: color.textMuted,
  },
  error: {
    margin: 0,
    fontSize: fontSize.sm,
    color: color.textDanger,
  },
});
