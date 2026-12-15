import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { setImmediate as laisseRepondre } from "node:timers/promises";
import { REGLAGES_PAR_DEFAUT } from "../../src/core/application/catalogue-des-reglages.ts";
import { MoteurIndisponible } from "../../src/core/application/moteur-officiel.ts";
import type { ReglagesPublies } from "../../src/core/application/reglages-publies.ts";
import {
  type Annonce,
  SessionDeSimulation,
} from "../../src/core/application/session-de-simulation.ts";
import {
  TAUX_DE_SECOURS,
  type TauxDeCotisations,
} from "../../src/core/domain/social/taux-de-cotisations.ts";
import { simulateurDeTest } from "../support/simulateur-de-test.ts";

const DELAI = 250;

class FauxMoteur {
  demandes = 0;
  reponse: () => Promise<TauxDeCotisations> = () => Promise.resolve(TAUX_DE_SECOURS);

  tauxPour(): Promise<TauxDeCotisations> {
    this.demandes++;
    return this.reponse();
  }
}

let moteur = new FauxMoteur();
let annonces: Annonce[] = [];

beforeEach(() => {
  moteur = new FauxMoteur();
  annonces = [];
});

function ouvre(): SessionDeSimulation {
  let retenus: ReglagesPublies = {};
  const session = new SessionDeSimulation({
    simulateur: simulateurDeTest,
    moteur,
    memoire: {
      retrouve: () => retenus,
      retient: (reglages) => {
        retenus = reglages;
      },
    },
  });
  session.ecoute((annonce) => annonces.push(annonce));
  session.demarre();
  return session;
}

const etats = () => annonces.map(({ etatDesCotisations }) => etatDesCotisations);

/** @spec cotisations::preferent-le-moteur-officiel */
test("une saisie rapide ne demande les taux qu'une fois, après une pause", async (contexte) => {
  contexte.mock.timers.enable({ apis: ["setTimeout"] });
  const session = ouvre();
  session.regle({ tjm: 700 });
  session.regle({ salaireMensuel: 4000 });
  contexte.mock.timers.tick(DELAI - 1);
  assert.equal(moteur.demandes, 0);
  contexte.mock.timers.tick(1);
  assert.equal(moteur.demandes, 1);
  await laisseRepondre();
  assert.deepEqual(etats(), ["chargement", "chargement", "chargement", "moteur officiel"]);
});

/** @spec cotisations::preferent-le-moteur-officiel */
test("des revenus presque identiques réutilisent les taux connus", async (contexte) => {
  contexte.mock.timers.enable({ apis: ["setTimeout"] });
  const session = ouvre();
  contexte.mock.timers.tick(DELAI);
  await laisseRepondre();
  session.regle({ rendement: 0.05 });
  contexte.mock.timers.tick(DELAI);
  assert.equal(moteur.demandes, 1);
  session.regle({ salaireMensuel: 4000 });
  contexte.mock.timers.tick(DELAI);
  assert.equal(moteur.demandes, 2);
  const officiel = "moteur officiel";
  assert.deepEqual(etats(), ["chargement", officiel, officiel, officiel]);
});

/** @spec cotisations::preferent-le-moteur-officiel */
test("après un calcul impossible, un autre réglage retente le moteur", async (contexte) => {
  contexte.mock.timers.enable({ apis: ["setTimeout"] });
  moteur.reponse = () => Promise.reject(new Error("calcul impossible"));
  const session = ouvre();
  contexte.mock.timers.tick(DELAI);
  await laisseRepondre();
  session.regle({ salaireMensuel: 4000 });
  contexte.mock.timers.tick(DELAI);
  assert.equal(moteur.demandes, 2);
  assert.deepEqual(etats(), ["chargement", "taux de secours", "chargement"]);
});

/** @spec cotisations::preferent-le-moteur-officiel */
test("un moteur qui n'a pas chargé n'est plus redemandé", async (contexte) => {
  contexte.mock.timers.enable({ apis: ["setTimeout"] });
  moteur.reponse = () => Promise.reject(new MoteurIndisponible());
  const session = ouvre();
  contexte.mock.timers.tick(DELAI);
  await laisseRepondre();
  session.regle({ salaireMensuel: 4000 });
  contexte.mock.timers.tick(DELAI);
  assert.equal(moteur.demandes, 1);
  assert.deepEqual(etats(), ["chargement", "taux de secours", "taux de secours"]);
});

test("réinitialiser rend les valeurs par défaut", () => {
  const session = ouvre();
  session.regle({ tjm: 700, scenario: "micro" });
  session.reinitialise();
  assert.deepEqual(annonces.at(-1)?.reglages, REGLAGES_PAR_DEFAUT);
});
