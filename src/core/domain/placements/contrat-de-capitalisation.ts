import type { ImpotSurLesSocietes } from "../fiscalite/impot-sur-les-societes.ts";
import type { Loi } from "../fiscalite/loi.ts";
import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { PorteurDeTitres } from "../societes/porteur-de-titres.ts";
import type { Horizon } from "../valeurs/horizon.ts";
import { Montant } from "../valeurs/montant.ts";
import type { Placement } from "./placement.ts";

interface EtatDuContrat {
  readonly valeur: Montant;
  readonly baseForfaitaire: Montant;
  readonly versements: Montant;
  readonly retraits: Montant;
  readonly gainsDejaTaxes: Montant;
  readonly deficitReporte: Montant;
}

const CONTRAT_VIDE: EtatDuContrat = {
  valeur: Montant.ZERO,
  baseForfaitaire: Montant.ZERO,
  versements: Montant.ZERO,
  retraits: Montant.ZERO,
  gainsDejaTaxes: Montant.ZERO,
  deficitReporte: Montant.ZERO,
};

/** L'IS taxe chaque année un gain forfaitaire, puis le reste du gain à la sortie. */
export class ContratDeCapitalisation implements Placement {
  readonly #porteur: PorteurDeTitres;
  readonly #rendementNetDeFrais: number;
  readonly #regles: Loi["contratDeCapitalisation"];
  readonly #impot: ImpotSurLesSocietes;
  readonly #impotDeSortie: ImpotDeSortie;
  readonly #horizon: Horizon;

  constructor(contrat: {
    porteur: PorteurDeTitres;
    rendementNetDeFrais: number;
    regles: Loi["contratDeCapitalisation"];
    impot: ImpotSurLesSocietes;
    impotDeSortie: ImpotDeSortie;
    horizon: Horizon;
  }) {
    this.#porteur = contrat.porteur;
    this.#rendementNetDeFrais = contrat.rendementNetDeFrais;
    this.#regles = contrat.regles;
    this.#impot = contrat.impot;
    this.#impotDeSortie = contrat.impotDeSortie;
    this.#horizon = contrat.horizon;
  }

  valeursNettes(): Montant[] {
    return this.#horizon
      .parcours(CONTRAT_VIDE, (contrat, annee) => this.#apresUnAn(contrat, annee))
      .map((contrat, index) => {
        const retirable = contrat.valeur.auDelaDe(this.#impot.sur(gainsRestantATaxer(contrat)));
        return retirable.moins(
          this.#impotDeSortie.sur(retirable, this.#horizon.ageEnFin(index + 1)),
        );
      });
  }

  #apresUnAn(contrat: EtatDuContrat, annee: number): EtatDuContrat {
    const gainForfaitaire = contrat.baseForfaitaire.fois(this.#regles.tauxDuGainForfaitaire);
    const frais = this.#porteur.frais(annee);
    const resultat = gainForfaitaire.moins(frais).plus(contrat.deficitReporte);
    const retrait = this.#impotDu(resultat, annee).plus(frais);
    const versement = this.#porteur.versement(annee);

    const valeurAvantRetrait = contrat.valeur.fois(1 + this.#rendementNetDeFrais);
    // un retrait réduit la base forfaitaire dans la même proportion que le contrat
    const partGardee = valeurAvantRetrait.depasse(Montant.ZERO)
      ? Math.max(0, 1 - retrait.rapporteA(valeurAvantRetrait))
      : 1;
    return {
      valeur: valeurAvantRetrait.moins(retrait).plus(versement),
      baseForfaitaire: contrat.baseForfaitaire
        .plus(gainForfaitaire)
        .fois(partGardee)
        .plus(versement),
      versements: contrat.versements.plus(versement),
      retraits: contrat.retraits.plus(retrait),
      gainsDejaTaxes: contrat.gainsDejaTaxes.plus(gainForfaitaire),
      deficitReporte: resultat.auPlus(Montant.ZERO),
    };
  }

  #impotDu(resultatDuContrat: Montant, annee: number): Montant {
    const resultat = this.#porteur
      .resultatAvantPlacement(annee)
      .plus(resultatDuContrat.auMoins(Montant.ZERO));
    return this.#impot.sur(resultat).moins(this.#porteur.impotDejaPaye(annee));
  }
}

function gainsRestantATaxer(contrat: EtatDuContrat): Montant {
  return contrat.valeur
    .plus(contrat.retraits)
    .moins(contrat.versements)
    .moins(contrat.gainsDejaTaxes)
    .plus(contrat.deficitReporte);
}
