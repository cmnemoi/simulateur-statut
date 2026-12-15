# Contribuer

Pour installer le projet, suis la section [Développement](README.md#développement) du README. Avant d'envoyer un changement, lance `npm run build`, puis `npm run test:e2e`.

Le code est en français, avec les mots du [glossaire](docs/glossaire.md). Un changement de comportement commence dans la [spec](docs/specs/comparaison-des-statuts.md), puis par un test qui échoue.

## Où trouver quoi

- `src/core/domain/` : les règles. Chaque stratégie, société, placement et impôt est un objet. Ce dossier n'importe rien d'autre.
- `src/core/application/` : la session, les réglages et le rapport que lisent l'écran et les exports.
- `src/infrastructure/` : la loi, le worker de l'URSSAF, le stockage, les exports et le widget.
- `test/scenarios/` : les scénarios métier, joués en mémoire et dans Chrome.

## Ajouter une stratégie

1. Écris sa classe dans `src/core/domain/strategies/`.
2. Inscris-la dans `catalogue-de-strategies.ts`.
3. Donne-lui un nom dans `presentation-des-strategies.ts`.
4. Donne-lui une couleur `--c-<clé>` dans `styles.css`.

Si un changement modifie les résultats exprès, lance `npm run references` pour figer les nouvelles valeurs attendues.

## Mettre à jour la loi

1. Lance `npm install --save-dev --save-exact modele-social@<version>`.
2. Pour une nouvelle année, change `DATE` dans `scripts/extract-law.ts`.
3. Relis `src/infrastructure/loi/loi-manuelle.ts` : corrige les règles qui ont changé, puis la date `verifiedOn`.
4. Relis `src/infrastructure/widget/notes.html`, où des montants sont écrits en toutes lettres.
5. Lance `npm run build`.

## Mesurer la solidité des tests

[Stryker](https://stryker-mutator.io) modifie le code et vérifie qu'un test échoue. Une analyse complète tourne chaque nuit sur GitHub. En local, cible un fichier :

```sh
npm run test:mutation -- --force --mutate src/core/domain/activite.ts
```

Sans `--force`, Stryker peut réutiliser un ancien résultat après l'ajout d'un test.

## Publier une version

Les commits suivent [Conventional Commits](https://www.conventionalcommits.org/fr). [release-please](https://github.com/googleapis/release-please) garde une pull request de release ouverte. La fusionner crée la release GitHub et publie le paquet sur [npm](https://www.npmjs.com/package/simulateur-statut).
