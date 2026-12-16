import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import process from "node:process";
import test from "node:test";
import assert from "node:assert/strict";

const script = fileURLToPath(new URL("../scripts/setup.mjs", import.meta.url));

test("setup renames the project and rejects invalid names", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "project-template-"));

  try {
    await mkdir(path.join(root, "src"));
    await writeFile(path.join(root, "package.json"), '{"name": "template"}\n');
    await writeFile(path.join(root, "wrangler.jsonc"), '{"name": "template"}\n');
    await writeFile(path.join(root, "index.html"), "<title>Starter App</title>\n");
    await writeFile(path.join(root, "src/App.tsx"), 'const APP_NAME = "Starter App";\n');

    const run = spawnSync(process.execPath, [script, "demo-project"], {
      cwd: root,
      encoding: "utf8"
    });
    assert.equal(run.status, 0, run.stderr);
    assert.match(await readFile(path.join(root, "package.json"), "utf8"), /"name": "demo-project"/);
    assert.match(await readFile(path.join(root, "wrangler.jsonc"), "utf8"), /"name": "demo-project"/);
    assert.match(await readFile(path.join(root, "index.html"), "utf8"), /<title>Demo Project<\/title>/);
    assert.match(await readFile(path.join(root, "src/App.tsx"), "utf8"), /"Demo Project"/);

    const invalid = spawnSync(process.execPath, [script, "INVALID_project"], {
      cwd: root,
      encoding: "utf8"
    });
    assert.notEqual(invalid.status, 0);
    assert.match(await readFile(path.join(root, "package.json"), "utf8"), /"name": "demo-project"/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
