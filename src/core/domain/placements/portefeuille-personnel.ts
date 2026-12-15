import type { Pfu } from "../fiscalite/imposition-du-capital.ts";
import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { Horizon } from "../valeurs/horizon.ts";
import type { Inflation } from "../valeurs/inflation.ts";
import { Montant } from "../valeurs/montant.ts";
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

/**
 * Le PEA d'abord, puis un CTO quand le PEA est plein.
 * Ce qui manque une année se paie sur l'épargne des suivantes. @spec bilan::ne-cache-aucune-perte
 */
export class PortefeuillePersonnel implements Placement {
  readonly #epargne: (annee: number) => Montant;
  readonly #regles: ReglesDuPortefeuille;

  /** L'épargne est donnée en euros de la première année. */
  constructor(epargne: (annee: number) => Montant, regles: ReglesDuPortefeuille) {
    this.#epargne = epargne;
    this.#regles = regles;
  }

  valeursNettes(): Montant[] {
    const { horizon, inflation, rendement } = this.#regles;
    const pea = new Compte();
    const cto = new Compte();
    let manque = Montant.ZERO;
    return horizon.annees().map((annee) => {
      pea.croit(rendement);
      cto.croit(rendement);
      if (horizon.estTravaillee(annee)) {
        const disponible = inflation.indexe(this.#epargne(annee), annee).plus(manque);
        manque = disponible.auPlus(Montant.ZERO);
        this.#investit(disponible.auMoins(Montant.ZERO), pea, cto);
      }
      return this.#netDuPea(pea, annee).plus(this.#netDuCto(cto, annee));
    });
  }

  #investit(epargne: Montant, pea: Compte, cto: Compte): void {
    const { placeSurLePea } = this.#regles;
    const versementSurLePea = epargne.auPlus(placeSurLePea.moins(pea.versements()));
    pea.verse(versementSurLePea);
    cto.verse(epargne.moins(versementSurLePea));
  }

  #netDuPea(pea: Compte, annee: number): Montant {
    const { pfu } = this.#regles;
    const impot =
      annee >= ANNEES_AVANT_EXONERATION_DU_PEA
        ? pfu.prelevementsSociaux(pea.gains())
        : pfu.surGains(pea.gains());
    return pea.valeur().moins(impot);
  }

  #netDuCto(cto: Compte, annee: number): Montant {
    const { horizon, impotDesGains } = this.#regles;
    return cto.valeur().moins(impotDesGains.sur(cto.gains(), horizon.ageEnFin(annee)));
  }
}
