import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

test("plugin manifest exposes the pinned Draw.io MCP and the diagram skill", async () => {
  const plugin = await readJson(".codex-plugin/plugin.json");
  const mcp = await readJson(".mcp.json");
  const packageJson = await readJson("package.json");

  assert.equal(plugin.name, "drawio-diagram-designer");
  assert.equal(plugin.version, "0.3.0");
  assert.equal(packageJson.version, "0.3.0");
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

  assert.match(skill, /planning phase/i);
  assert.match(skill, /exactly three.*SVG.*candidate/is);
  assert.match(skill, /user.*choose.*1.*2.*3|choose.*candidate.*before.*final/is);
  assert.match(skill, /small.*incremental.*edit.*skip.*candidate/is);
  assert.match(skill, /visual-first.*handoff|inline.*SVG.*first/is);
  assert.match(skill, /local.*\.drawio.*edit.*link/i);
  assert.match(skill, /diagrams\.net.*edit.*URL/i);
  assert.match(skill, /zlib\.deflateRawSync/i);
  assert.match(skill, /never.*launch.*browser|does not launch.*browser/is);
  assert.match(skill, /MCP.*explicit.*live.*session/is);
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

test("skill makes planning mode and the visual-first final handoff explicit", async () => {
  const skill = await readFile(
    "skills/design-drawio-diagrams/SKILL.md",
    "utf8",
  );

  assert.match(skill, /Plan Mode/i);
  assert.match(skill, /switch.*Default mode|Default mode.*render/is);
  assert.match(skill, /SVG.*\.drawio.*online.*URL/is);
});
