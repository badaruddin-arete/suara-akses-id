/** Membangun situs statis GitHub Pages ke situs-dist/. */

import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const AKAR = fileURLToPath(new URL("..", import.meta.url));
const KELUAR = join(AKAR, "situs-dist");
const HURUF = join(AKAR, "node_modules", "@fontsource", "atkinson-hyperlegible", "files");

rmSync(KELUAR, { recursive: true, force: true });
mkdirSync(join(KELUAR, "huruf"), { recursive: true });

await build({
  entryPoints: [join(AKAR, "situs", "app.ts")],
  bundle: true,
  format: "iife",
  target: "es2022",
  minify: true,
  legalComments: "none",
  loader: { ".yaml": "text" },
  outfile: join(KELUAR, "app.js"),
  logLevel: "warning",
});

copyFileSync(join(AKAR, "situs", "index.html"), join(KELUAR, "index.html"));
copyFileSync(join(AKAR, "situs", "gaya.css"), join(KELUAR, "gaya.css"));
for (const tebal of ["400", "700"]) {
  const nama = `atkinson-hyperlegible-latin-${tebal}-normal.woff2`;
  copyFileSync(join(HURUF, nama), join(KELUAR, "huruf", nama));
}
copyFileSync(
  join(AKAR, "node_modules", "@fontsource", "atkinson-hyperlegible", "LICENSE"),
  join(KELUAR, "huruf", "OFL.txt"),
);
console.error(`Situs dibangun di ${KELUAR}`);
