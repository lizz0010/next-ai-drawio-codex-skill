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

test("Draw.io validator preserves escaped HTML labels while inspecting cells", () => {
  const xml =
    '<mxfile><diagram id="html-page"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="html" value="&lt;b&gt;Bold&lt;/b&gt;" vertex="1" parent="1"/></root></mxGraphModel></diagram></mxfile>';

  const report = validateDrawio(xml);

  assert.equal(report.valid, false);
  assert.ok(
    report.errors.some(
      ({ code, cellId }) => code === "missing-geometry" && cellId === "html",
    ),
  );
});

test("Draw.io validator accepts object and UserObject wrapper IDs", () => {
  const xml = `<mxGraphModel><root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <object id="wrapped-object" label="Object">
      <mxCell vertex="1" parent="1"><mxGeometry x="10" y="20" width="120" height="60" as="geometry"/></mxCell>
    </object>
    <UserObject id="wrapped-user" label="User">
      <mxCell vertex="1" parent="1"><mxGeometry x="200" y="20" width="120" height="60" as="geometry"/></mxCell>
    </UserObject>
    <mxCell id="edge" edge="1" parent="1" source="wrapped-object" target="wrapped-user"><mxGeometry relative="1" as="geometry"/></mxCell>
  </root></mxGraphModel>`;

  const report = validateDrawio(xml);

  assert.equal(report.valid, true);
  assert.deepEqual(report.errors, []);
  assert.equal(report.stats.vertices, 2);
  assert.equal(report.stats.edges, 1);
});

test("Draw.io validator rejects crossed XML nesting", () => {
  const report = validateDrawio(
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></mxGraphModel></root>',
  );

  assert.equal(report.valid, false);
  assert.ok(report.errors.some(({ code }) => code === "malformed-xml"));
});

test("Draw.io validator accepts relative vertex geometry used by edge labels", () => {
  const xml = `<mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" vertex="1" parent="1"><mxGeometry x="10" y="10" width="80" height="40" as="geometry"/></mxCell>
    <mxCell id="b" vertex="1" parent="1"><mxGeometry x="180" y="10" width="80" height="40" as="geometry"/></mxCell>
    <mxCell id="edge" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>
    <mxCell id="edge-label" value="label" vertex="1" connectable="0" parent="edge"><mxGeometry x="-0.5" relative="1" as="geometry"/></mxCell>
  </root></mxGraphModel>`;

  const report = validateDrawio(xml);

  assert.equal(report.valid, true);
  assert.deepEqual(report.errors, []);
});

test("Draw.io validator requires exactly one root directly under mxGraphModel", () => {
  const invalidModels = [
    '<mxGraphModel><mxCell id="0"/><mxCell id="1" parent="0"/></mxGraphModel>',
    '<mxGraphModel><foo><mxCell id="0"/><mxCell id="1" parent="0"/></foo></mxGraphModel>',
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root><root/></mxGraphModel>',
  ];

  for (const xml of invalidModels) {
    const report = validateDrawio(xml);
    assert.equal(report.valid, false);
    assert.ok(report.errors.some(({ code }) => code === "invalid-page-root"));
  }
});

test("Draw.io validator rejects unquoted attributes and unescaped ampersands", () => {
  const invalidDocuments = [
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" vertex=1 parent="1"><mxGeometry x="1" y="1" width="10" height="10" as="geometry"/></mxCell></root></mxGraphModel>',
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="A & B" vertex="1" parent="1"><mxGeometry x="1" y="1" width="10" height="10" as="geometry"/></mxCell></root></mxGraphModel>',
  ];

  for (const xml of invalidDocuments) {
    const report = validateDrawio(xml);
    assert.equal(report.valid, false);
    assert.ok(report.errors.some(({ code }) => code === "malformed-xml"));
  }
});

test("Draw.io validator accepts greater-than signs inside quoted attributes", () => {
  const xml =
    '<mxfile><diagram id="plan" name="Plan A > Plan B"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="step" value="A > B" vertex="1" parent="1"><mxGeometry x="10" y="10" width="120" height="60" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>';

  const report = validateDrawio(xml);

  assert.equal(report.valid, true);
  assert.equal(report.stats.pages, 1);
  assert.equal(report.stats.vertices, 1);
});

test("Draw.io validator rejects duplicate page IDs", () => {
  const model =
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>';
  const report = validateDrawio(
    `<mxfile><diagram id="same">${model}</diagram><diagram id="same">${model}</diagram></mxfile>`,
  );

  assert.equal(report.valid, false);
  assert.ok(report.errors.some(({ code }) => code === "duplicate-page-id"));
});

