/** Une somme en euros, immuable. */
export class Montant {
  static readonly ZERO = new Montant(0);

  readonly #euros: number;

  private constructor(euros: number) {
    this.#euros = euros;
  }

  static euros(euros: number): Montant {
    if (!Number.isFinite(euros)) throw new Error(`Montant illisible : ${euros}`);
    return new Montant(euros);
  }

  static somme(montants: readonly Montant[]): Montant {
    return montants.reduce((total, montant) => total.plus(montant), Montant.ZERO);
  }

  plus(autre: Montant): Montant {
    return new Montant(this.#euros + autre.#euros);
  }

  moins(autre: Montant): Montant {
    return new Montant(this.#euros - autre.#euros);
  }

  fois(facteur: number): Montant {
    return Montant.euros(this.#euros * facteur);
  }

  divisePar(diviseur: number): Montant {
    return Montant.euros(this.#euros / diviseur);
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
    return this.#euros > autre.#euros;
  }

  /** Ce montant rapporté à un autre : 0,3 pour 30 € sur 100 €. */
  rapporteA(autre: Montant): number {
    return this.#euros / autre.#euros;
  }

  enEuros(): number {
    return this.#euros;
  }
}
