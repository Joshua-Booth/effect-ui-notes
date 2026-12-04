import * as stylex from "@stylexjs/stylex";
import { Layer, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { Case } from "effect/ui/testing";

import { space } from "#shared/tokens.stylex";
import { sx } from "#shared/ui";

import { RemovableTag, TagChip } from "../tag-chip.ts";
import { TagLabel } from "../tag-label.ts";

const Chip = Schema.Struct({
  tag: Schema.String,
  color: Schema.NullOr(Schema.String),
});

const TagChipsMessage = UiSchema.TaggedEnum({
  ClickedRemove: { tag: Schema.String },
});

const TagChips = Html.component({
  name: "TagChips",
  props: Schema.Struct({ chips: Schema.Array(Chip) }),
  model: Schema.Struct({}),
  message: TagChipsMessage,
}).make({
  init: () => ({}),
  update: { ClickedRemove: ($) => $.model },
  view: (h) =>
    h.div.class(sx(styles.rows)).children(
      h.div
        .class(sx(styles.row))
        .children(
          h.props.chips.map(({ tag, color }) => TagChip(h, tag, color))
        ),
      h.div
        .class(sx(styles.row))
        .children(
          h.props.chips.map(({ tag, color }) => TagLabel(h, tag, color))
        ),
      h.div.class(sx(styles.row)).children(
        h.props.chips.map(({ tag, color }) =>
          RemovableTag(h, tag, color, {
            chip: (element) => element,
            remove: (element) =>
              element.on("click", TagChipsMessage.ClickedRemove({ tag })),
          })
        )
      )
    ),
});

export const TagChipsCases = Case.make(TagChips, {
  colours: {
    props: {
      chips: [
        { tag: "plain", color: null },
        { tag: "travel", color: "#2563eb" },
        { tag: "white", color: "#ffffff" },
        { tag: "black", color: "#000000" },
        { tag: "a really long tag name number 01", color: "#ca8a04" },
      ],
    },
    layer: Layer.empty,
  },
});

const styles = stylex.create({
  rows: {
    display: "flex",
    flexDirection: "column",
    gap: space.md,
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    gap: space.sm,
  },
});
