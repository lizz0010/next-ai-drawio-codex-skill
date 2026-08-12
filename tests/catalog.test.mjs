import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const catalogPath =
  "skills/design-drawio-diagrams/references/catalog.json";

async function loadCatalog() {
  return JSON.parse(await readFile(catalogPath, "utf8"));
}

function rankStructures(prompt, structures) {
  const text = prompt.toLocaleLowerCase();
  return structures
    .map((structure) => ({
      id: structure.id,
      score: Object.values(structure.signals)
        .flat()
        .reduce(
          (score, signal) =>
            score + (text.includes(signal.toLocaleLowerCase()) ? 1 : 0),
          0,
        ),
    }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

test("catalog provides seven structure families and five visual styles", async () => {
  const catalog = await loadCatalog();
  const families = new Set(catalog.structures.map(({ family }) => family));

  assert.deepEqual([...families].sort(), [
    "architecture",
    "data-modeling",
    "ideation",
    "interaction",
    "organization",
    "planning",
    "process",
  ]);
  assert.ok(catalog.structures.length >= 14);
  assert.deepEqual(
    catalog.styles.map(({ id }) => id).sort(),
    [
      "dark-technical",
      "monochrome-minimal",
      "professional-blue",
      "sketch-whiteboard",
      "soft-pastel",
    ],
  );
});

test("catalog entries are bilingual, compatible, and backed by local guides", async () => {
  const catalog = await loadCatalog();
  const styleIds = new Set(catalog.styles.map(({ id }) => id));

  for (const structure of catalog.structures) {
    assert.match(structure.id, /^[a-z0-9-]+$/);
    assert.ok(structure.name.en);
    assert.ok(structure.name["zh-CN"]);
    assert.ok(structure.description.en);
    assert.ok(structure.description["zh-CN"]);
    assert.ok(structure.signals.en.length >= 3);
    assert.ok(structure.signals["zh-CN"].length >= 3);
    assert.ok(structure.compatibleStyleIds.length >= 2);
    assert.ok(structure.compatibleStyleIds.includes(structure.defaultStyleId));
    assert.ok(structure.compatibleStyleIds.every((id) => styleIds.has(id)));
    assert.ok(structure.questionHints.length >= 2);
    await access(`skills/design-drawio-diagrams/${structure.guide}`);
  }

  for (const style of catalog.styles) {
    assert.ok(style.name.en);
    assert.ok(style.name["zh-CN"]);
    assert.match(style.tokens.fill, /^#[0-9A-F]{6}$/i);
    assert.match(style.tokens.stroke, /^#[0-9A-F]{6}$/i);
    assert.match(style.tokens.text, /^#[0-9A-F]{6}$/i);
  }
});

test("catalog signals rank the technical and business golden scenarios", async () => {
  const catalog = await loadCatalog();
  const architecture = rankStructures(
    "Create an e-commerce system architecture with API, database, queue, and cloud services",
    catalog.structures,
  );
  const onboarding = rankStructures(
    "制作员工入职跨部门泳道图，展示 HR、直属经理、IT 和新员工的责任",
    catalog.structures,
  );

  assert.equal(architecture[0].id, "architecture-system");
  assert.equal(onboarding[0].id, "process-swimlane");
  assert.ok(architecture[0].score >= 2);
  assert.ok(onboarding[0].score >= 2);
});
