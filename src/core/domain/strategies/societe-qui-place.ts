import type { Activite } from "../activite.ts";
import { BilanAnnuel, type PassageParLaHolding } from "../bilan-annuel.ts";
import type { BureauADomicile } from "../bureau-a-domicile.ts";
import type { Freelance, Remuneration } from "../freelance.ts";
import type { SocieteDExploitation } from "../societes/societe-d-exploitation.ts";
import type { RevenuCotise } from "../social/taux-de-cotisations.ts";
import type { Montant } from "../valeurs/montant.ts";
import type { ArgentEnSociete, CleDeStrategie, Strategie } from "./strategie.ts";

/** Le freelance se verse de quoi vivre, et la société ou sa holding place le reste. */
export class SocieteQuiPlace implements Strategie {
  readonly cle: CleDeStrategie;
  readonly estContestable: boolean;
  readonly argentEnSociete: ArgentEnSociete;
  readonly #activite: Activite;
  readonly #freelance: Freelance;
  readonly #remuneration: Remuneration;
  readonly #societe: SocieteDExploitation;
  readonly #fraisDeComptable: Montant;
  readonly #bureau: BureauADomicile;
  readonly #passageParLaHolding: PassageParLaHolding | null;
  readonly #droitsAPension: readonly RevenuCotise[];

  constructor(montage: {
    cle: CleDeStrategie;
    estContestable?: boolean;
    argentEnSociete: ArgentEnSociete;
    activite: Activite;
    freelance: Freelance;
    remuneration: Remuneration;
    societe: SocieteDExploitation;
    fraisDeComptable: Montant;
    bureau: BureauADomicile;
    passageParLaHolding?: PassageParLaHolding;
    droitsAPension: readonly RevenuCotise[];
  }) {
    this.cle = montage.cle;
    this.estContestable = montage.estContestable ?? false;
    this.argentEnSociete = montage.argentEnSociete;
    this.#activite = montage.activite;
    this.#freelance = montage.freelance;
    this.#remuneration = montage.remuneration;
    this.#societe = montage.societe;
    this.#fraisDeComptable = montage.fraisDeComptable;
    this.#bureau = montage.bureau;
    this.#passageParLaHolding = montage.passageParLaHolding ?? null;
    this.#droitsAPension = montage.droitsAPension;
  }

  premiereAnnee(): BilanAnnuel {
    const salaire = this.#remuneration;
    return new BilanAnnuel({
      chiffreDAffaires: this.#activite.chiffreDAffaires,
      netApresImpot: salaire.netApresImpot,
      depenses: this.#activite.depenses(),
      frais: [{ nature: "comptable", montant: this.#fraisDeComptable }],
      cotisations: [{ nature: "remuneration", montant: salaire.cotisations }],
      impots: [
        { nature: "revenu", montant: salaire.impot },
        { nature: "societe", montant: this.#societe.impotDejaPaye(1) },
        { nature: "loyer", montant: this.#impotSurLeLoyer() },
      ],
      dons: salaire.don.plus(this.#societe.coutDuDon(1)),
      vie: this.#freelance.besoinAnnuel,
      loyerDuBureau: this.#bureau.loyerAnnuel,
      ...(this.#passageParLaHolding && { holding: this.#passageParLaHolding }),
    });
  }

  /** Le loyer du bureau, moins ce qui manque à la société ou à sa holding. @spec bilan::ne-cache-aucune-perte */
  epargnePersonnelle(): Montant {
    const loyerNet = this.#bureau.loyerAnnuel.moins(this.#impotSurLeLoyer());
    return this.premiereAnnee().resteAInvestir().auPlus(loyerNet);
  }

  droitsAPension(): readonly (readonly RevenuCotise[])[] {
    return [this.#droitsAPension];
  }

  #impotSurLeLoyer(): Montant {
    return this.#bureau.impotSurLeLoyer(this.#remuneration.revenuImposable);
  }
}
