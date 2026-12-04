import * as stylex from "@stylexjs/stylex";

type Style = stylex.StyleXStyles | false | null | undefined;

export const sx = (...styles: ReadonlyArray<Style>): string | undefined => {
  const { className, style } = stylex.props(...styles);
  if (style !== undefined) {
    throw new Error(
      "sx() applies class names only, so dynamic StyleX styles would be dropped. Use static styles."
    );
  }
  return className;
};
