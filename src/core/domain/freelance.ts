import type { Dons } from "./fiscalite/dons.ts";
import type { ImpotSurLeRevenu } from "./fiscalite/impot-sur-le-revenu.ts";
import type { RegimeSocial } from "./social/cotisations.ts";
import { Montant } from "./valeurs/montant.ts";

const ITERATIONS = 60;
const MARGE_DE_RECHERCHE = Montant.euros(20_000);

/** Ce que le travail verse à la personne, et ce qu'il en reste une fois l'impôt payé. */
export interface Remuneration {
  net: Montant;
  cotisations: Montant;
  impot: Montant;
  don: Montant;
  netApresImpot: Montant;
  revenuImposable: Montant;
}

export const AUCUNE_REMUNERATION: Remuneration = {
  net: Montant.ZERO,
  cotisations: Montant.ZERO,
  impot: Montant.ZERO,
  don: Montant.ZERO,
  netApresImpot: Montant.ZERO,
  revenuImposable: Montant.ZERO,
};

/** La personne derrière le statut : elle vit, paie son impôt et donne. */
export class Freelance {
  readonly besoinAnnuel: Montant;
  readonly #partDonnee: number;
  readonly #impotSurLeRevenu: ImpotSurLeRevenu;
  readonly #dons: Dons;

  constructor(freelance: {
    besoinAnnuel: Montant;
    partDonnee: number;
    impotSurLeRevenu: ImpotSurLeRevenu;
    dons: Dons;
  }) {
    this.besoinAnnuel = freelance.besoinAnnuel;
    this.#partDonnee = freelance.partDonnee;
    this.#impotSurLeRevenu = freelance.impotSurLeRevenu;
    this.#dons = freelance.dons;
  }

  impotSur(revenuImposable: Montant): Montant {
    return this.#impotSurLeRevenu.sur(revenuImposable);
  }

  revenuImposable(net: Montant, regime: RegimeSocial): Montant {
    return this.#impotSurLeRevenu.revenuApresAbattement(regime.netImposable(net));
  }

  coutDuDon(situation: {
    revenuNet: Montant;
    impotDu: Montant;
    revenuImposable: Montant;
  }): Montant {
    return this.#dons.coutPourLaPersonne(situation);
  }

  /** Tout ce budget part en rémunération. Un budget négatif ne verse rien : la perte reste dans le bilan. */
  remunerationAvec(budget: Montant, regime: RegimeSocial): Remuneration {
    const verse = budget.auMoins(Montant.ZERO);
    const net = regime.netPour(verse);
    const revenuImposable = this.revenuImposable(net, regime);
    const impot = this.impotSur(revenuImposable);
    const netApresImpot = net.moins(impot);
    return {
      net,
      cotisations: verse.moins(net),
      impot,
      don: this.coutDuDon({ revenuNet: netApresImpot, impotDu: impot, revenuImposable }),
      netApresImpot,
      revenuImposable,
    };
  }

  /** Juste de quoi vivre et donner sur ce revenu, sans rien épargner. */
  remunerationPourVivre(regime: RegimeSocial): Remuneration {
    const netApresImpot = this.besoinAnnuel.divisePar(1 - this.#partDonnee);
    const net = this.#netQuiLaisse(netApresImpot, regime);
    return {
      net,
      cotisations: regime.coutDe(net).moins(net),
      impot: net.moins(netApresImpot),
      don: netApresImpot.moins(this.besoinAnnuel),
      netApresImpot,
      revenuImposable: this.revenuImposable(net, regime),
    };
  }

  #netQuiLaisse(netApresImpot: Montant, regime: RegimeSocial): Montant {
    let tropPeu = netApresImpot;
    let assez = netApresImpot.fois(2).plus(MARGE_DE_RECHERCHE);
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      const milieu = tropPeu.plus(assez).divisePar(2);
      const reste = milieu.moins(this.impotSur(this.revenuImposable(milieu, regime)));
      if (netApresImpot.depasse(reste)) tropPeu = milieu;
      else assez = milieu;
    }
    return assez;
  }
}
