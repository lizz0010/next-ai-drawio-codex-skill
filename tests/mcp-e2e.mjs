#!/usr/bin/env node

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

import { validateDrawio } from "../skills/design-drawio-diagrams/scripts/validate-drawio.mjs";

const packageName = "@next-ai-drawio/mcp-server@0.2.3";
const isWindows = process.platform === "win32";
const command = isWindows ? process.env.ComSpec || "cmd.exe" : "npx";
const commandArgs = isWindows
  ? ["/d", "/s", "/c", `npx --yes ${packageName}`]
  : ["--yes", packageName];
const child = spawn(command, commandArgs, {
  windowsHide: true,
  stdio: ["pipe", "pipe", "pipe"],
});

let nextId = 1;
let buffer = "";
let stderr = "";
const pending = new Map();

child.stderr.on("data", (chunk) => {
  stderr += chunk.toString("utf8");
});

child.stdout.on("data", (chunk) => {
  buffer += chunk.toString("utf8");
  const lines = buffer.split(/\r?\n/);
  buffer = lines.pop() ?? "";
  for (const line of lines) {
    if (!line.trim()) continue;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      continue;
    }
    const entry = pending.get(message.id);
    if (!entry) continue;
    pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
    else entry.resolve(message.result);
  }
});

function request(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Timed out waiting for ${method}`));
    }, 60_000);
    pending.set(id, { resolve, reject, timer });
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  });
}

function notify(method, params = {}) {
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`);
}

function resultText(result) {
  return (result?.content ?? [])
    .filter(({ type }) => type === "text")
    .map(({ text }) => text)
    .join("\n");
}

async function tool(name, args = {}, { allowError = false } = {}) {
  const result = await request("tools/call", { name, arguments: args });
  if (result?.isError && !allowError) {
    throw new Error(`${name} failed: ${resultText(result)}`);
  }
  return result;
}

const architectureXml = `<mxGraphModel pageWidth="1200" pageHeight="600" background="#FFFFFF"><root>
  <mxCell id="0"/><mxCell id="1" parent="0"/>
  <mxCell id="user" value="Customer" style="ellipse;whiteSpace=wrap;html=1;fillColor=#EAF2FF;strokeColor=#2563EB;" vertex="1" parent="1"><mxGeometry x="40" y="160" width="100" height="60" as="geometry"/></mxCell>
  <mxCell id="web" value="Web App" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#EAF2FF;strokeColor=#2563EB;" vertex="1" parent="1"><mxGeometry x="200" y="160" width="120" height="60" as="geometry"/></mxCell>
  <mxCell id="api" value="API Gateway" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#EAF2FF;strokeColor=#2563EB;" vertex="1" parent="1"><mxGeometry x="380" y="160" width="130" height="60" as="geometry"/></mxCell>
  <mxCell id="orders" value="Order Service" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#EAF2FF;strokeColor=#2563EB;" vertex="1" parent="1"><mxGeometry x="570" y="80" width="140" height="60" as="geometry"/></mxCell>
  <mxCell id="queue" value="Order Queue" style="shape=hexagon;whiteSpace=wrap;html=1;fillColor=#D1FAE5;strokeColor=#0F766E;" vertex="1" parent="1"><mxGeometry x="570" y="240" width="140" height="70" as="geometry"/></mxCell>
  <mxCell id="worker" value="Fulfilment Worker" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#EAF2FF;strokeColor=#2563EB;" vertex="1" parent="1"><mxGeometry x="770" y="240" width="150" height="70" as="geometry"/></mxCell>
  <mxCell id="database" value="Orders DB" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;fillColor=#EAF2FF;strokeColor=#2563EB;" vertex="1" parent="1"><mxGeometry x="790" y="70" width="120" height="80" as="geometry"/></mxCell>
  <mxCell id="object" value="Object Storage" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;fillColor=#EAF2FF;strokeColor=#2563EB;" vertex="1" parent="1"><mxGeometry x="980" y="240" width="130" height="80" as="geometry"/></mxCell>
  <mxCell id="e1" value="HTTPS" edge="1" parent="1" source="user" target="web"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e2" value="API" edge="1" parent="1" source="web" target="api"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e3" value="route" edge="1" parent="1" source="api" target="orders"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e4" value="write" edge="1" parent="1" source="orders" target="database"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e5" value="publish" edge="1" parent="1" source="orders" target="queue"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e6" value="consume" edge="1" parent="1" source="queue" target="worker"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e7" value="store documents" edge="1" parent="1" source="worker" target="object"><mxGeometry relative="1" as="geometry"/></mxCell>
</root></mxGraphModel>`;

