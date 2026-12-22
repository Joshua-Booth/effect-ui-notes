import type { Component, Renderer, View } from "effect/ui";
import type { Html } from "effect/ui/html";
import type { IconNode } from "lucide";

import * as stylex from "@stylexjs/stylex";
import { Field, Input } from "effect/ui/kit";

import { icon } from "./icon.ts";
import { shake } from "./shake.ts";
import { sx } from "./sx.ts";
import {
  color,
  control,
  focus,
  fontSize,
  lineHeight,
  radius,
  space,
} from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

interface FieldOptions<M> {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly error: string | null;
  readonly onUpdate: (value: string) => M;
  readonly hint?: string;
  readonly labelHidden?: boolean;
  readonly onKeyDown?: (key: KeyPress) => M | undefined;
}

interface KeyPress {
  readonly key: string;
  readonly ctrl: boolean;
  readonly meta: boolean;
}

const fieldProps = (options: FieldOptions<unknown>) => ({
  invalid: options.error !== null,
  described: options.hint !== undefined,
});

interface TextFieldOptions<M> extends FieldOptions<M> {
  readonly placeholder?: string;
  readonly type?: "search";
  readonly icon?: IconNode;
  readonly action?: View.Content<M>;
  readonly ref?: Renderer.Ref<HTMLInputElement>;
  readonly refusals?: number;
}

const textInput = <M>(
  h: Html.H<M>,
  field: Component.Headless.Parts<typeof Field>,
  options: TextFieldOptions<M>
) => {
  const control = h.input
    .attr("type", options.type)
    .attr("placeholder", options.placeholder)
    .class(
      sx(
        styles.control,
        styles.input,
        options.type === "search" && styles.search,
        options.icon !== undefined && styles.besideIcon,
        options.error !== null && styles.invalid,
        shake(options.refusals ?? 0)
      )
    )
    .on(
      "keydown",
      ({ ctrl, key, meta }) => options.onKeyDown?.({ ctrl, key, meta }),
      { preventDefault: true }
    );
  return Input(h, {
    element: field.control(
      options.ref === undefined ? control : control.ref(options.ref)
    ),
    props: { value: options.value },
    onUpdate: ({ value }) => options.onUpdate(value),
  });
};

const inputWithIcon = <M>(
  h: Html.H<M>,
  field: Component.Headless.Parts<typeof Field>,
  options: TextFieldOptions<M>
) =>
  options.icon === undefined
    ? textInput(h, field, options)
    : h.div
        .class(sx(styles.withIcon))
        .children(
          icon(h, options.icon, styles.icon),
          textInput(h, field, options)
        );

export const TextField = <M>(h: Html.H<M>, options: TextFieldOptions<M>) =>
  Field(h, {
    key: options.key,
    props: fieldProps(options),
    view: (field) => {
      const input = inputWithIcon(h, field, options);

      return field
        .root(h.div.class(sx(styles.root)))
        .children(
          field
            .label(
              h.label.class(
                sx(
                  styles.label,
                  options.labelHidden === true && visuallyHidden.root
                )
              )
            )
            .children(options.label),
          options.action === undefined
            ? input
            : h.div
                .class(sx(styles.withAction))
                .children(input, options.action),
          options.hint !== undefined &&
            field
              .description(h.p.class(sx(styles.hint)))
              .children(options.hint),
          field.error(h.p.class(sx(styles.error)))?.children(options.error)
        );
    },
  });

export const TextAreaField = <M>(h: Html.H<M>, options: FieldOptions<M>) =>
  Field(h, {
    key: options.key,
    props: fieldProps(options),
    view: (field) =>
      field.root(h.div.class(sx(styles.root, styles.grow))).children(
        field.label(h.label.class(sx(styles.label))).children(options.label),
        field.control(
          h.textarea
            .class(sx(styles.control, styles.textarea))
            .value(options.value)
            .on("input", ({ value }) => options.onUpdate(value))
            .on(
              "keydown",
              ({ ctrl, key, meta }) => options.onKeyDown?.({ ctrl, key, meta }),
              {
                preventDefault: true,
              }
            )
        ),
        options.hint !== undefined &&
          field.description(h.p.class(sx(styles.hint))).children(options.hint),
        field.error(h.p.class(sx(styles.error)))?.children(options.error)
      ),
  });

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: space.xs,
  },
  grow: {
    flexGrow: 1,
  },
  withAction: {
    display: "grid",
    gridTemplateColumns: "1fr auto",
    gap: space.sm,
  },
  withIcon: {
    position: "relative",
  },
  icon: {
    position: "absolute",
    top: `calc((${control.height} - 16px) / 2)`,
    insetInlineStart: space.md,
    color: color.textMuted,
    pointerEvents: "none",
  },
  besideIcon: {
    paddingInlineStart: `calc(${space.md} + 16px + ${space.sm})`,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: 500,
    color: color.text,
  },
  control: {
    width: "100%",
    boxSizing: "border-box",
    paddingBlock: space.sm,
    paddingInline: space.md,
    borderRadius: radius.md,
    borderWidth: control.borderWidth,
    borderStyle: "solid",
    borderColor: color.borderControl,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "inherit",
    fontSize: fontSize.base,
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 1,
    "::placeholder": {
      color: color.textMuted,
    },
  },
  input: {
    height: control.height,
  },
  search: {
    borderColor: color.border,
    backgroundColor: color.surfaceSubtle,
  },
  textarea: {
    minHeight: 280,
    resize: "vertical",
    lineHeight: lineHeight.prose,
  },
  invalid: {
    borderColor: color.borderDanger,
  },
  hint: {
    margin: 0,
    fontSize: fontSize.sm,
    color: color.textMuted,
  },
  error: {
    margin: 0,
    fontSize: fontSize.sm,
    color: color.textDanger,
  },
});
