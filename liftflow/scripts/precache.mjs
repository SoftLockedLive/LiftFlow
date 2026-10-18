// Runs after `next build` (npm "postbuild"). Writes the list of every page and asset in out/
// into out/sw.js, with a version hash of their contents, so the service worker saves the whole
// app on first visit and swaps in a fresh copy whenever a new build is deployed.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const OUT = new URL("../out/", import.meta.url).pathname;
const SW = join(OUT, "sw.js");
// Not needed offline: the worker itself, error pages, source maps, and the large original logo.
const SKIP = [/^sw\.js$/, /^404(\.html|\/)/, /\.map$/, /^icons\/liftflow-logo\.png$/];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const files = walk(OUT)
  .map((path) => relative(OUT, path).split(sep).join("/"))
  .filter((file) => !SKIP.some((pattern) => pattern.test(file)))
  .sort();

const hash = createHash("sha256");
for (const file of files) {
  hash.update(file);
  hash.update(readFileSync(join(OUT, file)));
}
const version = hash.digest("hex").slice(0, 12);

// plan/index.html is served at /plan/ (trailingSlash), index.html at /.
const urls = files.map((file) => `/${file.replace(/(^|\/)index\.html$/, "$1")}`);

const source = readFileSync(SW, "utf8");
const filled = source
  .replace('const VERSION = "dev";', `const VERSION = ${JSON.stringify(version)};`)
  .replace("const PRECACHE = [];", `const PRECACHE = ${JSON.stringify(urls)};`);
if (filled === source || !filled.includes(version)) {
  console.error("precache: placeholders not found in out/sw.js");
  process.exit(1);
}
writeFileSync(SW, filled);

const bytes = files.reduce((sum, file) => sum + statSync(join(OUT, file)).size, 0);
console.log(`precache: ${urls.length} files (${Math.round(bytes / 1024)} KB), version ${version}`);
