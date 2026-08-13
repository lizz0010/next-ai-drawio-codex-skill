import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  createDrawioEditUrl,
  decodeDrawioEditUrl,
  renderDiagram,
  renderSvg,
  writeCandidateSet,
  writeDiagramArtifacts,
} from "../skills/design-drawio-diagrams/scripts/render-diagram.mjs";
import { validateDrawio } from "../skills/design-drawio-diagrams/scripts/validate-drawio.mjs";

const baseSpec = {
  schemaVersion: 1,
  slug: "wms-receiving",
  title: "WMS Receiving Flow",
  description: "Inbound goods move from appointment to put-away.",
  structure: { id: "swimlane", name: "Swimlane" },
  style: { id: "professional-blue", name: "Professional blue" },
  pages: [
    {
      id: "main",
      name: "Inbound",
      width: 960,
      height: 560,
      groups: [
        { id: "warehouse", label: "Warehouse", x: 40, y: 100, width: 240, height: 360 },
        { id: "system", label: "WMS", x: 340, y: 100, width: 260, height: 360 },
      ],
      nodes: [
        { id: "appointment", label: "Book appointment", x: 70, y: 160, width: 180, height: 60, groupId: "warehouse" },
        { id: "receive", label: "Receive goods", x: 70, y: 300, width: 180, height: 60, groupId: "warehouse" },
        { id: "inbound", label: "Inbound order", x: 380, y: 160, width: 180, height: 60, groupId: "system" },
        { id: "putaway", label: "Create put-away", x: 380, y: 300, width: 180, height: 60, groupId: "system" },
      ],
      edges: [
        { id: "e1", source: "appointment", target: "inbound", label: "ASN" },
        { id: "e2", source: "inbound", target: "receive", label: "dock task" },
        { id: "e3", source: "receive", target: "putaway", label: "confirmed" },
      ],
    },
  ],
};

test("one diagram specification renders accessible SVG and valid Draw.io XML with the same content", () => {
  const artifacts = renderDiagram(baseSpec);

  assert.match(artifacts.svg, /role="img"/);
  assert.match(artifacts.svg, /aria-labelledby="wms-receiving-title wms-receiving-description"/);
  assert.match(artifacts.svg, /<title id="wms-receiving-title">WMS Receiving Flow<\/title>/);
  assert.match(artifacts.svg, /<desc id="wms-receiving-description">Inbound goods move from appointment to put-away\.<\/desc>/);
  for (const label of ["Book appointment", "Receive goods", "Inbound order", "Create put-away", "ASN", "dock task", "confirmed"]) {
    assert.match(artifacts.svg, new RegExp(label));
    assert.match(artifacts.drawio, new RegExp(label));
  }
  const report = validateDrawio(artifacts.drawio);
  assert.equal(report.valid, true);
  assert.equal(report.stats.vertices, 6);
  assert.equal(report.stats.edges, 3);
});

test("Draw.io edit URL round-trips the generated XML without launching a browser", () => {
  const xml = renderDiagram(baseSpec).drawio;
  const url = createDrawioEditUrl(xml);

  assert.match(url, /^https:\/\/app\.diagrams\.net\/\?[^#]+#create=/);
  assert.equal(decodeDrawioEditUrl(url), xml);
});

test("candidate writer requires exactly three distinct structure and style directions", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "drawio-candidates-"));
  try {
    const candidates = [1, 2, 3].map((index) => ({
      ...baseSpec,
      structure: { id: `structure-${index}`, name: `Structure ${index}` },
      style: { id: `style-${index}`, name: `Style ${index}` },
    }));

    const result = await writeCandidateSet(candidates, root);
    assert.equal(result.length, 3);
    assert.deepEqual((await readdir(path.join(root, "candidates"))).sort(), [
      "01-structure-1.svg",
      "02-structure-2.svg",
      "03-structure-3.svg",
    ]);
    await assert.rejects(() => writeCandidateSet(candidates.slice(0, 2), root), /exactly three/);
    const second = await writeCandidateSet(candidates, root);
    assert.match(path.basename(second[0].file), /01-structure-1-v2\.svg$/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("final artifact writer never overwrites an existing version", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "drawio-artifacts-"));
  try {
    const first = await writeDiagramArtifacts(baseSpec, root);
    const second = await writeDiagramArtifacts(baseSpec, root);

    assert.equal(path.basename(first.svgPath), "wms-receiving.svg");
    assert.equal(path.basename(second.svgPath), "wms-receiving-v2.svg");
    assert.equal((await readFile(first.svgPath, "utf8")), renderSvg(baseSpec));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("WMS golden path produces three previews before the selected final artifacts", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "wms-golden-"));
  try {
    const candidates = ["swimlane", "process", "architecture"].map((structure, index) => ({
      ...baseSpec,
      structure: { id: structure, name: structure },
      style: { id: ["professional-blue", "pastel-color", "deep-tech"][index], name: structure },
    }));
    const previews = await writeCandidateSet(candidates, path.join(root, "diagrams", baseSpec.slug));
    assert.equal(previews.length, 3);
    const final = await writeDiagramArtifacts(candidates[0], path.join(root, "diagrams"));
    assert.equal(validateDrawio(final.drawio).valid, true);
    assert.ok(final.svg.includes("WMS Receiving Flow"));
    assert.ok(final.editUrl?.includes("#create="));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
