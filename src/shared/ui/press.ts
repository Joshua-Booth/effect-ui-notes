import * as stylex from "@stylexjs/stylex";

const reducedMotion = "@media (prefers-reduced-motion: reduce)";

export const press = stylex.create({
  root: {
    transform: {
      default: "none",
      ":active": { default: "scale(0.9)", [reducedMotion]: "none" },
    },
    transitionProperty: "transform",
    transitionDuration: "80ms",
    transitionTimingFunction: "ease-out",
  },
});
