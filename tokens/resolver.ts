import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export type Color = {
  readonly colorSpace: "srgb";
  readonly components: readonly [number, number, number];
  readonly alpha?: number;
  readonly hex?: string;
};

type Dimension = {
  readonly value: number;
  readonly unit: "px" | "rem";
};

export type Token =
  | { readonly type: "color"; readonly value: Color; readonly raw: RawToken }
  | {
      readonly type: "dimension";
      readonly value: Dimension;
      readonly raw: RawToken;
    };

type RawToken = {
  readonly $value: unknown;
  readonly $type?: string;
  readonly $description?: string;
  readonly $extensions?: Record<string, unknown>;
};

type Group = { [key: string]: unknown };

type Reference = { readonly $ref: string };

type Resolver = {
  readonly version: string;
  readonly sets?: Record<string, { readonly sources: ReadonlyArray<unknown> }>;
  readonly modifiers?: Record<
    string,
    {
      readonly contexts: Record<string, ReadonlyArray<unknown>>;
      readonly default?: string;
    }
  >;
  readonly resolutionOrder: ReadonlyArray<Reference>;
};

const isObject = (value: unknown): value is Group =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isToken = (value: unknown): value is RawToken =>
  isObject(value) && "$value" in value;

const fail = (message: string): never => {
  throw new Error(`Design tokens: ${message}`);
};

const readJson = (file: string): unknown => {
  const text = readFileSync(file, "utf8");
  try {
    return JSON.parse(text);
  } catch (error) {
    return fail(`${file} isn't valid JSON: ${(error as SyntaxError).message}`);
  }
};

const merge = (target: Group, source: Group) => {
  for (const [key, value] of Object.entries(source)) {
    const current = target[key];
    if (isObject(value) && !isToken(value) && isObject(current)) {
      merge(current, value);
    } else {
      target[key] = isObject(value) ? structuredClone(value) : value;
    }
  }
};

const setSources = (doc: Resolver, name: string) =>
  doc.sets?.[name]?.sources ?? fail(`no set named "${name}" in sets`);

const modifierSources = (
  doc: Resolver,
  name: string,
  input: Readonly<Record<string, string>>
) => {
  const modifier = doc.modifiers?.[name] ?? fail(`no modifier named "${name}"`);
  const context =
    input[name] ??
    modifier.default ??
    fail(`modifier "${name}" has no default, so it needs an input`);
  return (
    modifier.contexts[context] ??
    fail(
      `"${context}" isn't a context of "${name}". Use one of: ${Object.keys(modifier.contexts).join(", ")}`
    )
  );
};

