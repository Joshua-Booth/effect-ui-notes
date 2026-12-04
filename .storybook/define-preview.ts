import type { HtmlRenderer } from "@storybook/html";
import type { PreviewAddonEntry } from "storybook/internal/csf";
import type { ProjectAnnotations } from "storybook/internal/types";

import * as html from "@storybook/html/entry-preview";
import { definePreview as defineCorePreview } from "storybook/internal/csf";

export const definePreview = <const Addons extends PreviewAddonEntry[]>(
  input: ProjectAnnotations<HtmlRenderer> & { readonly addons: Addons }
) =>
  defineCorePreview<HtmlRenderer, [typeof html, ...Addons]>({
    ...input,
    addons: [html, ...input.addons],
  });
