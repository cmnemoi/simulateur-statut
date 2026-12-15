import { DEFAULTS, buildReport, runSimulation } from "../../../src/app.js";
import { jsonExporter, pdfExporter } from "../../../src/export.js";
import { payLevels } from "../../../src/model.js";
import type {
  EtatDuMoteur,
  LigneDuBilan,
  LigneDuClassement,
  PiloteDuSimulateur,
  Reglages,
  Strategie,
  VueDeLExport,
  VueDuBilan,
} from "../../dsl/pilote-du-simulateur.ts";
import { demarrerLeMoteurReel } from "../../support/moteur-reel.ts";

const CLES: Record<keyof Reglages, string> = {
  tjm: "tjm",
  joursParAn: "jours",
  salaireMensuel: "salaire",
  capitalDeDepart: "cap0",
  don: "don",
  age: "age",
  ageDArret: "stop",
  ansApresLArret: "after",
  inflation: "infl",
  rendement: "r",
  placeSurLePea: "peaRoom",
  trimestresDejaValides: "priorQ",
  bureauEnM2: "officeM2",
  pensionComptee: "countPension",
  sortie: "fire",
  euros: "unit",
  scenario: "sc",
};
const UNITES = { constants: "real", courants: "nom" };
const TOURS_DE_TAUX = 4;

type Detail = { label: string; group: string; kind: string; value: number };
type LigneDuRapport = {
  key: Strategie;
  finalNet: number;
  deficit: boolean;
  risk: string;
  details: Detail[];
  pension: { claimAge: number } | null;
};

/** Pilote en mémoire : appelle l'application, sans navigateur. */
export class PiloteUnit implements PiloteDuSimulateur {
  #reglages: Record<string, unknown> = { ...DEFAULTS };
  #moteur: EtatDuMoteur = "en panne";

  async branche(moteur: EtatDuMoteur): Promise<void> {
    this.#moteur = moteur;
  }

  async regle(reglages: Reglages): Promise<void> {
    for (const [nom, valeur] of Object.entries(reglages))
      this.#reglages[CLES[nom as keyof Reglages]] =
        nom === "euros" ? UNITES[valeur as keyof typeof UNITES] : valeur;
  }

  async classement(): Promise<LigneDuClassement[]> {
    return (await this.#rapport()).ranking.map((ligne) => ({
      strategie: ligne.key,
      milliersDEuros: enMilliers(ligne.finalNet),
      deficit: ligne.deficit,
      contestable: ligne.risk !== "",
    }));
  }

  async bilanDe(strategie: Strategie): Promise<VueDuBilan> {
    const { details } = (await this.#rapport()).ranking.find((ligne) => ligne.key === strategie)!;
    const lignes = (groupe: string, genre?: string): LigneDuBilan[] =>
      details
        .filter((ligne) => ligne.group === groupe && (!genre || ligne.kind === genre))
        .map((ligne) => ({ libelle: ligne.label, euros: Math.round(ligne.value) }));
    const versement = lignes("hold", "eur")[0];
    return {
      chiffreDAffaires: lignes("flow", "eur").reduce((somme, ligne) => somme + ligne.euros, 0),
      sorties: lignes("flow", "eurOut"),
      detail: lignes("sub"),
      reste: (versement ?? lignes("flow", "eurResult")[0]!).euros,
    };
  }

  async sourceDesCotisations(): Promise<"moteur officiel" | "taux de secours"> {
    return (await this.#simulation()).rates.source === "urssaf"
      ? "moteur officiel"
      : "taux de secours";
  }

  async exporteEnJson(): Promise<VueDeLExport> {
    const rapport = JSON.parse(await jsonExporter.render(await this.#rapport())) as {
      ranking: LigneDuRapport[];
    };
    return {
      classement: rapport.ranking.map((ligne) => ({
        strategie: ligne.key,
        milliersDEuros: enMilliers(ligne.finalNet),
        departEnRetraite: ligne.pension?.claimAge ?? null,
      })),
    };
  }

  async exporteEnPdf(): Promise<Uint8Array> {
    return new Uint8Array(await pdfExporter.render(await this.#rapport()));
  }

  async ferme(): Promise<void> {}

  // ponytail: ces règles vivent encore dans l'interface ; elles arrivent ici avec SessionDeSimulation
  revient(): Promise<void> {
    throw new Error("la reprise des réglages vit dans l'interface");
  }
  trouveDesReglagesIllisibles(): Promise<void> {
    throw new Error("la reprise des réglages vit dans l'interface");
  }
  reglage(): Promise<number> {
    throw new Error("les limites de saisie vivent dans l'interface");
  }

  async #taux(): Promise<object | null> {
    if (this.#moteur !== "reel") return null;
    const moteur = await demarrerLeMoteurReel();
    let taux: object = {};
    for (let tour = 0; tour < TOURS_DE_TAUX; tour++)
      taux = moteur(payLevels({ ...this.#reglages, ...taux }));
    return taux;
  }

  async #simulation() {
    return runSimulation(this.#reglages, await this.#taux());
  }

  async #rapport(): Promise<{ ranking: LigneDuRapport[] }> {
    return buildReport(this.#reglages, await this.#simulation(), new Date("2026-12-15"));
  }
}

const enMilliers = (euros: number): number => Math.round(euros / 1000);
