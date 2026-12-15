import { Montant } from "../valeurs/montant.ts";
import type { Loi } from "./loi.ts";

/** @spec loi::concorde-avec-le-moteur-officiel */
export class ImpotSurLesSocietes {
  readonly #regles: Loi["impotSurLesSocietes"];

  constructor(regles: Loi["impotSurLesSocietes"]) {
    this.#regles = regles;
  }

  /** L'IS dû sur un résultat ; un déficit ne paie rien. */
  sur(resultat: Montant): Montant {
    const { tauxReduit, tauxNormal, plafondDuTauxReduit } = this.#regles;
    const benefice = resultat.auMoins(Montant.ZERO);
    return benefice
      .auPlus(plafondDuTauxReduit)
      .fois(tauxReduit)
      .plus(benefice.auDelaDe(plafondDuTauxReduit).fois(tauxNormal));
  }
}
