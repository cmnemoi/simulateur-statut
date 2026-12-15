import { Montant } from "../valeurs/montant.ts";
import type { Loi } from "./loi.ts";

/** @spec loi::concorde-avec-le-moteur-officiel */
export class ImpotSurLeRevenu {
  readonly #regles: Loi["impotSurLeRevenu"];

  constructor(regles: Loi["impotSurLeRevenu"]) {
    this.#regles = regles;
  }

  /** L'impôt d'une personne seule : barème, puis décote. */
  sur(revenuImposable: Montant): Montant {
    const impotBrut = this.#bareme(revenuImposable);
    const { forfait, taux } = this.#regles.decote;
    return impotBrut.auDelaDe(forfait.moins(impotBrut.fois(taux)).auMoins(Montant.ZERO));
  }

  /** Salaire ou rémunération de gérant, après l'abattement pour frais professionnels. */
  revenuApresAbattement(remunerationImposable: Montant): Montant {
    const { taux, plancher, plafond } = this.#regles.abattementDesSalaires;
    return remunerationImposable.auDelaDe(
      remunerationImposable.fois(taux).auMoins(plancher).auPlus(plafond),
    );
  }

  #bareme(revenuImposable: Montant): Montant {
    let impot = Montant.ZERO;
    let debutDeLaTranche = Montant.ZERO;
    for (const { plafond, taux } of this.#regles.tranches) {
      const finDuRevenu = plafond ? revenuImposable.auPlus(plafond) : revenuImposable;
      impot = impot.plus(finDuRevenu.auDelaDe(debutDeLaTranche).fois(taux));
      if (!plafond) break;
      debutDeLaTranche = plafond;
    }
    return impot;
  }
}
