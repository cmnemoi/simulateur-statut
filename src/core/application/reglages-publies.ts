import type { Reglages } from "../domain/reglages.ts";
import {
  dansLesLimites,
  LIMITES,
  NOMS_DES_OPTIONS,
  NOMS_NUMERIQUES,
  OPTIONS,
  REGLAGES_PAR_DEFAUT,
} from "./catalogue-des-reglages.ts";

/** Les réglages sous leurs noms publiés, tels que le navigateur les garde depuis la première version. */
export type ReglagesPublies = Record<string, unknown>;

const CHOIX = {
  sortie: { cle: "fire", valeurs: { pfu: "pfu", bareme: "bareme" } },
  euros: { cle: "unit", valeurs: { real: "constants", nom: "courants" } },
  scenario: {
    cle: "sc",
    valeurs: { tout: "tout", micro: "micro", perso: "perso", statut: "statut" },
  },
} as const;

/** Ce qui manque ou ne se lit pas prend la valeur par défaut. @spec reglages::survivent-a-la-visite */
export function depuisReglagesPublies(publies: ReglagesPublies): Reglages {
  const reglages: Reglages = { ...REGLAGES_PAR_DEFAUT };
  for (const nom of NOMS_NUMERIQUES) {
    const valeur = publies[LIMITES[nom].cle];
    if (typeof valeur === "number" && Number.isFinite(valeur)) reglages[nom] = valeur;
  }
  for (const nom of NOMS_DES_OPTIONS) {
    const valeur = publies[OPTIONS[nom].cle];
    if (typeof valeur === "boolean") reglages[nom] = valeur;
  }
  reglages.sortie = lit(CHOIX.sortie, publies) ?? reglages.sortie;
  reglages.euros = lit(CHOIX.euros, publies) ?? reglages.euros;
  reglages.scenario = lit(CHOIX.scenario, publies) ?? reglages.scenario;
  return dansLesLimites(reglages);
}

export function versReglagesPublies(reglages: Reglages): ReglagesPublies {
  return {
    ...Object.fromEntries(NOMS_NUMERIQUES.map((nom) => [LIMITES[nom].cle, reglages[nom]])),
    ...Object.fromEntries(NOMS_DES_OPTIONS.map((nom) => [OPTIONS[nom].cle, reglages[nom]])),
    [CHOIX.sortie.cle]: reglages.sortie,
    [CHOIX.euros.cle]: reglages.euros === "constants" ? "real" : "nom",
    [CHOIX.scenario.cle]: reglages.scenario,
  };
}

function lit<Valeur extends string>(
  choix: { cle: string; valeurs: Record<string, Valeur> },
  publies: ReglagesPublies,
): Valeur | undefined {
  const valeur = publies[choix.cle];
  return typeof valeur === "string" && Object.hasOwn(choix.valeurs, valeur)
    ? choix.valeurs[valeur]
    : undefined;
}
