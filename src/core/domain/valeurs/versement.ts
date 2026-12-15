import type { Inflation } from "./inflation.ts";
import { Montant } from "./montant.ts";

/** De l'argent disponible, prêt à être placé. Il n'est jamais négatif : un compte n'accepte rien d'autre. */
export class Versement {
  static readonly NUL = new Versement(Montant.ZERO);

  readonly montant: Montant;

  private constructor(montant: Montant) {
    this.montant = montant;
  }

  static de(montant: Montant): Versement {
    if (Montant.ZERO.depasse(montant))
      throw new Error(`On ne peut pas verser une perte : ${montant.enEuros()} €`);
    return new Versement(montant);
  }

  indexe(inflation: Inflation, annee: number): Versement {
    return new Versement(inflation.indexe(this.montant, annee));
  }

  /** Ce qui tient dans la place restante, puis ce qui déborde. */
  remplit(place: Montant): { dedans: Versement; deborde: Versement } {
    const dedans = this.montant.auPlus(place.auMoins(Montant.ZERO));
    return { dedans: new Versement(dedans), deborde: new Versement(this.montant.moins(dedans)) };
  }
}
