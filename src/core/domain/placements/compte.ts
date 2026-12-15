import { Montant } from "../valeurs/montant.ts";
import { Versement } from "../valeurs/versement.ts";

/** Un compte qui grossit avec ses gains, sans frottement fiscal tant qu'on ne retire rien. */
export class Compte {
  static readonly VIDE = new Compte(Montant.ZERO, Montant.ZERO);

  readonly valeur: Montant;
  readonly versements: Montant;

  private constructor(valeur: Montant, versements: Montant) {
    this.valeur = valeur;
    this.versements = versements;
  }

  static ouvertAvec({ montant }: Versement): Compte {
    return new Compte(montant, montant);
  }

  /** Le même compte un an plus tard : l'argent versé en fin d'année n'a encore rien rapporté. */
  apresUnAn(rendement: number, { montant }: Versement = Versement.NUL): Compte {
    return new Compte(this.valeur.fois(1 + rendement).plus(montant), this.versements.plus(montant));
  }

  gains(): Montant {
    return this.valeur.auDelaDe(this.versements);
  }
}
