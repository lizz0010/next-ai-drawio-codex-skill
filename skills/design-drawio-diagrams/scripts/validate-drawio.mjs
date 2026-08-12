#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const scriptPath = fileURLToPath(import.meta.url);

function decodeEntities(value = "") {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function attributes(source = "") {
  const result = {};
  const pattern = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (const match of source.matchAll(pattern)) {
    result[match[1]] = decodeEntities(match[2] ?? match[3] ?? "");
  }
  return result;
}

function balancedTag(xml, tag) {
  const opens = [...xml.matchAll(new RegExp(`<${tag}\\b[^>]*>`, "gi"))].filter(
    ([text]) => !text.endsWith("/>"),
  ).length;
  const closes = [...xml.matchAll(new RegExp(`</${tag}>`, "gi"))].length;
  return opens === closes;
}

function decodeDiagramPayload(body) {
  const trimmed = decodeEntities(body.trim());
  if (trimmed.startsWith("<mxGraphModel")) return trimmed;
  const bytes = Buffer.from(trimmed.replace(/\s+/g, ""), "base64");
  const encoded = inflateRawSync(bytes).toString("utf8");
  return decodeURIComponent(encoded);
}

function extractPages(xml, errors) {
  const source = xml.trim();
  if (source.startsWith("<mxGraphModel")) {
    if (!balancedTag(source, "mxGraphModel") || !balancedTag(source, "root")) {
      errors.push({
        code: "malformed-xml",
        message: "Unbalanced direct mxGraphModel elements",
      });
      return [];
    }
    return [{ id: "page-1", name: "Page-1", model: source }];
  }
  if (!source.includes("<mxfile")) {
    errors.push({
      code: "malformed-xml",
      message: "Expected an mxfile or mxGraphModel root",
    });
    return [];
  }
  for (const tag of ["mxfile", "diagram"]) {
    if (!balancedTag(source, tag)) {
      errors.push({
        code: "malformed-xml",
        message: `Unbalanced <${tag}> elements`,
      });
      return [];
    }
  }

  const pages = [];
  const pattern = /<diagram\b([^>]*)>([\s\S]*?)<\/diagram>/gi;
  for (const match of source.matchAll(pattern)) {
    const attrs = attributes(match[1]);
    try {
      const model = decodeDiagramPayload(match[2]);
      if (!balancedTag(model, "mxGraphModel") || !balancedTag(model, "root")) {
        throw new Error("decoded page has unbalanced model elements");
      }
      pages.push({
        id: attrs.id || `page-${pages.length + 1}`,
        name: attrs.name || `Page-${pages.length + 1}`,
        model,
      });
    } catch (error) {
      errors.push({
        code: "unreadable-diagram",
        pageId: attrs.id || `page-${pages.length + 1}`,
        message: `Could not decode diagram page: ${error.message}`,
      });
    }
  }
  if (pages.length === 0 && errors.length === 0) {
    errors.push({
      code: "malformed-xml",
      message: "No diagram pages were found",
    });
  }
  return pages;
}

function parseCells(model) {
  const cells = [];
  const pattern = /<mxCell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/mxCell>)/gi;
  for (const match of model.matchAll(pattern)) {
    const attrs = attributes(match[1]);
    const body = match[2] ?? "";
    const geometryMatch = body.match(/<mxGeometry\b([^>]*?)(?:\/>|>)/i);
    cells.push({
      ...attrs,
      geometry: geometryMatch ? attributes(geometryMatch[1]) : null,
    });
  }
  return cells;
}

function number(value) {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function intersects(a, b) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width <= 0 || height <= 0) return false;
  const overlapArea = width * height;
  const smallerArea = Math.min(a.width * a.height, b.width * b.height);
  return smallerArea > 0 && overlapArea / smallerArea >= 0.2;
}

