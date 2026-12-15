import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { TauxDeCotisations } from "../../src/core/domain/social/taux-de-cotisations.ts";
import { CAS, CAS_AUX_TAUX_PERIMES } from "./cas.ts";
import { rapportDeReference } from "./rapport.ts";

const TOUS_LES_CAS = { ...CAS, ...CAS_AUX_TAUX_PERIMES };
const CENTIME = 0.01;
const PRECISION_RELATIVE = 1e-9;
// les ratios sont petits : un centime n'a pas de sens pour eux
const PRECISION_DES_RATIOS = 1e-7;

type Reference = {
  tauxUrssaf: TauxDeCotisations;
  avecTauxDeSecours: unknown;
  avecTauxUrssaf: unknown;
};
const references = JSON.parse(
  readFileSync(new URL("./references.json", import.meta.url), "utf8"),
) as Record<string, Reference>;

const tolerance = (attendu: number) =>
  Math.abs(attendu) <= 1
    ? PRECISION_DES_RATIOS
    : Math.max(CENTIME, Math.abs(attendu) * PRECISION_RELATIVE);

function compare(obtenu: unknown, attendu: unknown, chemin: string): void {
  if (typeof attendu === "number" && typeof obtenu === "number") {
    // un montant quasi nul suit la tolérance des montants
    const ecart = Math.abs(obtenu - attendu),
      permis = Math.abs(attendu) < 1e-6 ? CENTIME : tolerance(attendu);
    assert.ok(ecart <= permis, `${chemin} : ${obtenu} au lieu de ${attendu}`);
  } else if (
    attendu !== null &&
    typeof attendu === "object" &&
    obtenu !== null &&
    typeof obtenu === "object"
  ) {
    assert.deepEqual(Object.keys(obtenu).toSorted(), Object.keys(attendu).toSorted(), chemin);
    for (const [cle, valeur] of Object.entries(attendu))
      compare((obtenu as Record<string, unknown>)[cle], valeur, `${chemin}.${cle}`);
  } else assert.equal(obtenu, attendu, chemin);
}

test("chaque cas est figé", () =>
  assert.deepEqual(Object.keys(references), Object.keys(TOUS_LES_CAS)));

for (const [nom, reference] of Object.entries(references)) {
  test(`${nom}, avec les taux de secours`, () =>
    compare(rapportDeReference(TOUS_LES_CAS[nom]!, null), reference.avecTauxDeSecours, nom));
  test(`${nom}, avec les taux de l'URSSAF`, () =>
    compare(
      rapportDeReference(TOUS_LES_CAS[nom]!, reference.tauxUrssaf),
      reference.avecTauxUrssaf,
      nom,
    ));
}
