import * as stylex from "@stylexjs/stylex";
import axe from "axe-core";

import { moreContrast, page } from "#shared/ui";

export interface Theme {
  readonly scheme: "light" | "dark";
  readonly contrast: "standard" | "more";
}

const themes: ReadonlyArray<Theme> = [
  { scheme: "light", contrast: "standard" },
  { scheme: "dark", contrast: "standard" },
  { scheme: "light", contrast: "more" },
  { scheme: "dark", contrast: "more" },
];

const pageClasses = stylex.props(page.root).className?.split(" ") ?? [];
const moreContrastClasses =
  stylex.props(moreContrast).className?.split(" ") ?? [];

export const applyTheme = ({ scheme, contrast }: Theme) => {
  const root = document.documentElement;
  root.style.colorScheme = scheme;
  root.classList.add(...pageClasses);
  for (const name of moreContrastClasses) {
    root.classList.toggle(name, contrast === "more");
  }
};

const colourRules = ["color-contrast", "link-in-text-block"];

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

const stillTransitions = () => {
  const style = document.createElement("style");
  style.textContent =
    "*, *::before, *::after { transition: none !important; animation: none !important; }";
  document.head.append(style);
  return () => style.remove();
};

const describe = (theme: Theme, violations: ReadonlyArray<axe.Result>) =>
  violations.map(
    (violation) =>
      `${theme.scheme}, ${theme.contrast} contrast: ${violation.id} on ${violation.nodes
        .map((node) => node.target.join(" "))
        .join(", ")}`
  );

export const checkOtherThemes = async (canvas: HTMLElement, current: Theme) => {
  const others = themes.filter(
    (theme) =>
      theme.scheme !== current.scheme || theme.contrast !== current.contrast
  );
  const restore = stillTransitions();
  const problems: Array<string> = [];
  try {
    for (const theme of others) {
      applyTheme(theme);
      await nextFrame();
      const { violations } = await axe.run(canvas, {
        runOnly: { type: "rule", values: colourRules },
      });
      problems.push(...describe(theme, violations));
    }
  } finally {
    applyTheme(current);
    restore();
  }
  if (problems.length > 0) {
    throw new Error(`Colour problems in other themes:\n${problems.join("\n")}`);
  }
};
