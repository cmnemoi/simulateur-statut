import { type Contexte, contexteDe } from "./contexte.ts";
import type { Loi } from "./fiscalite/loi.ts";
import type { Reglages } from "./reglages.ts";
import { Carriere } from "./social/pension.ts";
import type { TauxDeCotisations } from "./social/taux-de-cotisations.ts";
import { CatalogueDeStrategies } from "./strategies/catalogue-de-strategies.ts";
import type { CleDeStrategie } from "./strategies/strategie.ts";
import { Trajectoire } from "./trajectoire.ts";
import { Montant } from "./valeurs/montant.ts";

/** Les revenus dont le moteur officiel doit calculer les cotisations, en euros par an. */
export interface NiveauxDeRevenu {
  gerantPourVivre: number;
  salariePourVivre: number;
  besoinAnnuel: number;
  budgetDuGerant: number;
  chiffreDAffaires: number;
  chiffreDAffairesSousLePlafond: number;
  budgetDuPortage: number;
  budgetDuSurplusEnPortage: number;
}

/** Le même freelance suit chaque stratégie ; on compare ce qu'il garde. */
export class Simulation {
  readonly contexte: Contexte;
  readonly #taux: TauxDeCotisations;

  constructor(reglages: Reglages, loi: Loi, taux: TauxDeCotisations) {
    this.contexte = contexteDe(reglages, loi, taux);
    this.#taux = taux;
  }

  /** De la plus avantageuse à la moins avantageuse. @spec classement::suit-le-patrimoine-net */
  classement(retenues: readonly CleDeStrategie[]): Trajectoire[] {
    const { horizon, reglages } = this.contexte;
    const carriere =
      this.#taux.retraite &&
      new Carriere(this.#taux.retraite, horizon, reglages.trimestresDejaValides);
    return new CatalogueDeStrategies(this.contexte)
      .toutes()
      .filter((strategie) => retenues.includes(strategie.cle))
      .map(
        (strategie) =>
          new Trajectoire(
            strategie,
            carriere?.pension(strategie.droitsAPension()) ?? null,
            this.contexte,
          ),
      )
      .toSorted(
        (une, autre) => autre.patrimoineFinal().enEuros() - une.patrimoineFinal().enEuros(),
      );
  }

  /** Ces niveaux dépendent des taux, qui dépendent de ces niveaux : quelques tours suffisent à les accorder. */
  niveauxDeRevenu(): NiveauxDeRevenu {
    const { activite, cotisations, freelance, reglages } = this.contexte;
    const { chiffreDAffaires, chiffreDAffairesSousLePlafond } = activite;
    const partDuPortage = 1 - reglages.fraisDeGestionDuPortage;
    return {
      gerantPourVivre: freelance.remunerationPourVivre(cotisations.gerantPourVivre).net.enEuros(),
      salariePourVivre: freelance.remunerationPourVivre(cotisations.salarie).net.enEuros(),
      besoinAnnuel: freelance.besoinAnnuel.enEuros(),
      budgetDuGerant: chiffreDAffaires
        .moins(Montant.euros(reglages.fraisDeComptable))
        .moins(activite.depenses())
        .enEuros(),
      chiffreDAffaires: chiffreDAffaires.enEuros(),
      chiffreDAffairesSousLePlafond: chiffreDAffairesSousLePlafond.enEuros(),
      budgetDuPortage: chiffreDAffaires
        .fois(partDuPortage)
        .auDelaDe(activite.depensesPro)
        .enEuros(),
      budgetDuSurplusEnPortage: chiffreDAffaires
        .moins(chiffreDAffairesSousLePlafond)
        .fois(partDuPortage)
        .enEuros(),
    };
  }
}
