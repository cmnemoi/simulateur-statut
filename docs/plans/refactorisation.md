# Plan : objets autonomes, TypeScript et analyse statique

Document temporaire, supprimé à la fin. Le comportement à préserver est dans `docs/specs/comparaison-des-statuts.md`.

## Diagnostic

### Points de blocage

| Blocage | Preuve | Technique |
|---|---|---|
| `simulate()` est une méthode monstre | Elle lit 44 options et partage ses variables entre onze stratégies | Break Out Method Object, puis Extract Class |
| Les étapes dépendent de leur ordre | Bureau, capital de départ, pension et coût total modifient `S` l'un après l'autre | Bilan immuable : chaque étape rend un nouveau bilan |
| Le libellé français sert de clé | 6 recherches dans `model.js`, 8 dans `ui.js` | Replace Type Code with Class : identifiant de ligne |
| Une stratégie est éclatée | `eurlHold` apparaît dans 4 fichiers, dont `RK`, `COMP`, les scénarios et les couleurs | Move Method vers la stratégie |
| Des booléens cachent deux objets | `corp(…, holding)`, `fire`, `officeRefund`, `donRed`, `real` | Un objet par comportement, choisi à la construction |
| La loi est une variable globale | `LP` et `LM` sont lus partout | Parameterize Constructor |
| L'interface contient des règles | Limites de saisie, boucle des taux, choix de la comparaison | Extraire `SessionDeSimulation` |
| `export.js` a cinq raisons de changer | Formats, PDF, DOM, worker, téléchargement | Extract Class |

### Pourquoi les tests actuels ne suffisent pas

`model.js` a 98 % de lignes couvertes, mais 5 tests seulement vérifient surtout des propriétés générales.
Un taux faux peut donc passer. Les taux URSSAF, le worker et l'interface n'ont aucun test.

### Où poser le filet

- **Point de passage unique : `buildReport()`.** Le classement, les détails et les séries annuelles y passent tous.
- **Point de substitution : le paramètre `rates`** de `runSimulation()`. Il accepte déjà des taux réels ou enregistrés.
- **Point de substitution : l'URL du worker.** Playwright peut y servir un faux moteur ou une panne.

## Principes de conception

Source : le livre Pragmatic Objects, lu en entier. « Abandon Statics » et « Declare Dependencies » n'y contiennent qu'une phrase.

1. **Partir du service rendu**, pas des données. Un objet existe pour un autre objet.
2. **Demander un comportement**, pas une valeur. Pas de getter qui sert à décider ailleurs.
3. **Penser en rôles.** Une interface exprime le besoin de l'appelant.
4. **Pas d'objet indécis.** Un booléen qui change tout le comportement devient deux objets, choisis par une fabrique.
5. **Valeurs immuables et toujours valides.**
6. **Dépendances déclarées.** La loi, la date et les taux arrivent par le constructeur.
7. **Coordination par messages.** Un objet annonce un fait. Les intéressés réagissent.
8. **Instantané aux frontières seulement**, pour l'export et l'écran.

Le livre présente ces règles comme des heuristiques. Si une règle ajoute un détour sans éclairer le domaine, elle cède.

## Société d'objets

Les noms suivent `docs/glossaire.md`. Les règles manipulées sont françaises : une traduction cacherait leur sens.

### Valeurs

| Objet | Service rendu |
|---|---|
| `Montant` | Additionner, partager et comparer des euros |
| `Inflation` | Indexer un montant et le ramener en euros de 2026 |

Le calcul mélange montants mensuels et annuels, courants et constants. `Montant` protège de ces erreurs.

`Montant` stocke un **entier de dix-millièmes d'euro**. Personne d'autre ne connaît ce choix.
Mesures sur un placement simplifié, arrondi à chaque opération :

| Unité entière | Maximum exact | Dérive, cas courant (36 ans) | Dérive, réglages extrêmes (87 ans) |
|---|---|---|---|
| Centime | 9,0 × 10¹³ € | 0,06 € | 1,83 € |
| **Dix-millième d'euro** | 9,0 × 10¹¹ € | 0,001 € | 0,07 € |
| Millionième d'euro | 9,0 × 10⁹ € | 0,00001 € | 0,001 € |

