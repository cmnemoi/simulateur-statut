import type { Activite } from "../activite.ts";
import { BilanAnnuel, type Poste, type Frais } from "../bilan-annuel.ts";
import type { BureauADomicile } from "../bureau-a-domicile.ts";
import type { Freelance } from "../freelance.ts";
import type { Cotisations } from "../social/cotisations.ts";
import type { RevenuCotise } from "../social/taux-de-cotisations.ts";
import { Montant } from "../valeurs/montant.ts";
import type { Strategie } from "./strategie.ts";

/** Le gérant d'EURL se verse tout ce que la société gagne. */
export class EurlToutEnRemuneration implements Strategie {
  readonly cle = "eurlRem";
  readonly estContestable = false;
  readonly argentEnSociete = null;
  readonly #activite: Activite;
  readonly #freelance: Freelance;
  readonly #cotisations: Cotisations;
  readonly #fraisDeComptable: Montant;
  readonly #bureau: BureauADomicile;

  constructor(eurl: {
    activite: Activite;
    freelance: Freelance;
    cotisations: Cotisations;
    fraisDeComptable: Montant;
    bureau: BureauADomicile;
  }) {
    this.#activite = eurl.activite;
    this.#freelance = eurl.freelance;
    this.#cotisations = eurl.cotisations;
    this.#fraisDeComptable = eurl.fraisDeComptable;
    this.#bureau = eurl.bureau;
  }

  premiereAnnee(): BilanAnnuel {
    const depenses = this.#activite.depenses();
    const frais: Poste<Frais> = { nature: "comptable", montant: this.#fraisDeComptable };
    const { loyerAnnuel } = this.#bureau;
    const budget = this.#activite.chiffreDAffaires.moins(
      Montant.somme([depenses, frais.montant, loyerAnnuel]),
    );
    const remuneration = this.#freelance.remunerationAvec(
      budget,
      this.#cotisations.gerantToutVerse,
    );
    return new BilanAnnuel({
      chiffreDAffaires: this.#activite.chiffreDAffaires,
      netApresImpot: remuneration.netApresImpot,
      depenses,
      frais: [frais],
      cotisations: [{ nature: "remuneration", montant: remuneration.cotisations }],
      impots: [
        { nature: "revenu", montant: remuneration.impot },
        { nature: "loyer", montant: this.#bureau.impotSurLeLoyer(remuneration.revenuImposable) },
      ],
      dons: remuneration.don,
      vie: this.#freelance.besoinAnnuel,
      loyerDuBureau: loyerAnnuel,
    });
  }

  epargnePersonnelle(): Montant {
    return this.premiereAnnee().resteAInvestir();
  }

  droitsAPension(): readonly (readonly RevenuCotise[])[] {
    return [["gerantToutVerse"]];
  }
}

/** Une société de portage facture, prend ses frais et verse le reste en salaire, assurances incluses. */
export class Portage implements Strategie {
  readonly cle = "portage";
  readonly estContestable = false;
  readonly argentEnSociete = null;
  readonly #activite: Activite;
  readonly #freelance: Freelance;
  readonly #cotisations: Cotisations;
  readonly #tauxDeGestion: number;

  constructor(portage: {
    activite: Activite;
    freelance: Freelance;
    cotisations: Cotisations;
    tauxDeGestion: number;
  }) {
    this.#activite = portage.activite;
    this.#freelance = portage.freelance;
    this.#cotisations = portage.cotisations;
    this.#tauxDeGestion = portage.tauxDeGestion;
  }

  premiereAnnee(): BilanAnnuel {
    const { chiffreDAffaires, depensesPro } = this.#activite;
    const fraisDeGestion = chiffreDAffaires.fois(this.#tauxDeGestion);
    const disponible = chiffreDAffaires.moins(fraisDeGestion).moins(depensesPro);
    const remuneration = this.#freelance.remunerationAvec(
      disponible.auMoins(Montant.ZERO),
      this.#cotisations.portage,
    );
    return new BilanAnnuel({
      chiffreDAffaires,
      netApresImpot: remuneration.netApresImpot,
      depenses: depensesPro,
      frais: [{ nature: "gestionDuPortage", montant: fraisDeGestion }],
      cotisations: [{ nature: "remuneration", montant: remuneration.cotisations }],
      impots: [{ nature: "revenu", montant: remuneration.impot }],
      dons: remuneration.don,
      vie: this.#freelance.besoinAnnuel,
      perteDeLaSociete: Montant.ZERO.auDelaDe(disponible),
    });
  }

  epargnePersonnelle(): Montant {
    return this.premiereAnnee().resteAInvestir();
  }

  droitsAPension(): readonly (readonly RevenuCotise[])[] {
    return [["portage"]];
  }
}
