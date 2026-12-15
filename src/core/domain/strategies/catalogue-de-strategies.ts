import type { Contexte } from "../contexte.ts";
import { AUCUNE_REMUNERATION, type Remuneration } from "../freelance.ts";
import { ContratDeCapitalisation } from "../placements/contrat-de-capitalisation.ts";
import { CtoDeSociete } from "../placements/cto-de-societe.ts";
import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import { Holding } from "../societes/holding.ts";
import type { PorteurDeTitres } from "../societes/porteur-de-titres.ts";
import { SocieteDExploitation } from "../societes/societe-d-exploitation.ts";
import type { RevenuCotise } from "../social/taux-de-cotisations.ts";
import { Montant } from "../valeurs/montant.ts";
import { MicroEtPortage } from "./micro-et-portage.ts";
import { Micro } from "./micro.ts";
import { SasuEnDividendes } from "./societe-en-dividendes.ts";
import { SocieteQuiPlace } from "./societe-qui-place.ts";
import type { ArgentEnSociete, Strategie } from "./strategie.ts";
import { EurlToutEnRemuneration, Portage } from "./tout-en-remuneration.ts";

/** Une société et le revenu qu'elle verse à son dirigeant. */
interface Montage {
  remuneration: Remuneration;
  societe: SocieteDExploitation;
  impotDeSortie: ImpotDeSortie;
  droitsAPension: readonly RevenuCotise[];
}

/** Construit les onze stratégies comparées. */
export class CatalogueDeStrategies {
  readonly #contexte: Contexte;
  readonly #fraisDeComptable: Montant;

  constructor(contexte: Contexte) {
    this.#contexte = contexte;
    this.#fraisDeComptable = Montant.euros(contexte.reglages.fraisDeComptable);
  }

  toutes(): Strategie[] {
    return [...this.#sansSociete(), ...this.#sasuEnDividendes(), ...this.#societesQuiPlacent()];
  }

  #sansSociete(): Strategie[] {
    const { reglages, loi, activite, freelance, cotisations, horizon, bureau } = this.#contexte;
    const fraisDeMicro = Montant.euros(reglages.fraisDeMicro);
    const tauxDeGestion = reglages.fraisDeGestionDuPortage;
    const commun = { activite, freelance, cotisations };
    return [
      new Micro({ ...commun, regles: loi.micro, frais: fraisDeMicro, horizon }),
      new EurlToutEnRemuneration({ ...commun, fraisDeComptable: this.#fraisDeComptable, bureau }),
      new Portage({ ...commun, tauxDeGestion }),
      new MicroEtPortage({ ...commun, regles: loi.micro, fraisDeMicro, tauxDeGestion }),
    ];
  }

  #sasuEnDividendes(): Strategie[] {
    const { activite, freelance, bureau, pfu, taxePuma } = this.#contexte;
    const { remuneration, societe, droitsAPension } = this.#sasu();
    const commun = { activite, freelance, bureau, pfu, fraisDeComptable: this.#fraisDeComptable };
    return [
      new SasuEnDividendes({
        ...commun,
        cle: "sasuDiv",
        estContestable: false,
        remuneration,
        societe,
        taxePuma: null,
        droitsAPension,
      }),
      new SasuEnDividendes({
        ...commun,
        cle: "sasuAll",
        estContestable: true,
        remuneration: AUCUNE_REMUNERATION,
        societe: this.#societePayant(AUCUNE_REMUNERATION),
        taxePuma,
        droitsAPension: [],
      }),
    ];
  }

  #societesQuiPlacent(): Strategie[] {
    const sasu = this.#sasu();
    const eurl = this.#eurl();
    return [
      this.#quiPlace(
        "sasuCto",
        sasu,
        this.#cto("ctoDeLaSociete", sasu.societe, sasu.impotDeSortie),
      ),
      this.#quiPlace("sasuCapi", sasu, this.#contratDeCapitalisation(sasu)),
      this.#quiPlace("eurlCto", eurl, this.#cto("ctoDeLEurl", eurl.societe, eurl.impotDeSortie)),
      this.#avecHolding("sasuHold", sasu),
      this.#avecHolding("eurlHold", eurl),
    ];
  }

