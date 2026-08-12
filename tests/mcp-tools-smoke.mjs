#!/usr/bin/env node

import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const expectedTools = [
  "start_session",
  "create_new_diagram",
  "load_diagram",
  "edit_diagram",
  "get_diagram",
  "export_diagram",
  "list_pages",
  "add_page",
  "rename_page",
  "delete_page",
];

const isWindows = process.platform === "win32";
const command = isWindows ? process.env.ComSpec || "cmd.exe" : "npx";
const commandArgs = isWindows
  ? ["/d", "/s", "/c", "npx --yes @next-ai-drawio/mcp-server@0.2.3"]
  : ["--yes", "@next-ai-drawio/mcp-server@0.2.3"];
const child = spawn(command, commandArgs, {
  windowsHide: true,
  stdio: ["pipe", "pipe", "pipe"],
});

let buffer = "";
let stderr = "";
let finished = false;

function send(message) {
  child.stdin.write(`${JSON.stringify(message)}\n`);
}

function finish(error) {
  if (finished) return;
  finished = true;
  clearTimeout(timer);
  child.stdin.end();
  child.kill();
  if (error) {
    console.error(error.stack || error.message || String(error));
    if (stderr.trim()) console.error(stderr.trim());
    process.exitCode = 1;
  }
}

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
    if (message.id === 1 && message.result) {
      send({ jsonrpc: "2.0", method: "notifications/initialized" });
      send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
    }
    if (message.id === 2) {
      try {
        const actual = message.result.tools.map(({ name }) => name).sort();
        assert.deepEqual(actual, [...expectedTools].sort());
        console.log(`MCP tool discovery passed (${actual.length} tools).`);
        console.log(actual.join("\n"));
        finish();
      } catch (error) {
        finish(error);
      }
    }
  }
});

child.on("error", finish);
child.on("exit", (code) => {
  if (!finished) {
    finish(new Error(`MCP server exited before tool discovery (code ${code})`));
  }
});

const timer = setTimeout(() => {
  finish(new Error("Timed out waiting for MCP tool discovery"));
}, 120_000);

send({
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "next-ai-drawio-smoke", version: "0.1.0" },
  },
});
