import type { Rapport } from "../../src/core/application/rapport.ts";
import { depuisReglagesPublies } from "../../src/core/application/reglages-publies.ts";
import type { NiveauxDeRevenu } from "../../src/core/domain/simulation.ts";
import type { TauxDeCotisations } from "../../src/core/domain/social/taux-de-cotisations.ts";
import { simulateurDeTest } from "../support/simulateur-de-test.ts";

type RapportDeReference = Omit<
  Rapport,
  "generatedAt" | "law" | "inputs" | "settings" | "options"
> & {
  niveauxEnvoyesAuMoteur: NiveauxDeRevenu;
};

const ANS_ENTRE_DEUX_POINTS = 5;

/** Ce que l'utilisateur obtient pour ces réglages, sans les textes de loi ni la répétition des saisies. */
export function rapportDeReference(
  publies: Record<string, unknown>,
  taux: TauxDeCotisations | null,
): RapportDeReference {
  const reglages = depuisReglagesPublies(publies);
  const {
    generatedAt: _date,
    law: _loi,
    inputs: _saisies,
    settings: _avances,
    options: _options,
    ...rapport
  } = simulateurDeTest.simule(reglages, taux);
  const { ages, net } = rapport.series;
  const garde = (_: number, index: number) =>
    index % ANS_ENTRE_DEUX_POINTS === 0 || index === ages.length - 1;
  return {
    ...rapport,
    niveauxEnvoyesAuMoteur: simulateurDeTest.niveauxDeRevenu(reglages, taux),
    series: {
      ages: ages.filter(garde),
      net: Object.fromEntries(
        Object.entries(net).map(([cle, valeurs]) => [cle, valeurs.filter(garde)]),
      ),
    },
  };
}
