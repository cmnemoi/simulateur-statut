// Le vrai moteur de l'URSSAF, hors navigateur : le worker construit dans dist/, branché sur un faux `self`.
import {existsSync} from 'node:fs'

const WORKER = new URL('../../dist/urssaf-worker.js', import.meta.url)

type Port = {postMessage(message: unknown): void; onmessage?: (event: {data: object}) => void}
type Reponse = {id?: number; rates?: object; error?: string}

export async function demarrerLeMoteurReel(): Promise<(niveaux: object) => object> {
  if (!existsSync(WORKER)) throw new Error('dist/urssaf-worker.js est absent : lance « npm run build »')
  let reponse: Reponse = {}
  const port: Port = {postMessage: message => { reponse = message as Reponse }}
  Object.assign(globalThis, {self: port})
  await import(WORKER.href)
  return niveaux => {
    port.onmessage?.({data: {id: 1, ...niveaux}})
    if (reponse.rates) return reponse.rates
    throw new Error(reponse.error ?? 'le moteur ne répond pas')
  }
}
