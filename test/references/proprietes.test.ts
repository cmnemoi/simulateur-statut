import assert from "node:assert/strict";
import test from "node:test";
import { REGLAGES_AVANCES } from "../../src/core/application/catalogue-des-reglages.ts";
import type { LigneDeDetail } from "../../src/core/application/rapport.ts";
import { depuisReglagesPublies } from "../../src/core/application/reglages-publies.ts";
import { LAW_MANUAL } from "../../src/infrastructure/loi/loi-manuelle.ts";
import { simulateurDeTest } from "../support/simulateur-de-test.ts";
import { CAS } from "./cas.ts";

const CENTIME = 0.01;

/** Le loyer du bureau, versé au freelance, est une entrée ; tout le reste sort. */
function ecartDuBilan(lignes: readonly LigneDeDetail[]): number {
  return lignes.reduce((ecart, { group, kind, value }) => {
    if (typeof value !== "number" || group === "key" || group === "sub") return ecart;
    if (kind === "eur") return group === "flow" ? ecart + value : ecart;
    return ecart - value;
  }, 0);
}

/** @spec bilan::repartit-chaque-euro */
test("chaque euro facturé est réparti, sans reste, dans toutes les stratégies viables", () => {
  for (const [nom, publies] of Object.entries(CAS)) {
    const { ranking } = simulateurDeTest.simule(depuisReglagesPublies(publies), null);
    for (const { deficit, details, key } of ranking) {
      const ecart = ecartDuBilan(details);
      assert.ok(deficit || Math.abs(ecart) < CENTIME, `${nom}, ${key} : écart de ${ecart} €`);
    }
  }
});

/** @spec reglages::respectent-les-limites */
test("le PEA respecte le plafond légal des versements", () => {
  assert.equal(REGLAGES_AVANCES.placeSurLePea.max, LAW_MANUAL.values.peaCap.value);
});
