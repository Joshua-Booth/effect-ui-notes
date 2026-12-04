declare module "@storybook/html/entry-preview" {
  import type { HtmlRenderer } from "@storybook/html";
  import type { ProjectAnnotations } from "storybook/internal/types";

  type Annotations = ProjectAnnotations<HtmlRenderer>;

  export const render: Annotations["render"];
  export const renderToCanvas: Annotations["renderToCanvas"];
  export const parameters: Annotations["parameters"];
  export const argTypesEnhancers: Annotations["argTypesEnhancers"];
}
