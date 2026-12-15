import type { Pfu } from "../fiscalite/imposition-du-capital.ts";
import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { Horizon } from "../valeurs/horizon.ts";
import type { Inflation } from "../valeurs/inflation.ts";
import type { Montant } from "../valeurs/montant.ts";
import { Versement } from "../valeurs/versement.ts";
import { Compte } from "./compte.ts";
import type { Placement } from "./placement.ts";

const ANNEES_AVANT_EXONERATION_DU_PEA = 5;

interface ReglesDuPortefeuille {
  horizon: Horizon;
  inflation: Inflation;
  rendement: number;
  placeSurLePea: Montant;
  pfu: Pfu;
  impotDesGains: ImpotDeSortie;
}

interface Comptes {
  readonly pea: Compte;
  readonly cto: Compte;
}

/** Le PEA d'abord, puis un CTO quand le PEA est plein. */
export class PortefeuillePersonnel implements Placement {
  readonly #versements: readonly Versement[];
  readonly #regles: ReglesDuPortefeuille;

  /** Un versement par année de travail, en euros de la première année. */
  constructor(versements: readonly Versement[], regles: ReglesDuPortefeuille) {
    this.#versements = versements;
    this.#regles = regles;
  }

  valeursNettes(): Montant[] {
    return this.#regles.horizon
      .parcours<Comptes>({ pea: Compte.VIDE, cto: Compte.VIDE }, (comptes, annee) =>
        this.#apresUnAn(comptes, annee),
      )
      .map(({ pea, cto }, index) =>
        this.#netDuPea(pea, index + 1).plus(this.#netDuCto(cto, index + 1)),
      );
  }

  #apresUnAn({ pea, cto }: Comptes, annee: number): Comptes {
    const { inflation, placeSurLePea, rendement } = this.#regles;
    const versement = this.#versements[annee - 1] ?? Versement.NUL;
    const { dedans, deborde } = versement
      .indexe(inflation, annee)
      .remplit(placeSurLePea.moins(pea.versements));
    return { pea: pea.apresUnAn(rendement, dedans), cto: cto.apresUnAn(rendement, deborde) };
  }

  #netDuPea(pea: Compte, annee: number): Montant {
    const { pfu } = this.#regles;
    const impot =
      annee >= ANNEES_AVANT_EXONERATION_DU_PEA
        ? pfu.prelevementsSociaux(pea.gains())
        : pfu.surGains(pea.gains());
    return pea.valeur.moins(impot);
  }

  #netDuCto(cto: Compte, annee: number): Montant {
    const { horizon, impotDesGains } = this.#regles;
    return cto.valeur.moins(impotDesGains.sur(cto.gains(), horizon.ageEnFin(annee)));
  }
}