function inspectPage(page, report) {
  const modelAttrs = attributes(
    page.model.match(/<mxGraphModel\b([^>]*)>/i)?.[1] ?? "",
  );
  const pageWidth = number(modelAttrs.pageWidth) || 850;
  const pageHeight = number(modelAttrs.pageHeight) || 1100;
  const cells = parseCells(page.model);
  const byId = new Map();
  const duplicates = new Set();

  for (const cell of cells) {
    if (!cell.id) {
      report.errors.push({
        code: "missing-cell-id",
        pageId: page.id,
        message: "Every mxCell requires an ID",
      });
      continue;
    }
    if (byId.has(cell.id) && !duplicates.has(cell.id)) {
      duplicates.add(cell.id);
      report.errors.push({
        code: "duplicate-cell-id",
        pageId: page.id,
        cellId: cell.id,
        message: `Duplicate cell ID on page: ${cell.id}`,
      });
    } else if (!byId.has(cell.id)) {
      byId.set(cell.id, cell);
    }
  }

  if (!byId.has("0") || !byId.has("1") || byId.get("1")?.parent !== "0") {
    report.errors.push({
      code: "invalid-page-root",
      pageId: page.id,
      message: "Each page requires root cell 0 and layer cell 1 with parent 0",
    });
  }

  const vertices = [];
  let edgeCount = 0;
  for (const cell of cells) {
    for (const reference of ["parent", "source", "target"]) {
      if (cell[reference] !== undefined && !byId.has(cell[reference])) {
        report.errors.push({
          code: "missing-reference",
          pageId: page.id,
          cellId: cell.id,
          reference,
          targetId: cell[reference],
          message: `${reference} references unknown cell ${cell[reference]}`,
        });
      }
    }

    const isVertex = cell.vertex === "1";
    const isEdge = cell.edge === "1";
    if (isEdge) edgeCount += 1;
    if ((isVertex || isEdge) && !cell.geometry) {
      report.errors.push({
        code: "missing-geometry",
        pageId: page.id,
        cellId: cell.id,
        message: "Vertex and edge cells require mxGeometry",
      });
      continue;
    }
    if (!isVertex || !cell.geometry) continue;

    const geometry = {
      x: number(cell.geometry.x) ?? 0,
      y: number(cell.geometry.y) ?? 0,
      width: number(cell.geometry.width) ?? 0,
      height: number(cell.geometry.height) ?? 0,
    };
    const invalid =
      Object.values(geometry).some(Number.isNaN) ||
      geometry.x < 0 ||
      geometry.y < 0 ||
      geometry.width <= 0 ||
      geometry.height <= 0;
    if (invalid) {
      report.errors.push({
        code: "invalid-geometry",
        pageId: page.id,
        cellId: cell.id,
        message: "Vertex coordinates must be finite and dimensions must be positive",
      });
    }

    if (
      cell.parent === "1" &&
      !Object.values(geometry).some(Number.isNaN) &&
      (geometry.x + geometry.width > pageWidth ||
        geometry.y + geometry.height > pageHeight)
    ) {
      report.warnings.push({
        code: "out-of-canvas",
        pageId: page.id,
        cellId: cell.id,
        message: "Top-level vertex extends beyond the configured page canvas",
      });
    }
    if (!invalid) vertices.push({ ...geometry, id: cell.id, parent: cell.parent });
  }

  for (let left = 0; left < vertices.length; left += 1) {
    for (let right = left + 1; right < vertices.length; right += 1) {
      const a = vertices[left];
      const b = vertices[right];
      if (a.parent === b.parent && intersects(a, b)) {
        report.warnings.push({
          code: "overlapping-vertices",
          pageId: page.id,
          cellIds: [a.id, b.id],
          message: `Vertices ${a.id} and ${b.id} overlap substantially`,
        });
      }
    }
  }

  if (vertices.length > 30 || edgeCount > 40) {
    report.warnings.push({
      code: "dense-page",
      pageId: page.id,
      message: `Dense page contains ${vertices.length} vertices and ${edgeCount} edges`,
    });
  }

  report.stats.cells += cells.length;
  report.stats.vertices += cells.filter(({ vertex }) => vertex === "1").length;
  report.stats.edges += edgeCount;
}

export function validateDrawio(xml) {
  const report = {
    valid: false,
    errors: [],
    warnings: [],
    stats: { pages: 0, cells: 0, vertices: 0, edges: 0 },
  };
  if (typeof xml !== "string" || !xml.trim()) {
    report.errors.push({
      code: "malformed-xml",
      message: "Draw.io content must be a non-empty XML string",
    });
    return report;
  }

  const pages = extractPages(xml, report.errors);
  report.stats.pages = pages.length;
  for (const page of pages) inspectPage(page, report);
  report.valid = report.errors.length === 0;
  return report;
}

function printHuman(report, source) {
  const status = report.valid ? "VALID" : "INVALID";
  console.log(
    `${status}: ${source} (${report.stats.pages} pages, ${report.stats.vertices} vertices, ${report.stats.edges} edges)`,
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
  const source = args.find((arg) => !arg.startsWith("--"));
  if (!source) {
    console.error("Usage: validate-drawio.mjs <file.drawio> [--json]");
    process.exitCode = 2;
    return;
  }

  let report;
  try {
    report = validateDrawio(await readFile(source, "utf8"));
  } catch (error) {
    report = {
      valid: false,
      errors: [{ code: "unreadable-file", message: error.message }],
      warnings: [],
      stats: { pages: 0, cells: 0, vertices: 0, edges: 0 },
    };
  }
  if (json) console.log(JSON.stringify(report, null, 2));
  else printHuman(report, source);
  if (!report.valid) process.exitCode = 1;
}

if (path.resolve(process.argv[1] ?? "") === path.resolve(scriptPath)) {
  await main();
}
