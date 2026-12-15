import assert from "node:assert/strict";
import test from "node:test";
import { Compte } from "../../src/core/domain/placements/compte.ts";
import { Montant } from "../../src/core/domain/valeurs/montant.ts";
import { Solde } from "../../src/core/domain/valeurs/solde.ts";
import { Versement } from "../../src/core/domain/valeurs/versement.ts";

const solde = (euros: number) => new Solde(Montant.euros(euros), Montant.ZERO);
const versements = (...soldes: number[]) =>
  Solde.enVersements(soldes.map(solde)).map(({ montant }) => montant.enEuros());

/** @spec micro::met-de-cote-pour-l-annee-basse */
test("un manque se paie d'abord sur les années d'avant, puis sur les suivantes", () => {
  assert.deepEqual(versements(10, -4, 10), [6, 0, 10]);
  assert.deepEqual(versements(5, 5, -8), [2, 0, 0]);
  assert.deepEqual(versements(8, -10, 8), [0, 0, 6]);
  assert.deepEqual(versements(-3, 10), [0, 7]);
});

/** @spec bilan::ne-cache-aucune-perte */
test("le total versé est le total des soldes, ou rien s'il manque de l'argent", () => {
  assert.deepEqual(versements(5, -10, 2), [0, 0, 0]);
  assert.deepEqual(versements(), []);
});

/** @spec bilan::ne-cache-aucune-perte */
test("un solde ne se place pas sans passer par les versements", () => {
  // @ts-expect-error un solde peut être une perte : le compilateur refuse de le placer
  const place = () => Compte.ouvertAvec(solde(-5)); // oxlint-disable-line typescript/no-unsafe-class-instance-assignment
  assert.equal(place().valeur, undefined);
  assert.throws(() => Versement.de(Montant.euros(-5)), /perte/);
});
