import type { Montant } from "../valeurs/montant.ts";
import type { Loi } from "./loi.ts";

/** Cotisation maladie due sur les revenus du capital, faute de revenus d'activité ou de pension. */
export class TaxePuma {
  readonly #regles: Loi["taxePuma"];

  constructor(regles: Loi["taxePuma"]) {
    this.#regles = regles;
  }

  sur(revenusDuCapital: Montant): Montant {
    return revenusDuCapital.auDelaDe(this.#regles.seuil).fois(this.#regles.taux);
  }
}
