import type { ImpotSurLeRevenu } from "./fiscalite/impot-sur-le-revenu.ts";
import type { Loi } from "./fiscalite/loi.ts";
import { Montant } from "./valeurs/montant.ts";

/** La pièce où le freelance travaille chez lui, payée par sa société. */
export interface BureauADomicile {
  readonly loyerAnnuel: Montant;
  impotSurLeLoyer(autresRevenusImposables: Montant): Montant;
}

/** Le loyer versé est un revenu foncier, imposé au micro-foncier. */
export class BureauSousLoue implements BureauADomicile {
  readonly loyerAnnuel: Montant;
  readonly #regles: Loi["microFoncier"];
  readonly #impotSurLeRevenu: ImpotSurLeRevenu;

  constructor(
    loyerAnnuel: Montant,
    regles: Loi["microFoncier"],
    impotSurLeRevenu: ImpotSurLeRevenu,
  ) {
    this.loyerAnnuel = loyerAnnuel;
    this.#regles = regles;
    this.#impotSurLeRevenu = impotSurLeRevenu;
  }

  impotSurLeLoyer(autresRevenusImposables: Montant): Montant {
    const imposable = this.loyerAnnuel.fois(1 - this.#regles.abattement);
    return this.#impotSurLeRevenu
      .sur(autresRevenusImposables.plus(imposable))
      .moins(this.#impotSurLeRevenu.sur(autresRevenusImposables))
      .plus(imposable.fois(this.#regles.prelevementsSociaux));
  }
}

/** La société rembourse une part du loyer du freelance, sans impôt pour lui. */
export class BureauRembourse implements BureauADomicile {
  readonly loyerAnnuel: Montant;

  constructor(loyerAnnuel: Montant) {
    this.loyerAnnuel = loyerAnnuel;
  }

  impotSurLeLoyer(): Montant {
    return Montant.ZERO;
  }
}
