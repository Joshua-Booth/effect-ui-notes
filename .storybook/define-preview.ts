import type { HtmlRenderer } from "@storybook/html";
import type { PreviewAddonEntry } from "storybook/internal/csf";
import type { ProjectAnnotations } from "storybook/internal/types";

import * as html from "@storybook/html/entry-preview";
import { definePreview as defineCorePreview } from "storybook/internal/csf";

// Storybook treats preview.ts as CSF4 only when it imports something named
// definePreview from a path containing "storybook", and then ignores the
// presets' preview annotations. @storybook/html has no definePreview, so this
// one adds the HTML renderer to the addons.
export const definePreview = <const Addons extends PreviewAddonEntry[]>(
  input: ProjectAnnotations<HtmlRenderer> & { readonly addons: Addons }
) =>
  defineCorePreview<HtmlRenderer, [typeof html, ...Addons]>({
    ...input,
    addons: [html, ...input.addons],
  });
