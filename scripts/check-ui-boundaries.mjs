import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// These reviewed compositions translate captured tool data into scoped CSS properties.
// Other patterns still obey the same controls, content and presentation boundaries.
const dynamicPresentationPatterns = new Set([
  "components/patterns/audit-controls.tsx",
  "components/patterns/colour-presentation.tsx",
  "components/patterns/text-tool-presentation.tsx",
]);
const nativeControls = new Set([
  "button",
  "input",
  "textarea",
  "select",
  "option",
  "label",
  "details",
  "summary",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "caption",
  "progress",
]);
export function auditProductSource(filename, source) {
  const issues = [];
  const tree = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const report = (node, reason) =>
    issues.push({
      file: filename,
      line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1,
      reason,
    });
  function visit(node) {
    if (ts.isJsxText(node) && /[a-zåäö]/i.test(node.text.trim()))
      report(
        node,
        "Put fixed visible copy in shared content or locale catalogs.",
      );
    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      ts.isStringLiteral(node.expression) &&
      !ts.isJsxAttribute(node.parent) &&
      /[a-zåäö]/i.test(node.expression.text)
    )
      report(
        node,
        "Put fixed visible copy in shared content or locale catalogs.",
      );
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (
        /^(?:Accordion(?:Item|Trigger|Content)?|Collapsible(?:Trigger|Content)?)$/.test(
          node.tagName.getText(tree),
        )
      )
        report(
          node,
          "Use a static ContentSection for information and settings.",
        );
      if (nativeControls.has(node.tagName.getText(tree)))
        report(node, "Use the shared shadcn component or library composition.");
      for (const attribute of node.attributes.properties)
        if (ts.isJsxAttribute(attribute)) {
          if (
            ["aria-label", "title", "placeholder", "alt"].includes(
              attribute.name.text,
            ) &&
            attribute.initializer &&
            ts.isStringLiteral(attribute.initializer) &&
            /[a-zåäö]/i.test(attribute.initializer.text)
          )
            report(
              attribute,
              "Put accessible labels in shared content or locale catalogs.",
            );
          if (
            attribute.name.text === "className" &&
            attribute.initializer &&
            /(?:^|[\s"'`])(?:legibly-button(?:-secondary)?|input|tool-input)(?=$|[\s"'`])/.test(
              attribute.initializer.getText(tree),
            )
          )
            report(
              attribute,
              "Use primitive variants and sizes instead of legacy control classes.",
            );
          if (
            attribute.name.text === "style" &&
            !dynamicPresentationPatterns.has(filename)
          )
            report(
              attribute,
              "Dynamic-data styling belongs in a reviewed components/patterns composition.",
            );
          if (
            attribute.name.text === "unstyled" ||
            (attribute.name.text === "variant" &&
              attribute.initializer &&
              ts.isStringLiteral(attribute.initializer) &&
              attribute.initializer.text === "unstyled")
          )
            report(
              attribute,
              "Unstyled adapters are not part of the component contract.",
            );
        }
    }
    if (
      ts.isConditionalExpression(node) &&
      ts.isStringLiteral(node.whenTrue) &&
      ts.isStringLiteral(node.whenFalse) &&
      /^(?:sv|(?:lang|locale|article\.locale|props\.lang)\s*===\s*['"]sv['"])$/.test(
        node.condition.getText(tree),
      )
    ) {
      const text = [node.whenTrue.text, node.whenFalse.text];
      if (
        text.some(
          (value) =>
            value.trim() &&
            !value.startsWith("/") &&
            !["sv", "en", "se", "eu"].includes(value),
        )
      )
        report(
          node,
          "Put localized interface copy in the shared i18n catalog.",
        );
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return issues;
}
export function checkUiBoundaries(root = process.cwd()) {
  const files = ["app", "components"]
    .flatMap((directory) =>
      fs
        .readdirSync(path.join(root, directory), { recursive: true })
        .filter((name) => typeof name === "string" && name.endsWith(".tsx"))
        .map((name) => `${directory}/${name}`),
    )
    .filter(
      (file) =>
        !file.startsWith("components/ui/") &&
        !file.startsWith("app/exempel/demosida/"),
    );
  const issues = files.flatMap((file) =>
    auditProductSource(file, fs.readFileSync(path.join(root, file), "utf8")),
  );
  return { files: files.length, issues };
}
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  const result = checkUiBoundaries();
  for (const issue of result.issues)
    console.error(`${issue.file}:${issue.line}: ${issue.reason}`);
  console.log(
    `${result.files} product TSX files checked; ${result.issues.length} UI boundary violations.`,
  );
  if (result.issues.length) process.exitCode = 1;
}
