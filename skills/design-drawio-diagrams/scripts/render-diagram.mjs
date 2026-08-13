#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { deflateRawSync, inflateRawSync } from "node:zlib";

import { validateDrawio } from "./validate-drawio.mjs";

const palettes = {
  "professional-blue": { canvas: "#f8fbff", ink: "#17324d", line: "#3578c4", fill: "#e8f1ff", group: "#dcecff", accent: "#2166b1" },
  "single-color": { canvas: "#ffffff", ink: "#252525", line: "#444444", fill: "#f0f0f0", group: "#fafafa", accent: "#252525" },
  "pastel-color": { canvas: "#fffdf9", ink: "#403b45", line: "#b4779b", fill: "#f8e9f1", group: "#fff1dc", accent: "#c96f91" },
  "deep-tech": { canvas: "#0d1b2a", ink: "#eff7ff", line: "#54c6eb", fill: "#183b56", group: "#112c42", accent: "#54c6eb" },
  "natural-organic": { canvas: "#f8fbf4", ink: "#263b2c", line: "#5b8c5a", fill: "#e5f0dd", group: "#eef5e8", accent: "#477848" },
};

const shapeStyles = {
  rect: "rounded=1;whiteSpace=wrap;html=1;",
  rounded: "rounded=1;whiteSpace=wrap;html=1;",
  ellipse: "shape=ellipse;whiteSpace=wrap;html=1;",
  diamond: "rhombus;whiteSpace=wrap;html=1;",
  database: "shape=cylinder;whiteSpace=wrap;html=1;",
};

function xmlEscape(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function svgEscape(value = "") {
  return xmlEscape(value);
}

function safeId(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "diagram";
}

function paletteFor(spec) {
  return palettes[spec.style?.id] ?? palettes["professional-blue"];
}

function validateSpec(spec) {
  if (!spec || spec.schemaVersion !== 1) throw new Error("diagram specification must use schemaVersion 1");
  if (!spec.slug || !spec.title || !Array.isArray(spec.pages) || spec.pages.length === 0) throw new Error("diagram specification needs slug, title, and at least one page");
  for (const page of spec.pages) {
    if (!page.id || !Number.isFinite(page.width) || !Number.isFinite(page.height)) throw new Error(`page ${page.id ?? "?"} needs numeric width and height`);
    for (const collection of [page.groups, page.nodes, page.edges]) if (collection && !Array.isArray(collection)) throw new Error(`page ${page.id} has an invalid collection`);
    const nodeIds = new Set((page.nodes ?? []).map((node) => node.id));
    for (const edge of page.edges ?? []) if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) throw new Error(`edge ${edge.id} references an unknown node`);
  }
  return spec;
}

function pageFor(spec, pageIndex = 0) {
  validateSpec(spec);
  const page = spec.pages[pageIndex];
  if (!page) throw new Error(`page index ${pageIndex} is out of range`);
  return page;
}

function center(node) {
  return { x: node.x + node.width / 2, y: node.y + node.height / 2 };
}

function edgePath(source, target) {
  const start = center(source);
  const end = center(target);
  const middle = Math.round((start.x + end.x) / 2);
  return `M ${start.x} ${start.y} H ${middle} V ${end.y} H ${end.x}`;
}

