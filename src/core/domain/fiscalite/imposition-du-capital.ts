import type { CotisationsSurDividendes } from "../social/cotisations.ts";
import { Montant } from "../valeurs/montant.ts";
import type { ImpotSurLeRevenu } from "./impot-sur-le-revenu.ts";
import type { Loi } from "./loi.ts";

/** Une façon d'imposer ce que le freelance retire de son capital. */
export interface ImpositionDuCapital {
  surDividendes(dividendes: Montant): Montant;
  /** Les cotisations de gérant d'EURL remplacent les prélèvements sociaux. */
  surDividendesDeGerant(dividendes: Montant, cotisations: CotisationsSurDividendes): Montant;
  surGains(gains: Montant): Montant;
}

/** Prélèvement forfaitaire unique. @spec loi::concorde-avec-le-moteur-officiel */
export class Pfu implements ImpositionDuCapital {
  readonly #regles: Loi["capital"];

  constructor(regles: Loi["capital"]) {
    this.#regles = regles;
  }

  get tauxDesPrelevementsSociaux(): number {
    return this.#regles.prelevementsSociaux;
  }

  impotSeul(revenus: Montant): Montant {
    return revenus.fois(this.#regles.tauxForfaitaire);
  }

  prelevementsSociaux(revenus: Montant): Montant {
    return revenus.fois(this.#regles.prelevementsSociaux);
  }

  surDividendes(dividendes: Montant): Montant {
    return this.impotSeul(dividendes).plus(this.prelevementsSociaux(dividendes));
  }

  surDividendesDeGerant(dividendes: Montant, cotisations: CotisationsSurDividendes): Montant {
    return this.impotSeul(dividendes).plus(cotisations.total);
  }

  surGains(gains: Montant): Montant {
    return this.surDividendes(gains);
  }
}

/** Option pour le barème de l'impôt sur le revenu. @spec loi::concorde-avec-le-moteur-officiel */
export class OptionBareme implements ImpositionDuCapital {
  readonly #regles: Loi["capital"];
  readonly #impotSurLeRevenu: ImpotSurLeRevenu;

  constructor(regles: Loi["capital"], impotSurLeRevenu: ImpotSurLeRevenu) {
    this.#regles = regles;
    this.#impotSurLeRevenu = impotSurLeRevenu;
  }

  dividendesImposables(dividendes: Montant): Montant {
    return dividendes.fois(1 - this.#regles.abattementDesDividendes - this.#regles.csgDeductible);
  }

  surDividendes(dividendes: Montant): Montant {
    return this.#impotSurLeRevenu
      .sur(this.dividendesImposables(dividendes))
      .plus(dividendes.fois(this.#regles.prelevementsSociaux));
  }

  surDividendesDeGerant(dividendes: Montant, cotisations: CotisationsSurDividendes): Montant {
    const imposables = dividendes
      .fois(1 - this.#regles.abattementDesDividendes)
      .auDelaDe(cotisations.csgDeductible);
    return this.#impotSurLeRevenu.sur(imposables).plus(cotisations.total);
  }

  surGains(gains: Montant): Montant {
    return this.#impotSurLeRevenu
      .sur(gains.fois(1 - this.#regles.csgDeductible))
      .plus(gains.fois(this.#regles.prelevementsSociaux));
  }
}
