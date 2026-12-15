// Produit dist/ : le widget (module ES), le worker du moteur URSSAF et une page autonome.
// Tout est inclus dans les fichiers : le site qui installe le paquet n'a aucune dépendance de plus.
import { copyFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";

const chemin = (fichier: string) => fileURLToPath(new URL(`../${fichier}`, import.meta.url));
rmSync(chemin("dist"), { recursive: true, force: true });

// html2canvas, dompurify et canvg ne servent qu'aux fonctions HTML et SVG de jsPDF, que l'export n'utilise pas.
const sansLesExtrasDeJsPdf: Plugin = {
  name: "sans-les-extras-de-jspdf",
  setup(construction) {
    construction.onResolve({ filter: /^(html2canvas|dompurify|canvg)$/ }, ({ path }) => ({
      path,
      namespace: "vide",
    }));
    construction.onLoad({ filter: /.*/, namespace: "vide" }, () => ({
      contents: "export default null",
    }));
  },
};

await build({
  entryPoints: { "simulateur-statut": chemin("src/index.ts") },
  outdir: chemin("dist"),
  bundle: true,
  splitting: true,
  minify: true,
  format: "esm",
  target: "es2022",
  loader: { ".html": "text", ".css": "text" },
  plugins: [sansLesExtrasDeJsPdf],
  logLevel: "info",
});
await build({
  entryPoints: [chemin("src/infrastructure/moteur-urssaf/urssaf-worker.ts")],
  outfile: chemin("dist/urssaf-worker.js"),
  bundle: true,
  minify: true,
  format: "iife",
  logLevel: "info",
});
copyFileSync(chemin("demo/index.html"), chemin("dist/index.html"));
