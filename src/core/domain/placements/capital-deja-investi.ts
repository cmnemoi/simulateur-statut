import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { Horizon } from "../valeurs/horizon.ts";
import type { Montant } from "../valeurs/montant.ts";
import type { Versement } from "../valeurs/versement.ts";
import { Compte } from "./compte.ts";
import type { Placement } from "./placement.ts";

/** Ce que le freelance possède au départ, sur un CTO : le même pour toutes les stratégies. */
export class CapitalDejaInvesti implements Placement {
  readonly #capital: Versement;
  readonly #rendement: number;
  readonly #impotDesGains: ImpotDeSortie;
  readonly #horizon: Horizon;

  constructor(placement: {
    capital: Versement;
    rendement: number;
    impotDesGains: ImpotDeSortie;
    horizon: Horizon;
  }) {
    this.#capital = placement.capital;
    this.#rendement = placement.rendement;
    this.#impotDesGains = placement.impotDesGains;
    this.#horizon = placement.horizon;
  }

  valeursNettes(): Montant[] {
    return this.#horizon
      .parcours(Compte.ouvertAvec(this.#capital), (cto) => cto.apresUnAn(this.#rendement))
      .map((cto, index) =>
        cto.valeur.moins(this.#impotDesGains.sur(cto.gains(), this.#horizon.ageEnFin(index + 1))),
      );
  }
}
