import { readFile } from "node:fs/promises";
import type { BrowserContext, Locator, Page } from "playwright-core";
import type {
  EtatDuMoteur,
  LigneDuClassement,
  NomDeReglageLisible,
  PiloteDuSimulateur,
  Reglages,
  Strategie,
  VueDeLExport,
  VueDuBilan,
} from "../../dsl/pilote-du-simulateur.ts";
import { adresseDuSite, leNavigateur } from "./navigateur.ts";

const WORKER = "**/urssaf-worker.js";
const CLE_DES_REGLAGES = "fire-sim-pub-v3";
const DELAI_DU_MOTEUR = 20_000;

const CHAMPS = {
  tjm: "n-tjm",
  joursParAn: "n-jours",
  salaireMensuel: "n-salaire",
  capitalDeDepart: "n-cap0",
};
const LISTES = { age: "s-age", ageDArret: "s-stop", ansApresLArret: "s-after", don: "s-don" };
const CURSEURS = {
  inflation: "a-infl",
  rendement: "a-r",
  placeSurLePea: "a-peaRoom",
  trimestresDejaValides: "a-priorQ",
  bureauEnM2: "a-officeM2",
};
const BOUTONS: Record<string, string> = {
  pfu: "[data-f=pfu]",
  bareme: "[data-f=bareme]",
  constants: "[data-u=real]",
  courants: "[data-u=nom]",
  tout: "[data-sc=tout]",
  micro: "[data-sc=micro]",
  perso: "[data-sc=perso]",
  statut: "[data-sc=statut]",
};

/** Pilote du vrai widget : saisit dans les champs et lit l'écran, rien d'autre. */
export class PiloteE2e implements PiloteDuSimulateur {
  readonly #contexte: BrowserContext;
  #page: Page | null = null;
  #moteur: EtatDuMoteur = "en panne";

  private constructor(contexte: BrowserContext) {
    this.#contexte = contexte;
  }

  static async ouvre(): Promise<PiloteE2e> {
    const contexte = await (
      await leNavigateur()
    ).newContext({ locale: "fr-FR", reducedMotion: "reduce", acceptDownloads: true });
    await contexte.route(/^https:/, (route) => route.abort());
    return new PiloteE2e(contexte);
  }

  async branche(moteur: EtatDuMoteur): Promise<void> {
    this.#moteur = moteur;
  }

  async regle(reglages: Reglages): Promise<void> {
    const page = await this.#ouverte();
    for (const [nom, valeur] of Object.entries(reglages)) {
      if (nom in CHAMPS) {
        await page.locator(`#${CHAMPS[nom as keyof typeof CHAMPS]}`).fill(String(valeur));
        await page.keyboard.press("Tab");
      } else if (nom in LISTES)
        await page.locator(`#${LISTES[nom as keyof typeof LISTES]}`).selectOption(String(valeur));
      else if (nom in CURSEURS) {
        await this.#deplie(page.locator("details", { has: page.locator("#adv") }));
        await page.locator(`#${CURSEURS[nom as keyof typeof CURSEURS]}`).fill(String(valeur));
      } else if (nom === "pensionComptee") {
        await this.#deplie(page.locator("details", { has: page.locator("#adv") }));
        await page.locator("#t-countPension").setChecked(valeur as boolean);
      } else await page.locator(BOUTONS[valeur as string]!).click();
    }
  }

  async revient(): Promise<void> {
    await (await this.#ouverte()).reload();
  }

  async trouveDesReglagesIllisibles(): Promise<void> {
    await this.#contexte.addInitScript(
      (cle) => localStorage.setItem(cle, "{illisible"),
      CLE_DES_REGLAGES,
    );
  }

  async reglage(nom: NomDeReglageLisible): Promise<number> {
    return nombre(
      await (
        await this.#ouverte()
      )
        .locator(`#${nom === "ageDArret" ? LISTES[nom] : CHAMPS[nom]}`)
        .inputValue(),
    );
  }

  async classement(): Promise<LigneDuClassement[]> {
    const page = await this.#calculee();
    return Promise.all(
      (await page.locator("#tbl .row").all()).map(async (ligne) => ({
        strategie: (await ligne.getAttribute("data-k")) as Strategie,
        milliersDEuros: nombre(await ligne.locator(".v:not(.inv) b").innerText()),
        deficit: (await ligne.locator(".warn").count()) > 0,
        contestable: (await ligne.locator(".risk").count()) > 0,
      })),
    );
  }

