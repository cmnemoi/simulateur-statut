import assert from "node:assert/strict";
import test from "node:test";
import { REGLAGES_PAR_DEFAUT } from "../../src/core/application/catalogue-des-reglages.ts";
import {
  depuisReglagesPublies,
  versReglagesPublies,
} from "../../src/core/application/reglages-publies.ts";

/** @spec reglages::survivent-a-la-visite */
test("chaque réglage enregistré est relu à l'identique", () => {
  const reglages = {
    ...REGLAGES_PAR_DEFAUT,
    tjm: 450,
    pensionComptee: true,
    sortie: "pfu",
    euros: "courants",
    scenario: "statut",
  } as const;
  assert.deepEqual(depuisReglagesPublies(versReglagesPublies(reglages)), reglages);
});

/** @spec reglages::survivent-a-la-visite */
test("les noms déjà enregistrés par les visiteurs ne changent pas", () => {
  const { countPension, fire, sc, tjm, unit } = versReglagesPublies(REGLAGES_PAR_DEFAUT);
  assert.deepEqual(
    { countPension, fire, sc, tjm, unit },
    { countPension: false, fire: "bareme", sc: "tout", tjm: 600, unit: "real" },
  );
});

/** @spec reglages::survivent-a-la-visite */
test("une valeur du mauvais type laisse la valeur par défaut", () => {
  const illisibles = { tjm: Infinity, jours: "20", countPension: "oui", fire: ["pfu"], unit: 3 };
  assert.deepEqual(depuisReglagesPublies(illisibles), REGLAGES_PAR_DEFAUT);
  assert.deepEqual(depuisReglagesPublies({ sc: "constructor" }), REGLAGES_PAR_DEFAUT);
});
