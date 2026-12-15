import type { ImpotSurLesSocietes } from "../fiscalite/impot-sur-les-societes.ts";
import type { Loi } from "../fiscalite/loi.ts";
import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { PorteurDeTitres } from "../societes/porteur-de-titres.ts";
import type { Horizon } from "../valeurs/horizon.ts";
import { Montant } from "../valeurs/montant.ts";
import type { Placement } from "./placement.ts";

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
    let valeur = Montant.ZERO;
    let baseForfaitaire = Montant.ZERO;
    let versements = Montant.ZERO;
    let retraits = Montant.ZERO;
    let gainsDejaTaxes = Montant.ZERO;
    let deficitReporte = Montant.ZERO;

    return this.#horizon.annees().map((annee) => {
      valeur = valeur.fois(1 + this.#rendementNetDeFrais);
      const gainForfaitaire = baseForfaitaire.fois(this.#regles.tauxDuGainForfaitaire);
      baseForfaitaire = baseForfaitaire.plus(gainForfaitaire);
      gainsDejaTaxes = gainsDejaTaxes.plus(gainForfaitaire);

      const resultat = gainForfaitaire.moins(this.#porteur.frais(annee)).plus(deficitReporte);
      deficitReporte = resultat.auPlus(Montant.ZERO);
      const retrait = this.#impotDu(resultat, annee).plus(this.#porteur.frais(annee));
      if (valeur.depasse(Montant.ZERO))
        baseForfaitaire = baseForfaitaire.fois(Math.max(0, 1 - retrait.rapporteA(valeur)));
      valeur = valeur.moins(retrait);
      retraits = retraits.plus(retrait);

      const versement = this.#porteur.versement(annee);
      valeur = valeur.plus(versement);
      baseForfaitaire = baseForfaitaire.plus(versement);
      versements = versements.plus(versement);

      const gainsRestantATaxer = valeur
        .plus(retraits)
        .moins(versements)
        .moins(gainsDejaTaxes)
        .plus(deficitReporte);
      const retirable = valeur.auDelaDe(this.#impot.sur(gainsRestantATaxer));
      return retirable.moins(this.#impotDeSortie.sur(retirable, this.#horizon.ageEnFin(annee)));
    });
  }

  #impotDu(resultatDuContrat: Montant, annee: number): Montant {
    const resultat = this.#porteur
      .resultatAvantPlacement(annee)
      .plus(resultatDuContrat.auMoins(Montant.ZERO));
    return this.#impot.sur(resultat).moins(this.#porteur.impotDejaPaye(annee));
  }
}
