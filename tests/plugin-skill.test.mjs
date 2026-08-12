import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

test("plugin manifest exposes the pinned Draw.io MCP and the diagram skill", async () => {
  const plugin = await readJson(".codex-plugin/plugin.json");
  const mcp = await readJson(".mcp.json");

  assert.equal(plugin.name, "drawio-diagram-designer");
  assert.equal(plugin.version, "0.1.0");
  assert.equal(plugin.license, "Apache-2.0");
  assert.equal(plugin.skills, "./skills/");
  assert.equal(plugin.mcpServers, "./.mcp.json");
  assert.equal(plugin.author.name, "lizz0010");
  assert.deepEqual(mcp.mcpServers.drawio, {
    command: "npx",
    args: ["-y", "@next-ai-drawio/mcp-server@0.2.3"],
  });
  assert.doesNotMatch(JSON.stringify(mcp), /@latest/);
});

test("skill metadata supports explicit and implicit invocation", async () => {
  const skill = await readFile(
    "skills/design-drawio-diagrams/SKILL.md",
    "utf8",
  );
  const openai = await readFile(
    "skills/design-drawio-diagrams/agents/openai.yaml",
    "utf8",
  );

  assert.match(skill, /^---\r?\nname: design-drawio-diagrams\r?\n/m);
  assert.match(skill, /create.*edit.*image reference/is);
  assert.match(openai, /display_name: "Draw\.io Diagram Designer"/);
  assert.match(openai, /\$design-drawio-diagrams/);
  assert.match(openai, /allow_implicit_invocation: true/);
});

test("skill encodes the guarded recommendation and generation workflow", async () => {
  const skill = await readFile(
    "skills/design-drawio-diagrams/SKILL.md",
    "utf8",
  );

  assert.match(skill, /recommend 2(?:–|-)3/i);
  assert.match(skill, /one question at a time/i);
  assert.match(skill, /maximum of five/i);
  assert.match(skill, /5(?:–|-)8-line diagram brief/i);
  assert.match(skill, /wait for (?:the )?user(?:'s)? confirmation/i);
  assert.match(skill, /start_session.*create_new_diagram.*export_diagram/is);
  assert.match(skill, /start_session.*load_diagram.*get_diagram.*edit_diagram.*export_diagram/is);
  assert.match(skill, /`list_pages`.*optional|optionally.*`list_pages`/is);
  assert.match(skill, /never use `create_new_diagram` to add a page/i);
  assert.match(skill, /do not overwrite/i);
  assert.match(skill, /at most two repair loops/i);
  assert.match(skill, /preserve manual edits/i);
});

test("skill resolves its validator from the installed skill directory", async () => {
  const skill = await readFile(
    "skills/design-drawio-diagrams/SKILL.md",
    "utf8",
  );

  assert.match(skill, /absolute skill directory.*loaded `SKILL\.md`/is);
  assert.match(
    skill,
    /node "<skill-directory>\/scripts\/validate-drawio\.mjs"/,
  );
  assert.doesNotMatch(
    skill,
    /node skills\/design-drawio-diagrams\/scripts\/validate-drawio\.mjs/,
  );
});

test("skill defaults to Codex-only output and makes Draw.io preview opt-in", async () => {
  const skill = await readFile(
    "skills/design-drawio-diagrams/SKILL.md",
    "utf8",
  );

  assert.match(skill, /Codex-only mode.*default/is);
  assert.match(skill, /generate or edit.*\.drawio.*validate.*locally.*browser/is);
  assert.match(skill, /preview mode.*only.*explicitly.*request/is);
  assert.match(skill, /Codex-only mode \(default\)[\s\S]*Do not call.*start_session/is);
});
