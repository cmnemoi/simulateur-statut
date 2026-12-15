import type { Reglages } from "../domain/reglages.ts";
import type { NiveauxDeRevenu } from "../domain/simulation.ts";
import type { TauxDeCotisations } from "../domain/social/taux-de-cotisations.ts";
import { dansLesLimites, REGLAGES_PAR_DEFAUT } from "./catalogue-des-reglages.ts";
import type { MemoireDesReglages } from "./memoire-des-reglages.ts";
import { MoteurIndisponible, type MoteurOfficiel } from "./moteur-officiel.ts";
import type { Rapport } from "./rapport.ts";
import { depuisReglagesPublies, versReglagesPublies } from "./reglages-publies.ts";
import type { Simulateur } from "./simulateur.ts";

export type EtatDesCotisations = "chargement" | "moteur officiel" | "taux de secours";

/** Ce que la session annonce à chaque changement. */
export interface Annonce {
  reglages: Reglages;
  rapport: Rapport;
  etatDesCotisations: EtatDesCotisations;
}

// les taux bougent peu : deux revenus à moins de 50 € d'écart partagent le même calcul
const PRECISION_DES_NIVEAUX = 50;
const DELAI_AVANT_CALCUL = 250;

/**
 * La visite d'un freelance : elle retient ses réglages, demande les taux officiels
 * et annonce le classement, tout de suite puis à chaque nouveau taux.
 */
export class SessionDeSimulation {
  readonly #simulateur: Simulateur;
  readonly #moteur: MoteurOfficiel;
  readonly #memoire: MemoireDesReglages;
  readonly #delaiAvantCalcul: number;
  readonly #tauxConnus = new Map<string, TauxDeCotisations | "echec">();
  readonly #ecouteurs: ((annonce: Annonce) => void)[] = [];
  #reglages: Reglages;
  #taux: TauxDeCotisations | null = null;
  #etat: EtatDesCotisations = "chargement";
  #moteurIndisponible = false;
  #calculPrevu: ReturnType<typeof setTimeout> | undefined;

  constructor(session: {
    simulateur: Simulateur;
    moteur: MoteurOfficiel;
    memoire: MemoireDesReglages;
    delaiAvantCalcul?: number;
  }) {
    this.#simulateur = session.simulateur;
    this.#moteur = session.moteur;
    this.#memoire = session.memoire;
    this.#delaiAvantCalcul = session.delaiAvantCalcul ?? DELAI_AVANT_CALCUL;
    this.#reglages = depuisReglagesPublies(this.#memoire.retrouve());
  }

  ecoute(ecouteur: (annonce: Annonce) => void): void {
    this.#ecouteurs.push(ecouteur);
  }

  demarre(): void {
    this.#recalcule();
  }

  /** @spec reglages::respectent-les-limites */
  regle(changements: Partial<Reglages>): void {
    this.#reglages = dansLesLimites({ ...this.#reglages, ...changements });
    this.#recalcule();
  }

  reinitialise(): void {
    this.regle(REGLAGES_PAR_DEFAUT);
  }

  rapport(): Rapport {
    return this.#simulateur.simule(this.#reglages, this.#taux);
  }

  #recalcule(): void {
    this.#memoire.retient(versReglagesPublies(this.#reglages));
    this.#accordeLesTaux();
    const annonce = {
      reglages: this.#reglages,
      rapport: this.rapport(),
      etatDesCotisations: this.#etat,
    };
    for (const ecouteur of this.#ecouteurs) ecouteur(annonce);
  }

  /** En attendant le moteur, les derniers taux connus servent encore. @spec cotisations::preferent-le-moteur-officiel */
  #accordeLesTaux(): void {
    clearTimeout(this.#calculPrevu);
    const niveaux = this.#simulateur.niveauxDeRevenu(this.#reglages, this.#taux);
    const connus = this.#tauxConnus.get(cleDe(niveaux));
    if (connus === "echec" || this.#moteurIndisponible) {
      this.#taux = null;
      this.#etat = "taux de secours";
    } else if (connus) {
      this.#taux = connus;
      this.#etat = "moteur officiel";
    } else {
      this.#etat = this.#taux ? "moteur officiel" : "chargement";
      this.#calculPrevu = setTimeout(() => void this.#demande(niveaux), this.#delaiAvantCalcul);
    }
  }

  async #demande(niveaux: NiveauxDeRevenu): Promise<void> {
    const cle = cleDe(niveaux);
    try {
      this.#taux = await this.#moteur.tauxPour(niveaux);
      this.#tauxConnus.set(cle, this.#taux);
    } catch (erreur) {
      this.#moteurIndisponible = erreur instanceof MoteurIndisponible;
      this.#taux = null;
      this.#tauxConnus.set(cle, "echec");
    }
    this.#recalcule();
  }
}

function cleDe(niveaux: NiveauxDeRevenu): string {
  return Object.values(niveaux)
    .map((niveau: number) => Math.round(niveau / PRECISION_DES_NIVEAUX))
    .join(":");
}
