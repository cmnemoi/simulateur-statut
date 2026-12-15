import { Montant } from "../valeurs/montant.ts";

/** Un compte qui grossit avec ses gains, sans frottement fiscal tant qu'on ne retire rien. */
export class Compte {
  #valeur = Montant.ZERO;
  #versements = Montant.ZERO;

  verse(montant: Montant): void {
    this.#valeur = this.#valeur.plus(montant);
    this.#versements = this.#versements.plus(montant);
  }

  croit(rendement: number): void {
    this.#valeur = this.#valeur.fois(1 + rendement);
  }

  valeur(): Montant {
    return this.#valeur;
  }

  versements(): Montant {
    return this.#versements;
  }

  gains(): Montant {
    return this.#valeur.auDelaDe(this.#versements);
  }
}
