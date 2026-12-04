import type { Html } from "effect/ui/html";
import type { IconNode } from "lucide";

import * as stylex from "@stylexjs/stylex";

import { sx } from "./sx.ts";

const shapes = [
  "path",
  "circle",
  "ellipse",
  "line",
  "polygon",
  "polyline",
  "rect",
] as const;
type Shape = (typeof shapes)[number];

const isShape = (tag: string): tag is Shape =>
  (shapes as ReadonlyArray<string>).includes(tag);

const shape = <M>(h: Html.H<M>, [tag, attributes]: IconNode[number]) => {
  if (!isShape(tag)) {
    throw new Error(`A Lucide icon uses <${tag}>, which icon() can't draw.`);
  }
  const values = Object.fromEntries(
    Object.entries(attributes).map(([name, value]) => [name, String(value)])
  );
  return h[tag].attrs(values as never);
};

export const icon = <M>(
  h: Html.H<M>,
  node: IconNode,
  ...styles: ReadonlyArray<stylex.StyleXStyles | false>
) =>
  h.svg
    .class(sx(base.icon, ...styles))
    .attrs({
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    })
    .children(...node.map((part) => shape(h, part)));

const base = stylex.create({
  icon: {
    flexShrink: 0,
    width: 16,
    height: 16,
  },
});
