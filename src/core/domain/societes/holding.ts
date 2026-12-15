import type { ImpotSurLesSocietes } from "../fiscalite/impot-sur-les-societes.ts";
import type { Loi } from "../fiscalite/loi.ts";
import type { Horizon } from "../valeurs/horizon.ts";
import type { Inflation } from "../valeurs/inflation.ts";
import { Montant } from "../valeurs/montant.ts";
import type { PorteurDeTitres } from "./porteur-de-titres.ts";
import type { SocieteDExploitation } from "./societe-d-exploitation.ts";

/** Reçoit les dividendes de la société d'exploitation et les place. */
export class Holding implements PorteurDeTitres {
  readonly #filiale: SocieteDExploitation;
  readonly #surcout: Montant;
  readonly #regles: Loi["holding"];
  readonly #impot: ImpotSurLesSocietes;
  readonly #horizon: Horizon;
  readonly #inflation: Inflation;

  constructor(holding: {
    filiale: SocieteDExploitation;
    surcout: Montant;
    regles: Loi["holding"];
    impot: ImpotSurLesSocietes;
    horizon: Horizon;
    inflation: Inflation;
  }) {
    this.#filiale = holding.filiale;
    this.#surcout = holding.surcout;
    this.#regles = holding.regles;
    this.#impot = holding.impot;
    this.#horizon = holding.horizon;
    this.#inflation = holding.inflation;
  }

  /** Les dividendes reçus sont exonérés, sauf la quote-part du régime mère-fille. */
  resultatAvantPlacement(annee: number): Montant {
    return this.versement(annee).fois(this.#regles.quotePartMereFille);
  }

  impotDejaPaye(): Montant {
    return Montant.ZERO;
  }

  /** Après l'arrêt, une seule des deux sociétés subsiste. */
  frais(annee: number): Montant {
    return this.#horizon.estTravaillee(annee)
      ? this.#inflation.indexe(this.#surcout, annee)
      : this.#filiale.frais(annee);
  }

  versement(annee: number): Montant {
    return this.#filiale.versement(annee);
  }

  /** L'IS de la première année, avant tout gain de placement. */
  premierImpot(): Montant {
    return this.#impot.sur(this.resultatAvantPlacement(1).moins(this.frais(1)));
  }
}
