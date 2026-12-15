import type { MoteurOfficiel } from "../../src/core/application/moteur-officiel.ts";
import type { NiveauxDeRevenu } from "../../src/core/domain/simulation.ts";
import type { TauxDeCotisations } from "../../src/core/domain/social/taux-de-cotisations.ts";

/** Le vrai moteur de l'URSSAF, dans le processus de test. Il n'est chargé que s'il sert. */
export class MoteurReel implements MoteurOfficiel {
  async tauxPour(niveaux: NiveauxDeRevenu): Promise<TauxDeCotisations> {
    const moteur = await import("../../src/infrastructure/moteur-urssaf/calcul-des-taux.ts");
    return moteur.tauxPour(niveaux);
  }
}
