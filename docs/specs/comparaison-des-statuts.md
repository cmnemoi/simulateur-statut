# Comparaison des statuts

Vocabulaire : `docs/glossaire.md`.

## Pourquoi

Le simulateur aide un freelance à choisir un statut. Une erreur de calcul peut lui coûter cher.
Cette spec dit ce que le simulateur garantit. Les tests et le code y renvoient avec `@spec`.

## Périmètre

Le calcul, le classement, la comparaison, les exports, les taux URSSAF et la reprise des réglages.

## Contraintes

- Le paquet expose toujours `dist/simulateur-statut.js` et déclare `<simulateur-statut>`.
- Le site hôte n'installe aucune dépendance de plus. Le worker reste un fichier à côté du widget.
- jsPDF n'est chargé qu'au premier export PDF.
- Aucun taux légal n'est écrit dans le code de calcul. Chaque taux vient du paquet officiel ou d'un texte cité.
- Les réglages déjà enregistrés sous `fire-sim-pub-v3` restent lisibles.
- Le JSON exporté garde son format `fire-freelance-simulation`, version 1.

## Règles

### Chaque euro facturé est réparti
`{#bilan::repartit-chaque-euro}`

Le chiffre d'affaires est égal à la somme des sorties et du reste à investir. En déficit, ce reste est négatif.
Le loyer du bureau, versé au freelance, s'ajoute aux entrées.

### Une perte n'est jamais cachée
`{#bilan::ne-cache-aucune-perte}`

Les gains et les pertes s'additionnent avant toute décision. L'ordre du calcul ne change donc pas le résultat.
Une perte de la société, de la holding ou d'une autre année réduit l'épargne du freelance, loyer du bureau compris.
On ne cotise pas et on ne donne pas sur une perte.

### La micro respecte son plafond
`{#micro::reste-sous-le-plafond}`

Au-dessus du plafond, la micro facture moins de jours une année sur deux.
Un chiffre d'affaires égal au plafond reste une année pleine.

### La micro met de côté pour son année basse
`{#micro::met-de-cote-pour-l-annee-basse}`

Si l'année basse ne suffit pas pour vivre, l'année pleine qui la précède paie la différence avant d'investir.
Le bilan de la micro est la moyenne des années réellement travaillées. Si cette moyenne est négative, la micro est en déficit.

### Le classement suit le patrimoine net final
`{#classement::suit-le-patrimoine-net}`

Les stratégies du scénario choisi vont du plus grand au plus petit patrimoine, impôts de sortie payés.
La pension compte dans ce patrimoine seulement si l'utilisateur le demande.

### Un déficit est signalé
`{#classement::signale-le-deficit}`

Si une stratégie ne permet pas d'investir, elle reste dans le classement avec un avertissement.

### Un montage contestable est signalé
`{#classement::signale-les-montages-contestables}`

`eurlHold`, `microPortage` et `sasuAll` portent l'avertissement et les liens de rescrit. Les huit autres, non.

### L'option barème ne dégrade jamais la sortie
`{#sortie::garde-l-option-la-moins-chere}`

En sortie étalée, le barème n'est retenu que s'il coûte moins cher que le PFU.

### La taxe PUMa s'arrête à la pension
`{#sortie::arrete-la-taxe-puma-a-la-pension}`

Elle porte sur les revenus du capital au-delà de 50 % du PASS, jusqu'au départ en retraite.
`sasuAll` la paie aussi pendant les années de travail. Les dividendes d'EURL n'y sont pas soumis.

### La pension dépend des trimestres
`{#pension::depend-des-trimestres}`

Avec 172 trimestres, le départ est possible dès 64 ans, jamais avant l'arrêt du travail.
Sinon, il a lieu à 67 ans et la pension de base est proratisée.

### Les règles concordent avec le moteur officiel
`{#loi::concorde-avec-le-moteur-officiel}`

L'IR, l'IS, le PFU et les prélèvements sociaux s'écartent de 0,50 € au plus du moteur. Sinon, le build échoue.

### Les taux URSSAF remplacent les taux de secours
`{#cotisations::preferent-le-moteur-officiel}`

Le simulateur affiche un premier résultat sans attendre le moteur.
Quand les taux arrivent, il recalcule, puis redemande des taux si les niveaux de rémunération ont changé.
Si le moteur échoue, il garde des taux utilisables et le dit à l'utilisateur.

### L'export reprend l'écran
`{#export::reprend-l-ecran}`

Les exports PDF et JSON utilisent les mêmes réglages, les mêmes taux et le même classement que l'écran.

### Les réglages survivent à la visite
`{#reglages::survivent-a-la-visite}`

Les réglages sont repris au chargement. Si le stockage est absent ou illisible, les valeurs par défaut s'appliquent.

### Une saisie hors limites est ramenée à la limite
`{#reglages::respectent-les-limites}`

Par exemple, le TJM reste entre 100 € et 3 000 €, et les jours facturés entre 20 et 254.

## Critères d'acceptation

Les mêmes scénarios s'exécutent contre l'application en mémoire et contre le widget dans Chromium.
Les montants communs sont donc exprimés comme à l'écran, en milliers d'euros.

Sauf mention contraire : réglages par défaut et taux de secours.

- Étant donné 128 400 € de chiffre d'affaires, le premier est `eurlHold` (1 675 k€) et le dernier `portage` (659 k€).
- Étant donné 400 € × 209 jours, soit 83 600 €, `micro` et `microPortage` donnent le même patrimoine : 340 k€.
- Étant donné 400 € × 210 jours, `micro` facture 209 jours une année sur deux et les deux patrimoines diffèrent.
- Étant donné un salaire de 20 000 €/mois, les onze stratégies sont classées et toutes en déficit.
- Étant donné un salaire de 8 000 €/mois et un bureau de 10 m², les onze stratégies sont en déficit, à 0 €.
- Étant donné un capital de départ de 100 000 €, l'ordre du classement ne change pas.
- Étant donné des réglages aux bornes, aucun montant exporté n'est infini ou absent par erreur de calcul.
- Étant donné le vrai moteur URSSAF, le premier est `eurlHold` (1 652 k€) et le dernier `portage` (649 k€).
- Étant donné un TJM saisi à 50 €, le simulateur retient 100 €.
- Étant donné un worker en panne, le classement s'affiche et le message de secours apparaît.
- Étant donné un stockage qui contient du JSON invalide, le widget s'affiche avec les valeurs par défaut.

## Hors périmètre

- Toute nouvelle stratégie, règle fiscale ou modification visuelle.
- Une garantie d'exactitude pour les règles absentes du moteur officiel.