test("Draw.io validator bounds compressed page decompression", () => {
  const model = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><!--${"x".repeat(2048)}--></root></mxGraphModel>`;
  const payload = deflateRawSync(encodeURIComponent(model)).toString("base64");
  const report = validateDrawio(
    `<mxfile><diagram id="oversized">${payload}</diagram></mxfile>`,
    { limits: { maxCompressedBytes: 1024, maxDecompressedBytes: 512 } },
  );

  assert.equal(report.valid, false);
  assert.ok(
    report.errors.some(
      ({ code, message }) =>
        code === "unreadable-diagram" && /size limit/i.test(message),
    ),
  );
});

test("Draw.io validator rejects root parents and cyclic parent hierarchies", () => {
  const rootCycle = validateDrawio(
    '<mxGraphModel><root><mxCell id="0" parent="1"/><mxCell id="1" parent="0"/></root></mxGraphModel>',
  );
  assert.equal(rootCycle.valid, false);
  assert.ok(rootCycle.errors.some(({ code }) => code === "invalid-page-root"));

  const nestedCycle = validateDrawio(`<mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" vertex="1" parent="b"><mxGeometry x="1" y="1" width="10" height="10" as="geometry"/></mxCell>
    <mxCell id="b" vertex="1" parent="a"><mxGeometry x="20" y="1" width="10" height="10" as="geometry"/></mxCell>
  </root></mxGraphModel>`);
  assert.equal(nestedCycle.valid, false);
  assert.ok(nestedCycle.errors.some(({ code }) => code === "cyclic-parent"));
});

test("Draw.io validator rejects invalid edge and waypoint coordinates", () => {
  const report = validateDrawio(`<mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" vertex="1" parent="1"><mxGeometry x="1" y="1" width="10" height="10" as="geometry"/></mxCell>
    <mxCell id="b" vertex="1" parent="1"><mxGeometry x="30" y="1" width="10" height="10" as="geometry"/></mxCell>
    <mxCell id="edge" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"><Array as="points"><mxPoint x="NaN" y="20"/></Array></mxGeometry></mxCell>
  </root></mxGraphModel>`);

  assert.equal(report.valid, false);
  assert.ok(report.errors.some(({ code }) => code === "invalid-edge-geometry"));
});

test("Draw.io validator decodes decimal and hexadecimal numeric XML references", () => {
  const numericIds = validateDrawio(
    '<mxGraphModel><root><mxCell id="&#48;"/><mxCell id="&#x31;" parent="&#48;"/></root></mxGraphModel>',
  );
  assert.equal(numericIds.valid, true);

  const numericModel = validateDrawio(
    '<mxfile><diagram id="numeric">&#60;mxGraphModel&#62;&#60;root&#62;&#60;mxCell id=&quot;0&quot;/&#62;&#60;mxCell id=&quot;1&quot; parent=&quot;0&quot;/&#62;&#60;/root&#62;&#60;/mxGraphModel&#62;</diagram></mxfile>',
  );
  assert.equal(numericModel.valid, true);
});

test("Draw.io validator enforces an aggregate decompression budget", () => {
  const model = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><!--${"x".repeat(600)}--></root></mxGraphModel>`;
  const payload = deflateRawSync(encodeURIComponent(model)).toString("base64");
  const report = validateDrawio(
    `<mxfile><diagram id="one">${payload}</diagram><diagram id="two">${payload}</diagram><diagram id="three">${payload}</diagram></mxfile>`,
    {
      limits: {
        maxCompressedBytes: 1024,
        maxDecompressedBytes: 1024,
        maxTotalDecompressedBytes: 1200,
      },
    },
  );

  assert.equal(report.valid, false);
  const sizeErrors = report.errors.filter(
    ({ code, message }) =>
      code === "unreadable-diagram" && /size limit/i.test(message),
  );
  assert.equal(sizeErrors.length, 1);
  assert.equal(sizeErrors[0].pageId, "two");
  assert.equal(report.stats.pages, 1);
});

test("Draw.io validator treats omitted mxPoint axes as zero", () => {
  const report = validateDrawio(`<mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" vertex="1" parent="1"><mxGeometry x="1" y="1" width="10" height="10" as="geometry"/></mxCell>
    <mxCell id="b" vertex="1" parent="1"><mxGeometry x="30" y="1" width="10" height="10" as="geometry"/></mxCell>
    <mxCell id="edge" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"><mxPoint y="-4" as="offset"/></mxGeometry></mxCell>
  </root></mxGraphModel>`);

  assert.equal(report.valid, true);
  assert.deepEqual(report.errors, []);
});
