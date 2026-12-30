// Bundles the client into dist/ and copies public/ next to it.
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
// --dev (npm run dev) builds in the F1 bug-note window, saving to the local dev server.
// --dev-artifact builds it for a private Claude artifact, saving to the artifact's database.
// Every other build leaves it out entirely.
const artifact = process.argv.includes("--dev-artifact");
const dev = artifact || process.argv.includes("--dev");
const dist = join(root, "dist");
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(join(root, "public"), dist, { recursive: true });
// The commit this build was made from (with "+" if the tree had changes), so a saved recording can say which build it is of.
let commit = "unknown";
try {
  commit = execSync("git rev-parse --short HEAD", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() + (execSync("git status --porcelain", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() ? "+" : "");
} catch {
  // Not a checkout: the build still goes.
}
await build({
  entryPoints: [join(root, "src/client/main.ts")],
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: process.env.NOMIN ? false : true,
  sourcemap: true,
  outfile: join(dist, "app.js"),
  define: {
    __DEV_NOTES__: String(dev),
    __DEV_NOTES_SINK__: JSON.stringify(artifact ? "artifact" : "server"),
    __BUILD_COMMIT__: JSON.stringify(commit),
    __BUILD__: JSON.stringify(commit),
  },
});
console.log(artifact ? "built dist/ (dev: bug notes save to the artifact database)" : dev ? "built dist/ (dev: F1 bug notes on)" : "built dist/");
