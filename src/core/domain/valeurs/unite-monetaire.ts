import type { Inflation } from "./inflation.ts";
import type { Montant } from "./montant.ts";

/** L'unité dans laquelle le freelance lit ses résultats. */
export interface UniteMonetaire {
  depuisEurosCourants(montant: Montant, annees: number): Montant;
  depuisEurosConstants(montant: Montant, annees: number): Montant;
}

/** Le pouvoir d'achat d'aujourd'hui. */
export class EurosConstants implements UniteMonetaire {
  readonly #inflation: Inflation;

  constructor(inflation: Inflation) {
    this.#inflation = inflation;
  }

  depuisEurosCourants(montant: Montant, annees: number): Montant {
    return this.#inflation.avant(montant, annees);
  }

  depuisEurosConstants(montant: Montant): Montant {
    return montant;
  }
}

/** Les sommes telles qu'elles seront affichées sur les comptes. */
export class EurosCourants implements UniteMonetaire {
  readonly #inflation: Inflation;

  constructor(inflation: Inflation) {
    this.#inflation = inflation;
  }

  depuisEurosCourants(montant: Montant): Montant {
    return montant;
  }

  depuisEurosConstants(montant: Montant, annees: number): Montant {
    return this.#inflation.apres(montant, annees);
  }
}
