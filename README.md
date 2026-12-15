# simulateur-statut

[![Continuous Integration](https://github.com/cmnemoi/simulateur-statut/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/cmnemoi/simulateur-statut/actions/workflows/ci.yml) [![Continuous Delivery](https://github.com/cmnemoi/simulateur-statut/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/cmnemoi/simulateur-statut/actions/workflows/release.yml) [![Code coverage](https://codecov.io/gh/cmnemoi/simulateur-statut/graph/badge.svg)](https://codecov.io/gh/cmnemoi/simulateur-statut) [![Mutation score](https://img.shields.io/endpoint?style=flat&url=https%3A%2F%2Fbadge-api.stryker-mutator.io%2Fgithub.com%2Fcmnemoi%2Fsimulateur-statut%2Fmain)](https://dashboard.stryker-mutator.io/reports/github.com/cmnemoi/simulateur-statut/main)

Micro, EURL ou SASU : combien il te reste à la fin. Un Web Component, `<simulateur-statut>`, utilisé sur [cmnemoi.com](https://cmnemoi.com).

## Utiliser

```sh
npm install --save-exact simulateur-statut
```

```html
<simulateur-statut></simulateur-statut>
<script type="module">import 'simulateur-statut'</script>
```

Le style est isolé dans un Shadow DOM. Le widget utilise la police Archivo si la page la charge. Le titre et l'introduction restent à la charge de la page.

Avec Vite ou Astro, exclure le paquet du pré-bundling, sinon le worker est introuvable en développement :

```js
vite: { optimizeDeps: { exclude: ['simulateur-statut'] } }
```

## Développer

```sh
npm ci
npm run dev     # construit puis sert la page autonome sur http://localhost:4330
npm test        # compare les règles au moteur officiel, puis teste la simulation
npm run check   # types, lint, format et code mort
npm run build   # extrait les règles, vérifie et teste tout, puis écrit dist/
npm run test:e2e        # les mêmes scénarios, dans Chrome, sur dist/ : lancer build avant
npm run test:mutation -- --force --mutate src/core/domain/activite.ts   # Stryker, ciblé ; sans cible, environ 15 min
npm run references      # refige les résultats attendus, après un changement voulu
```

Il faut Node 26, qui exécute le TypeScript sans compilation, et Chrome pour les tests de navigateur.

`dist/` contient aussi `index.html`, une page autonome.

Stryker garde ses résultats dans `.cache/`. Après l'ajout d'un test, il peut réutiliser un ancien verdict : `--force` recalcule la cible.

### Où trouver quoi

- `src/core/domain/` : les règles. Chaque stratégie, société, placement et impôt est un objet. Ce dossier n'importe rien d'autre.
- `src/core/application/` : la session, les réglages et leurs limites, et le rapport que lisent l'écran et les exports.
- `src/infrastructure/` : la loi, le worker de l'URSSAF, le stockage, les exports et le widget.
- `test/scenarios/` : les scénarios métier, joués en mémoire et dans Chrome.
- `docs/specs/` dit ce que le simulateur garantit, et `docs/glossaire.md` fixe les mots.

Pour ajouter une stratégie : écrire sa classe dans `domain/strategies/`, l'inscrire dans `catalogue-de-strategies.ts`, puis la nommer dans `presentation-des-strategies.ts`. Sa couleur `--c-<clé>` est dans `styles.css`.

## D'où viennent les règles

- **modele-social** (URSSAF, le moteur de mon-entreprise.urssaf.fr), version figée dans `package.json` :
  - dans le navigateur, le worker calcule les cotisations, le net imposable, les droits à la retraite et les cotisations TNS sur les dividendes d'EURL ;
  - au build, `scripts/extract-law.ts` en tire le barème de l'IR, la décote, l'IS, le PFU, les prélèvements sociaux, le PASS et les seuils de la micro, dans `src/infrastructure/loi/loi-officielle.ts`.
- **`src/infrastructure/loi/loi-manuelle.ts`** : les règles absentes du paquet (taxe PUMa, TME, quote-part mère-fille, plafond du PEA, réductions pour dons), chacune avec son texte et sa date de vérification.

`scripts/check-law.ts` recalcule l'IR, l'IS, le PFU et les prélèvements sociaux avec le moteur officiel et fait échouer le build au moindre écart.

## Mettre à jour la loi

1. `npm install --save-dev --save-exact modele-social@<nouvelle version>`
2. Mettre à jour `src/infrastructure/loi/loi-manuelle.ts` si un texte a changé, et sa date `verifiedOn`.
3. Changer `DATE` dans `scripts/extract-law.ts` pour une nouvelle année.
4. Relire `src/infrastructure/widget/notes.html` : des montants y sont écrits en toutes lettres.
5. `npm run build`

## Publier une version

Les versions sont gérées par [release-please](https://github.com/googleapis/release-please) à partir des messages de commit : `fix:` et `feat:`, avec `!` pour une rupture de compatibilité. Quand la CI de `main` réussit, il met à jour une PR de release. La fusionner crée le tag, le changelog et la release GitHub, avec le paquet `.tgz` attaché, puis publie ce même paquet sur [npm](https://www.npmjs.com/package/simulateur-statut).