const swimlaneXml = `<mxGraphModel pageWidth="1100" pageHeight="720" background="#FFFFFF"><root>
  <mxCell id="0"/><mxCell id="1" parent="0"/>
  <mxCell id="hr" value="HR" style="swimlane;horizontal=0;startSize=80;fillColor=#EAF2FF;strokeColor=#2563EB;" vertex="1" parent="1"><mxGeometry x="40" y="40" width="980" height="140" as="geometry"/></mxCell>
  <mxCell id="manager" value="Manager" style="swimlane;horizontal=0;startSize=80;fillColor=#F3E8FF;strokeColor=#8B5CF6;" vertex="1" parent="1"><mxGeometry x="40" y="180" width="980" height="140" as="geometry"/></mxCell>
  <mxCell id="it" value="IT" style="swimlane;horizontal=0;startSize=80;fillColor=#D1FAE5;strokeColor=#0F766E;" vertex="1" parent="1"><mxGeometry x="40" y="320" width="980" height="140" as="geometry"/></mxCell>
  <mxCell id="employee" value="New employee" style="swimlane;horizontal=0;startSize=80;fillColor=#FFF7D6;strokeColor=#F59E0B;" vertex="1" parent="1"><mxGeometry x="40" y="460" width="980" height="140" as="geometry"/></mxCell>
  <mxCell id="offer" value="Confirm start date" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="hr"><mxGeometry x="110" y="40" width="150" height="60" as="geometry"/></mxCell>
  <mxCell id="plan" value="Prepare 30-day plan" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="manager"><mxGeometry x="310" y="40" width="160" height="60" as="geometry"/></mxCell>
  <mxCell id="account" value="Create accounts" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="it"><mxGeometry x="510" y="40" width="150" height="60" as="geometry"/></mxCell>
  <mxCell id="orientation" value="Attend orientation" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="employee"><mxGeometry x="700" y="40" width="150" height="60" as="geometry"/></mxCell>
  <mxCell id="checkin" value="Week-one check-in" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="manager"><mxGeometry x="790" y="40" width="150" height="60" as="geometry"/></mxCell>
  <mxCell id="s1" edge="1" parent="1" source="offer" target="plan"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="s2" edge="1" parent="1" source="plan" target="account"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="s3" edge="1" parent="1" source="account" target="orientation"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="s4" edge="1" parent="1" source="orientation" target="checkin"><mxGeometry relative="1" as="geometry"/></mxCell>
</root></mxGraphModel>`;

async function validateOutput(file) {
  const content = await readFile(file, "utf8");
  const report = validateDrawio(content);
  assert.equal(report.valid, true, JSON.stringify(report.errors));
  return content;
}

async function main() {
  const output = path.resolve("diagrams");
  await mkdir(output, { recursive: true });
  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "next-ai-drawio-e2e", version: "0.1.0" },
  });
  notify("notifications/initialized");

  const session = await tool("start_session");
  console.log(resultText(session));

  const architecturePath = path.join(output, "e2e-commerce-architecture.drawio");
  const architecturePng = path.join(output, "e2e-commerce-architecture.png");
  await tool("create_new_diagram", { xml: architectureXml });
  await tool("export_diagram", { path: architecturePath, format: "drawio" });
  await tool("export_diagram", { path: architecturePng, format: "png" });
  await validateOutput(architecturePath);
  console.log(`PASS architecture: ${architecturePath}`);

  const swimlanePath = path.join(output, "e2e-employee-onboarding-swimlane.drawio");
  const swimlanePng = path.join(
    output,
    "e2e-employee-onboarding-swimlane.png",
  );
  await tool("create_new_diagram", { xml: swimlaneXml });
  await tool("export_diagram", { path: swimlanePath, format: "drawio" });
  await tool("export_diagram", { path: swimlanePng, format: "png" });
  await validateOutput(swimlanePath);
  console.log(`PASS swimlane: ${swimlanePath}`);

  const existingPath = path.resolve(
    "tests/fixtures/drawio/manual-existing.drawio",
  );
  const editedPath = path.join(output, "e2e-existing-incremental-edit.drawio");
  await tool("load_diagram", { path: existingPath });
  const gated = await tool(
    "edit_diagram",
    {
      operations: [
        {
          operation: "add",
          cell_id: "must-not-apply",
          new_xml:
            '<mxCell id="must-not-apply" value="Unsafe" vertex="1" parent="1"><mxGeometry x="400" y="20" width="100" height="40" as="geometry"/></mxCell>',
        },
      ],
    },
    { allowError: true },
  );
  assert.equal(gated.isError, true);
  assert.match(resultText(gated), /get_diagram first/i);

  await tool("get_diagram");
  await tool("edit_diagram", {
    operations: [
      {
        operation: "add",
        cell_id: "queue-added",
        new_xml:
          '<mxCell id="queue-added" value="Order Queue" style="shape=hexagon;fillColor=#D1FAE5;strokeColor=#0F766E;" vertex="1" parent="1"><mxGeometry x="430" y="140" width="150" height="70" as="geometry"/></mxCell>',
      },
      {
        operation: "add",
        cell_id: "queue-edge",
        new_xml:
          '<mxCell id="queue-edge" value="publish" edge="1" parent="1" source="service" target="queue-added"><mxGeometry relative="1" as="geometry"/></mxCell>',
      },
    ],
  });
  await tool("export_diagram", { path: editedPath, format: "drawio" });
  const edited = await validateOutput(editedPath);
  assert.match(edited, /Manual adjustment — keep me/);
  assert.match(edited, /id="queue-added"/);
  assert.doesNotMatch(edited, /must-not-apply/);
  console.log(`PASS incremental edit: ${editedPath}`);
}

try {
  await main();
} catch (error) {
  console.error(error.stack || error.message || String(error));
  if (stderr.trim()) console.error(stderr.trim());
  process.exitCode = 1;
} finally {
  for (const entry of pending.values()) clearTimeout(entry.timer);
  child.stdin.end();
  child.kill();
}
