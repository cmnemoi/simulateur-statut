// Produit dist/ : le widget (module ES), le worker du moteur URSSAF et une page autonome.
// Tout est inclus dans les fichiers : le site qui installe le paquet n'a aucune dépendance de plus.
import {build} from 'esbuild'
import {copyFileSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const path=f=>fileURLToPath(new URL('../'+f,import.meta.url))
rmSync(path('dist'),{recursive:true,force:true})

// html2canvas, dompurify et canvg ne servent qu'aux fonctions HTML et SVG de jsPDF, que l'export n'utilise pas.
const withoutJsPdfExtras={name:'without-jspdf-extras',setup(b){
 b.onResolve({filter:/^(html2canvas|dompurify|canvg)$/},a=>({path:a.path,namespace:'empty'}))
 b.onLoad({filter:/.*/,namespace:'empty'},()=>({contents:'export default null'}))}}

await build({entryPoints:{'simulateur-statut':path('src/index.js')},outdir:path('dist'),bundle:true,splitting:true,minify:true,
 format:'esm',target:'es2022',loader:{'.html':'text','.css':'text'},plugins:[withoutJsPdfExtras],logLevel:'info'})
await build({entryPoints:[path('src/urssaf-worker.mjs')],outfile:path('dist/urssaf-worker.js'),bundle:true,minify:true,format:'iife',logLevel:'info'})
copyFileSync(path('demo/index.html'),path('dist/index.html'))
