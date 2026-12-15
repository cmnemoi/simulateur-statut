import type { Horizon } from "../valeurs/horizon.ts";
import { Montant } from "../valeurs/montant.ts";
import type { RendementReel } from "../valeurs/rendement-reel.ts";
import type { DroitsDUneAnnee, RevenuCotise, TauxDeCotisations } from "./taux-de-cotisations.ts";

const TRIMESTRES_D_UNE_CARRIERE_COMPLETE = 172;
const TRIMESTRES_PAR_AN = 4;
const AGE_LEGAL = 64;
const AGE_DU_TAUX_PLEIN_AUTOMATIQUE = 67;

/** Sans carrière complète, on attend l'âge sans décote. @spec pension::depend-des-trimestres */
export function ageDeLaPension(trimestres: number, ageDArret: number): number {
  return trimestres >= TRIMESTRES_D_UNE_CARRIERE_COMPLETE
    ? Math.max(AGE_LEGAL, ageDArret)
    : AGE_DU_TAUX_PLEIN_AUTOMATIQUE;
}

export function trimestresApres(anneesPleines: number, dejaValides: number): number {
  return dejaValides + TRIMESTRES_PAR_AN * anneesPleines;
}

export class Pension {
  readonly mensuelle: Montant;
  readonly ageDeDepart: number;
  readonly trimestres: number;

  constructor({
    mensuelle,
    ageDeDepart,
    trimestres,
  }: {
    mensuelle: Montant;
    ageDeDepart: number;
    trimestres: number;
  }) {
    this.mensuelle = mensuelle;
    this.ageDeDepart = ageDeDepart;
    this.trimestres = trimestres;
  }

  annuelle(): Montant {
    return this.mensuelle.fois(12);
  }

  /** Ce qu'il faudrait placer au bilan pour toucher la même rente jusqu'à l'espérance de vie. */
  capitalEquivalent(ageDuBilan: number, esperanceDeVie: number, rendement: RendementReel): Montant {
    const anneesDeRente = Math.max(0, esperanceDeVie - this.ageDeDepart);
    const anneesDAttente = Math.max(0, this.ageDeDepart - ageDuBilan);
    return rendement.valeurActuelle(
      rendement.capitalPourUneRente(this.annuelle(), anneesDeRente),
      anneesDAttente,
    );
  }
}

/** Les droits qu'une stratégie accumule, année après année. */
export class Carriere {
  readonly #retraite: NonNullable<TauxDeCotisations["retraite"]>;
  readonly #horizon: Horizon;
  readonly #trimestresDejaValides: number;

  constructor(
    retraite: NonNullable<TauxDeCotisations["retraite"]>,
    horizon: Horizon,
    trimestresDejaValides: number,
  ) {
    this.#retraite = retraite;
    this.#horizon = horizon;
    this.#trimestresDejaValides = trimestresDejaValides;
  }

  /** Les revenus cotisés d'une stratégie suivent un cycle : une année pleine puis une année réduite, par exemple. */
  pension(cycle: readonly (readonly RevenuCotise[])[]): Pension {
    let sommeDesBases = 0;
    let complementaireAnnuelle = 0;
    let trimestres = this.#trimestresDejaValides;
    for (let index = 0; index < this.#horizon.anneesDeTravail; index++) {
      const droits = this.#droitsDeLAnnee(cycle[index % cycle.length] ?? []);
      sommeDesBases += Math.min(droits.baseMensuelle, this.#retraite.baseMensuelleMaximale);
      complementaireAnnuelle += droits.complementaireAnnuelle;
      trimestres += Math.min(TRIMESTRES_PAR_AN, droits.trimestres);
    }
    const proratisation = Math.min(1, trimestres / TRIMESTRES_D_UNE_CARRIERE_COMPLETE);
    const baseMensuelle = (sommeDesBases / this.#horizon.anneesDeTravail) * proratisation;
    return new Pension({
      mensuelle: Montant.euros(baseMensuelle + complementaireAnnuelle / 12),
      ageDeDepart: ageDeLaPension(trimestres, this.#horizon.ageDArret),
      trimestres,
    });
  }

  #droitsDeLAnnee(revenus: readonly RevenuCotise[]): DroitsDUneAnnee {
    const droits = revenus.map((revenu) => this.#retraite.droits[revenu]);
    const somme = (lit: (annee: DroitsDUneAnnee) => number) =>
      droits.reduce((total, annee) => total + lit(annee), 0);
    return {
      baseMensuelle: somme((annee) => annee.baseMensuelle),
      complementaireAnnuelle: somme((annee) => annee.complementaireAnnuelle),
      trimestres: somme((annee) => annee.trimestres),
    };
  }
}
