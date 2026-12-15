import type { CleDeStrategie } from "../domain/strategies/strategie.ts";
import type { StrategieClassee } from "./rapport.ts";

export interface Paire {
  premiere: StrategieClassee;
  seconde: StrategieClassee;
}

/** Les deux stratégies mises côte à côte : par défaut, les deux premières du classement. */
export class Comparaison {
  readonly #ecouteurs: ((paire: Paire | null) => void)[] = [];
  #classement: readonly StrategieClassee[] = [];
  #premiereChoisie: CleDeStrategie | null = null;
  #secondeChoisie: CleDeStrategie | null = null;

  ecoute(ecouteur: (paire: Paire | null) => void): void {
    this.#ecouteurs.push(ecouteur);
  }

  suit(classement: readonly StrategieClassee[]): void {
    this.#classement = classement;
    this.#annonce();
  }

  oublieLesChoix(): void {
    this.#premiereChoisie = null;
    this.#secondeChoisie = null;
  }

  choisitLaPremiere(cle: CleDeStrategie): void {
    this.#premiereChoisie = cle;
    this.#annonce();
  }

  choisitLaSeconde(cle: CleDeStrategie): void {
    this.#secondeChoisie = cle;
    this.#annonce();
  }

  paire(): Paire | null {
    const premiere = this.#trouve(this.#premiereChoisie) ?? this.#classement[0];
    const choisie = this.#trouve(this.#secondeChoisie);
    const seconde =
      choisie && choisie !== premiere
        ? choisie
        : this.#classement.find((strategie) => strategie !== premiere);
    return premiere && seconde ? { premiere, seconde } : null;
  }

  #trouve(cle: CleDeStrategie | null): StrategieClassee | undefined {
    return this.#classement.find((strategie) => strategie.key === cle);
  }

  #annonce(): void {
    const paire = this.paire();
    for (const ecouteur of this.#ecouteurs) ecouteur(paire);
  }
}
