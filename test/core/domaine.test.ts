import assert from "node:assert/strict";
import test from "node:test";
import { REGLAGES_PAR_DEFAUT } from "../../src/core/application/catalogue-des-reglages.ts";
import { Simulateur } from "../../src/core/application/simulateur.ts";
import { Cotisations } from "../../src/core/domain/social/cotisations.ts";
import { TAUX_DE_SECOURS } from "../../src/core/domain/social/taux-de-cotisations.ts";
import { Horizon } from "../../src/core/domain/valeurs/horizon.ts";
import { Montant } from "../../src/core/domain/valeurs/montant.ts";
import { LOI_EN_VIGUEUR, TEXTES_DE_LOI } from "../../src/infrastructure/loi/loi-en-vigueur.ts";

test("un freelance s'arrête après son âge actuel", () => {
  const arretA = (ageDArret: number) => () =>
    new Horizon({ age: 40, ageDArret, ansApresLArret: 0 });
  assert.throws(arretA(40), /arrêt/);
  assert.doesNotThrow(arretA(41));
});

/** @spec cotisations::preferent-le-moteur-officiel */
test("les cotisations sur dividendes d'EURL suivent la courbe du moteur", () => {
  const courbe = [
    { dividendes: 10_000, cotisations: 4000, csgDeductible: 600 },
    { dividendes: 20_000, cotisations: 7000, csgDeductible: 1000 },
  ];
  const cotisations = new Cotisations({ ...TAUX_DE_SECOURS, dividendesDEurl: courbe }, 0.45);
  const sur = (dividendes: number) => {
    const { csgDeductible, total } = cotisations.surDividendesDEurl(Montant.euros(dividendes));
    return [total.enEuros(), csgDeductible.enEuros()];
  };
  assert.deepEqual(sur(5000), [2000, 300]);
  assert.deepEqual(sur(15_000), [5500, 800]);
  assert.deepEqual(sur(40_000), [14_000, 2000]);
});

test("sans autre précision, le rapport porte la date du jour", () => {
  const avant = Date.now();
  const { generatedAt } = new Simulateur(LOI_EN_VIGUEUR, TEXTES_DE_LOI).simule(
    REGLAGES_PAR_DEFAUT,
    null,
  );
  assert.ok(Date.parse(generatedAt) >= avant - 1000);
});
