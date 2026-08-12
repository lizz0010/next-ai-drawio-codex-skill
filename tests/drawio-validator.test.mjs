import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { deflateRawSync } from "node:zlib";

import { validateDrawio } from "../skills/design-drawio-diagrams/scripts/validate-drawio.mjs";

const fixture = (name) => readFile(`tests/fixtures/drawio/${name}`, "utf8");

test("Draw.io validator accepts a valid multi-page document with repeated root IDs", async () => {
  const report = validateDrawio(await fixture("valid-multipage.drawio"));

  assert.equal(report.valid, true);
  assert.deepEqual(report.errors, []);
  assert.equal(report.stats.pages, 2);
  assert.equal(report.stats.vertices, 4);
  assert.equal(report.stats.edges, 2);
});

test("Draw.io validator accepts standard compressed diagram payloads", async () => {
  const model =
    '<mxGraphModel pageWidth="850" pageHeight="1100"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="A" vertex="1" parent="1"><mxGeometry x="10" y="20" width="120" height="60" as="geometry"/></mxCell></root></mxGraphModel>';
  const payload = deflateRawSync(encodeURIComponent(model)).toString("base64");
  const xml = `<mxfile><diagram id="compressed" name="Page-1">${payload}</diagram></mxfile>`;

  const report = validateDrawio(xml);

  assert.equal(report.valid, true);
  assert.equal(report.stats.pages, 1);
  assert.equal(report.stats.vertices, 1);
});

test("Draw.io validator reports duplicate IDs, dangling references, and missing geometry", async () => {
  const report = validateDrawio(await fixture("invalid-structure.drawio"));
  const codes = report.errors.map(({ code }) => code);

  assert.equal(report.valid, false);
  assert.ok(codes.includes("duplicate-cell-id"));
  assert.ok(codes.includes("missing-reference"));
  assert.ok(codes.includes("missing-geometry"));
});

test("Draw.io validator distinguishes invalid coordinates from layout warnings", async () => {
  const report = validateDrawio(await fixture("invalid-layout.drawio"));
  const errors = report.errors.map(({ code }) => code);
  const warnings = report.warnings.map(({ code }) => code);

  assert.ok(errors.includes("invalid-geometry"));
  assert.ok(warnings.includes("out-of-canvas"));
  assert.ok(warnings.includes("overlapping-vertices"));
});

test("Draw.io validator rejects malformed XML without throwing", () => {
  const report = validateDrawio("<mxfile><diagram><mxGraphModel>");

  assert.equal(report.valid, false);
  assert.ok(report.errors.some(({ code }) => code === "malformed-xml"));
});

test("Draw.io validator labels an unbalanced direct graph model as malformed", () => {
  const report = validateDrawio(
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root>',
  );

  assert.equal(report.valid, false);
  assert.ok(report.errors.some(({ code }) => code === "malformed-xml"));
});