  async bilanDe(strategie: Strategie): Promise<VueDuBilan> {
    const page = await this.#calculee();
    await page.locator("#cmpA").selectOption(strategie);
    const lignes = await Promise.all(
      (await page.locator("#cmp tbody tr").all()).map(async (ligne) => ({
        libelle: (await ligne.locator("th").innerText()).trim(),
        texte: await ligne.locator("td").first().innerText(),
        classe: (await ligne.getAttribute("class")) ?? "",
      })),
    );
    const fin = lignes.findIndex((ligne) => ligne.classe.includes("tot"));
    const annee = lignes.slice(0, fin),
      totaux = annee.filter((ligne) => !ligne.classe.includes("subr"));
    const enEuros = (ligne: { libelle: string; texte: string }) => ({
      libelle: ligne.libelle,
      euros: nombre(ligne.texte),
    });
    return {
      chiffreDAffaires: totaux
        .filter((ligne) => !ligne.texte.startsWith("–"))
        .reduce((somme, ligne) => somme + nombre(ligne.texte), 0),
      sorties: totaux.filter((ligne) => ligne.texte.startsWith("–")).map(enEuros),
      detail: annee
        .filter((ligne) => ligne.classe.includes("subr") && ligne.texte !== "—")
        .map(enEuros),
      reste: nombre(lignes[fin]!.texte),
    };
  }

  async sourceDesCotisations(): Promise<"moteur officiel" | "taux de secours" | "chargement"> {
    const texte = (await (await this.#calculee()).locator("#tnsSrc").textContent()) ?? "";
    if (texte.includes("taux fixes")) return "taux de secours";
    return texte.includes("le moteur donne") ? "moteur officiel" : "chargement";
  }

  async exporteEnJson(): Promise<VueDeLExport> {
    const rapport = JSON.parse(new TextDecoder().decode(await this.#telecharge("json"))) as {
      ranking: { key: Strategie; finalNet: number; pension: { claimAge: number } | null }[];
    };
    return {
      classement: rapport.ranking.map((ligne) => ({
        strategie: ligne.key,
        milliersDEuros: Math.round(ligne.finalNet / 1000),
        departEnRetraite: ligne.pension?.claimAge ?? null,
      })),
    };
  }

  exporteEnPdf(): Promise<Uint8Array> {
    return this.#telecharge("pdf");
  }

  ferme(): Promise<void> {
    return this.#contexte.close();
  }

  async #telecharge(format: "json" | "pdf"): Promise<Uint8Array> {
    const page = await this.#calculee();
    const [fichier] = await Promise.all([
      page.waitForEvent("download"),
      page.locator(`[data-x=${format}]`).click(),
    ]);
    return readFile(await fichier.path());
  }

  async #deplie(notes: Locator): Promise<void> {
    if ((await notes.getAttribute("open")) === null) await notes.locator("summary").click();
  }

  /** La page est ouverte à la première action : le moteur doit être choisi avant. */
  async #ouverte(): Promise<Page> {
    if (this.#page) return this.#page;
    if (this.#moteur === "en panne") await this.#contexte.route(WORKER, (route) => route.abort());
    if (this.#moteur === "muet")
      await this.#contexte.route(WORKER, (route) =>
        route.fulfill({ contentType: "text/javascript", body: "" }),
      );
    this.#page = await this.#contexte.newPage();
    await this.#page.goto(await adresseDuSite());
    await this.#page.locator("#tbl .row").first().waitFor();
    return this.#page;
  }

  /** Attend que le moteur ait fini : réponse stable, ou panne constatée. */
  async #calculee(): Promise<Page> {
    const page = await this.#ouverte();
    if (this.#moteur === "muet") return page;
    const source = page.locator("#tnsSrc");
    await source
      .filter({ hasText: /le moteur donne|taux fixes/ })
      .waitFor({ state: "attached", timeout: DELAI_DU_MOTEUR });
    if (this.#moteur === "reel") await this.#attendLaStabilite(source);
    return page;
  }

  async #attendLaStabilite(source: Locator): Promise<void> {
    const delaiEntreDeuxCalculs = 1_500;
    let precedent = "";
    for (
      let texte = (await source.textContent()) ?? "";
      texte !== precedent;
      texte = (await source.textContent()) ?? ""
    ) {
      precedent = texte;
      await new Promise((resolve) => setTimeout(resolve, delaiEntreDeuxCalculs));
    }
  }
}

/** Lit un nombre affiché à la française : « – 1 234 € », « 1 675 k€ ». Rend NaN si le texte n'en contient pas. */
function nombre(texte: string): number {
  return Number.parseFloat(texte.replace(/[^\d,-]/g, "").replace(",", "."));
}
