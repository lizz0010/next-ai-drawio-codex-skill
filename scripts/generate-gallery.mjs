import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { renderSvg } from "../skills/design-drawio-diagrams/scripts/render-diagram.mjs";

const gallery = [
  ["01-flowchart", "Order flow", "flowchart", "professional-blue", ["Capture order", "Check stock", "Pack order", "Ship order"]],
  ["02-swimlane", "Returns swimlane", "swimlane", "pastel-color", ["Customer request", "Service review", "Warehouse inspect", "Refund"]],
  ["03-architecture", "Commerce architecture", "architecture", "deep-tech", ["Web app", "API gateway", "Order service", "Data store"]],
  ["04-sequence", "Payment sequence", "sequence", "single-color", ["Cart", "Checkout", "Payment", "Receipt"]],
  ["05-erd", "Inventory ERD", "erd", "natural-organic", ["Product", "Stock", "Location", "Movement"]],
  ["06-roadmap", "Launch roadmap", "roadmap", "professional-blue", ["Discovery", "Build", "Pilot", "Launch"]],
];

const output = path.resolve("docs/screenshots");
await mkdir(output, { recursive: true });
for (const [file, title, structure, style, labels] of gallery) {
  const nodes = labels.map((label, index) => ({ id: `node-${index}`, label, x: 80 + index * 190, y: 220, width: 140, height: 64, shape: index === 0 ? "ellipse" : index === labels.length - 1 ? "rounded" : "rect" }));
  const spec = {
    schemaVersion: 1,
    slug: file,
    title,
    description: `Representative ${structure} diagram rendered by the shared v0.3.0 renderer.`,
    structure: { id: structure, name: structure },
    style: { id: style, name: style },
    pages: [{ id: "main", name: "Main", width: 900, height: 480, groups: [], nodes, edges: nodes.slice(0, -1).map((node, index) => ({ id: `edge-${index}`, source: node.id, target: nodes[index + 1].id, label: "next" })) }],
  };
  await writeFile(path.join(output, `${file}.svg`), renderSvg(spec), "utf8");
}
