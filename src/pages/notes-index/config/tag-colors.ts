// Mid-tone colours that read on light and dark surfaces alike. The dot is
// decoration beside the tag's name, so none of them carries text.
export const tagColorPresets = [
  { name: "red", value: "#e5484d" },
  { name: "orange", value: "#f76b15" },
  { name: "yellow", value: "#ffc53d" },
  { name: "green", value: "#30a46c" },
  { name: "blue", value: "#0090ff" },
  { name: "purple", value: "#8e4ec6" },
  { name: "pink", value: "#d6409f" },
] as const;

export type TagColorName = (typeof tagColorPresets)[number]["name"];
