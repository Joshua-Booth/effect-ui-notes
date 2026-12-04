import type { ESTree } from "@oxlint/plugins";

export type Node = ESTree.Node;

const keyName = (key: ESTree.PropertyKey): string | undefined => {
  if (key.type === "Identifier") {
    return key.name;
  }
  return key.type === "Literal" ? String(key.value) : undefined;
};

const plain = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? value : undefined;

const templateText = (node: ESTree.TemplateLiteral) =>
  node.expressions.length === 0
    ? (node.quasis[0]?.value.cooked ?? undefined)
    : undefined;

const negative = (node: ESTree.UnaryExpression) => {
  const value = node.operator === "-" ? literalValue(node.argument) : undefined;
  return typeof value === "number" ? -value : undefined;
};

// A string or number written out in full, such as `"auto"`, `2`, `-1` or a
// template with nothing put into it.
export const literalValue = (node: Node): string | number | undefined => {
  switch (node.type) {
    case "Literal":
      return plain(node.value);
    case "TemplateLiteral":
      return templateText(node);
    case "UnaryExpression":
      return negative(node);
    default:
      return undefined;
  }
};

// The `key: value` entries of an object, without its spreads.
export const entries = (node: Node | undefined) =>
  node?.type === "ObjectExpression"
    ? node.properties.flatMap((property) =>
        property.type === "Property"
          ? [[keyName(property.key), property.value] as const]
          : []
      )
    : [];

export const isMember = (node: Node, object: string, property: string) =>
  node.type === "MemberExpression" &&
  node.object.type === "Identifier" &&
  node.object.name === object &&
  node.property.type === "Identifier" &&
  node.property.name === property;

export const methodName = (call: ESTree.CallExpression) =>
  call.callee.type === "MemberExpression" &&
  call.callee.property.type === "Identifier"
    ? call.callee.property.name
    : undefined;

export const ancestors = (node: Node) => {
  const found: Array<Node> = [];
  for (let current = node.parent; current !== null; current = current.parent) {
    found.push(current);
  }
  return found;
};
