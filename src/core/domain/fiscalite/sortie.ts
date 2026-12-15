import type { Cotisations } from "../social/cotisations.ts";
import { Montant } from "../valeurs/montant.ts";
import type { ImpositionDuCapital } from "./imposition-du-capital.ts";
import type { TaxePuma } from "./taxe-puma.ts";

const ITERATIONS = 40;

type Prelevement = (retrait: Montant) => Montant;

/** Le taux payé sur un retrait, qui baisse quand la pension arrête la taxe PUMa. */
export class ImpotDeSortie {
  readonly tauxAvantLaPension: number;
  readonly #tauxPendantLaPension: number;
  readonly #ageDeLaPension: number;

  constructor(taux: { avantLaPension: number; pendantLaPension: number; ageDeLaPension: number }) {
    this.tauxAvantLaPension = taux.avantLaPension;
    this.#tauxPendantLaPension = taux.pendantLaPension;
    this.#ageDeLaPension = taux.ageDeLaPension;
  }

  sur(retrait: Montant, age: number): Montant {
    return retrait.fois(
      age >= this.#ageDeLaPension ? this.#tauxPendantLaPension : this.tauxAvantLaPension,
    );
  }
}

/**
 * Après l'arrêt, le freelance retire chaque année de quoi vivre, impôts payés.
 * Le taux de sortie est celui de ce retrait, avec l'imposition la moins chère.
 * @spec sortie::garde-l-option-la-moins-chere
 */
export class Sortie {
  readonly #besoinAnnuel: Montant;
  readonly #impositions: readonly ImpositionDuCapital[];
  readonly #taxePuma: TaxePuma;
  readonly #ageDeLaPension: number;

  constructor(contexte: {
    besoinAnnuel: Montant;
    impositions: readonly ImpositionDuCapital[];
    taxePuma: TaxePuma;
    ageDeLaPension: number;
  }) {
    this.#besoinAnnuel = contexte.besoinAnnuel;
    this.#impositions = contexte.impositions;
    this.#taxePuma = contexte.taxePuma;
    this.#ageDeLaPension = contexte.ageDeLaPension;
  }

  dividendes(): ImpotDeSortie {
    return this.#avecTaxePuma((imposition, retrait) => imposition.surDividendes(retrait));
  }

  /** On suppose que le retrait n'est fait que de gains : prudent, car les versements ne sont pas taxés. */
  gains(): ImpotDeSortie {
    return this.#avecTaxePuma((imposition, retrait) => imposition.surGains(retrait));
  }

  /** Ces dividendes paient des cotisations : ils comptent comme activité et évitent la taxe PUMa. */
  dividendesDeGerant(cotisations: Cotisations): ImpotDeSortie {
    const taux = this.#tauxLePlusBas((imposition, retrait) =>
      imposition.surDividendesDeGerant(retrait, cotisations.surDividendesDEurl(retrait)),
    );
    return this.#impotDeSortie(taux, taux);
  }

  /** @spec sortie::arrete-la-taxe-puma-a-la-pension */
  #avecTaxePuma(
    impot: (imposition: ImpositionDuCapital, retrait: Montant) => Montant,
  ): ImpotDeSortie {
    const avecTaxe = this.#tauxLePlusBas((imposition, retrait) =>
      impot(imposition, retrait).plus(this.#taxePuma.sur(retrait)),
    );
    return this.#impotDeSortie(avecTaxe, this.#tauxLePlusBas(impot));
  }

  #impotDeSortie(avantLaPension: number, pendantLaPension: number): ImpotDeSortie {
    return new ImpotDeSortie({
      avantLaPension,
      pendantLaPension,
      ageDeLaPension: this.#ageDeLaPension,
    });
  }

  #tauxLePlusBas(impot: (imposition: ImpositionDuCapital, retrait: Montant) => Montant): number {
    return Math.min(
      ...this.#impositions.map((imposition) =>
        this.#tauxPourVivre((retrait) => impot(imposition, retrait)),
      ),
    );
  }

  /** Cherche le retrait qui, une fois le prélèvement payé, laisse exactement de quoi vivre. */
  #tauxPourVivre(prelevement: Prelevement): number {
    const tauxSur = (retrait: Montant) => prelevement(retrait).rapporteA(retrait);
    let retrait = this.#besoinAnnuel;
    for (let iteration = 0; iteration < ITERATIONS; iteration++)
      retrait = this.#besoinAnnuel.divisePar(1 - tauxSur(retrait));
    return tauxSur(retrait);
  }
}