Les réglages extrêmes atteignent 3,3 × 10¹⁰ € : le millionième déborde, le centime dérive trop.
`Montant` garde d'abord un nombre flottant. Le passage à l'entier est un commit séparé, vérifié par les références.
Les taux et les ratios restent des nombres flottants.

### Acteurs du calcul

| Objet | Service rendu | Ce qu'il cache |
|---|---|---|
| `Activite` | Dit ce que le freelance facture, en année pleine ou sous le plafond | TJM, jours, plafond |
| `ImpotSurLeRevenu` | Dit l'IR dû sur un revenu | Barème, décote, abattement |
| `ImpotSurLesSocietes` | Dit l'IS dû sur un bénéfice | Taux réduit, seuil |
| `Cotisations` (rôle) | Dit ce que coûte un revenu en cotisations | Taux du moteur ou taux de secours |
| `Don` | Dit ce qu'un don coûte vraiment | Plafonds et réductions |
| `Societe` | Clôt une année : IS, frais, déficit reporté, reste à placer | Déficit et trésorerie |
| `Holding` | Reçoit des dividendes et clôt sa propre année | Quote-part mère-fille, surcoût |
| `Placement` (rôle) | Fait croître l'argent et dit ce qu'il reste après sortie | Versements, gains, fiscalité annuelle |
| `Sortie` (rôle) | Dit le coût d'un retrait, avant ou après la pension | PFU, option barème, taxe PUMa |
| `Pension` | Dit la rente, son départ et sa valeur en capital | Trimestres, points |
| `BureauADomicile` | Ajoute le loyer et son impôt à un bilan | Sous-location ou remboursement |
| `BilanAnnuel` | Répartit chaque euro et donne le reste | Lignes et sous-lignes |
| `Strategie` (rôle) | Donne son bilan, son patrimoine par âge et ses droits à pension | Son montage |
| `Classement` | Classe les stratégies et en compare deux | Ordre, ex æquo, meilleures valeurs |

- `Placement` a trois versions : `PortefeuillePersonnel` (`Pea` puis `Cto`), `CtoDeSociete` et `ContratDeCapitalisation`.
- `Societe` et `Placement` collaborent chaque année : une moins-value réduit le bénéfice imposable de la même année.
- `BilanAnnuel` calcule le reste à investir lui-même. L'équilibre devient une garantie, pas un contrôle après coup.
- `CatalogueDeStrategies` est la seule fabrique. Il construit les onze stratégies et choisit les variantes selon les réglages.

```ts
interface Strategie {
  premiereAnnee(): BilanAnnuel
  patrimoineNetA(age: Age): Montant
  droitsAPension(): DroitsAPension
}

// Avant : iOf('Dépenses pro, assurances'), splice(), puis addTo() sur le tableau d'une autre stratégie
const bilan = bureauADomicile.inscrireDans(strategie.premiereAnnee())
```

### Session et interface

`SessionDeSimulation` reçoit les saisies, les limite, demande les taux et annonce `simulationChangee` ou `moteurIndisponible`.
`FormulaireDeReglages`, `TableauDeClassement`, `TableauComparatif` et `PanneauExport` écoutent ces annonces. Aucun ne connaît les autres.
Le rôle `MoteurOfficiel` a deux versions réelles : le worker et le faux moteur des tests. `MemoireDesReglages` suit le même principe.

### Dossiers

Même structure que `croquemotel-optimizer` :

- `src/core/domain/` n'importe rien d'autre.
- `src/core/application/` n'importe que `domain`.
- `src/infrastructure/` contient les bords : worker, stockage, PDF, téléchargement et widget.

## Tests : une suite, deux pilotes

Mêmes conventions que `croquemotel-optimizer` :

```text
test/scenarios/*.test.ts          scénarios en langage métier
test/dsl/                         vocabulaire commun
test/drivers/unit/                pilote en mémoire
test/drivers/e2e/                 pilote Chromium, sur dist/
test/core/                        tests directs du domaine, seulement si un scénario ne suffit pas
test/references/                  rapports de référence, en mémoire seulement
```

