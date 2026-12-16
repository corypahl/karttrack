import { readFile, writeFile } from "node:fs/promises";

const slug = process.argv[2];

if (!slug || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 63) {
  console.error("Usage: npm run setup -- my-project-name (lowercase letters, numbers, hyphens)");
  process.exitCode = 1;
} else {
  const title = slug
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

  const edits = [
    ["package.json", '"name": "template"', '"name": "' + slug + '"'],
    ["wrangler.jsonc", '"name": "template"', '"name": "' + slug + '"'],
    ["index.html", "<title>Starter App</title>", "<title>" + title + "</title>"],
    ["src/App.tsx", 'const APP_NAME = "Starter App";', 'const APP_NAME = "' + title + '";']
  ];

  const changes = [];
  for (const [path, from, to] of edits) {
    const original = await readFile(path, "utf8");
    if (!original.includes(from)) {
      throw new Error("Setup aborted: expected starter marker is missing from " + path);
    }
    changes.push([path, original.replace(from, to)]);
  }
  for (const [path, content] of changes) {
    await writeFile(path, content);
  }
  console.log("Initialized " + title + ". Next: npm install && npm run check");
}
