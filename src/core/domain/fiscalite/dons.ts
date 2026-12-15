import { Montant } from "../valeurs/montant.ts";
import type { Loi } from "./loi.ts";

/** Ce que les dons coûtent vraiment, réduction d'impôt déduite. */
export interface Dons {
  coutPourLaPersonne(situation: {
    revenuNet: Montant;
    impotDu: Montant;
    revenuImposable: Montant;
  }): Montant;
  coutPourLaSociete(situation: {
    beneficeNet: Montant;
    impotDu: Montant;
    chiffreDAffaires: Montant;
  }): Montant;
}

/** Le cas général : la plupart des associations étrangères ne donnent pas de reçu français. */
export class DonsSansRecu implements Dons {
  readonly #partDonnee: number;

  constructor(partDonnee: number) {
    this.#partDonnee = partDonnee;
  }

  coutPourLaPersonne({ revenuNet }: { revenuNet: Montant }): Montant {
    return revenuNet.auMoins(Montant.ZERO).fois(this.#partDonnee);
  }

  coutPourLaSociete({ beneficeNet }: { beneficeNet: Montant }): Montant {
    return beneficeNet.fois(this.#partDonnee);
  }
}

/** Le reçu fiscal réduit l'impôt, dans la limite de l'impôt dû. */
export class DonsAvecRecu implements Dons {
  readonly #partDonnee: number;
  readonly #regles: Loi["dons"];

  constructor(partDonnee: number, regles: Loi["dons"]) {
    this.#partDonnee = partDonnee;
    this.#regles = regles;
  }

  coutPourLaPersonne(situation: {
    revenuNet: Montant;
    impotDu: Montant;
    revenuImposable: Montant;
  }): Montant {
    const { reduction, plafondEnPartDuRevenu } = this.#regles.personnels;
    return this.#cout({
      don: situation.revenuNet.auMoins(Montant.ZERO).fois(this.#partDonnee),
      plafond: situation.revenuImposable.fois(plafondEnPartDuRevenu),
      reduction,
      impotDu: situation.impotDu,
    });
  }

  coutPourLaSociete(situation: {
    beneficeNet: Montant;
    impotDu: Montant;
    chiffreDAffaires: Montant;
  }): Montant {
    const { reduction, plafond, plafondEnPartDuChiffreDAffaires } = this.#regles.mecenat;
    return this.#cout({
      don: situation.beneficeNet.fois(this.#partDonnee),
      plafond: situation.chiffreDAffaires.fois(plafondEnPartDuChiffreDAffaires).auMoins(plafond),
      reduction,
      impotDu: situation.impotDu,
    });
  }

  #cout(don: { don: Montant; plafond: Montant; reduction: number; impotDu: Montant }): Montant {
    const reductionDImpot = don.don
      .auPlus(don.plafond)
      .fois(don.reduction)
      .auPlus(don.impotDu.auMoins(Montant.ZERO));
    return don.don.moins(reductionDImpot);
  }
}