function renderSvg(spec, { pageIndex = 0 } = {}) {
  const page = pageFor(spec, pageIndex);
  const palette = paletteFor(spec);
  const id = safeId(spec.slug);
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const nodes = new Map((page.nodes ?? []).map((node) => [node.id, node]));
  const groups = (page.groups ?? []).map((group) => `<g data-group="${svgEscape(group.id)}"><rect x="${group.x}" y="${group.y}" width="${group.width}" height="${group.height}" rx="12" fill="${palette.group}" stroke="${palette.line}" stroke-width="1.5"/><text x="${group.x + 16}" y="${group.y + 26}" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="${palette.ink}">${svgEscape(group.label)}</text></g>`).join("");
  const edges = (page.edges ?? []).map((edge) => {
    const source = nodes.get(edge.source);
    const target = nodes.get(edge.target);
    const pathData = edge.points?.length ? `M ${edge.points.map(({ x, y }) => `${x} ${y}`).join(" L ")}` : edgePath(source, target);
    const label = edge.label ? `<text x="${Math.round((source.x + target.x) / 2)}" y="${Math.round((source.y + target.y) / 2) - 8}" font-family="Arial, sans-serif" font-size="12" fill="${palette.ink}">${svgEscape(edge.label)}</text>` : "";
    return `<g data-edge="${svgEscape(edge.id)}"><path d="${pathData}" fill="none" stroke="${palette.line}" stroke-width="2" marker-end="url(#${id}-arrow)"/>${label}</g>`;
  }).join("");
  const renderedNodes = (page.nodes ?? []).map((node) => {
    const shape = node.shape === "ellipse" ? `<ellipse cx="${node.x + node.width / 2}" cy="${node.y + node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}"` : `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="${node.shape === "diamond" ? 0 : 10}"`;
    const transform = node.shape === "diamond" ? ` transform="rotate(45 ${node.x + node.width / 2} ${node.y + node.height / 2})"` : "";
    return `<g data-node="${svgEscape(node.id)}">${shape} fill="${node.fill ?? palette.fill}" stroke="${node.stroke ?? palette.accent}" stroke-width="2"${transform}/><text x="${node.x + node.width / 2}" y="${node.y + node.height / 2 + 5}" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="${palette.ink}">${svgEscape(node.label)}</text></g>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${page.width}" height="${page.height}" viewBox="0 0 ${page.width} ${page.height}" role="img" aria-labelledby="${titleId} ${descriptionId}" style="background:${palette.canvas}"><title id="${titleId}">${svgEscape(spec.title)}</title><desc id="${descriptionId}">${svgEscape(spec.description ?? "")}</desc><defs><marker id="${id}-arrow" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="${palette.line}"/></marker></defs><rect width="100%" height="100%" fill="${palette.canvas}"/><text x="32" y="48" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="${palette.ink}">${svgEscape(spec.title)}</text>${groups}${edges}${renderedNodes}</svg>`;
}

function drawioStyle(node, palette) {
  return `${shapeStyles[node.shape ?? "rect"] ?? shapeStyles.rect}fillColor=${node.fill ?? palette.fill};strokeColor=${node.stroke ?? palette.accent};fontColor=${palette.ink};fontSize=14;`;
}

function renderDrawio(spec) {
  validateSpec(spec);
  const palette = paletteFor(spec);
  const pages = spec.pages.map((page) => {
    const cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];
    for (const group of page.groups ?? []) cells.push(`<mxCell id="group-${xmlEscape(group.id)}" value="${xmlEscape(group.label)}" vertex="1" parent="1" style="swimlane;html=1;fillColor=${palette.group};strokeColor=${palette.line};fontColor=${palette.ink};"><mxGeometry x="${group.x}" y="${group.y}" width="${group.width}" height="${group.height}" as="geometry"/></mxCell>`);
    for (const node of page.nodes ?? []) cells.push(`<mxCell id="node-${xmlEscape(node.id)}" value="${xmlEscape(node.label)}" vertex="1" parent="1" style="${drawioStyle(node, palette)}"><mxGeometry x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" as="geometry"/></mxCell>`);
    for (const edge of page.edges ?? []) cells.push(`<mxCell id="edge-${xmlEscape(edge.id)}" value="${xmlEscape(edge.label ?? "")}" edge="1" parent="1" source="node-${xmlEscape(edge.source)}" target="node-${xmlEscape(edge.target)}" style="edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=${palette.line};fontColor=${palette.ink};endArrow=block;"><mxGeometry relative="1" as="geometry"/></mxCell>`);
    return `<diagram id="${xmlEscape(page.id)}" name="${xmlEscape(page.name ?? page.id)}"><mxGraphModel pageWidth="${page.width}" pageHeight="${page.height}"><root>${cells.join("")}</root></mxGraphModel></diagram>`;
  });
  return `<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="Codex v0.3.0" version="24.7.17">${pages.join("")}</mxfile>`;
}

export function renderDiagram(spec, options = {}) {
  return { svg: renderSvg(spec, options), drawio: renderDrawio(spec) };
}

export { renderSvg, renderDrawio, validateSpec };

export function createDrawioEditUrl(xml, { maxLength = 120000 } = {}) {
  const data = deflateRawSync(encodeURIComponent(xml)).toString("base64");
  const payload = encodeURIComponent(JSON.stringify({ type: "xml", compressed: true, data }));
  const url = `https://app.diagrams.net/?grid=0&pv=0&border=10&edit=_blank#create=${payload}`;
  return url.length > maxLength ? null : url;
}

export function decodeDrawioEditUrl(url) {
  const marker = "#create=";
  const index = url.indexOf(marker);
  if (index < 0) throw new Error("not a diagrams.net create URL");
  const payload = JSON.parse(decodeURIComponent(url.slice(index + marker.length)));
  return decodeURIComponent(inflateRawSync(Buffer.from(payload.data, "base64")).toString("utf8"));
}

async function uniqueBaseName(root, slug) {
  for (let version = 1; ; version += 1) {
    const suffix = version === 1 ? "" : `-v${version}`;
    const base = `${slug}${suffix}`;
    try {
      await Promise.all([readFile(path.join(root, `${base}.svg`)), readFile(path.join(root, `${base}.drawio`))]);
    } catch {
      return base;
    }
  }
}

async function uniqueFilePath(root, stem, extension) {
  for (let version = 1; ; version += 1) {
    const suffix = version === 1 ? "" : `-v${version}`;
    const file = path.join(root, `${stem}${suffix}${extension}`);
    try {
      await readFile(file);
    } catch {
      return file;
    }
  }
}

export async function writeDiagramArtifacts(spec, outputRoot) {
  validateSpec(spec);
  const root = path.join(outputRoot, spec.slug);
  await mkdir(root, { recursive: true });
  const base = await uniqueBaseName(root, spec.slug);
  const artifacts = renderDiagram(spec);
  const report = validateDrawio(artifacts.drawio);
  if (!report.valid) throw new Error(`generated Draw.io XML is invalid: ${report.errors.map(({ code }) => code).join(", ")}`);
  const svgPath = path.join(root, `${base}.svg`);
  const drawioPath = path.join(root, `${base}.drawio`);
  await Promise.all([writeFile(svgPath, artifacts.svg, "utf8"), writeFile(drawioPath, artifacts.drawio, "utf8")]);
  return { ...artifacts, svgPath, drawioPath, editUrl: createDrawioEditUrl(artifacts.drawio), validation: report };
}

export async function writeCandidateSet(specs, outputRoot) {
  if (!Array.isArray(specs) || specs.length !== 3) throw new Error("candidate selection requires exactly three SVG candidates");
  const structureIds = new Set(specs.map((spec) => spec.structure?.id));
  const styleIds = new Set(specs.map((spec) => spec.style?.id));
  if (structureIds.size !== 3 || styleIds.size !== 3) throw new Error("candidate structure and style directions must each be distinct");
  const root = path.join(outputRoot, "candidates");
  await mkdir(root, { recursive: true });
  const result = [];
  for (const [index, spec] of specs.entries()) {
    validateSpec(spec);
    const direction = safeId(spec.structure.id);
    const file = await uniqueFilePath(root, `${String(index + 1).padStart(2, "0")}-${direction}`, ".svg");
    await writeFile(file, renderSvg(spec), "utf8");
    result.push({ ...spec, file });
  }
  return result;
}

async function main() {
  const args = process.argv.slice(2);
  const specPath = args[args.indexOf("--spec") + 1];
  const outputDir = args[args.indexOf("--output-dir") + 1];
  if (!specPath || !outputDir) throw new Error("usage: render-diagram.mjs --spec SPEC.json --output-dir DIR [--svg-only]");
  const spec = JSON.parse(await readFile(specPath, "utf8"));
  if (args.includes("--svg-only")) {
    await mkdir(outputDir, { recursive: true });
    const output = path.join(outputDir, `${spec.slug}.svg`);
    await writeFile(output, renderSvg(spec), "utf8");
    console.log(JSON.stringify({ svgPath: output }));
    return;
  }
  const result = await writeDiagramArtifacts(spec, outputDir);
  console.log(JSON.stringify({ svgPath: result.svgPath, drawioPath: result.drawioPath, editUrl: result.editUrl, validation: result.validation }));
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll("\\", "/")}`) await main();