  #sasu(): Montage {
    const remuneration = this.#contexte.freelance.remunerationPourVivre(
      this.#contexte.cotisations.salarie,
    );
    return {
      remuneration,
      societe: this.#societePayant(remuneration),
      impotDeSortie: this.#contexte.sortie.dividendes(),
      droitsAPension: ["salariePourVivre"],
    };
  }

  #eurl(): Montage {
    const { freelance, cotisations, sortie } = this.#contexte;
    const remuneration = freelance.remunerationPourVivre(cotisations.gerantPourVivre);
    return {
      remuneration,
      societe: this.#societePayant(remuneration),
      impotDeSortie: sortie.dividendesDeGerant(cotisations),
      droitsAPension: ["gerantPourVivre"],
    };
  }

  #societePayant(remuneration: Remuneration): SocieteDExploitation {
    const { activite, bureau, dons, horizon, inflation, reglages } = this.#contexte;
    const { chiffreDAffaires } = activite;
    const charges = Montant.somme([
      activite.depenses(),
      this.#fraisDeComptable,
      bureau.loyerAnnuel,
      remuneration.net,
      remuneration.cotisations,
    ]);
    return new SocieteDExploitation({
      premierResultat: chiffreDAffaires.moins(charges),
      chiffreDAffaires,
      fraisApresLArret: Montant.euros(reglages.fraisDeSocieteApresLArret),
      impot: this.#contexte.impotSurLesSocietes,
      dons,
      horizon,
      inflation,
    });
  }

  #quiPlace(
    cle: "sasuCto" | "sasuCapi" | "eurlCto",
    montage: Montage,
    argentEnSociete: ArgentEnSociete,
  ): Strategie {
    const { activite, freelance, bureau } = this.#contexte;
    return new SocieteQuiPlace({
      ...montage,
      cle,
      argentEnSociete,
      activite,
      freelance,
      bureau,
      fraisDeComptable: this.#fraisDeComptable,
    });
  }

  /** Les dividendes d'une EURL évitent les cotisations en passant par la holding : c'est ce qui se conteste. */
  #avecHolding(cle: "sasuHold" | "eurlHold", montage: Montage): Strategie {
    const { activite, freelance, bureau, horizon, inflation, loi, reglages, sortie } =
      this.#contexte;
    const holding = new Holding({
      filiale: montage.societe,
      surcout: Montant.euros(reglages.surcoutDeLaHolding),
      regles: loi.holding,
      impot: this.#contexte.impotSurLesSocietes,
      horizon,
      inflation,
    });
    const eviteLesCotisations = cle === "eurlHold";
    return new SocieteQuiPlace({
      ...montage,
      cle,
      estContestable: eviteLesCotisations,
      argentEnSociete: this.#cto("ctoDeLaHolding", holding, sortie.dividendes()),
      activite,
      freelance,
      bureau,
      fraisDeComptable: this.#fraisDeComptable,
      passageParLaHolding: {
        dividendes: holding.versement(1),
        frais: holding.frais(1),
        impot: holding.premierImpot(),
        evitentDesCotisations: eviteLesCotisations,
      },
    });
  }

  #cto(
    support: ArgentEnSociete["support"],
    porteur: PorteurDeTitres,
    impotDeSortie: ImpotDeSortie,
  ): ArgentEnSociete {
    const { horizon, impotSurLesSocietes: impot, reglages } = this.#contexte;
    const { rendement } = reglages;
    return {
      support,
      impotDeSortie,
      placement: new CtoDeSociete({ porteur, rendement, impot, impotDeSortie, horizon }),
    };
  }

  #contratDeCapitalisation({ societe: porteur, impotDeSortie }: Montage): ArgentEnSociete {
    const { horizon, impotSurLesSocietes: impot, loi, reglages } = this.#contexte;
    return {
      support: "contratDeCapitalisation",
      impotDeSortie,
      placement: new ContratDeCapitalisation({
        porteur,
        rendementNetDeFrais: reglages.rendement - reglages.fraisDuContratDeCapitalisation,
        regles: loi.contratDeCapitalisation,
        impot,
        impotDeSortie,
        horizon,
      }),
    };
  }
}