```ts
/** @spec micro::reste-sous-le-plafond */
test('un chiffre d\'affaires égal au plafond reste une année pleine', async () => {
  await simulateur.etantDonneUnFreelance({ tjm: 400, joursParAn: 209 })
  await simulateur.alorsLePatrimoineNetEst({ strategie: 'micro', milliersDEuros: 340 })
  await simulateur.alorsLePatrimoineNetEst({ strategie: 'microPortage', milliersDEuros: 340 })
})
```

- `npm run test:unit` et `npm run test:e2e` lancent **les mêmes scénarios**, avec `DRIVERS=unit` ou `DRIVERS=e2e`.
- Le lanceur reste `node:test`. `playwright-core` sert de bibliothèque.
- Aucun scénario ne contient de sélecteur, de boucle, de condition ou de nom de pilote.
- Le pilote e2e saisit dans les champs et lit l'écran. Il n'appelle jamais le code interne.
- Le faux moteur répond les mêmes taux aux deux pilotes. `etantDonneUnMoteurEnPanne()` fonctionne aussi dans les deux.
- Deux scénarios utilisent le vrai moteur. Mesure hors navigateur : 0,1 s de chargement, puis environ 0,45 s par calcul.
- Les rapports de référence tolèrent 0,01 €, ou un milliardième du montant s'il est plus grand.
  L'écran arrondit au millier : cette précision ne s'y vérifie pas.
- Avant le lot 5, reprise, limites de saisie et panne n'existent que dans l'interface.
  Ces scénarios passent d'abord en e2e seul, puis dans les deux.
- Clavier, focus et ouverture des notes restent des tests e2e seuls : ils n'ont pas de sens en mémoire.

### Mutation, après la refactorisation

Stryker modifie le code et vérifie qu'un test échoue. Il mesure ce que la couverture de lignes ne voit pas.
On reprend la configuration de `croquemotel-optimizer` : `tap-runner`, `DRIVERS=unit`, `src/core/**` et `perTest`.
Il se lance à la main avec `npm run test:mutation`, hors CI : il est trop lent pour chaque push.

## Outils

