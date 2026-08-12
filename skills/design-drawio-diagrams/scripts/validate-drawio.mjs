#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const scriptPath = fileURLToPath(import.meta.url);

export const DEFAULT_DRAWIO_LIMITS = Object.freeze({
  maxCompressedBytes: 8 * 1024 * 1024,
  maxDecompressedBytes: 32 * 1024 * 1024,
  maxTotalDecompressedBytes: 64 * 1024 * 1024,
});

class DiagramSizeLimitError extends Error {
  constructor(message) {
    super(message);
    this.name = "DiagramSizeLimitError";
  }
}

function validXmlCodePoint(codePoint) {
  return (
    codePoint === 0x9 ||
    codePoint === 0xa ||
    codePoint === 0xd ||
    (codePoint >= 0x20 && codePoint <= 0xd7ff) ||
    (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
    (codePoint >= 0x10000 && codePoint <= 0x10ffff)
  );
}

function decodeEntities(value = "") {
  return value
    .replace(/&#(\d+);/g, (entity, decimal) => {
      const codePoint = Number.parseInt(decimal, 10);
      return validXmlCodePoint(codePoint)
        ? String.fromCodePoint(codePoint)
        : entity;
    })
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (entity, hexadecimal) => {
      const codePoint = Number.parseInt(hexadecimal, 16);
      return validXmlCodePoint(codePoint)
        ? String.fromCodePoint(codePoint)
        : entity;
    })
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function findMarkupEnd(xml, start) {
  let quote = null;
  for (let index = start; index < xml.length; index += 1) {
    const character = xml[index];
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === ">") {
      return index;
    }
  }
  return -1;
}

