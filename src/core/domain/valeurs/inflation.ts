import type { Montant } from "./montant.ts";

/** Les montants de départ sont ceux de la première année : ils suivent ensuite l'inflation. */
export class Inflation {
  readonly #taux: number;

  constructor(taux: number) {
    this.#taux = taux;
  }

  indexe(montantDeLaPremiereAnnee: Montant, annee: number): Montant {
    return this.apres(montantDeLaPremiereAnnee, annee - 1);
  }

  apres(montant: Montant, annees: number): Montant {
    return montant.fois((1 + this.#taux) ** annees);
  }

  avant(montant: Montant, annees: number): Montant {
    return montant.divisePar((1 + this.#taux) ** annees);
  }

  rendementReel(rendementNominal: number): number {
    return (1 + rendementNominal) / (1 + this.#taux) - 1;
  }
}
