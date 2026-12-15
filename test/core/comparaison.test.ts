import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { Comparaison, type Paire } from "../../src/core/application/comparaison.ts";
import { REGLAGES_PAR_DEFAUT } from "../../src/core/application/catalogue-des-reglages.ts";
import { simulateurDeTest } from "../support/simulateur-de-test.ts";

const { ranking } = simulateurDeTest.simule(REGLAGES_PAR_DEFAUT, null);
const [premiere, deuxieme, troisieme, quatrieme] = ranking.map(({ key }) => key);

let comparaison = new Comparaison();
let annonces: (Paire | null)[] = [];

beforeEach(() => {
  comparaison = new Comparaison();
  annonces = [];
  comparaison.ecoute((paire) => annonces.push(paire));
});

const cles = (paire: Paire | null | undefined) =>
  paire ? [paire.premiere.key, paire.seconde.key] : paire;

test("sans choix, les deux premières du classement sont comparées", () => {
  comparaison.suit(ranking);
  assert.deepEqual(annonces.map(cles), [[premiere, deuxieme]]);
});

test("chaque choix est annoncé et tient quand le classement change", () => {
  comparaison.suit(ranking);
  comparaison.choisitLaSeconde(troisieme!);
  comparaison.choisitLaPremiere(quatrieme!);
  comparaison.suit(ranking.toReversed());
  assert.deepEqual(annonces.map(cles), [
    [premiere, deuxieme],
    [premiere, troisieme],
    [quatrieme, troisieme],
    [quatrieme, troisieme],
  ]);
});

test("une stratégie n'est jamais comparée à elle-même", () => {
  comparaison.suit(ranking);
  comparaison.choisitLaSeconde(troisieme!);
  comparaison.choisitLaPremiere(troisieme!);
  assert.deepEqual(cles(comparaison.paire()), [troisieme, premiere]);
});

test("des choix oubliés rendent la main au classement", () => {
  comparaison.suit(ranking);
  comparaison.choisitLaPremiere(troisieme!);
  comparaison.choisitLaSeconde(quatrieme!);
  comparaison.oublieLesChoix();
  assert.deepEqual(cles(comparaison.paire()), [premiere, deuxieme]);
});

test("il faut deux stratégies pour comparer", () => {
  assert.equal(comparaison.paire(), null);
  comparaison.suit(ranking.slice(0, 1));
  assert.deepEqual(annonces, [null]);
});
