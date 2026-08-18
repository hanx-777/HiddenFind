import { access, cp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const distDir = join(projectRoot, "dist");
const staticDir = join(projectRoot, "static");

await rm(distDir, { force: true, recursive: true });
await mkdir(distDir, { recursive: true });
await cp(staticDir, distDir, { recursive: true });

const common = {
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "chrome120",
  sourcemap: false,
  legalComments: "none",
  logLevel: "warning",
};

await Promise.all([
  build({
    ...common,
    entryPoints: [join(projectRoot, "src/content/index.ts")],
    outfile: join(distDir, "content.js"),
  }),
  build({
    ...common,
    entryPoints: [join(projectRoot, "src/popup/index.ts")],
    outfile: join(distDir, "popup.js"),
  }),
]);

const requiredFiles = [
  "manifest.json",
  "popup.html",
  "popup.css",
  "popup.js",
  "content.css",
  "content.js",
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "icons/icon128.png",
];

for (const relativePath of requiredFiles) {
  await access(join(distDir, relativePath));
}

const manifest = JSON.parse(await readFile(join(distDir, "manifest.json"), "utf8"));
if (
  manifest.manifest_version !== 3 ||
  JSON.stringify(manifest.permissions) !== JSON.stringify(["activeTab", "scripting"]) ||
  "host_permissions" in manifest ||
  "background" in manifest ||
  "content_scripts" in manifest
) {
  throw new Error("dist/manifest.json violates HiddenFind's MV3 permission contract");
}

async function collectFiles(directory, prefix = "") {
  const collected = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      collected.push(...(await collectFiles(join(directory, entry.name), relativePath)));
    } else {
      collected.push(relativePath);
    }
  }
  return collected;
}

const unexpected = (await collectFiles(distDir)).filter(
  (file) => !requiredFiles.includes(file),
);
if (unexpected.length > 0) {
  throw new Error(`Unexpected files in dist/: ${unexpected.join(", ")}`);
}
