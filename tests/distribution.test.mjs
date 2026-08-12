import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const text = (file) => readFile(file, "utf8");
const json = async (file) => JSON.parse(await text(file));

test("repo marketplace exposes the root plugin with explicit policy", async () => {
  const marketplace = await json(".agents/plugins/marketplace.json");
  const [entry] = marketplace.plugins;

  assert.equal(marketplace.name, "next-ai-drawio");
  assert.equal(entry.name, "drawio-diagram-designer");
  assert.deepEqual(entry.source, { source: "local", path: "./" });
  assert.deepEqual(entry.policy, {
    installation: "AVAILABLE",
    authentication: "ON_INSTALL",
  });
  assert.equal(entry.category, "Productivity");
});

test("English and Chinese READMEs contain install, use, validation, and limitations", async () => {
  const [english, chinese] = await Promise.all([
    text("README.md"),
    text("README.zh-CN.md"),
  ]);

  for (const readme of [english, chinese]) {
    assert.match(
      readme,
      /codex plugin marketplace add lizz0010\/next-ai-drawio-codex-skill --ref v0\.1\.0/,
    );
    assert.match(readme, /Node\.js 18/i);
    assert.match(readme, /@next-ai-drawio\/mcp-server@0\.2\.3/);
    assert.match(readme, /Codex-only|Codex direct|Codex-only 模式/i);
    assert.match(readme, /preview.*explicit|preview.*request|明确.*预览|预览.*明确/i);
    assert.match(readme, /npm test/);
    assert.match(readme, /validate-drawio\.mjs/);
    assert.match(readme, /restart|重启/i);
    assert.match(readme, /unofficial|非官方/i);
  }
  assert.doesNotMatch(english, /under development/i);
  assert.doesNotMatch(chinese, /开发中/);
});

test("README and changelog expose version-by-version release notes", async () => {
  const [english, chinese, changelog] = await Promise.all([
    text("README.md"),
    text("README.zh-CN.md"),
    text("CHANGELOG.md"),
  ]);

  assert.match(english, /Version history/i);
  assert.match(chinese, /版本更新记录/);
  assert.match(changelog, /\[Unreleased\]/i);
  assert.match(changelog, /v0\.1\.0/);
  assert.match(changelog, /Codex-only|Codex direct/i);
});

test("repository includes contribution, security, CI, and release metadata", async () => {
  const [contributing, security, workflow, packageJson] = await Promise.all([
    text("CONTRIBUTING.md"),
    text("SECURITY.md"),
    text(".github/workflows/ci.yml"),
    json("package.json"),
  ]);

  assert.match(contributing, /npm run check/);
  assert.match(contributing, /template|catalog/i);
  assert.match(security, /private|privately/i);
  assert.match(workflow, /npm run check/);
  assert.equal(packageJson.version, "0.1.0");
  assert.equal(packageJson.engines.node, ">=18");
});

test("cloud symbol references contain concrete built-in shape mappings and fallbacks", async () => {
  const providers = ["aws", "azure", "gcp", "kubernetes"];

  for (const provider of providers) {
    const reference = await text(
      `skills/design-drawio-diagrams/references/symbols/${provider}.md`,
    );
    const mappings = reference.match(/shape=mxgraph\.[a-z0-9_.]+/gi) ?? [];

    assert.ok(
      mappings.length >= 5,
      `${provider} should document at least five concrete shape mappings`,
    );
    assert.match(reference, /generic.*(?:shape|node)|(?:shape|node).*generic/is);
  }
});

async function filesUnder(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if ([".git", "node_modules", "coverage"].includes(entry.name)) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...(await filesUnder(fullPath)));
    else result.push(fullPath);
  }
  return result;
}

test("repository contains no obvious committed credentials or placeholders", async () => {
  const patterns = [
    ["ghp", "_"].join(""),
    ["github", "_pat_"].join(""),
    ["sk", "-proj-"].join(""),
    ["AKIA", "IOSFODNN7EXAMPLE"].join(""),
    ["[", "TODO:"].join(""),
  ];
  const offenders = [];

  for (const file of await filesUnder(".")) {
    const content = await text(file);
    for (const pattern of patterns) {
      if (content.includes(pattern)) offenders.push(`${file}: ${pattern}`);
    }
  }

  assert.deepEqual(offenders, []);
});
