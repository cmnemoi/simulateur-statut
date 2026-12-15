import { after, test } from "node:test";
import { fermeLeNavigateur } from "../drivers/e2e/navigateur.ts";
import { PiloteE2e } from "../drivers/e2e/pilote-e2e.ts";
import { PiloteUnit } from "../drivers/unit/pilote-unit.ts";
import type { PiloteDuSimulateur } from "./pilote-du-simulateur.ts";
import { pilotesActifs, type NomDePilote } from "./pilotes.ts";
import { Simulateur } from "./simulateur.ts";

type Corps = (simulateur: Simulateur) => Promise<void>;

const CREE: Record<NomDePilote, () => Promise<PiloteDuSimulateur>> = {
  unit: async () => new PiloteUnit(),
  e2e: () => PiloteE2e.ouvre(),
};

after(fermeLeNavigateur);

/** Enregistre le scénario une fois par pilote actif : mêmes étapes métier en mémoire et dans le navigateur. */
export function scenario(nom: string, corps: Corps): void {
  for (const pilote of pilotesActifs()) {
    test(`${nom} [${pilote}]`, async () => {
      const cree = await CREE[pilote]();
      try {
        await corps(new Simulateur(cree));
      } finally {
        await cree.ferme();
      }
    });
  }
}
