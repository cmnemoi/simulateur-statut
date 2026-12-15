import type { Activite } from "../activite.ts";
import { BilanAnnuel } from "../bilan-annuel.ts";
import type { Loi } from "../fiscalite/loi.ts";
import type { Freelance } from "../freelance.ts";
import type { Cotisations } from "../social/cotisations.ts";
import type { RevenuCotise } from "../social/taux-de-cotisations.ts";
import { Montant } from "../valeurs/montant.ts";
import type { Strategie } from "./strategie.ts";

/**
 * On ne quitte la micro qu'après deux années de suite au-dessus du plafond :
 * le freelance facture donc moins une année sur deux.
 * @spec micro::reste-sous-le-plafond
 */
export class Micro implements Strategie {
  readonly cle = "micro";
  readonly estContestable = false;
  readonly argentEnSociete = null;
  readonly #activite: Activite;
  readonly #freelance: Freelance;
  readonly #cotisations: Cotisations;
  readonly #regles: Loi["micro"];
  readonly #frais: Montant;

  constructor(micro: {
    activite: Activite;
    freelance: Freelance;
    cotisations: Cotisations;
    regles: Loi["micro"];
    frais: Montant;
  }) {
    this.#activite = micro.activite;
    this.#freelance = micro.freelance;
    this.#cotisations = micro.cotisations;
    this.#regles = micro.regles;
    this.#frais = micro.frais;
  }

  bilan(annee: number): BilanAnnuel {
    return this.#estBasse(annee)
      ? this.#bilanPour(this.#activite.chiffreDAffairesSousLePlafond)
      : this.#bilanPour(this.#activite.chiffreDAffaires);
  }

  droitsAPension(): readonly (readonly RevenuCotise[])[] {
    return this.#activite.depasseLePlafondMicro()
      ? [["microPleine"], ["microReduite"]]
      : [["microPleine"]];
  }

  #estBasse(annee: number): boolean {
    return this.#activite.depasseLePlafondMicro() && annee % 2 === 0;
  }

  #bilanPour(chiffreDAffaires: Montant): BilanAnnuel {
    const cotisations = this.#cotisations.surChiffreDAffairesDeMicro(chiffreDAffaires);
    const revenuImposable = chiffreDAffaires.fois(this.#regles.partImposable);
    const impot = this.#freelance.impotSur(revenuImposable);
    const depenses = this.#activite.depenses();
    const netApresImpot = chiffreDAffaires.moins(
      Montant.somme([cotisations, impot, this.#frais, depenses]),
    );
    return new BilanAnnuel({
      chiffreDAffaires,
      netApresImpot,
      depenses,
      frais: [{ nature: "micro", montant: this.#frais }],
      cotisations: [{ nature: "chiffreDAffaires", montant: cotisations }],
      impots: [{ nature: "revenu", montant: impot }],
      dons: this.#freelance.coutDuDon({
        revenuNet: netApresImpot,
        impotDu: impot,
        revenuImposable,
      }),
      vie: this.#freelance.besoinAnnuel,
    });
  }
}
