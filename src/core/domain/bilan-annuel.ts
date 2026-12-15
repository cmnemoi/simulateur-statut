import { Montant } from "./valeurs/montant.ts";
import { Solde } from "./valeurs/solde.ts";

export type Frais = "comptable" | "micro" | "gestionDuPortage";
export type Charge = "chiffreDAffaires" | "remuneration" | "dividendes" | "taxePuma";
export type Impot = "revenu" | "societe" | "dividendes" | "loyer";

export interface Poste<Nature extends string> {
  nature: Nature;
  montant: Montant;
}

/** Les dividendes versés à une holding, et ce qu'elle paie avant de les placer. */
export interface PassageParLaHolding {
  dividendes: Montant;
  frais: Montant;
  impot: Montant;
  /** L'administration peut réclamer des cotisations sur ces dividendes : on le rappelle. */
  evitentDesCotisations: boolean;
}

interface Repartition {
  chiffreDAffaires: Montant;
  netApresImpot: Montant;
  depenses: Montant;
  frais: readonly Poste<Frais>[];
  cotisations: readonly Poste<Charge>[];
  impots: readonly Poste<Impot>[];
  dons: Montant;
  vie: Montant;
  /** Déduit par la société, puis touché par le freelance : il ne change pas le reste à investir. */
  loyerDuBureau?: Montant;
  holding?: PassageParLaHolding;
}

const UN_CENTIME = Montant.euros(0.01);

/** Où va chaque euro facturé dans l'année. @spec bilan::repartit-chaque-euro */
export class BilanAnnuel {
  readonly chiffreDAffaires: Montant;
  readonly netApresImpot: Montant;
  readonly depenses: Montant;
  readonly frais: readonly Poste<Frais>[];
  readonly cotisations: readonly Poste<Charge>[];
  readonly impots: readonly Poste<Impot>[];
  readonly dons: Montant;
  readonly vie: Montant;
  readonly loyerDuBureau: Montant;
  readonly holding: PassageParLaHolding | null;

  constructor(repartition: Repartition) {
    this.chiffreDAffaires = repartition.chiffreDAffaires;
    this.netApresImpot = repartition.netApresImpot;
    this.depenses = repartition.depenses;
    this.frais = repartition.frais;
    this.cotisations = repartition.cotisations;
    this.impots = repartition.impots;
    this.dons = repartition.dons;
    this.vie = repartition.vie;
    this.loyerDuBureau = repartition.loyerDuBureau ?? Montant.ZERO;
    this.holding = repartition.holding ?? null;
  }

  /** Le bilan moyen de plusieurs années d'une même stratégie. */
  static moyenne(bilans: readonly [BilanAnnuel, ...BilanAnnuel[]]): BilanAnnuel {
    const [modele] = bilans;
    const moyenne = (lit: (bilan: BilanAnnuel) => Montant) =>
      Montant.somme(bilans.map(lit)).divisePar(bilans.length);
    const postes = <Nature extends string>(lit: (bilan: BilanAnnuel) => readonly Poste<Nature>[]) =>
      lit(modele).map(({ nature }) => ({
        nature,
        montant: moyenne((bilan) => totalDe(lit(bilan).filter((poste) => poste.nature === nature))),
      }));
    const deLaHolding = (lit: (holding: PassageParLaHolding) => Montant) =>
      moyenne(({ holding }) => (holding ? lit(holding) : Montant.ZERO));
    return new BilanAnnuel({
      chiffreDAffaires: moyenne((bilan) => bilan.chiffreDAffaires),
      netApresImpot: moyenne((bilan) => bilan.netApresImpot),
      depenses: moyenne((bilan) => bilan.depenses),
      frais: postes((bilan) => bilan.frais),
      cotisations: postes((bilan) => bilan.cotisations),
      impots: postes((bilan) => bilan.impots),
      dons: moyenne((bilan) => bilan.dons),
      vie: moyenne((bilan) => bilan.vie),
      loyerDuBureau: moyenne((bilan) => bilan.loyerDuBureau),
      ...(modele.holding && {
        holding: {
          dividendes: deLaHolding((holding) => holding.dividendes),
          frais: deLaHolding((holding) => holding.frais),
          impot: deLaHolding((holding) => holding.impot),
          evitentDesCotisations: modele.holding.evitentDesCotisations,
        },
      }),
    });
  }

  /** Ce qui reste à investir, ou ce qui manque, où que soit la perte. */
  solde(): Solde {
    const sorties = [
      this.depenses,
      totalDe(this.frais),
      totalDe(this.cotisations),
      totalDe(this.impots),
      this.dons,
      this.vie,
      this.holding?.frais ?? Montant.ZERO,
      this.holding?.impot ?? Montant.ZERO,
    ];
    return new Solde(this.chiffreDAffaires, Montant.somme(sorties));
  }

  /** Quand le reste est placé en société, seul le loyer du bureau, une fois imposé, arrive chez le freelance. */
  soldeHorsSociete(): Solde {
    const impotSurLeLoyer = totalDe(this.impots.filter(({ nature }) => nature === "loyer"));
    return this.solde().limiteA(this.loyerDuBureau.moins(impotSurLeLoyer));
  }

  /** @spec classement::signale-le-deficit */
  estEnDeficit(): boolean {
    return !this.solde().depasse(UN_CENTIME);
  }
}

export function totalDe(postes: readonly Poste<string>[]): Montant {
  return Montant.somme(postes.map((poste) => poste.montant));
}
