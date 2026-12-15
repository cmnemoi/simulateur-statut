import { setTimeout as attends } from "node:timers/promises";
import {
  MoteurIndisponible,
  type MoteurOfficiel,
} from "../../../src/core/application/moteur-officiel.ts";
import type { MemoireDesReglages } from "../../../src/core/application/memoire-des-reglages.ts";
import type { Rapport } from "../../../src/core/application/rapport.ts";
import type { ReglagesPublies } from "../../../src/core/application/reglages-publies.ts";
import {
  type Annonce,
  SessionDeSimulation,
} from "../../../src/core/application/session-de-simulation.ts";
import type { Reglages as ReglagesDuDomaine } from "../../../src/core/domain/reglages.ts";
import { exporteEnPdf } from "../../../src/infrastructure/exports/export-pdf.ts";
import type {
  EtatDuMoteur,
  LigneDuBilan,
  LigneDuClassement,
  NomDeReglageLisible,
  PiloteDuSimulateur,
  Reglages,
  Strategie,
  VueDeLExport,
  VueDuBilan,
} from "../../dsl/pilote-du-simulateur.ts";
import { MoteurReel } from "../../support/moteur-reel.ts";
import { simulateurDeTest } from "../../support/simulateur-de-test.ts";

const NOMS: Record<keyof Reglages, keyof ReglagesDuDomaine> = {
  tjm: "tjm",
  joursParAn: "joursParAn",
  salaireMensuel: "salaireMensuel",
  capitalDeDepart: "capitalDejaInvesti",
  don: "partDonnee",
  age: "age",
  ageDArret: "ageDArret",
  ansApresLArret: "ansApresLArret",
  inflation: "inflation",
  rendement: "rendement",
  placeSurLePea: "placeSurLePea",
  trimestresDejaValides: "trimestresDejaValides",
  bureauEnM2: "bureauEnM2",
  pensionComptee: "pensionComptee",
  sortie: "sortie",
  euros: "euros",
  scenario: "scenario",
};

const MOTEURS: Record<EtatDuMoteur, MoteurOfficiel> = {
  reel: new MoteurReel(),
  "en panne": { tauxPour: () => Promise.reject(new MoteurIndisponible()) },
  muet: { tauxPour: () => new Promise(() => {}) },
};

class MemoireDeTest implements MemoireDesReglages {
  #reglages: ReglagesPublies = {};

  retrouve(): ReglagesPublies {
    return this.#reglages;
  }

  retient(reglages: ReglagesPublies): void {
    this.#reglages = reglages;
  }
}

/** Pilote en mémoire : la même session que l'écran, sans navigateur. */
export class PiloteUnit implements PiloteDuSimulateur {
  readonly #memoire = new MemoireDeTest();
  #moteur: EtatDuMoteur = "en panne";
  #session: SessionDeSimulation | null = null;
  #annonce: Annonce | null = null;

  async branche(moteur: EtatDuMoteur): Promise<void> {
    this.#moteur = moteur;
  }

  async regle(reglages: Reglages): Promise<void> {
    // comme à l'écran, chaque champ change l'un après l'autre
    for (const [nom, valeur] of Object.entries(reglages))
      this.#ouverte().regle({ [NOMS[nom as keyof Reglages]]: valeur });
  }

  async revient(): Promise<void> {
    this.#session = null;
    this.#ouverte();
  }

  async trouveDesReglagesIllisibles(): Promise<void> {
    this.#memoire.retient({ tjm: "cher", jours: null, sc: "inconnu", unit: 3 });
  }

  async reglage(nom: NomDeReglageLisible): Promise<number> {
    return (await this.#derniereAnnonce()).reglages[nom];
  }

  async classement(): Promise<LigneDuClassement[]> {
    return (await this.#rapport()).ranking.map(({ deficit, finalNet, key, risk }) => ({
      strategie: key,
      milliersDEuros: enMilliers(finalNet),
      deficit,
      contestable: risk !== "",
    }));
  }

  async bilanDe(strategie: Strategie): Promise<VueDuBilan> {
    const { details } = (await this.#rapport()).ranking.find(({ key }) => key === strategie)!;
    const lignes = (groupe: string, genre?: string): LigneDuBilan[] =>
      details.flatMap(({ group, kind, label, value }) =>
        group === groupe && (!genre || kind === genre) && typeof value === "number"
          ? [{ libelle: label, euros: Math.round(value) }]
          : [],
      );
    const versementALaHolding = lignes("hold", "eur")[0];
    return {
      chiffreDAffaires: lignes("flow", "eur").reduce((somme, { euros }) => somme + euros, 0),
      sorties: lignes("flow", "eurOut"),
      detail: lignes("sub"),
      reste: (versementALaHolding ?? lignes("flow", "eurResult")[0]!).euros,
    };
  }

  async sourceDesCotisations(): Promise<Annonce["etatDesCotisations"]> {
    return (await this.#derniereAnnonce()).etatDesCotisations;
  }

  async exporteEnJson(): Promise<VueDeLExport> {
    const { ranking } = JSON.parse(JSON.stringify(await this.#rapport())) as Rapport;
    return {
      classement: ranking.map(({ finalNet, key, pension }) => ({
        strategie: key,
        milliersDEuros: enMilliers(finalNet),
        departEnRetraite: pension?.claimAge ?? null,
      })),
    };
  }

  async exporteEnPdf(): Promise<Uint8Array> {
    return new Uint8Array(await exporteEnPdf(await this.#rapport(), []));
  }

  async ferme(): Promise<void> {
    // un moteur muet ne répondra jamais : rien ne reste en attente
  }

  #ouverte(): SessionDeSimulation {
    if (this.#session) return this.#session;
    this.#session = new SessionDeSimulation({
      simulateur: simulateurDeTest,
      moteur: MOTEURS[this.#moteur],
      memoire: this.#memoire,
      delaiAvantCalcul: 0,
    });
    this.#session.ecoute((annonce) => {
      this.#annonce = annonce;
    });
    this.#session.demarre();
    return this.#session;
  }

  async #rapport(): Promise<Rapport> {
    return (await this.#derniereAnnonce()).rapport;
  }

  /** Attend que la session et le moteur soient d'accord : plus aucune annonce ne suit. */
  async #derniereAnnonce(): Promise<Annonce> {
    this.#ouverte();
    const laisseRepondreLeMoteur = 20;
    let precedente: Annonce | null = null;
    while (precedente !== this.#annonce) {
      precedente = this.#annonce;
      await attends(laisseRepondreLeMoteur);
    }
    return precedente!;
  }
}

const enMilliers = (euros: number): number => Math.round(euros / 1000);
