import type { Rapport } from "../../core/application/rapport.ts";
import type { CleDeStrategie } from "../../core/domain/strategies/strategie.ts";
import { enMilliers } from "../formats.ts";
import { BORD_DROIT, DISCRET, type Feuille, FILET, LARGEUR, MARGE } from "./feuille.ts";

export const COULEURS: Record<CleDeStrategie, string> = {
  micro: "#257de0",
  microPortage: "#7d8a1f",
  eurlRem: "#f47230",
  eurlCto: "#9a6b3c",
  sasuDiv: "#00b894",
  sasuAll: "#f2a600",
  sasuCto: "#ee7fac",
  sasuCapi: "#008a17",
  sasuHold: "#6a4ce2",
  eurlHold: "#ec4647",
  portage: "#5f6b69",
};

const GAUCHE = MARGE + 16;
const LARGEUR_DU_TRACE = LARGEUR - 18;
const HAUTEUR = 30;
const GRADUATIONS_VISEES = 4;
const GRADUATIONS_AU_PLUS = 5;
const ESPACE_POUR_LE_REPERE = 30;

/** Le patrimoine net de chaque stratégie, âge par âge. */
export function dessineLeGraphique(feuille: Feuille, rapport: Rapport): void {
  feuille.titre("Patrimoine net si tu sortais tout à cet âge");
  new Graphique(feuille, rapport).dessine();
}

class Graphique {
  readonly #feuille: Feuille;
  readonly #rapport: Rapport;
  readonly #haut: number;
  readonly #maximum: number;

  constructor(feuille: Feuille, rapport: Rapport) {
    this.#feuille = feuille;
    this.#rapport = rapport;
    this.#haut = feuille.y + 2;
    this.#maximum = Math.max(1, ...Object.values(rapport.series.net).flat()) * 1.05;
  }

  dessine(): void {
    this.#axeDesMontants();
    this.#axeDesAges();
    this.#repereDeLArret();
    for (const { key, rank } of this.#rapport.ranking.toReversed()) this.#courbe(key, rank === 1);
    this.#feuille.y = this.#haut + HAUTEUR + 9;
    this.#legende();
    this.#feuille.descend(6);
  }

  #x(annee: number): number {
    return GAUCHE + (annee / this.#rapport.series.ages.length) * LARGEUR_DU_TRACE;
  }

  #y(montant: number): number {
    return this.#haut + HAUTEUR - (montant / this.#maximum) * HAUTEUR;
  }

  #axeDesMontants(): void {
    const { pdf } = this.#feuille;
    this.#feuille.police({ taille: 7.5, couleur: DISCRET });
    pdf.setDrawColor(...FILET);
    pdf.setLineWidth(0.15);
    const pas = this.#pasDeGraduation();
    for (let montant = 0; montant <= this.#maximum; montant += pas) {
      const y = this.#y(montant);
      pdf.line(GAUCHE, y, GAUCHE + LARGEUR_DU_TRACE, y);
      this.#feuille.ecrit(enMilliers(montant), GAUCHE - 2, y + 1, "right");
    }
  }

  #pasDeGraduation(): number {
    const puissance = 10 ** Math.floor(Math.log10(this.#maximum / GRADUATIONS_VISEES));
    const pasRonds = [1, 2, 2.5, 5, 10].map((multiple) => multiple * puissance);
    return pasRonds.find((pas) => this.#maximum / pas <= GRADUATIONS_AU_PLUS) ?? 10 * puissance;
  }

  #axeDesAges(): void {
    const { horizon, series } = this.#rapport;
    const duree = series.ages.length;
    const pas = pasDesAges(duree);
    for (let annee = 0; annee <= duree; annee += pas)
      this.#feuille.ecrit(
        `${horizon.startAge + annee} ans`,
        this.#x(annee),
        this.#haut + HAUTEUR + 4.5,
        "center",
      );
  }

  #repereDeLArret(): void {
    const { pdf } = this.#feuille;
    const { yearsWorked, stopAge } = this.#rapport.horizon;
    const x = this.#x(yearsWorked);
    pdf.setLineDashPattern([0.8, 1], 0);
    pdf.setDrawColor(...DISCRET);
    pdf.line(x, this.#haut, x, this.#haut + HAUTEUR);
    pdf.setLineDashPattern([], 0);
    const presDuBord = x > GAUCHE + LARGEUR_DU_TRACE - ESPACE_POUR_LE_REPERE;
    this.#feuille.ecrit(
      `arrêt à ${stopAge} ans`,
      x + (presDuBord ? -1.5 : 1.5),
      this.#haut + 3,
      presDuBord ? "right" : "left",
    );
  }

  #courbe(cle: CleDeStrategie, estEnTete: boolean): void {
    const { pdf } = this.#feuille;
    pdf.setDrawColor(COULEURS[cle]);
    pdf.setLineWidth(estEnTete ? 0.7 : 0.45);
    let precedent = 0;
    const segments = (this.#rapport.series.net[cle] ?? []).map((montant, index) => {
      const segment = [this.#x(index + 1) - this.#x(index), this.#y(montant) - this.#y(precedent)];
      precedent = montant;
      return segment;
    });
    pdf.lines(segments, this.#x(0), this.#y(0));
  }

  #legende(): void {
    const { pdf } = this.#feuille;
    this.#feuille.police({ taille: 8 });
    let x = MARGE;
    for (const { key, name } of this.#rapport.ranking) {
      const largeur = pdf.getTextWidth(name) + 7;
      if (x + largeur > BORD_DROIT) {
        x = MARGE;
        this.#feuille.descend(4.5);
      }
      pdf.setFillColor(COULEURS[key]);
      pdf.rect(x, this.#feuille.y - 2.2, 3, 2.2, "F");
      this.#feuille.police({ taille: 8, couleur: DISCRET });
      this.#feuille.ecrit(name, x + 4);
      x += largeur;
    }
  }
}

function pasDesAges(duree: number): number {
  if (duree > 40) return 10;
  return duree > 15 ? 5 : 2;
}
