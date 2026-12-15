import {
  LIMITES,
  NOMS_DES_OPTIONS,
  OPTIONS,
  REGLAGES_AVANCES,
  type ReglageAvance,
  type ReglageNumerique,
} from "../../core/application/catalogue-des-reglages.ts";
import { entreesDe } from "../../core/application/entrees.ts";
import { SCENARIOS } from "../../core/application/presentation-des-strategies.ts";
import type { SessionDeSimulation } from "../../core/application/session-de-simulation.ts";
import type { Reglages } from "../../core/domain/reglages.ts";
import { afficheReglage } from "../formats.ts";
import { ancetreClique, type Gabarit } from "./dom.ts";

const AVEC_CURSEUR = ["tjm", "joursParAn", "salaireMensuel"] as const;
const SAISIS_AU_CLAVIER = [
  ...AVEC_CURSEUR,
  "depensesCourantesMensuelles",
  "formationAnnuelle",
  "equipementAnnuel",
  "assurancesAnnuelles",
  "capitalDejaInvesti",
] as const;
const AVANCES = entreesDe<ReglageNumerique, ReglageAvance>(REGLAGES_AVANCES);
const NOM_PAR_CLE = new Map(entreesDe(LIMITES).map(([nom, { cle }]) => [cle, nom]));

const AIDE_DES_OPTIONS = {
  pensionComptee:
    "Ta pension convertie en capital : ce qu'il faudrait placer pour la toucher jusqu'à ton espérance de vie. Désactivé par défaut : les règles auront changé d'ici là",
  donsAvecRecu:
    "66 % de réduction d'impôt en perso, 60 % en société. Faux pour la plupart des associations étrangères",
  bureauRembourse:
    "Locataire : la société te rembourse la part du loyer, non imposable pour toi. Pratique discutée : sinon, sous-location imposée en revenus fonciers",
};

const option = (valeur: number, texte: string) => `<option value="${valeur}">${texte}</option>`;
const agesEntre = (premier: number, dernier: number) =>
  Array.from({ length: dernier - premier + 1 }, (_, index) =>
    option(premier + index, `${premier + index} ans`),
  ).join("");

/** Traduit les champs de l'écran en réglages, et les réglages en champs. */
export class FormulaireDeReglages {
  readonly #gabarit: Gabarit;
  readonly #session: SessionDeSimulation;