function validEntityReferences(value) {
  let cursor = 0;
  while (cursor < value.length) {
    const start = value.indexOf("&", cursor);
    if (start === -1) return true;
    const entity = value
      .slice(start)
      .match(/^&(amp|lt|gt|quot|apos|#\d+|#[xX][0-9a-fA-F]+);/);
    if (!entity) return false;
    if (entity[1].startsWith("#")) {
      const numeric = entity[1].slice(1);
      const hexadecimal = /^[xX]/.test(numeric);
      const codePoint = Number.parseInt(
        hexadecimal ? numeric.slice(1) : numeric,
        hexadecimal ? 16 : 10,
      );
      if (!validXmlCodePoint(codePoint)) return false;
    }
    cursor = start + entity[0].length;
  }
  return true;
}

function parseOpeningMarkup(markup) {
  const selfClosing = /\/\s*>$/.test(markup);
  const inner = markup.slice(1, selfClosing ? -2 : -1);
  const nameMatch = inner.match(/^\s*([A-Za-z_][\w:.-]*)/);
  if (!nameMatch) return { valid: false, message: "Invalid XML tag name" };

  const name = nameMatch[1];
  const attrs = {};
  let cursor = nameMatch[0].length;
  while (cursor < inner.length) {
    if (!/\s/.test(inner[cursor])) {
      return { valid: false, message: `Invalid attribute syntax in <${name}>` };
    }
    while (cursor < inner.length && /\s/.test(inner[cursor])) cursor += 1;
    if (cursor >= inner.length) break;

    const attributeMatch = inner
      .slice(cursor)
      .match(/^([A-Za-z_][\w:.-]*)/);
    if (!attributeMatch) {
      return { valid: false, message: `Invalid attribute name in <${name}>` };
    }
    const attributeName = attributeMatch[1];
    cursor += attributeName.length;
    while (cursor < inner.length && /\s/.test(inner[cursor])) cursor += 1;
    if (inner[cursor] !== "=") {
      return {
        valid: false,
        message: `Attribute ${attributeName} in <${name}> requires '='`,
      };
    }
    cursor += 1;
    while (cursor < inner.length && /\s/.test(inner[cursor])) cursor += 1;
    const quote = inner[cursor];
    if (quote !== '"' && quote !== "'") {
      return {
        valid: false,
        message: `Attribute ${attributeName} in <${name}> must be quoted`,
      };
    }
    cursor += 1;
    const end = inner.indexOf(quote, cursor);
    if (end === -1) {
      return { valid: false, message: `Unclosed attribute in <${name}>` };
    }
    const rawValue = inner.slice(cursor, end);
    if (rawValue.includes("<") || !validEntityReferences(rawValue)) {
      return {
        valid: false,
        message: `Invalid value for attribute ${attributeName} in <${name}>`,
      };
    }
    if (Object.hasOwn(attrs, attributeName)) {
      return {
        valid: false,
        message: `Duplicate attribute ${attributeName} in <${name}>`,
      };
    }
    attrs[attributeName] = decodeEntities(rawValue);
    cursor = end + 1;
  }

  return { valid: true, name, attrs, selfClosing };
}

function inspectXmlNesting(xml) {
  const stack = [];
  const tokens = [];
  let rootName = null;
  let rootCount = 0;
  let cursor = 0;

  while (cursor < xml.length) {
    const start = xml.indexOf("<", cursor);
    const textEnd = start === -1 ? xml.length : start;
    const textContent = xml.slice(cursor, textEnd);
    if (!validEntityReferences(textContent)) {
      return { valid: false, message: "Invalid XML entity reference" };
    }
    if (stack.length === 0 && textContent.trim()) {
      return { valid: false, message: "Text is not allowed outside the XML root" };
    }
    if (start === -1) break;

    if (xml.startsWith("<!--", start)) {
      const end = xml.indexOf("-->", start + 4);
      if (end === -1) return { valid: false, message: "Unclosed XML comment" };
      cursor = end + 3;
      continue;
    }
    if (xml.startsWith("<![CDATA[", start)) {
      const end = xml.indexOf("]]>", start + 9);
      if (end === -1) return { valid: false, message: "Unclosed CDATA section" };
      cursor = end + 3;
      continue;
    }
    if (xml.startsWith("<?", start)) {
      const end = xml.indexOf("?>", start + 2);
      if (end === -1) {
        return { valid: false, message: "Unclosed processing instruction" };
      }
      cursor = end + 2;
      continue;
    }
    if (xml.startsWith("<!", start)) {
      return { valid: false, message: "Unsupported XML declaration" };
    }

    const end = findMarkupEnd(xml, start + 1);
    if (end === -1) return { valid: false, message: "Unclosed XML tag" };
    const markup = xml.slice(start, end + 1);
    const closing = markup.match(/^<\/\s*([A-Za-z_][\w:.-]*)\s*>$/);
    if (closing) {
      const expected = stack.pop();
      if (expected?.name !== closing[1]) {
        return {
          valid: false,
          message: `Crossed or unexpected closing tag: ${closing[1]}`,
        };
      }
      expected.closeStart = start;
      expected.closeEnd = end + 1;
    } else {
      const opening = parseOpeningMarkup(markup);
      if (!opening.valid) return opening;
      const parent = stack.at(-1);
      const token = {
        index: tokens.length,
        name: opening.name,
        attrs: opening.attrs,
        parentIndex: parent?.index ?? null,
        openStart: start,
        openEnd: end + 1,
        closeStart: opening.selfClosing ? end + 1 : null,
        closeEnd: opening.selfClosing ? end + 1 : null,
        selfClosing: opening.selfClosing,
      };
      tokens.push(token);
      if (stack.length === 0) {
        rootCount += 1;
        rootName ??= opening.name;
      }
      if (!opening.selfClosing) stack.push(token);
    }
    cursor = end + 1;
  }

  if (stack.length > 0) {
    return { valid: false, message: `Unclosed XML tag: ${stack.at(-1).name}` };
  }
  if (rootCount !== 1) {
    return { valid: false, message: "XML must contain exactly one root element" };
  }
  return { valid: true, rootName, tokens };
}

function decodeDiagramPayload(body, limits) {
  const trimmed = body.trim();
  if (trimmed.startsWith("<mxGraphModel")) {
    const decodedBytes = Buffer.byteLength(trimmed, "utf8");
    if (decodedBytes > limits.maxDecompressedBytes) {
      throw new DiagramSizeLimitError(
        "Diagram page exceeds the configured size limit",
      );
    }
    return { model: trimmed, decodedBytes };
  }
  const payload = decodeEntities(trimmed);
  if (payload.startsWith("<mxGraphModel")) {
    const decodedBytes = Buffer.byteLength(payload, "utf8");
    if (decodedBytes > limits.maxDecompressedBytes) {
      throw new DiagramSizeLimitError(
        "Diagram page exceeds the configured size limit",
      );
    }
    return { model: payload, decodedBytes };
  }
  const normalized = payload.replace(/\s+/g, "");
  const maximumEncodedLength =
    Math.ceil(limits.maxCompressedBytes / 3) * 4 + 4;
  if (normalized.length > maximumEncodedLength) {
    throw new DiagramSizeLimitError(
      "Compressed diagram exceeds the configured size limit",
    );
  }
  const bytes = Buffer.from(normalized, "base64");
  if (bytes.length > limits.maxCompressedBytes) {
    throw new DiagramSizeLimitError(
      "Compressed diagram exceeds the configured size limit",
    );
  }
  let encoded;
  try {
    encoded = inflateRawSync(bytes, {
      maxOutputLength: limits.maxDecompressedBytes,
    }).toString("utf8");
  } catch (error) {
    if (error?.code === "ERR_BUFFER_TOO_LARGE") {
      throw new DiagramSizeLimitError(
        "Decompressed diagram exceeds the configured size limit",
      );
    }
    throw error;
  }
  return {
    model: decodeURIComponent(encoded),
    decodedBytes: Buffer.byteLength(encoded, "utf8"),
  };
}

function extractPages(xml, errors, limits) {
  const source = xml.trim();
  const document = inspectXmlNesting(source);
  if (!document.valid) {
    errors.push({ code: "malformed-xml", message: document.message });
    return [];
  }
  if (document.rootName === "mxGraphModel") {
    const decodedBytes = Buffer.byteLength(source, "utf8");
    if (decodedBytes > limits.maxTotalDecompressedBytes) {
      errors.push({
        code: "unreadable-diagram",
        pageId: "page-1",
        message: "Diagram document exceeds the configured size limit",
      });
      return [];
    }
    return [
      {
        id: "page-1",
        name: "Page-1",
        model: source,
        document,
      },
    ];
  }
  if (document.rootName !== "mxfile") {
    errors.push({
      code: "malformed-xml",
      message: "Expected an mxfile or mxGraphModel root",
    });
    return [];
  }

  const pages = [];
  let totalDecodedBytes = 0;
  const pageIds = new Set();
  const rootToken = document.tokens.find(({ parentIndex }) => parentIndex === null);
  const diagramTokens = document.tokens.filter(
    ({ name, parentIndex }) => name === "diagram" && parentIndex === rootToken.index,
  );
  for (const diagram of diagramTokens) {
    const attrs = diagram.attrs;
    const fallbackId = `page-${pages.length + 1}`;
    const pageId = attrs.id || fallbackId;
    if (pageIds.has(pageId)) {
      errors.push({
        code: "duplicate-page-id",
        pageId,
        message: `Duplicate diagram page ID: ${pageId}`,
      });
    } else {
      pageIds.add(pageId);
    }
    try {
      const body = source.slice(diagram.openEnd, diagram.closeStart);
      const remainingBytes =
        limits.maxTotalDecompressedBytes - totalDecodedBytes;
      if (remainingBytes <= 0) {
        throw new DiagramSizeLimitError(
          "Diagram document exceeds the configured size limit",
        );
      }
      const decodedPayload = decodeDiagramPayload(body, {
        ...limits,
        maxDecompressedBytes: Math.min(
          limits.maxDecompressedBytes,
          remainingBytes,
        ),
      });
      const { model } = decodedPayload;
      totalDecodedBytes += decodedPayload.decodedBytes;
      const decoded = inspectXmlNesting(model);
      if (!decoded.valid || decoded.rootName !== "mxGraphModel") {
        throw new Error(decoded.message ?? "decoded page is not an mxGraphModel");
      }
      pages.push({
        id: pageId,
        name: attrs.name || `Page-${pages.length + 1}`,
        model,
        document: decoded,
      });
    } catch (error) {
      errors.push({
        code: "unreadable-diagram",
        pageId,
        message: `Could not decode diagram page: ${error.message}`,
      });
      if (error instanceof DiagramSizeLimitError) break;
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

function parseCells(document, rootToken) {
  const cells = [];
  const isDescendantOf = (token, ancestorIndex) => {
    let parentIndex = token.parentIndex;
    while (parentIndex !== null) {
      if (parentIndex === ancestorIndex) return true;
      parentIndex = document.tokens[parentIndex]?.parentIndex ?? null;
    }
    return false;
  };

  for (const token of document.tokens) {
    if (token.name !== "mxCell") continue;
    const parent = document.tokens[token.parentIndex];
    const wrapper = ["object", "UserObject"].includes(parent?.name)
      ? parent
      : null;
    const inRoot = parent?.index === rootToken.index;
    const wrappedInRoot = wrapper
      ? document.tokens[wrapper.parentIndex]?.index === rootToken.index
      : false;
    if (!inRoot && !wrappedInRoot) continue;

    const geometry = document.tokens.find(
      ({ name, parentIndex }) =>
        name === "mxGeometry" && parentIndex === token.index,
    );
    cells.push({
      ...(wrapper?.attrs ?? {}),
      ...token.attrs,
      id: token.attrs.id || wrapper?.attrs.id,
      value:
        token.attrs.value ?? wrapper?.attrs.label ?? wrapper?.attrs.value,
      geometry: geometry?.attrs ?? null,
      points: geometry
        ? document.tokens
            .filter(
              (candidate) =>
                candidate.name === "mxPoint" &&
                isDescendantOf(candidate, geometry.index),
            )
            .map(({ attrs }) => attrs)
        : [],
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
  const modelToken = page.document.tokens.find(
    ({ name, parentIndex }) => name === "mxGraphModel" && parentIndex === null,
  );
  const rootTokens = page.document.tokens.filter(
    ({ name, parentIndex }) => name === "root" && parentIndex === modelToken?.index,
  );
  if (rootTokens.length !== 1 || rootTokens[0].selfClosing) {
    report.errors.push({
      code: "invalid-page-root",
      pageId: page.id,
      message: "Each mxGraphModel requires exactly one non-empty root element",
    });
    return;
  }

  const pageWidth = number(modelToken.attrs.pageWidth) || 850;
  const pageHeight = number(modelToken.attrs.pageHeight) || 1100;
  const cells = parseCells(page.document, rootTokens[0]);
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

  if (
    !byId.has("0") ||
    byId.get("0")?.parent !== undefined ||
    !byId.has("1") ||
    byId.get("1")?.parent !== "0"
  ) {
    report.errors.push({
      code: "invalid-page-root",
      pageId: page.id,
      message: "Each page requires root cell 0 and layer cell 1 with parent 0",
    });
  }

  const reportedCycles = new Set();
  for (const cell of byId.values()) {
    const positions = new Map();
    const chain = [];
    let currentId = cell.id;
    while (currentId !== undefined && byId.has(currentId)) {
      if (positions.has(currentId)) {
        const cycle = chain.slice(positions.get(currentId));
        const cycleKey = [...cycle].sort().join("\0");
        if (!reportedCycles.has(cycleKey)) {
          reportedCycles.add(cycleKey);
          report.errors.push({
            code: "cyclic-parent",
            pageId: page.id,
            cellIds: cycle,
            message: `Cyclic parent hierarchy: ${cycle.join(" -> ")}`,
          });
        }
        break;
      }
      positions.set(currentId, chain.length);
      chain.push(currentId);
      currentId = byId.get(currentId)?.parent;
    }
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
    if (isEdge && cell.geometry) {
      const geometryCoordinates = ["x", "y", "width", "height"]
        .filter((key) => cell.geometry[key] !== undefined)
        .map((key) => number(cell.geometry[key]));
      const invalidPoint = cell.points.some(
        (point) =>
          ["x", "y"].some(
            (key) =>
              point[key] !== undefined && Number.isNaN(number(point[key])),
          ),
      );
      if (geometryCoordinates.some(Number.isNaN) || invalidPoint) {
        report.errors.push({
          code: "invalid-edge-geometry",
          pageId: page.id,
          cellId: cell.id,
          message: "Edge geometry and waypoint coordinates must be finite",
        });
      }
    }
    if (!isVertex || !cell.geometry) continue;

    if (cell.geometry.relative === "1") {
      const suppliedCoordinates = ["x", "y", "width", "height"]
        .filter((key) => cell.geometry[key] !== undefined)
        .map((key) => number(cell.geometry[key]));
      if (suppliedCoordinates.some(Number.isNaN)) {
        report.errors.push({
          code: "invalid-geometry",
          pageId: page.id,
          cellId: cell.id,
          message: "Relative geometry coordinates must be finite when supplied",
        });
      }
      continue;
    }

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

export function validateDrawio(xml, { limits = DEFAULT_DRAWIO_LIMITS } = {}) {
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

  const effectiveLimits = {
    maxCompressedBytes:
      Number.isFinite(limits?.maxCompressedBytes) && limits.maxCompressedBytes > 0
        ? limits.maxCompressedBytes
        : DEFAULT_DRAWIO_LIMITS.maxCompressedBytes,
    maxDecompressedBytes:
      Number.isFinite(limits?.maxDecompressedBytes) &&
      limits.maxDecompressedBytes > 0
        ? limits.maxDecompressedBytes
        : DEFAULT_DRAWIO_LIMITS.maxDecompressedBytes,
    maxTotalDecompressedBytes:
      Number.isFinite(limits?.maxTotalDecompressedBytes) &&
      limits.maxTotalDecompressedBytes > 0
        ? limits.maxTotalDecompressedBytes
        : DEFAULT_DRAWIO_LIMITS.maxTotalDecompressedBytes,
  };
  const pages = extractPages(xml, report.errors, effectiveLimits);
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
