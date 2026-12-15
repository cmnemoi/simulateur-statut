import type { Montant } from "./valeurs/montant.ts";

/** Ce que le freelance facture et dépense chaque année pour travailler. */
export class Activite {
  readonly joursParAn: number;
  readonly joursSousLePlafond: number;
  readonly chiffreDAffaires: Montant;
  readonly chiffreDAffairesSousLePlafond: Montant;
  readonly depensesPro: Montant;
  readonly assurances: Montant;
  readonly plafondMicro: Montant;

  constructor(activite: {
    tjm: Montant;
    joursParAn: number;
    depensesPro: Montant;
    assurances: Montant;
    plafondMicro: Montant;
  }) {
    const { tjm, joursParAn, plafondMicro } = activite;
    this.joursParAn = joursParAn;
    this.joursSousLePlafond = Math.min(joursParAn, Math.floor(plafondMicro.rapporteA(tjm)));
    this.chiffreDAffaires = tjm.fois(joursParAn);
    this.chiffreDAffairesSousLePlafond = tjm.fois(this.joursSousLePlafond);
    this.depensesPro = activite.depensesPro;
    this.assurances = activite.assurances;
    this.plafondMicro = plafondMicro;
  }

  depasseLePlafondMicro(): boolean {
    return this.chiffreDAffaires.depasse(this.plafondMicro);
  }

  joursAuDelaDuPlafond(): number {
    return this.joursParAn - this.joursSousLePlafond;
  }

  depenses(): Montant {
    return this.depensesPro.plus(this.assurances);
  }
}
