import { Montant } from "./montant.ts";
import { Versement } from "./versement.ts";

/**
 * Ce qu'une année laisse au freelance, ou ce qui lui manque.
 * Un solde ne sait pas effacer une perte : `enVersements` est le seul moyen d'en tirer de l'argent à placer.
 * @spec bilan::ne-cache-aucune-perte
 */
export class Solde {
  readonly #montant: Montant;

  constructor(gains: Montant, pertes: Montant) {
    this.#montant = gains.moins(pertes);
  }

  /**
   * Ce que le freelance peut placer chaque année, sans jamais manquer de quoi vivre.
   * Un manque se paie d'abord sur les années d'avant, mises de côté, puis sur les suivantes.
   * @spec micro::met-de-cote-pour-l-annee-basse
   */
  static enVersements(soldes: readonly Solde[]): Versement[] {
    const montants = soldes.map((solde) => solde.#montant);
    const avant = reporteLesManques(montants.toReversed(), Montant.ZERO);
    const apres = reporteLesManques(avant.restes.toReversed(), avant.manque);
    return apres.restes.map((reste) => Versement.de(reste));
  }

  /** La part du freelance quand le surplus reste dans sa société. Un manque, lui, reste entier. */
  limiteA(partDuFreelance: Montant): Solde {
    return new Solde(this.#montant.auPlus(partDuFreelance), Montant.ZERO);
  }

  depasse(seuil: Montant): boolean {
    return this.#montant.depasse(seuil);
  }

  enEuros(): number {
    return this.#montant.enEuros();
  }
}

function reporteLesManques(
  montants: readonly Montant[],
  manqueInitial: Montant,
): { restes: Montant[]; manque: Montant } {
  let manque = manqueInitial;
  const restes = montants.map((montant) => {
    const total = montant.plus(manque);
    manque = total.auPlus(Montant.ZERO);
    return total.moins(manque);
  });
  return { restes, manque };
}
