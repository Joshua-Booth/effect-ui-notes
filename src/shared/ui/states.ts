import * as stylex from "@stylexjs/stylex";

import { color } from "./tokens.stylex.ts";

const canHover = "@media (hover: hover)";

// Material's state layers: a see-through tint on background-image, so it shows
// over the control's own background-color, whatever that is.
export const states = stylex.create({
  layer: {
    backgroundImage: {
      default: "none",
      ":hover": {
        default: "none",
        [canHover]: `linear-gradient(${color.overlayHover}, ${color.overlayHover})`,
      },
      ":active": `linear-gradient(${color.overlayPressed}, ${color.overlayPressed})`,
    },
  },
  hover: {
    backgroundImage: {
      default: "none",
      ":hover": {
        default: "none",
        [canHover]: `linear-gradient(${color.overlayHover}, ${color.overlayHover})`,
      },
    },
  },
  held: {
    backgroundImage: `linear-gradient(${color.overlayPressed}, ${color.overlayPressed})`,
  },
  iconText: {
    color: {
      default: color.textMuted,
      ":hover": { default: color.textMuted, [canHover]: color.text },
    },
  },
});
