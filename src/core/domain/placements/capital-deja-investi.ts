import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { Horizon } from "../valeurs/horizon.ts";
import type { Montant } from "../valeurs/montant.ts";
import { Compte } from "./compte.ts";
import type { Placement } from "./placement.ts";

/** Ce que le freelance possède au départ, sur un CTO : le même pour toutes les stratégies. */
export class CapitalDejaInvesti implements Placement {
  readonly #capital: Montant;
  readonly #rendement: number;
  readonly #impotDesGains: ImpotDeSortie;
  readonly #horizon: Horizon;

  constructor(placement: {
    capital: Montant;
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
    const cto = new Compte();
    cto.verse(this.#capital);
    return this.#horizon.annees().map((annee) => {
      cto.croit(this.#rendement);
      return cto
        .valeur()
        .moins(this.#impotDesGains.sur(cto.gains(), this.#horizon.ageEnFin(annee)));
    });
  }
}
