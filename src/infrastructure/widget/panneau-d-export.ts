import type { SessionDeSimulation } from "../../core/application/session-de-simulation.ts";
import { litLAnnexe } from "../exports/annexe.ts";
import { exporteEnPdf, GenerateurDePdfIndisponible } from "../exports/export-pdf.ts";
import { enregistre } from "../exports/telechargement.ts";
import { ancetreClique, type Gabarit } from "./dom.ts";

const REFUS_DE_L_HOTE: Partial<Record<string, string>> = {
  declined: "Export annulé.",
  rate_limited: "Un export est déjà en cours, réessaie dans un instant.",
  host_unavailable:
    "Cette app ne peut pas enregistrer de fichier : ouvre la page dans un navigateur.",
};

/** Les boutons PDF et JSON, et le message qui dit si le fichier est enregistré. */
export class PanneauDExport {
  readonly #gabarit: Gabarit;
  readonly #session: SessionDeSimulation;

  constructor(gabarit: Gabarit, session: SessionDeSimulation) {
    this.#gabarit = gabarit;
    this.#session = session;
    gabarit.element("exp").addEventListener("click", (evenement) => {
      const format = ancetreClique(evenement, "button[data-x]")?.dataset.x;
      if (format === "pdf" || format === "json") void this.#exporte(format);
    });
  }

  async #exporte(format: "pdf" | "json"): Promise<void> {
    const message = this.#gabarit.element("xmsg");
    message.textContent = format === "pdf" ? "Préparation du PDF…" : "";
    try {
      const rapport = this.#session.rapport();
      const contenu =
        format === "json"
          ? JSON.stringify(rapport, null, 2)
          : await exporteEnPdf(rapport, litLAnnexe(this.#gabarit.racine.querySelector(".notes")));
      await enregistre(`simulation-fire-${rapport.generatedAt.slice(0, 10)}`, format, contenu);
      message.textContent = "Fichier enregistré.";
    } catch (erreur) {
      message.textContent = explication(erreur);
    }
  }
}

function explication(erreur: unknown): string {
  if (erreur instanceof GenerateurDePdfIndisponible)
    return "Le générateur de PDF n'a pas chargé. Réessaie.";
  const refus =
    typeof erreur === "object" && erreur !== null && "code" in erreur
      ? REFUS_DE_L_HOTE[String(erreur.code)]
      : undefined;
  return refus ?? "Export impossible ici.";
}
