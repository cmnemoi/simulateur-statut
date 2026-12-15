import { Montant } from "./valeurs/montant.ts";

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
  /** Ce que la société dépense sans l'avoir gagné : ce trou reste dans la société. */
  perteDeLaSociete?: Montant;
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
  readonly #perteDeLaSociete: Montant;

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
    this.#perteDeLaSociete = repartition.perteDeLaSociete ?? Montant.ZERO;
  }

  resteAInvestir(): Montant {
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
    return this.chiffreDAffaires.plus(this.#perteDeLaSociete).moins(Montant.somme(sorties));
  }

  /** @spec classement::signale-le-deficit */
  estEnDeficit(): boolean {
    return !this.resteAInvestir().depasse(UN_CENTIME);
  }

  /** Une année moyenne, quand cette part des années ressemble à l'autre bilan. */
  melangeAvec(autre: BilanAnnuel, partDeLAutre: number): BilanAnnuel {
    const moyenne = (ici: Montant, ailleurs: Montant) =>
      ici.fois(1 - partDeLAutre).plus(ailleurs.fois(partDeLAutre));
    const postes = <Nature extends string>(
      ici: readonly Poste<Nature>[],
      ailleurs: readonly Poste<Nature>[],
    ) =>
      ici.map(({ nature, montant }) => ({
        nature,
        montant: moyenne(montant, totalDe(ailleurs.filter((poste) => poste.nature === nature))),
      }));
    return new BilanAnnuel({
      chiffreDAffaires: moyenne(this.chiffreDAffaires, autre.chiffreDAffaires),
      netApresImpot: moyenne(this.netApresImpot, autre.netApresImpot),
      depenses: moyenne(this.depenses, autre.depenses),
      frais: postes(this.frais, autre.frais),
      cotisations: postes(this.cotisations, autre.cotisations),
      impots: postes(this.impots, autre.impots),
      dons: moyenne(this.dons, autre.dons),
      vie: moyenne(this.vie, autre.vie),
    });
  }
}

export function totalDe(postes: readonly Poste<string>[]): Montant {
  return Montant.somme(postes.map((poste) => poste.montant));
}
