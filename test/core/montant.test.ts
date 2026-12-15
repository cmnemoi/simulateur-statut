import assert from "node:assert/strict";
import test from "node:test";
import { Montant } from "../../src/core/domain/valeurs/montant.ts";

const euros = (montant: number) => Montant.euros(montant);

test("additionner des centimes tombe juste", () => {
  assert.equal(euros(0.1).plus(euros(0.2)).enEuros(), 0.3);
});

test("un montant est arrondi au dix-millième d'euro", () => {
  assert.equal(euros(100).divisePar(3).enEuros(), 33.3333);
  assert.equal(euros(100).fois(0.123456789).enEuros(), 12.3457);
});

test("un montant nul n'a pas de signe", () => {
  assert.ok(Object.is(euros(1).fois(-0.00001).enEuros(), 0));
});

test("un montant trop grand pour rester exact est refusé", () => {
  assert.equal(euros(900_000_000_000).enEuros(), 900_000_000_000);
  assert.throws(() => euros(1_000_000_000_000), /Montant/);
  assert.throws(() => euros(Number.NaN), /Montant/);
  assert.throws(() => euros(1).divisePar(0), /Montant/);
});

test("la part au-delà d'un seuil est nulle en dessous du seuil", () => {
  assert.equal(euros(5).auDelaDe(euros(3)).enEuros(), 2);
  assert.equal(euros(3).auDelaDe(euros(5)).enEuros(), 0);
});
