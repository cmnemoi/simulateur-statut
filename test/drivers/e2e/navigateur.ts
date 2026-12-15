import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname } from "node:path";
import { chromium, type Browser } from "playwright-core";

const DIST = new URL("../../../dist/", import.meta.url);
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript" };

let navigateur: Promise<Browser> | null = null;
let serveur: Promise<Server> | null = null;

/** Le Chrome déjà installé, jamais un navigateur téléchargé. */
export function leNavigateur(): Promise<Browser> {
  navigateur ??= chromium.launch({ channel: "chrome", headless: true });
  return navigateur;
}

/** Sert dist/ : un worker a besoin d'une origine HTTP. */
export async function adresseDuSite(): Promise<string> {
  serveur ??= new Promise((resolve) => {
    const cree = createServer(async (requete, reponse) => {
      const fichier = requete.url === "/" ? "index.html" : requete.url!.slice(1);
      try {
        const contenu = await readFile(new URL(fichier, DIST));
        reponse
          .writeHead(200, { "content-type": TYPES[extname(fichier)] ?? "application/octet-stream" })
          .end(contenu);
      } catch {
        reponse.writeHead(404).end();
      }
    }).listen(0, "127.0.0.1", () => resolve(cree));
  });
  return `http://127.0.0.1:${((await serveur).address() as AddressInfo).port}/`;
}

export async function fermeLeNavigateur(): Promise<void> {
  if (navigateur) await (await navigateur).close();
  if (serveur) (await serveur).close();
  navigateur = serveur = null;
}
