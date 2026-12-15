// Point d'entrée du paquet : déclare <simulateur-statut> et assemble ses parties.
import { Comparaison } from "./core/application/comparaison.ts";
import { SessionDeSimulation } from "./core/application/session-de-simulation.ts";
import { Simulateur } from "./core/application/simulateur.ts";
import { LOI_EN_VIGUEUR, TEXTES_DE_LOI } from "./infrastructure/loi/loi-en-vigueur.ts";
import { MemoireDuNavigateur } from "./infrastructure/memoire-du-navigateur.ts";
import { MoteurDansUnWorker } from "./infrastructure/moteur-urssaf/moteur-dans-un-worker.ts";
import { Gabarit } from "./infrastructure/widget/dom.ts";
import { FormulaireDeReglages } from "./infrastructure/widget/formulaire-de-reglages.ts";
import gabarit from "./infrastructure/widget/gabarit.html";
import { brancheLesLiensVersLesNotes } from "./infrastructure/widget/liens-vers-les-notes.ts";
import notes from "./infrastructure/widget/notes.html";
import { PanneauDExport } from "./infrastructure/widget/panneau-d-export.ts";
import { Resume } from "./infrastructure/widget/resume.ts";
import styles from "./infrastructure/widget/styles.css";
import { TableauComparatif } from "./infrastructure/widget/tableau-comparatif.ts";
import { TableauDeClassement } from "./infrastructure/widget/tableau-de-classement.ts";

const versionDeLaLoi = TEXTES_DE_LOI.package.split("@")[1] ?? "";
const notesAJour = notes.replaceAll("{{LAW_PACKAGE}}", versionDeLaLoi);
const contenu = `<style>${styles}</style>${gabarit.replace("{{NOTES}}", () => notesAJour)}`;

class SimulateurStatut extends HTMLElement {
  connectedCallback(): void {
    if (this.shadowRoot) return;
    const racine = this.attachShadow({ mode: "open" });
    racine.innerHTML = contenu;
    this.#assemble(new Gabarit(racine));
  }

  #assemble(elements: Gabarit): void {
    const session = new SessionDeSimulation({
      simulateur: new Simulateur(LOI_EN_VIGUEUR, TEXTES_DE_LOI),
      moteur: new MoteurDansUnWorker(new URL("./urssaf-worker.js", import.meta.url)),
      memoire: new MemoireDuNavigateur(),
    });
    const comparaison = new Comparaison();
    new FormulaireDeReglages(elements, session);
    new Resume(elements, session);
    new TableauComparatif(elements, session, comparaison);
    new TableauDeClassement(elements, session, comparaison);
    new PanneauDExport(elements, session);
    brancheLesLiensVersLesNotes(elements);
    session.demarre();
  }
}

if (!customElements.get("simulateur-statut"))
  customElements.define("simulateur-statut", SimulateurStatut);
