const UNITES_PAR_EURO = 10_000;

/**
 * Une somme en euros, immuable. Elle compte des dix-millièmes d'euro entiers :
 * les additions tombent juste, et l'arrondi reste invisible après des dizaines d'années d'intérêts.
 */
export class Montant {
  static readonly ZERO = new Montant(0);

  readonly #unites: number;

  private constructor(unites: number) {
    // un zéro négatif s'afficherait « -0 € »
    const entier = Math.round(unites) + 0;
    if (!Number.isSafeInteger(entier)) throw new Error(`Montant hors limites : ${unites}`);
    this.#unites = entier;
  }

  static euros(euros: number): Montant {
    return new Montant(euros * UNITES_PAR_EURO);
  }

  static somme(montants: readonly Montant[]): Montant {
    return montants.reduce((total, montant) => total.plus(montant), Montant.ZERO);
  }

  plus(autre: Montant): Montant {
    return new Montant(this.#unites + autre.#unites);
  }

  moins(autre: Montant): Montant {
    return new Montant(this.#unites - autre.#unites);
  }

  fois(facteur: number): Montant {
    return new Montant(this.#unites * facteur);
  }

  divisePar(diviseur: number): Montant {
    return new Montant(this.#unites / diviseur);
  }

  auMoins(plancher: Montant): Montant {
    return this.depasse(plancher) ? this : plancher;
  }

  auPlus(plafond: Montant): Montant {
    return this.depasse(plafond) ? plafond : this;
  }

  /** La part au-delà du seuil, nulle en dessous. */
  auDelaDe(seuil: Montant): Montant {
    return this.moins(seuil).auMoins(Montant.ZERO);
  }

  depasse(autre: Montant): boolean {
    return this.#unites > autre.#unites;
  }

  /** Ce montant rapporté à un autre : 0,3 pour 30 € sur 100 €. */
  rapporteA(autre: Montant): number {
    return this.#unites / autre.#unites;
  }

  enEuros(): number {
    return this.#unites / UNITES_PAR_EURO;
  }
}