const sourcesFor = (
  doc: Resolver,
  ref: Reference,
  input: Readonly<Record<string, string>>
): ReadonlyArray<unknown> => {
  const [, kind, name] = ref.$ref.match(/^#\/(sets|modifiers)\/(.+)$/) ?? [];
  if (name === undefined) {
    return fail(
      `resolutionOrder only supports "#/sets/..." and "#/modifiers/..." references, not "${ref.$ref}"`
    );
  }
  return kind === "sets"
    ? setSources(doc, name)
    : modifierSources(doc, name, input);
};

type FlatTokens = Map<string, RawToken & { readonly $type?: string }>;

const rejectGroupReference = (key: string, path: ReadonlyArray<string>) => {
  if (key === "$extends" || key === "$ref") {
    fail(
      `${key} in groups isn't supported (at ${path.join(".") || "the top level"})`
    );
  }
};

const withType = (token: RawToken, type: string | undefined) => {
  const tokenType = token.$type ?? type;
  return tokenType === undefined ? token : { ...token, $type: tokenType };
};

const flatten = (
  group: Group,
  path: ReadonlyArray<string>,
  inheritedType: string | undefined,
  out: FlatTokens
) => {
  const type = typeof group.$type === "string" ? group.$type : inheritedType;
  for (const [key, value] of Object.entries(group)) {
    if (key.startsWith("$")) {
      rejectGroupReference(key, path);
    } else if (isToken(value)) {
      out.set([...path, key].join("."), withType(value, type));
    } else if (isObject(value)) {
      flatten(value, [...path, key], type, out);
    } else {
      fail(`${[...path, key].join(".")} is neither a token nor a group`);
    }
  }
};

const referencePattern = /^\{([^{}]+)\}$/;

const isFraction = (n: unknown) => typeof n === "number" && n >= 0 && n <= 1;

const isRgb = (components: unknown) =>
  Array.isArray(components) &&
  components.length === 3 &&
  components.every(isFraction);

const isColor = (value: unknown) =>
  isObject(value) &&
  value.colorSpace === "srgb" &&
  isRgb(value.components) &&
  (value.alpha === undefined || isFraction(value.alpha));

const parseColor = (path: string, value: unknown): Color =>
  isColor(value)
    ? (value as Color)
    : fail(
        `${path} needs an sRGB colour: { "colorSpace": "srgb", "components": [r, g, b] } with each component, and alpha if given, from 0 to 1`
      );

const parseDimension = (path: string, value: unknown): Dimension => {
  if (
    !isObject(value) ||
    typeof value.value !== "number" ||
    (value.unit !== "px" && value.unit !== "rem")
  ) {
    return fail(
      `${path} needs a dimension: { "value": number, "unit": "px" | "rem" }`
    );
  }
  return value as Dimension;
};

const literalToken = (path: string, token: RawToken): Token => {
  switch (token.$type) {
    case "color":
      return {
        type: "color",
        value: parseColor(path, token.$value),
        raw: token,
      };
    case "dimension":
      return {
        type: "dimension",
        value: parseDimension(path, token.$value),
        raw: token,
      };
    case undefined:
      return fail(`${path} has no $type, on itself or a parent group`);
    default:
      return fail(
        `${path} has $type "${token.$type}", which isn't supported yet`
      );
  }
};

const referenceIn = (token: RawToken) =>
  typeof token.$value === "string"
    ? token.$value.match(referencePattern)?.[1]
    : undefined;

const loadSource = (resolverFile: string, source: unknown): Group => {
  const tokens =
    isObject(source) && typeof source.$ref === "string"
      ? readJson(resolve(dirname(resolverFile), source.$ref))
      : source;
  return isObject(tokens)
    ? tokens
    : fail(`a source in ${resolverFile} isn't a token object`);
};

const mergeSources = (
  doc: Resolver,
  resolverFile: string,
  input: Readonly<Record<string, string>>
) => {
  const tree: Group = {};
  const sources = doc.resolutionOrder.flatMap((ref) =>
    sourcesFor(doc, ref, input)
  );
  for (const source of sources) {
    merge(tree, loadSource(resolverFile, source));
  }
  return tree;
};

const resolveAll = (raw: FlatTokens): ReadonlyMap<string, Token> => {
  const resolved = new Map<string, Token>();
  const resolving = new Set<string>();

  const missingTarget = (path: string, reference: string) =>
    fail(
      [...raw.keys()].some((key) => key.startsWith(`${reference}.`))
        ? `${path} refers to {${reference}}, which is a group, not a token`
        : `${path} refers to {${reference}}, which doesn't exist`
    );

  const aliasToken = (path: string, token: RawToken, reference: string) => {
    const target = resolveToken(
      reference,
      raw.get(reference) ?? missingTarget(path, reference)
    );
    if (token.$type !== undefined && token.$type !== target.type) {
      fail(
        `${path} is a ${token.$type} but refers to ${reference}, a ${target.type}`
      );
    }
    return { ...target, raw: token } as Token;
  };

  const resolveToken = (path: string, token: RawToken): Token => {
    const done = resolved.get(path);
    if (done !== undefined) {
      return done;
    }
    if (resolving.has(path)) {
      fail(`circular reference: ${[...resolving, path].join(" → ")}`);
    }
    resolving.add(path);
    const reference = referenceIn(token);
    const result =
      reference === undefined
        ? literalToken(path, token)
        : aliasToken(path, token, reference);
    resolving.delete(path);
    resolved.set(path, result);
    return result;
  };

  for (const [path, token] of raw) {
    resolveToken(path, token);
  }
  return resolved;
};

export const resolveTokens = (
  resolverFile: string,
  input: Readonly<Record<string, string>> = {}
): ReadonlyMap<string, Token> => {
  const doc = readJson(resolverFile) as Resolver;
  if (doc.version !== "2025.10") {
    fail(`${resolverFile} must have "version": "2025.10"`);
  }
  const raw: FlatTokens = new Map();
  flatten(mergeSources(doc, resolverFile, input), [], undefined, raw);
  return resolveAll(raw);
};
