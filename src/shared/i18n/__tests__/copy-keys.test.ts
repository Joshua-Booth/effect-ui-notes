import { describe, expect, it } from "vitest";

const copies = import.meta.glob<{ en: Record<string, string> }>(
  "/src/**/copy.ts",
  { eager: true }
);

const sources = import.meta.glob<string>(
  ["/src/**/*.ts", "!/src/**/__tests__/**", "!/src/**/copy.ts"],
  { eager: true, query: "?raw", import: "default" }
);

const pluralSuffix = /_(zero|one|two|few|many|other)$/;

const codeBeside = (copyPath: string) => {
  const slice = copyPath.replace(/\/(ui|root)\/copy\.ts$/, "/");
  return Object.entries(sources)
    .filter(([file]) => file.startsWith(slice))
    .map(([, code]) => code)
    .join("\n");
};

describe.each(Object.entries(copies))("%s", (path, { en }) => {
  it("uses every string it defines", () => {
    const code = codeBeside(path);
    const unused = Object.keys(en)
      .map((key) => key.replace(pluralSuffix, ""))
      .filter((key) => !new RegExp(String.raw`\bt\(\s*"${key}"`).test(code));
    expect(unused).toEqual([]);
  });
});
