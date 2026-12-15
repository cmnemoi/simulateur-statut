import type { Comparaison, Paire } from "../../core/application/comparaison.ts";
import { RESCRIT } from "../../core/application/presentation-des-strategies.ts";
import type { StrategieClassee } from "../../core/application/rapport.ts";
import type { SessionDeSimulation } from "../../core/application/session-de-simulation.ts";
import { enEuros, enMilliers } from "../formats.ts";
import { ancetreClique, faitDefilerVers, type Gabarit, prefereMoinsDeMouvement } from "./dom.ts";

const DUREE_DU_GLISSEMENT = 260;

/** Le classement : il montre les places gagnées ou perdues, et laisse choisir une stratégie à comparer. */
export class TableauDeClassement {
  readonly #tableau: HTMLElement;
  readonly #titreDeLaComparaison: HTMLElement;
  readonly #comparaison: Comparaison;
  #scenario = "";
  #classement: readonly StrategieClassee[] = [];

  constructor(gabarit: Gabarit, session: SessionDeSimulation, comparaison: Comparaison) {
    this.#tableau = gabarit.element("tbl");
    this.#titreDeLaComparaison = gabarit.element("cmpH");
    this.#comparaison = comparaison;
    this.#tableau.addEventListener("click", (evenement) => this.#choisit(evenement));
    this.#tableau.addEventListener("keydown", (evenement) => {
      const ligne = evenement.target;
      if (!(ligne instanceof HTMLElement) || !ligne.classList.contains("rowbtn")) return;
      if (evenement.key !== "Enter" && evenement.key !== " ") return;
      evenement.preventDefault();
      ligne.click();
    });
    comparaison.ecoute((paire) => this.#marque(paire));
    session.ecoute(({ rapport }) => this.#affiche(rapport.scenario.id, rapport.ranking));
  }

  #affiche(scenario: string, classement: readonly StrategieClassee[]): void {
    if (scenario !== this.#scenario) this.#changeDeScenario(scenario);
    const positions = new Map(
      this.#lignes().map((ligne) => [ligne.dataset.k, ligne.getBoundingClientRect().top]),
    );
    this.#tableau.innerHTML = classement
      .map((strategie) => ligneDe(strategie, this.#progressionDe(strategie)))
      .join("");
    if (!prefereMoinsDeMouvement())
      for (const ligne of this.#lignes()) glisseDepuis(positions.get(ligne.dataset.k), ligne);
    this.#classement = classement;
    this.#comparaison.suit(classement);
  }

  #changeDeScenario(scenario: string): void {
    this.#scenario = scenario;
    this.#classement = [];
    this.#comparaison.oublieLesChoix();
  }

  #progressionDe({ key, rank }: StrategieClassee): number {
    const precedente = this.#classement.find((strategie) => strategie.key === key);
    return (precedente?.rank ?? rank) - rank;
  }

  #choisit(evenement: Event): void {
    if (ancetreClique(evenement, "a")) return;
    const ligne = ancetreClique(evenement, ".rowbtn")?.parentElement;
    const choisie = this.#classement.find(({ key }) => key === ligne?.dataset.k);
    if (!choisie || choisie === this.#comparaison.paire()?.premiere) return;
    this.#comparaison.choisitLaSeconde(choisie.key);
    if (this.#titreDeLaComparaison.getBoundingClientRect().top > innerHeight)
      faitDefilerVers(this.#titreDeLaComparaison);
  }

  #marque(paire: Paire | null): void {
    for (const ligne of this.#lignes()) {
      const estComparee =
        ligne.dataset.k === paire?.premiere.key || ligne.dataset.k === paire?.seconde.key;
      ligne.classList.toggle("sel", estComparee);
      ligne.querySelector(".rowbtn")?.setAttribute("aria-pressed", String(estComparee));
    }
  }

  #lignes(): HTMLElement[] {
    return [...this.#tableau.querySelectorAll<HTMLElement>(".row")];
  }
}

function glisseDepuis(ancienHaut: number | undefined, ligne: HTMLElement): void {
  if (ancienHaut === undefined) return;
  const decalage = ancienHaut - ligne.getBoundingClientRect().top;
  if (Math.abs(decalage) < 1) return;
  ligne.animate([{ transform: `translateY(${decalage}px)` }, { transform: "none" }], {
    duration: DUREE_DU_GLISSEMENT,
    easing: "cubic-bezier(.2,.7,.2,1)",
  });
}

function ligneDe(strategie: StrategieClassee, progression: number): string {
  const { key, name, rank } = strategie;
  return `<li class="row" data-k="${key}"><div class="rowbtn" role="button" tabindex="0" aria-pressed="false" aria-label="Comparer ${name}">
    <span class="rk"><span class="tag">${String(rank).padStart(2, "0")}</span>${flecheDe(progression)}</span>
    <span class="nm"><span class="sw" style="background:var(--c-${key})"></span><span><b>${name}</b><small>${remarquesSur(strategie)}</small></span></span>
    <span class="v inv"><b style="font-size:15px">${enEuros(strategie.investedPerYear)}</b><small>${strategie.investedIsAverage ? "en moyenne" : "par an"}</small></span>
    <span class="v"><b>${enMilliers(strategie.finalNet)}</b><small>${rank === 1 ? '<span class="lead">✓ en tête</span>' : `<span class="gap">${enMilliers(strategie.gapToLeader)}</span>`}</small></span>
    </div></li>`;
}

function flecheDe(progression: number): string {
  if (progression === 0) return '<span class="mv "></span>';
  const [classe, trace] = progression > 0 ? ["up", "M4 1l3.5 6h-7z"] : ["down", "M4 7L.5 1h7z"];
  return `<span class="mv ${classe}"><svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><path d="${trace}" fill="currentColor"/></svg>${Math.abs(progression)}</span>`;
}

function remarquesSur({ coversRetirement, deficit, description, risk }: StrategieClassee): string {
  return [
    deficit
      ? '<span class="warn">Ton salaire dépasse ce que ce statut rapporte</span>'
      : description,
    risk &&
      `<span class="risk">${risk} : demande avant de te lancer à l'<a href="${RESCRIT.urssaf}" target="_blank" rel="noopener">URSSAF</a> et aux <a href="${RESCRIT.dgfip}" target="_blank" rel="noopener">impôts</a></span>`,
    coversRetirement && '<span class="ok">Couvre ta retraite 🏝️</span>',
  ]
    .filter(Boolean)
    .join("");
}
