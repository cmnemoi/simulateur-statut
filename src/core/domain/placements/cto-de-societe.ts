import type { ImpotSurLesSocietes } from "../fiscalite/impot-sur-les-societes.ts";
import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { PorteurDeTitres } from "../societes/porteur-de-titres.ts";
import type { Horizon } from "../valeurs/horizon.ts";
import { Montant } from "../valeurs/montant.ts";
import type { Placement } from "./placement.ts";

interface Titres {
  readonly valeur: Montant;
  readonly deficitReporte: Montant;
}

/** L'IS taxe chaque année les gains latents des ETF, vendus ou non (article 209-0 A du CGI). */
export class CtoDeSociete implements Placement {
  readonly #porteur: PorteurDeTitres;
  readonly #rendement: number;
  readonly #impot: ImpotSurLesSocietes;
  readonly #impotDeSortie: ImpotDeSortie;
  readonly #horizon: Horizon;

  constructor(placement: {
    porteur: PorteurDeTitres;
    rendement: number;
    impot: ImpotSurLesSocietes;
    impotDeSortie: ImpotDeSortie;
    horizon: Horizon;
  }) {
    this.#porteur = placement.porteur;
    this.#rendement = placement.rendement;
    this.#impot = placement.impot;
    this.#impotDeSortie = placement.impotDeSortie;
    this.#horizon = placement.horizon;
  }

  valeursNettes(): Montant[] {
    const depart: Titres = { valeur: Montant.ZERO, deficitReporte: Montant.ZERO };
    return this.#horizon
      .parcours(depart, (titres, annee) => this.#apresUnAn(titres, annee))
      .map(({ valeur }, index) => {
        // une société vide ferme : le freelance ne doit rien de plus
        const retirable = valeur.auMoins(Montant.ZERO);
        return retirable.moins(
          this.#impotDeSortie.sur(retirable, this.#horizon.ageEnFin(index + 1)),
        );
      });
  }

  #apresUnAn({ valeur, deficitReporte }: Titres, annee: number): Titres {
    const gainsNetsDeFrais = valeur.fois(this.#rendement).moins(this.#porteur.frais(annee));
    // une perte de l'année réduit d'abord le bénéfice d'exploitation de la même année
    const resultat = this.#porteur
      .resultatAvantPlacement(annee)
      .plus(gainsNetsDeFrais)
      .plus(deficitReporte);
    const impotDuPlacement = this.#impot.sur(resultat).moins(this.#porteur.impotDejaPaye(annee));
    return {
      valeur: valeur
        .plus(gainsNetsDeFrais)
        .moins(impotDuPlacement)
        .plus(this.#porteur.versement(annee)),
      deficitReporte: resultat.auPlus(Montant.ZERO),
    };
  }
}
