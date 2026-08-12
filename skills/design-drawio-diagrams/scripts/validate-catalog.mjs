#!/usr/bin/env node

import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(import.meta.url);
const defaultSkillRoot = path.resolve(path.dirname(scriptPath), "..");
const defaultCatalogPath = path.join(
  defaultSkillRoot,
  "references",
  "catalog.json",
);
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const colorPattern = /^#[0-9a-f]{6}$/i;
const allowedFamilies = new Set([
  "process",
  "architecture",
  "interaction",
  "data-modeling",
  "ideation",
  "organization",
  "planning",
]);

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function localized(value) {
  return nonEmptyString(value?.en) && nonEmptyString(value?.["zh-CN"]);
}

function add(errors, code, message, context = {}) {
  errors.push({ code, message, ...context });
}

export async function validateCatalogDocument(
  catalog,
  { skillRoot = defaultSkillRoot } = {},
) {
  const errors = [];
  const warnings = [];
  const structures = Array.isArray(catalog?.structures)
    ? catalog.structures
    : [];
  const styles = Array.isArray(catalog?.styles) ? catalog.styles : [];

  if (catalog?.schemaVersion !== 1) {
    add(errors, "unsupported-schema", "schemaVersion must be 1");
  }
  if (structures.length === 0) {
    add(errors, "missing-structures", "structures must be a non-empty array");
  }
  if (styles.length === 0) {
    add(errors, "missing-styles", "styles must be a non-empty array");
  }

  const styleIds = new Set();
  for (const [index, style] of styles.entries()) {
    const context = { styleId: style?.id ?? null, index };
    if (!idPattern.test(style?.id ?? "")) {
      add(errors, "invalid-style-id", "Style ID must be kebab-case", context);
    } else if (styleIds.has(style.id)) {
      add(errors, "duplicate-style-id", `Duplicate style ID: ${style.id}`, context);
    } else {
      styleIds.add(style.id);
    }
    if (!localized(style?.name) || !localized(style?.description)) {
      add(
        errors,
        "missing-style-localization",
        "Style name and description require en and zh-CN values",
        context,
      );
    }
    for (const token of ["fill", "stroke", "text", "accent", "canvas"]) {
      if (!colorPattern.test(style?.tokens?.[token] ?? "")) {
        add(
          errors,
          "invalid-style-token",
          `Style token ${token} must be a six-digit hex color`,
          { ...context, token },
        );
      }
    }
  }

  const structureIds = new Set();
  const normalizedSkillRoot = path.resolve(skillRoot);
  for (const [index, structure] of structures.entries()) {
    const context = { structureId: structure?.id ?? null, index };
    if (!idPattern.test(structure?.id ?? "")) {
      add(
        errors,
        "invalid-structure-id",
        "Structure ID must be kebab-case",
        context,
      );
    } else if (structureIds.has(structure.id)) {
      add(
        errors,
        "duplicate-structure-id",
        `Duplicate structure ID: ${structure.id}`,
        context,
      );
    } else {
      structureIds.add(structure.id);
    }

    if (!allowedFamilies.has(structure?.family)) {
      add(errors, "invalid-family", "Structure family is not supported", context);
    }
    if (!localized(structure?.name) || !localized(structure?.description)) {
      add(
        errors,
        "missing-structure-localization",
        "Structure name and description require en and zh-CN values",
        context,
      );
    }
    if (
      !Array.isArray(structure?.signals?.en) ||
      structure.signals.en.length === 0 ||
      !Array.isArray(structure?.signals?.["zh-CN"]) ||
      structure.signals["zh-CN"].length === 0
    ) {
      add(
        errors,
        "missing-signals",
        "Structure signals require non-empty en and zh-CN arrays",
        context,
      );
    }
    if (!nonEmptyString(structure?.layout)) {
      add(errors, "missing-layout", "Structure layout is required", context);
    }
    if (!Array.isArray(structure?.questionHints) || structure.questionHints.length < 2) {
      add(
        errors,
        "missing-question-hints",
        "Structure requires at least two question hints",
        context,
      );
    }

    const compatible = Array.isArray(structure?.compatibleStyleIds)
      ? structure.compatibleStyleIds
      : [];
    for (const styleId of compatible) {
      if (!styleIds.has(styleId)) {
        add(
          errors,
          "unknown-compatible-style",
          `Unknown compatible style: ${styleId}`,
          { ...context, styleId },
        );
      }
    }
    if (!styleIds.has(structure?.defaultStyleId)) {
      add(
        errors,
        "unknown-default-style",
        `Unknown default style: ${structure?.defaultStyleId}`,
        context,
      );
    } else if (!compatible.includes(structure.defaultStyleId)) {
      add(
        errors,
        "incompatible-default-style",
        "Default style must be listed in compatibleStyleIds",
        context,
      );
    }

    if (typeof structure?.guide !== "string" || !structure.guide.trim()) {
      add(errors, "missing-guide", "Structure guide is required", context);
    } else {
      const guidePath = path.resolve(normalizedSkillRoot, structure.guide);
      const insideRoot =
        guidePath === normalizedSkillRoot ||
        guidePath.startsWith(`${normalizedSkillRoot}${path.sep}`);
      if (!insideRoot) {
        add(
          errors,
          "invalid-guide-path",
          "Guide path must stay inside the skill directory",
          context,
        );
      } else {
        try {
          await access(guidePath);
        } catch {
          add(
            errors,
            "missing-guide",
            `Guide file does not exist: ${structure.guide}`,
            context,
          );
        }
      }
    }
  }

  for (const family of allowedFamilies) {
    if (!structures.some((structure) => structure.family === family)) {
      add(errors, "missing-family", `Missing structure family: ${family}`, {
        family,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      structureCount: structures.length,
      styleCount: styles.length,
    },
  };
}

function printHuman(report, source) {
  const status = report.valid ? "VALID" : "INVALID";
  console.log(
    `${status}: ${source} (${report.stats.structureCount} structures, ${report.stats.styleCount} styles)`,
  );
  for (const issue of report.errors) {
    console.error(`ERROR ${issue.code}: ${issue.message}`);
  }
  for (const issue of report.warnings) {
    console.warn(`WARN ${issue.code}: ${issue.message}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const source = args.find((arg) => !arg.startsWith("--")) ?? defaultCatalogPath;
  let catalog;
  try {
    catalog = JSON.parse(await readFile(source, "utf8"));
  } catch (error) {
    const report = {
      valid: false,
      errors: [{ code: "unreadable-catalog", message: error.message }],
      warnings: [],
      stats: { structureCount: 0, styleCount: 0 },
    };
    if (json) console.log(JSON.stringify(report, null, 2));
    else printHuman(report, source);
    process.exitCode = 1;
    return;
  }

  const skillRoot = path.resolve(path.dirname(source), "..");
  const report = await validateCatalogDocument(catalog, { skillRoot });
  if (json) console.log(JSON.stringify(report, null, 2));
  else printHuman(report, source);
  if (!report.valid) process.exitCode = 1;
}

if (path.resolve(process.argv[1] ?? "") === path.resolve(scriptPath)) {
  await main();
}
