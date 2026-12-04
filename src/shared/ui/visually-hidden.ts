import * as stylex from "@stylexjs/stylex";

export const visuallyHidden = stylex.create({
  root: {
    position: "absolute",
    width: 1,
    height: 1,
    // oxlint-disable-next-line ui/style-tokens -- the standard visually-hidden recipe, not spacing
    margin: -1,
    padding: 0,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
    borderWidth: 0,
  },
});
