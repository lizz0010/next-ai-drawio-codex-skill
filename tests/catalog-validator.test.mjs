import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { validateCatalogDocument } from "../skills/design-drawio-diagrams/scripts/validate-catalog.mjs";

const skillRoot = "skills/design-drawio-diagrams";

async function catalog() {
  return JSON.parse(
    await readFile(`${skillRoot}/references/catalog.json`, "utf8"),
  );
}

test("catalog validator accepts the shipped catalog", async () => {
  const report = await validateCatalogDocument(await catalog(), { skillRoot });

  assert.equal(report.valid, true);
  assert.deepEqual(report.errors, []);
  assert.equal(report.stats.structureCount, 16);
  assert.equal(report.stats.styleCount, 5);
});

test("catalog validator rejects duplicate IDs and unknown styles", async () => {
  const input = await catalog();
  input.structures[1].id = input.structures[0].id;
  input.structures[1].compatibleStyleIds.push("missing-style");

  const report = await validateCatalogDocument(input, { skillRoot });
  const codes = report.errors.map(({ code }) => code);

  assert.equal(report.valid, false);
  assert.ok(codes.includes("duplicate-structure-id"));
  assert.ok(codes.includes("unknown-compatible-style"));
});

test("catalog validator rejects a default outside compatibility and missing guide", async () => {
  const input = await catalog();
  input.structures[0].defaultStyleId = "dark-technical";
  input.structures[0].guide = "references/structures/not-there.md";

  const report = await validateCatalogDocument(input, { skillRoot });
  const codes = report.errors.map(({ code }) => code);

  assert.ok(codes.includes("incompatible-default-style"));
  assert.ok(codes.includes("missing-guide"));
});

test("catalog validator reports non-string localization without throwing", async () => {
  const input = await catalog();
  input.styles[0].name.en = 42;
  input.structures[0].description["zh-CN"] = { text: "not a string" };

  const report = await validateCatalogDocument(input, { skillRoot });
  const codes = report.errors.map(({ code }) => code);

  assert.equal(report.valid, false);
  assert.ok(codes.includes("missing-style-localization"));
  assert.ok(codes.includes("missing-structure-localization"));
});

test("catalog validator reports a non-string layout without throwing", async () => {
  const input = await catalog();
  input.structures[0].layout = { direction: "left-to-right" };

  const report = await validateCatalogDocument(input, { skillRoot });

  assert.equal(report.valid, false);
  assert.ok(report.errors.some(({ code }) => code === "missing-layout"));
});
