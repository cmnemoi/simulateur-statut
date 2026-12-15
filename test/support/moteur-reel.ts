// Le vrai moteur de l'URSSAF, hors navigateur : le code du worker, branché sur un faux `self`.
type Port = {
  postMessage(message: unknown): void;
  onmessage?: (evenement: { data: object }) => void;
};
type Reponse = { rates?: object; error?: string };
export type MoteurReel = (niveaux: object) => object;

let demarrage: Promise<MoteurReel> | null = null;

export function demarrerLeMoteurReel(): Promise<MoteurReel> {
  demarrage ??= demarre();
  return demarrage;
}

async function demarre(): Promise<MoteurReel> {
  let reponse: Reponse = {};
  const port: Port = {
    postMessage: (message) => {
      reponse = message as Reponse;
    },
  };
  Object.assign(globalThis, { self: port });
  await import("../../src/urssaf-worker.mjs");
  return (niveaux) => {
    port.onmessage?.({ data: { id: 1, ...niveaux } });
    if (reponse.rates) return reponse.rates;
    throw new Error(reponse.error ?? "le moteur ne répond pas");
  };
}
