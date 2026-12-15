import type { Activite } from "../activite.ts";
import { BilanAnnuel } from "../bilan-annuel.ts";
import type { BureauADomicile } from "../bureau-a-domicile.ts";
import type { Pfu } from "../fiscalite/imposition-du-capital.ts";
import type { TaxePuma } from "../fiscalite/taxe-puma.ts";
import type { Freelance, Remuneration } from "../freelance.ts";
import type { SocieteDExploitation } from "../societes/societe-d-exploitation.ts";
import type { RevenuCotise } from "../social/taux-de-cotisations.ts";
import { Montant } from "../valeurs/montant.ts";
import type { Strategie } from "./strategie.ts";

/** La SASU distribue chaque année tout son bénéfice, imposé au PFU. */
export class SasuEnDividendes implements Strategie {
  readonly cle: "sasuDiv" | "sasuAll";
  readonly estContestable: boolean;
  readonly argentEnSociete = null;
  readonly #activite: Activite;
  readonly #freelance: Freelance;
  readonly #remuneration: Remuneration;
  readonly #societe: SocieteDExploitation;
  readonly #fraisDeComptable: Montant;
  readonly #bureau: BureauADomicile;
  readonly #pfu: Pfu;
  readonly #taxePuma: TaxePuma | null;
  readonly #droitsAPension: readonly RevenuCotise[];

  constructor(sasu: {
    cle: "sasuDiv" | "sasuAll";
    estContestable: boolean;
    activite: Activite;
    freelance: Freelance;
    remuneration: Remuneration;
    societe: SocieteDExploitation;
    fraisDeComptable: Montant;
    bureau: BureauADomicile;
    pfu: Pfu;
    /** Nulle quand un salaire suffit à l'éviter. */
    taxePuma: TaxePuma | null;
    droitsAPension: readonly RevenuCotise[];
  }) {
    this.cle = sasu.cle;
    this.estContestable = sasu.estContestable;
    this.#activite = sasu.activite;
    this.#freelance = sasu.freelance;
    this.#remuneration = sasu.remuneration;
    this.#societe = sasu.societe;
    this.#fraisDeComptable = sasu.fraisDeComptable;
    this.#bureau = sasu.bureau;
    this.#pfu = sasu.pfu;
    this.#taxePuma = sasu.taxePuma;
    this.#droitsAPension = sasu.droitsAPension;
  }

  premiereAnnee(): BilanAnnuel {
    const dividendes = this.#societe.versement(1);
    const impotSurDividendes = this.#pfu.impotSeul(dividendes);
    const dividendesNets = dividendes.moins(this.#pfu.surDividendes(dividendes));
    const salaire = this.#remuneration;
    const donSurDividendes = this.#freelance.coutDuDon({
      revenuNet: dividendesNets,
      impotDu: impotSurDividendes,
      revenuImposable: salaire.revenuImposable.plus(dividendes),
    });
    return new BilanAnnuel({
      chiffreDAffaires: this.#activite.chiffreDAffaires,
      netApresImpot: salaire.netApresImpot.plus(dividendesNets),
      depenses: this.#activite.depenses(),
      frais: [{ nature: "comptable", montant: this.#fraisDeComptable }],
      cotisations: [
        { nature: "remuneration", montant: salaire.cotisations },
        { nature: "dividendes", montant: this.#pfu.prelevementsSociaux(dividendes) },
        { nature: "taxePuma", montant: this.#taxePuma?.sur(dividendes) ?? Montant.ZERO },
      ],
      impots: [
        { nature: "revenu", montant: salaire.impot },
        { nature: "societe", montant: this.#societe.impotDejaPaye(1) },
        { nature: "dividendes", montant: impotSurDividendes },
        { nature: "loyer", montant: this.#bureau.impotSurLeLoyer(salaire.revenuImposable) },
      ],
      dons: Montant.somme([salaire.don, this.#societe.coutDuDon(1), donSurDividendes]),
      vie: this.#freelance.besoinAnnuel,
      loyerDuBureau: this.#bureau.loyerAnnuel,
      perteDeLaSociete: this.#societe.premierePerte(),
    });
  }

  epargnePersonnelle(): Montant {
    return this.premiereAnnee().resteAInvestir();
  }

  droitsAPension(): readonly (readonly RevenuCotise[])[] {
    return [this.#droitsAPension];
  }
}
