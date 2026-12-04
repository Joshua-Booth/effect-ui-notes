import * as stylex from "@stylexjs/stylex";

const reducedMotion = "@media (prefers-reduced-motion: reduce)";

const shakeOdd = stylex.keyframes({
  "0%": { transform: "none" },
  "20%": { transform: "translateX(-4px)" },
  "40%": { transform: "translateX(4px)" },
  "60%": { transform: "translateX(-3px)" },
  "80%": { transform: "translateX(2px)" },
  "100%": { transform: "none" },
});

const shakeEven = stylex.keyframes({
  "0%": { transform: "translateX(0)" },
  "20%": { transform: "translateX(-4px)" },
  "40%": { transform: "translateX(4px)" },
  "60%": { transform: "translateX(-3px)" },
  "80%": { transform: "translateX(2px)" },
  "100%": { transform: "translateX(0)" },
});

const styles = stylex.create({
  odd: {
    animationName: { default: shakeOdd, [reducedMotion]: "none" },
    animationDuration: "300ms",
    animationTimingFunction: "cubic-bezier(0.36, 0.07, 0.19, 0.97)",
  },
  even: {
    animationName: { default: shakeEven, [reducedMotion]: "none" },
    animationDuration: "300ms",
    animationTimingFunction: "cubic-bezier(0.36, 0.07, 0.19, 0.97)",
  },
});

// Each refusal swaps between two identical animations, because a new
// animation name is what makes the browser play it again.
export const shake = (refusals: number) =>
  refusals > 0 && (refusals % 2 === 0 ? styles.even : styles.odd);
