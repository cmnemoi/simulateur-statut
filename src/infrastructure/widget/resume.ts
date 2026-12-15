import type { Rapport } from "../../core/application/rapport.ts";
import type {
  Annonce,
  EtatDesCotisations,
  SessionDeSimulation,
} from "../../core/application/session-de-simulation.ts";
import type { Reglages } from "../../core/domain/reglages.ts";
import { enEuros, enMilliers, enPourcentage } from "../formats.ts";
import type { Gabarit } from "./dom.ts";

/** Les phrases autour du classement : la question posée, les repères et l'origine des cotisations. */
export class Resume {
  readonly #gabarit: Gabarit;

  constructor(gabarit: Gabarit, session: SessionDeSimulation) {
    this.#gabarit = gabarit;
    session.ecoute((annonce) => this.#affiche(annonce));
  }

  #affiche({ etatDesCotisations, rapport, reglages }: Annonce): void {
    this.#gabarit.element("q").textContent = rapport.scenario.question;
    this.#gabarit.element("ch").textContent =
      `Net à ${rapport.horizon.endAge} ans${uniteDe(rapport)}`;
    this.#gabarit.element("meta").innerHTML = reperesDe(rapport, reglages)
      .map((repere) => `<span>${repere}</span>`)
      .join("");
    this.#gabarit.element("tnsSrc").textContent = origineDesCotisations(
      etatDesCotisations,
      rapport.socialCharges,
    );
  }
}

function uniteDe({ money }: Rapport): string {
  if (money.inflation === 0) return "";
  return money.basis === "constant-2026" ? ", euros 2026" : ", euros courants";
}

function reperesDe({ horizon, summary }: Rapport, reglages: Reglages): string[] {
  return [
    `Chiffre d'affaires <b>${enEuros(summary.revenue)}</b> par an`,
    `Capital de départ <b>${enEuros(reglages.capitalDejaInvesti)}</b>`,
    `Pour vivre <b>${enEuros(summary.living)}</b> par an`,
    summary.pensionCounted
      ? "Pour couvrir ta retraite : selon la pension de chaque stratégie"
      : `Pour couvrir ta retraite <b>${enMilliers(summary.retirementTarget)}</b> à ${horizon.stopAge} ans`,
    `Dépenses pro et assurances <b>${enEuros(summary.proExpenses)}</b> par an`,
    ...(reglages.partDonnee > 0
      ? [`Dons : <b>${Math.round(reglages.partDonnee * 100)} %</b> pour toi et pour ta société`]
      : []),
    ...(summary.reducedDays === null
      ? []
      : [
          `Plafond micro : <b>${enEuros(summary.microCap)}</b>, soit ${summary.reducedDays} jours à ce TJM`,
        ]),
  ];
}

function origineDesCotisations(etat: EtatDesCotisations, taux: Rapport["socialCharges"]): string {
  switch (etat) {
    case "chargement":
      return "Chargement du moteur de l'URSSAF…";
    case "taux de secours":
      return "Le moteur de l'URSSAF n'a pas pu charger ici : le simulateur utilise des taux fixes proches de ceux du moteur.";
    case "moteur officiel":
      return `Avec tes réglages actuels, le moteur donne : en EURL, ${enPourcentage(taux.eurlFullRate)} de cotisations sur ton net si tu te verses tout, ${enPourcentage(taux.eurlLivingRate)} sur un salaire pour vivre ; en SASU, ${enPourcentage(taux.sasuSalaryRate)} de charges sur ton net ; en micro, ${enPourcentage(taux.microRate)} du chiffre d'affaires ; en portage, ${enPourcentage(taux.portageRate)} de charges sur ton net, après les frais de gestion.`;
  }
}
