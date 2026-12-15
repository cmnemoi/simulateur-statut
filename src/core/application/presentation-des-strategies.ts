import type { Activite } from "../domain/activite.ts";
import type { Reglages } from "../domain/reglages.ts";
import type { CleDeStrategie } from "../domain/strategies/strategie.ts";

export interface Scenario {
  cle: Reglages["scenario"];
  titre: string;
  question: string;
  strategies: readonly CleDeStrategie[];
}

export const SCENARIOS: readonly Scenario[] = [
  {
    cle: "tout",
    titre: "Tout comparer",
    question: "Les onze stratégies.",
    strategies: [
      "micro",
      "microPortage",
      "portage",
      "eurlRem",
      "eurlCto",
      "sasuDiv",
      "sasuAll",
      "sasuCto",
      "sasuCapi",
      "sasuHold",
      "eurlHold",
    ],
  },
  {
    cle: "micro",
    titre: "Micro, portage ou société ?",
    question:
      "Micro à vie en travaillant moins une année sur deux, portage salarial, ou société à plein temps. Tout l'argent ressort en perso.",
    strategies: ["micro", "microPortage", "portage", "eurlRem", "sasuAll", "sasuDiv"],
  },
  {
    cle: "perso",
    titre: "Perso ou société ?",
    question: "En SASU : tu sors l'argent pour remplir ton PEA, ou tu le laisses dans la société.",
    strategies: ["sasuDiv", "sasuCto", "sasuCapi", "sasuHold"],
  },
  {
    cle: "statut",
    titre: "EURL ou SASU ?",
    question: "EURL et SASU, avec ou sans holding.",
    strategies: ["eurlRem", "eurlCto", "eurlHold", "sasuAll", "sasuDiv"],
  },
];

/** Demander à l'administration avant de te lancer : sa réponse l'engage. */
export const RESCRIT = {
  urssaf: "https://www.urssaf.fr/accueil/services/rescrit-social.html",
  dgfip: "https://www.impots.gouv.fr/professionnel/je-demande-un-rescrit-0",
};

export const NOMS_DES_STRATEGIES: Record<CleDeStrategie, string> = {
  micro: "Micro à vie, en alternance",
  microPortage: "Micro et portage pour le surplus",
  portage: "Portage salarial",
  eurlRem: "EURL, tout en rémunération",
  eurlCto: "EURL, CTO dans la société",
  eurlHold: "EURL et holding",
  sasuDiv: "SASU, salaire et dividendes",
  sasuAll: "SASU, 100 % dividendes",
  sasuCto: "SASU, CTO dans la société",
  sasuCapi: "SASU, contrat de capitalisation",
  sasuHold: "SASU et holding",
};

export function descriptionDe(cle: CleDeStrategie, activite: Activite, reglages: Reglages): string {
  switch (cle) {
    case "micro":
      return activite.depasseLePlafondMicro()
        ? `Moins de jours facturés : ${activite.joursParAn} une année, ${activite.joursSousLePlafond} la suivante`
        : "Sous le plafond chaque année, mêmes jours que les autres";
    case "microPortage":
      return activite.depasseLePlafondMicro()
        ? `Micro ${activite.joursSousLePlafond} j, portage ${activite.joursAuDelaDuPlafond()} j, chaque année`
        : "Sous le plafond : pas besoin de portage";
    case "portage":
      return `Frais de gestion ${Math.round(reglages.fraisDeGestionDuPortage * 100)} %, tout en salaire, chômage inclus`;
    default:
      return DESCRIPTIONS[cle];
  }
}

const DESCRIPTIONS: Record<
  Exclude<CleDeStrategie, "micro" | "microPortage" | "portage">,
  string
> = {
  eurlRem: "Puis PEA, puis CTO perso",
  eurlCto: "Rémunération pour vivre, le reste dans l'EURL",
  eurlHold: "Rémunération pour vivre, dividendes à la holding",
  sasuDiv: "Dividendes au PFU, puis PEA",
  sasuAll: "Pas de salaire ni de retraite",
  sasuCto: "Salaire pour vivre, le reste dans la société",
  sasuCapi: "Taxé chaque année sur 105 % du TME",
  sasuHold: "Dividendes remontés, CTO dans la holding",
};