| Outil | Rôle |
|---|---|
| `typescript` | `tsc --noEmit` : `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `erasableSyntaxOnly` |
| `oxlint` + `oxlint-tsgolint` | `correctness`, `suspicious`, `perf`, règles typées, `no-explicit-any`, cycles et imports interdits entre dossiers |
| `oxfmt` | Format unique |
| `knip` | Code et dépendances inutilisés |
| `playwright-core` | Pilote navigateur |
| `@stryker-mutator/core` + `tap-runner` | Tests de mutation, au dernier lot |

- Versions exactes. Node 26 (`mise.toml`) exécute directement les `.ts`.
- `npm run check` lance types, lint, format et knip. `npm run build` l'appelle.
- Aucun avertissement toléré. Une règle désactivée porte sa raison.
- ESLint, Prettier et `dependency-cruiser` seraient des doublons.

## Trunk-based development

- Commits directs sur `main`, petits et toujours verts. Pas de branche, pas de PR de travail.
- Avant chaque push : `npm run check`, `npm run test:unit` et `npm run test:e2e`.
- Types de commit : `refactor:`, `test:`, `chore:`, `ci:`, `docs:`. Seuls `feat:` et `fix:` préparent une nouvelle version.
- Les gros changements suivent « branch by abstraction » : l'ancien et le nouveau calcul coexistent, stratégie par stratégie.
  Un test compare les deux, puis l'ancien est supprimé. Aucun code inachevé n'est visible par l'utilisateur.
- Si une extraction échoue, on annule tout, on note le prérequis et on commence par lui (méthode Mikado).

### Deux workflows, deux rôles

- **`ci.yml`** tourne sur chaque push de `main`, et seulement là. Il lance `check`, les deux suites et le build.
- **`release.yml`** ne teste plus rien. Il démarre quand la CI de `main` a réussi (`workflow_run`).
  Il lance release-please. Si une release est créée, il construit le paquet depuis le tag et l'attache.
- `release.yml` s'arrête si `main` a avancé depuis le commit testé. La CI du commit suivant prend le relais.
  Sans ce contrôle, release-please pourrait publier un commit pas encore testé.
- La seule PR restante est celle de release-please. Elle ne change que la version et le changelog.
  Sa fusion est un push sur `main` : la CI la teste avant la création de la release.

## Lots

0. **CI sur `main`.** Séparer `ci.yml` et `release.yml`.
   *Fini quand* : une CI rouge empêche la release.
1. **Rapports de référence.** Figer `buildReport()` sur une matrice : taux de secours et réels, plafond, déficit, bureau, dons, pension, bornes.
   *Fini quand* : chaque taux modifié et chaque condition inversée à la main fait échouer un test.
2. **DSL et pilotes.** Écrire les scénarios de la spec avec les deux pilotes, sur le code actuel.
   *Fini quand* : les deux commandes passent et `ci.yml` les lance.
3. **Outillage.** Types, lint, format, knip. Le formatage est un commit séparé.
   *Fini quand* : une erreur de type ou de lint bloque `main`.
4. **TypeScript**, fichier par fichier, sans changer la structure. Les noms français arrivent avec les lots 5 à 10.
   *Fini quand* : il ne reste ni `.js`, ni `.mjs`, ni `any` dans `src`, `scripts` et `test`.
5. **`SessionDeSimulation`.** Sortir de l'interface les limites, la boucle des taux et la reprise.
   *Fini quand* : tous les scénarios métier passent dans les deux pilotes.
6. **Valeurs et impôts.** `Montant`, `Inflation`, `ImpotSurLeRevenu`, `ImpotSurLesSocietes`, `Don`, `Cotisations`, `Activite`, `Sortie`.
   `Montant` passe ensuite à l'entier, dans son propre commit.
   *Fini quand* : la loi arrive par constructeur et `check-law` vérifie ces objets.
7. **`BilanAnnuel` et `BureauADomicile`.**
   *Fini quand* : aucun calcul ne cherche une ligne par son libellé.
8. **Sociétés, placements, `Pension`.**
   *Fini quand* : `perso`, `corp` et `capi` ont disparu, ainsi que leurs booléens.
9. **Stratégies, une par commit**, puis `CatalogueDeStrategies` et `Classement`.
   *Fini quand* : `simulate()` a disparu. Ajouter une stratégie touche son fichier, le catalogue et la présentation.
10. **Bords.** Découper l'export et l'interface en parties qui écoutent la session.
    *Fini quand* : le PDF ne connaît que le rapport et aucune partie de l'interface ne connaît les autres.
11. **Mutation.** Installer Stryker sur `src/core/`.
    *Fini quand* : chaque mutant survivant est tué par un test ou justifié.

À la fin : liens `@spec` complets, README à jour, trunk-based et langue notés dans `AGENTS.md`, plan supprimé.

## Défauts à traiter séparément

La refactorisation les conserve. Chacun aura un test rouge, puis un commit `fix:`.

1. **Micro, nombre impair d'années.** Le bilan moyenne deux années, mais « Investi par an » suit les années réelles.
   Mesuré : 11 007,73 € d'écart avec une seule année de travail.
2. **Micro, année basse en déficit.** Ce déficit est ramené à zéro, ce qui surestime la micro.
   Mesuré avec 4 000 € de salaire : 3 372,18 € de trop par an. Avec 5 000 € : 9 372,18 €.
3. **Âge d'arrêt.** `run()` affiche et enregistre l'ancienne valeur avant de la corriger. Lu dans le code, pas reproduit.
4. **Moteur URSSAF en erreur sur un calcul.** Avec 100 € × 20 jours, le moteur réel rend une erreur : reproduit hors navigateur.
   D'après le code, l'interface redemande alors les taux sans fin et n'affiche jamais le message de secours.

## Risques

- **Arrondis.** Un entier arrondit à chaque multiplication. Les dérives mesurées viennent d'un modèle simplifié, à confirmer sur les références.
- **Vitesse.** `Montant` crée beaucoup d'objets. Mesurer une simulation avant et après le lot 6.
- **Boucle des taux.** Elle s'arrête en 2 ou 3 tours sur trois profils mesurés. Un scénario la surveille.
- **Trop d'objets.** Un objet qui ne cache rien et ne décide rien est supprimé.
- **Types externes.** Les trois paquets fournissent leurs types. Leur compatibilité avec TypeScript 7 reste à vérifier.
