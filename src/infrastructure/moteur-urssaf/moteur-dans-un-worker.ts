import { MoteurIndisponible, type MoteurOfficiel } from "../../core/application/moteur-officiel.ts";
import type { NiveauxDeRevenu } from "../../core/domain/simulation.ts";
import type { TauxDeCotisations } from "../../core/domain/social/taux-de-cotisations.ts";
import type { DemandeDeTaux, ReponseDuMoteur } from "./messages.ts";

interface Attente {
  reussit(taux: TauxDeCotisations): void;
  echoue(erreur: Error): void;
}

/** Charge le moteur au premier besoin, dans le fichier livré à côté du widget. */
export class MoteurDansUnWorker implements MoteurOfficiel {
  readonly #adresse: URL;
  readonly #attentes = new Map<number, Attente>();
  #worker: Worker | null = null;
  #dernierId = 0;

  constructor(adresse: URL) {
    this.#adresse = adresse;
  }

  tauxPour(niveaux: NiveauxDeRevenu): Promise<TauxDeCotisations> {
    return new Promise((reussit, echoue) => {
      const id = ++this.#dernierId;
      this.#attentes.set(id, { reussit, echoue });
      try {
        this.#worker ??= this.#charge();
        this.#worker.postMessage({ id, niveaux } satisfies DemandeDeTaux);
      } catch {
        this.#abandonne();
      }
    });
  }

  #charge(): Worker {
    const worker = new Worker(this.#adresse);
    worker.addEventListener("message", ({ data }: MessageEvent<ReponseDuMoteur>) =>
      this.#recoit(data),
    );
    worker.addEventListener("error", (evenement) => {
      evenement.preventDefault();
      this.#abandonne();
    });
    return worker;
  }

  #recoit(reponse: ReponseDuMoteur): void {
    const attente = this.#attentes.get(reponse.id);
    this.#attentes.delete(reponse.id);
    if ("taux" in reponse) attente?.reussit(reponse.taux);
    else attente?.echoue(new Error(reponse.erreur));
  }

  #abandonne(): void {
    for (const attente of this.#attentes.values()) attente.echoue(new MoteurIndisponible());
    this.#attentes.clear();
  }
}
