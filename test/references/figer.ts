// Fige les résultats actuels. À relancer seulement quand un commit `fix:` ou `feat:` change un résultat exprès.
import { writeFileSync } from "node:fs";
import { depuisReglagesPublies } from "../../src/core/application/reglages-publies.ts";
import type { TauxDeCotisations } from "../../src/core/domain/social/taux-de-cotisations.ts";
import { MoteurReel } from "../support/moteur-reel.ts";
import { simulateurDeTest } from "../support/simulateur-de-test.ts";
import { CAS, CAS_AUX_TAUX_PERIMES } from "./cas.ts";
import { rapportDeReference } from "./rapport.ts";

const TOURS_DE_TAUX = 4;
const moteur = new MoteurReel();
const arrondi = (_: string, valeur: unknown) =>
  typeof valeur === "number" ? Number(valeur.toPrecision(12)) : valeur;

async function tauxPour(publies: Record<string, unknown>): Promise<TauxDeCotisations> {
  // les taux changent les niveaux de rémunération, qui changent les taux
  const reglages = depuisReglagesPublies(publies);
  let taux = await moteur.tauxPour(simulateurDeTest.niveauxDeRevenu(reglages, null));
  for (let tour = 1; tour < TOURS_DE_TAUX; tour++)
    taux = await moteur.tauxPour(simulateurDeTest.niveauxDeRevenu(reglages, taux));
  return taux;
}

const references: Record<string, unknown> = {};
const fige = (nom: string, reglages: Record<string, unknown>, taux: TauxDeCotisations) => {
  references[nom] = {
    tauxUrssaf: taux,
    avecTauxDeSecours: rapportDeReference(reglages, null),
    avecTauxUrssaf: rapportDeReference(reglages, taux),
  };
};
for (const [nom, reglages] of Object.entries(CAS)) fige(nom, reglages, await tauxPour(reglages));
const tauxParDefaut = await tauxPour({});
for (const [nom, reglages] of Object.entries(CAS_AUX_TAUX_PERIMES))
  fige(nom, reglages, tauxParDefaut);
const lignes = Object.entries(references).map(
  ([nom, reference]) => `${JSON.stringify(nom)}:${JSON.stringify(reference, arrondi)}`,
);
writeFileSync(new URL("./references.json", import.meta.url), `{\n${lignes.join(",\n")}\n}\n`);
console.log(`${lignes.length} cas figés`);
