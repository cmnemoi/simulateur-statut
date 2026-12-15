// Fige les résultats actuels. À relancer seulement quand un commit `fix:` ou `feat:` change un résultat exprès.
import { writeFileSync } from "node:fs";
import { DEFAULTS } from "../../src/app.js";
import { payLevels } from "../../src/model.js";
import { demarrerLeMoteurReel } from "../support/moteur-reel.ts";
import { CAS, CAS_AUX_TAUX_PERIMES } from "./cas.ts";
import { rapportDeReference } from "./rapport.ts";

const TOURS_DE_TAUX = 4;
const moteur = await demarrerLeMoteurReel();
const arrondi = (_: string, valeur: unknown) =>
  typeof valeur === "number" ? Number(valeur.toPrecision(12)) : valeur;

function tauxPour(reglages: object): object {
  // les taux changent les niveaux de rémunération, qui changent les taux
  let taux: object = {};
  for (let tour = 0; tour < TOURS_DE_TAUX; tour++)
    taux = moteur(payLevels({ ...DEFAULTS, ...reglages, ...taux }));
  return taux;
}

const references: Record<string, unknown> = {};
const fige = (nom: string, reglages: Record<string, unknown>, taux: object) => {
  references[nom] = {
    tauxUrssaf: taux,
    avecTauxDeSecours: rapportDeReference(reglages, null),
    avecTauxUrssaf: rapportDeReference(reglages, taux),
  };
};
for (const [nom, reglages] of Object.entries(CAS)) fige(nom, reglages, tauxPour(reglages));
const tauxParDefaut = tauxPour({});
for (const [nom, reglages] of Object.entries(CAS_AUX_TAUX_PERIMES))
  fige(nom, reglages, tauxParDefaut);
const lignes = Object.entries(references).map(
  ([nom, reference]) => `${JSON.stringify(nom)}:${JSON.stringify(reference, arrondi)}`,
);
writeFileSync(new URL("./references.json", import.meta.url), `{\n${lignes.join(",\n")}\n}\n`);
console.log(`${lignes.length} cas figés`);
