// Bundles the client into dist/ and copies public/ next to it.
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const dist = join(root, "dist");
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(join(root, "public"), dist, { recursive: true });
// The commit this build was made from (with "+" if the tree had changes), so a saved recording can say which build it is of.
let commit = "unknown";
try {
  commit = execSync("git rev-parse --short HEAD", { cwd: root }).toString().trim() + (execSync("git status --porcelain", { cwd: root }).toString().trim() ? "+" : "");
} catch {
  // Not a checkout: the build still goes.
}
await build({
  define: { __BUILD__: JSON.stringify(commit) },
  entryPoints: [join(root, "src/client/main.ts")],
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  sourcemap: true,
  outfile: join(dist, "app.js"),
});
console.log("built dist/");