  constructor(gabarit: Gabarit, session: SessionDeSimulation) {
    this.#gabarit = gabarit;
    this.#session = session;
    this.#construitLesChamps();
    this.#ecouteLesChamps();
    session.ecoute(({ reglages }) => this.#affiche(reglages));
  }

  #construitLesChamps(): void {
    const premierAge = LIMITES.age.min;
    const dernierAgePropose = 60;
    this.#gabarit.element("s-age").innerHTML = agesEntre(premierAge, dernierAgePropose);
    this.#gabarit.element("s-after").innerHTML = [0, 10, 20, 30]
      .map((annees) => option(annees, annees === 0 ? "à l'arrêt" : `${annees} ans après`))
      .join("");
    this.#gabarit.element("s-don").innerHTML = [0, 0.05, 0.1, 0.15, 0.2]
      .map((part) => option(part, `${Math.round(part * 100)} %`))
      .join("");
    this.#gabarit.element("tabs").innerHTML = SCENARIOS.map(
      ({ cle, titre }) => `<button role="tab" data-sc="${cle}">${titre}</button>`,
    ).join("");
    this.#gabarit.element("adv").innerHTML = AVANCES.map(
      ([, { aide, cle, libelle, max, min, pas }]) =>
        `<div class="f"><label for="a-${cle}">${libelle}<output id="o-${cle}"></output></label><input type="range" id="a-${cle}" data-k="${cle}" min="${min}" max="${max}" step="${pas}">${aide ? `<small>${aide}</small>` : ""}</div>`,
    ).join("");
    this.#gabarit.element("tgs").innerHTML =
      NOMS_DES_OPTIONS.map(
        (nom) =>
          `<label class="tg"><input type="checkbox" id="t-${OPTIONS[nom].cle}"><span>${OPTIONS[nom].libelle}<small>${AIDE_DES_OPTIONS[nom]}</small></span></label>`,
      ).join(" ") + ' <button class="reset" id="reset">Revenir aux valeurs par défaut</button>';
  }

  #ecouteLesChamps(): void {
    const { racine } = this.#gabarit;
    for (const champ of racine.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-k]")) {
      // un texte en cours de frappe n'est pas encore une valeur
      const evenement =
        champ instanceof HTMLInputElement && champ.type !== "range" ? "change" : "input";
      champ.addEventListener(evenement, () => this.#saisit(champ));
    }
    for (const nom of NOMS_DES_OPTIONS) {
      const champ = this.#gabarit.champ(`t-${OPTIONS[nom].cle}`);
      champ.addEventListener("change", () => this.#session.regle({ [nom]: champ.checked }));
    }
    this.#gabarit.element("reset").addEventListener("click", () => this.#session.reinitialise());
    this.#gabarit.element("tabs").addEventListener("click", (evenement) => {
      const cle = ancetreClique(evenement, "button")?.dataset.sc;
      const scenario = SCENARIOS.find((candidat) => candidat.cle === cle);
      if (scenario) this.#session.regle({ scenario: scenario.cle });
    });
    for (const bouton of this.#gabarit.boutons(".seg button[data-f]"))
      bouton.addEventListener("click", () =>
        this.#session.regle({ sortie: bouton.dataset.f === "pfu" ? "pfu" : "bareme" }),
      );
    for (const bouton of this.#gabarit.boutons("#unit button"))
      bouton.addEventListener("click", () =>
        this.#session.regle({ euros: bouton.dataset.u === "real" ? "constants" : "courants" }),
      );
  }

  /** Une saisie illisible ne change rien : la session rétablit l'ancienne valeur à l'écran. */
  #saisit(champ: HTMLInputElement | HTMLSelectElement): void {
    const nom = NOM_PAR_CLE.get(champ.dataset.k ?? "");
    const valeur = Number.parseFloat(champ.value.replaceAll(/\s/g, "").replace(",", "."));
    this.#session.regle(nom && !Number.isNaN(valeur) ? { [nom]: valeur } : {});
  }

  #affiche(reglages: Reglages): void {
    const { racine } = this.#gabarit;
    for (const nom of SAISIS_AU_CLAVIER) {
      const champ = this.#gabarit.champ(`n-${LIMITES[nom].cle}`);
      if (racine.activeElement !== champ) champ.value = reglages[nom].toLocaleString("fr-FR");
    }
    for (const nom of AVEC_CURSEUR)
      this.#gabarit.champ(`r-${LIMITES[nom].cle}`).value = String(reglages[nom]);
    this.#gabarit.element("s-stop").innerHTML = agesEntre(reglages.age + 1, LIMITES.ageDArret.max);
    for (const nom of ["age", "ageDArret", "ansApresLArret", "partDonnee"] as const)
      this.#gabarit.liste(`s-${LIMITES[nom].cle}`).value = String(reglages[nom]);
    for (const [nom, { cle, nature }] of AVANCES) {
      this.#gabarit.champ(`a-${cle}`).value = String(reglages[nom]);
      this.#gabarit.element(`o-${cle}`).textContent = afficheReglage(nature, reglages[nom]);
    }
    for (const nom of NOMS_DES_OPTIONS)
      this.#gabarit.champ(`t-${OPTIONS[nom].cle}`).checked = reglages[nom];
    this.#afficheLesChoix(reglages);
  }

  #afficheLesChoix({ euros, inflation, scenario, sortie }: Reglages): void {
    for (const bouton of this.#gabarit.boutons("#tabs button"))
      bouton.setAttribute("aria-selected", String(bouton.dataset.sc === scenario));
    for (const bouton of this.#gabarit.boutons(".seg button[data-f]"))
      bouton.setAttribute("aria-pressed", String(bouton.dataset.f === sortie));
    for (const bouton of this.#gabarit.boutons("#unit button"))
      bouton.setAttribute(
        "aria-pressed",
        String((bouton.dataset.u === "real") === (euros === "constants")),
      );
    this.#gabarit.element("unit").hidden = inflation === 0;
  }
}
