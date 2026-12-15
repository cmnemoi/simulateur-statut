import { Montant } from "./montant.ts";

/** Ce que rapporte un portefeuille au-delà de l'inflation. */
export class RendementReel {
  readonly #taux: number;

  constructor(taux: number) {
    this.#taux = taux;
  }

  /** Le capital à placer aujourd'hui pour disposer de ce montant plus tard. */
  valeurActuelle(montant: Montant, annees: number): Montant {
    return montant.fois((1 + this.#taux) ** -annees);
  }

  /** Le capital à placer aujourd'hui pour recevoir cette somme chaque année. */
  capitalPourUneRente(renteAnnuelle: Montant, annees: number): Montant {
    // sans rendement réel, le capital ne fait que se vider
    if (this.#taux <= 0) return renteAnnuelle.fois(annees);
    return renteAnnuelle.moins(this.valeurActuelle(renteAnnuelle, annees)).divisePar(this.#taux);
  }
}
