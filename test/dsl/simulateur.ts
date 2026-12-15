import assert from "node:assert/strict";
import type {
  EtatDuMoteur,
  LigneDuClassement,
  NomDeReglageLisible,
  PiloteDuSimulateur,
  Reglages,
  Strategie,
} from "./pilote-du-simulateur.ts";

// les lignes d'un bilan sont affichées à l'euro près : leur somme peut s'écarter de quelques euros
const ARRONDIS_D_UN_BILAN = 5;

/** Le langage métier des scénarios. */
export class Simulateur {
  readonly #pilote: PiloteDuSimulateur;

  constructor(pilote: PiloteDuSimulateur) {
    this.#pilote = pilote;
  }

  etantDonneLeMoteur(etat: EtatDuMoteur): Promise<void> {
    return this.#pilote.branche(etat);
  }

  etantDonneUnFreelance(reglages: Reglages = {}): Promise<void> {
    return this.#pilote.regle(reglages);
  }

  etantDonneDesReglagesIllisibles(): Promise<void> {
    return this.#pilote.trouveDesReglagesIllisibles();
  }

  quandIlChange(reglages: Reglages): Promise<void> {
    return this.#pilote.regle(reglages);
  }

  quandIlRevientPlusTard(): Promise<void> {
    return this.#pilote.revient();
  }

  async alorsLeReglageVaut(nom: NomDeReglageLisible, attendu: number): Promise<void> {
    assert.equal(await this.#pilote.reglage(nom), attendu, nom);
  }

  async alorsLePremierEst(
    strategie: Strategie,
    { milliersDEuros }: { milliersDEuros: number },
  ): Promise<void> {
    const premier = (await this.#pilote.classement()).at(0);
    assert.deepEqual(
      [premier?.strategie, premier?.milliersDEuros],
      [strategie, milliersDEuros],
      "première stratégie",
    );
  }

  async alorsLeDernierEst(
    strategie: Strategie,
    { milliersDEuros }: { milliersDEuros: number },
  ): Promise<void> {
    const dernier = (await this.#pilote.classement()).at(-1);
    assert.deepEqual(
      [dernier?.strategie, dernier?.milliersDEuros],
      [strategie, milliersDEuros],
      "dernière stratégie",
    );
  }

  async alorsLeClassementEst(attendu: Strategie[]): Promise<void> {
    assert.deepEqual(
      (await this.#pilote.classement()).map((ligne) => ligne.strategie),
      attendu,
    );
  }

  async alorsLePatrimoineNetEst(
    strategie: Strategie,
    { milliersDEuros }: { milliersDEuros: number },
  ): Promise<void> {
    assert.equal(
      (await this.#ligne(strategie)).milliersDEuros,
      milliersDEuros,
      `patrimoine net de ${strategie}, en k€`,
    );
  }

  async alorsLeClassementEstDecroissant(): Promise<void> {
    const montants = (await this.#pilote.classement()).map((ligne) => ligne.milliersDEuros);
    assert.ok(
      montants.length > 0 && montants.every(Number.isFinite),
      `montants illisibles : ${montants.join(", ")}`,
    );
    assert.deepEqual(
      montants,
      montants.toSorted((gauche, droite) => droite - gauche),
    );
  }

  async alorsSontEnDeficit(attendues: Strategie[]): Promise<void> {
    assert.deepEqual(
      await this.#cles((ligne) => ligne.deficit),
      attendues.toSorted(),
      "stratégies en déficit",
    );
  }

  async alorsSontContestables(attendues: Strategie[]): Promise<void> {
    assert.deepEqual(
      await this.#cles((ligne) => ligne.contestable),
      attendues.toSorted(),
      "montages contestables",
    );
  }

  async alorsChaqueEuroEstReparti(strategie: Strategie): Promise<void> {
    const bilan = await this.#pilote.bilanDe(strategie);
    const sorties = bilan.sorties.reduce((somme, ligne) => somme + ligne.euros, 0);
    const ecart = bilan.chiffreDAffaires - sorties - bilan.reste;
    assert.ok(bilan.sorties.length >= 5, "le bilan doit détailler les sorties");
    assert.ok(Math.abs(ecart) <= ARRONDIS_D_UN_BILAN, `${strategie} : ${ecart} € non répartis`);
  }

  async alorsLeBilanDetaille(
    strategie: Strategie,
    libelle: string,
    { euros }: { euros: number },
  ): Promise<void> {
    const ligne = (await this.#pilote.bilanDe(strategie)).detail.find(
      (candidate) => candidate.libelle === libelle,
    );
    assert.equal(ligne?.euros, euros, `${strategie}, ligne « ${libelle} »`);
  }

  async alorsLesCotisationsViennentDe(
    source: "moteur officiel" | "taux de secours" | "chargement",
  ): Promise<void> {
    assert.equal(await this.#pilote.sourceDesCotisations(), source);
  }

  async alorsLeDepartEnRetraiteEstA(strategie: Strategie, { ans }: { ans: number }): Promise<void> {
    const { classement } = await this.#pilote.exporteEnJson();
    assert.equal(
      classement.find((ligne) => ligne.strategie === strategie)?.departEnRetraite,
      ans,
      `départ en retraite, ${strategie}`,
    );
  }

  async alorsLExportJsonReprendLeClassement(): Promise<void> {
    const affiche = (await this.#pilote.classement()).map(({ strategie, milliersDEuros }) => ({
      strategie,
      milliersDEuros,
    }));
    const exporte = (await this.#pilote.exporteEnJson()).classement.map(
      ({ strategie, milliersDEuros }) => ({ strategie, milliersDEuros }),
    );
    assert.deepEqual(exporte, affiche);
  }

  async alorsLExportPdfEstUnPdf(): Promise<void> {
    const debut = new TextDecoder().decode((await this.#pilote.exporteEnPdf()).slice(0, 5));
    assert.equal(debut, "%PDF-");
  }

  async #ligne(strategie: Strategie): Promise<LigneDuClassement> {
    const ligne = (await this.#pilote.classement()).find(
      (candidate) => candidate.strategie === strategie,
    );
    assert.ok(ligne, `${strategie} n'est pas dans le classement`);
    return ligne;
  }

  async #cles(filtre: (ligne: LigneDuClassement) => boolean): Promise<Strategie[]> {
    return (await this.#pilote.classement())
      .filter(filtre)
      .map((ligne) => ligne.strategie)
      .toSorted();
  }
}
