import type { Activite } from "../activite.ts";
import { BilanAnnuel } from "../bilan-annuel.ts";
import type { Loi } from "../fiscalite/loi.ts";
import type { Freelance } from "../freelance.ts";
import type { Cotisations } from "../social/cotisations.ts";
import type { RevenuCotise } from "../social/taux-de-cotisations.ts";
import { Montant } from "../valeurs/montant.ts";
import type { Strategie } from "./strategie.ts";

/**
 * La micro reste sous son plafond et les jours en trop passent en portage.
 * Couper une même mission en deux peut être requalifié en abus de droit.
 * @spec micro::reste-sous-le-plafond
 */
export class MicroEtPortage implements Strategie {
  readonly cle = "microPortage";
  readonly estContestable = true;
  readonly argentEnSociete = null;
  readonly #activite: Activite;
  readonly #freelance: Freelance;
  readonly #cotisations: Cotisations;
  readonly #regles: Loi["micro"];
  readonly #fraisDeMicro: Montant;
  readonly #tauxDeGestion: number;

  constructor(montage: {
    activite: Activite;
    freelance: Freelance;
    cotisations: Cotisations;
    regles: Loi["micro"];
    fraisDeMicro: Montant;
    tauxDeGestion: number;
  }) {
    this.#activite = montage.activite;
    this.#freelance = montage.freelance;
    this.#cotisations = montage.cotisations;
    this.#regles = montage.regles;
    this.#fraisDeMicro = montage.fraisDeMicro;
    this.#tauxDeGestion = montage.tauxDeGestion;
  }

  premiereAnnee(): BilanAnnuel {
    const { chiffreDAffaires, chiffreDAffairesSousLePlafond: enMicro } = this.#activite;
    const enPortage = chiffreDAffaires.moins(enMicro);
    const fraisDeGestion = enPortage.fois(this.#tauxDeGestion);
    const budgetDuSalaire = enPortage.moins(fraisDeGestion);
    const salaire = this.#cotisations.portage.netPour(budgetDuSalaire);
    const cotisationsDeMicro = this.#cotisations.surChiffreDAffairesDeMicro(enMicro);
    const revenuImposable = enMicro
      .fois(this.#regles.partImposable)
      .plus(this.#freelance.revenuImposable(salaire, this.#cotisations.portage));
    const impot = this.#freelance.impotSur(revenuImposable);
    const depenses = this.#activite.depenses();
    const netApresImpot = enMicro
      .plus(salaire)
      .moins(Montant.somme([cotisationsDeMicro, this.#fraisDeMicro, depenses, impot]));
    return new BilanAnnuel({
      chiffreDAffaires,
      netApresImpot,
      depenses,
      frais: [
        { nature: "micro", montant: this.#fraisDeMicro },
        { nature: "gestionDuPortage", montant: fraisDeGestion },
      ],
      cotisations: [
        { nature: "chiffreDAffaires", montant: cotisationsDeMicro },
        { nature: "remuneration", montant: budgetDuSalaire.moins(salaire) },
      ],
      impots: [{ nature: "revenu", montant: impot }],
      dons: this.#freelance.coutDuDon({
        revenuNet: netApresImpot,
        impotDu: impot,
        revenuImposable,
      }),
      vie: this.#freelance.besoinAnnuel,
    });
  }

  epargnePersonnelle(): Montant {
    return this.premiereAnnee().resteAInvestir();
  }

  droitsAPension(): readonly (readonly RevenuCotise[])[] {
    return this.#activite.depasseLePlafondMicro()
      ? [["microReduite", "portageDuSurplus"]]
      : [["microPleine"]];
  }
}
