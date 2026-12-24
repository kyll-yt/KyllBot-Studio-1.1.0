'use strict';

/* ------------------------------------------------------------------ */
/* état & utilitaires                                                  */
/* ------------------------------------------------------------------ */

const APP_VERSION = '1.1.8';

const APP_CHANGELOG = [
  {
    version: '1.1.8',
    date: '2026-12-02',
    title: 'Modèles vérifiés, IA qui connaît le studio et vraies statistiques',
    items: [
      'Bande passante : les fichiers JavaScript et CSS sont maintenant compressés en gzip et servis avec un cache immuable indexé par leur empreinte SHA-1. Le studio ne retélécharge plus les mêmes fichiers à chaque visite, les statistiques se rafraîchissent toutes les 60 secondes et le service worker vérifie les mises à jour toutes les 30 minutes.',
      'Modèles : chaque modèle reçoit maintenant une note de confiance sur 100 et une pastille « Vérifié », « À vérifier » ou « Arnaque probable ». Le studio cherche les demandes de token, de mot de passe, de code 2FA, les promesses de Nitro gratuit, les paiements réels, les raids et le contenu caché.',
      'Modèles : un modèle jugé dangereux ne peut plus être publié ni acheté, et l’installation affiche un avertissement clair avec la liste des problèmes. Un modèle douteux reste utilisable mais demande une confirmation.',
      'Modèles : nouveau bouton « Vérifier ce modèle » dans l’éditeur — le scan tourne avant même d’enregistrer, et les modèles installés depuis l’IA sont déjà contrôlés.',
      'IA : le studio expose désormais son manifeste réel (blocs, déclencheurs, automatisations, sections, limites) et le donne à lire à l’assistant. Fini les blocs inventés ou les fonctions qui n’existent pas.',
      'IA : la génération de modèles de bots produit un pack complet de 10 à 14 commandes (accueil, aide, règles, animation, support, modération), au lieu de quatre commandes isolées.',
      'IA : les formations générées comptent 4 à 6 modules, une leçon d’exercice par module et 6 à 10 questions de quiz.',
      'Constructeur de serveur : l’IA propose maintenant 10 à 14 commandes, 4 à 7 flux de 4 à 7 blocs avec des embeds et des boutons, et sait aussi ajouter des images, des réponses, des suppressions de messages et des délais anti-spam.',
      'Statistiques : les exécutions de commandes et les déclenchements de flux sont enregistrés pour de vrai, avec la source (studio ou Discord), la dernière date d’exécution et le bot concerné. Le tableau « Commandes les plus utilisées » ne liste plus des commandes jamais lancées.',
      'Nouvelle page discrète « #/ai » : elle affiche le manifeste exact des capacités et permet de créer un jeton d’accès pour brancher un assistant, sans jamais exposer ta session.',
    ],
  },
  {
    version: '1.1.7',
    date: '2026-12-02',
    title: 'Serveurs séparés, 35 automatisations et stats en direct',
    items: [
      'Modèles : « Créer un modèle » devient un assistant en trois étapes — tu choisis le type (Commandes, Flux, Formation ou Bot complet), le nom, le prix, puis l’éditeur du type s’ouvre pour écrire le contenu directement dans le modèle.',
      'Modèles : chaque modèle a maintenant un statut — « En test » (privé), « En bêta » (publié avec la pastille Bêta) ou « Public » — et le crayon permet de modifier le contenu à tout moment.',
      'Modèles : le bouton « Importer depuis mon studio » garde un bot, un flux ou une formation existants comme copie figée si tu préfères partir d’une base déjà prête.',
      'Modèles : crée tes propres modèles (un bot complet, un flux ou une formation) et réinstalle-les en un clic, dans n’importe quel bot.',
      'Modèles : quatre sous-catégories — « Mes modèles », « Modèles en favoris » (une étoile sur chaque carte), « Communauté » (les modèles publiés par les autres membres) et « Modèles du site ».',
      'Modèles : publie ton modèle et fixe son prix en crédits. Les autres membres l’achètent avec leurs crédits, et tu reçois ces crédits à chaque vente.',
      'Commandes : les « actions prêtes à l’emploi » s’ouvrent dans un bouton en haut du panneau — plus besoin de faire défiler la page pour trouver un modèle.',
      'Le formulaire de commande propose un menu « Action prête à l’emploi » qui remplit les champs d’un coup, au lieu d’une longue liste de boutons.',
      'Éditeur de flux : les blocs sont maintenant espacés automatiquement — plus de blocs collés ni de libellés qui se chevauchent. Un ancien flux trop serré est réorganisé à l’ouverture.',
      'La présentation du site montre maintenant tout le studio : le no-code (éditeur visuel) comme le code (scripts JavaScript), avec les assistants IA, l’API, les webhooks et les formations.',
      'Bloc « Réponse IA » : nouveau réglage « Quand répondre ? » (automatique, seulement si on me mentionne, seulement avec mes mots-clés, à chaque déclenchement) — fini les réponses à tous les messages.',
      'Le bot ne répond plus aux insultes : par défaut il les ignore (ou répond calmement si tu choisis cette option), et l’IA ne se défend plus sur le même ton.',
      'Nouveau déclencheur « Mention ou réponse au bot » : le bot ne réagit que quand un membre l’écrit ou répond à son message.',
      'Un mot-clé court (« ia », « bot »…) ne déclenche plus dans les mots plus longs (« spécial », « robot »), et le bot ne donne qu’une seule réponse IA par message.',
      'Connexion des bots fiabilisée : une coupure réseau de quelques secondes ne laisse plus un bot « hors ligne » pour toujours. Le studio le reconnecte tout seul, avec un délai qui grandit si Discord refuse la connexion, et un bot arrêté à la main reste arrêté.',
      'Le site ne redémarre plus au moindre ralentissement : il faut 3 vérifications ratées d’affilée (au lieu d’une seule) avant de relancer l’application — les bots ne sont donc plus déconnectés sans raison.',
      'Message d’accueil et MP de bienvenue : nouvelle option « Photo de profil du membre » — petite, à droite, ou grande sous le message. La variable {avatar} donne aussi le lien de la photo.',
      'Flux : {{user.avatar}} affiche la photo du membre dans un bloc Embed (champ image ou thumbnail).',
      'Assistants IA : le champ où tu écris reste toujours visible en bas du panneau — la discussion et le plan défilent au-dessus, même quand le flux préparé est long.',
      'Assistant du flux : il produit le flux complet demandé — boutons avec tes propres libellés, condition « si … sinon … » reliée à ses deux branches, salon du mot-clé et titre d’embed adaptés.',
      'Assistant codage : « tous les jours à 18h » crée une tâche qui envoie le message à chaque passage, au lieu d’un rappel différé qui ne partait jamais.',
      'Un flux à mot-clé limité à un salon (« dans #général ») ne répond plus dans les autres salons.',
      'Nouvelle langue de l’interface : le site d’accueil et le studio se lisent en français, en anglais ou en espagnol — le choix se fait dans le menu de l’accueil ou dans Paramètres → Langue.',
      'La langue choisie est enregistrée sur ton compte et sur ton appareil : le menu du studio, les réglages et les pages publiques s’affichent dans cette langue.',
      'Nouvel onglet « Codage » : un espace pour écrire ton propre JavaScript, avec quatre façons (commande slash, message surveillé, événement du serveur, tâche répétée), sans passer par les automatisations ni par l’éditeur visuel.',
      'Codage : l’éditeur s’ouvre en plein écran — code, réglages et assistant côte à côte, sans faire défiler la page ; la touche Échap referme l’éditeur.',
      'Codage : la zone de code est bien plus haute (380 px minimum, jusqu’à tout l’écran) avec une police plus lisible, et l’éditeur défile proprement sur les petits écrans — plus rien ne se chevauche.',
      'Assistants IA : les zones où tu écris à l’IA sont agrandies partout (éditeur de code, assistant du flux, assistant des automatisations, constructeur, modèles, formations) — Entrée envoie, Maj+Entrée va à la ligne.',
      'Assistant du flux : ouvert, il ne recouvre plus le canvas — la zone de travail se rétrécit et les blocs restent visibles.',
      'Assistants IA : ils respectent enfin tes mots — le texte entre guillemets part tel quel dans le message, le salon cité est recopié et seul ton dernier message décide des blocs (une ancienne demande ne reste plus collée à la nouvelle).',
      'Assistant codage : il remplit le nom du script et le déclencheur, et choisit la bonne « Façon » tout seul (« tous les jours à 18h » → Tâche répétée, « quand un membre arrive » → Événement du serveur) — fini les scripts qui répondaient à côté.',
      'Assistant des automatisations : le mot-clé et la réponse sont extraits proprement (plus de guillemets dans « salut=bonjour »), et le rôle demandé garde son nom exact.',
      'Nouveau déclencheur « Ping / mention » dans les flux : la commande /ping propose l’option role (un rôle) et tous (tous les rôles), et le déclencheur peut viser un rôle précis, tous les rôles, @everyone ou @here — {{ping}} place la mention dans le message.',
      'Assistant du flux : il prépare des flux beaucoup plus complets (jusqu’à 12 blocs, plusieurs messages à la suite « en déroulé », boutons, MP, rôles, conditions, attentes) et propose le déclencheur ping.',
      'Assistants IA (flux et codage) : les questions s’affichent maintenant dans la discussion, avec l’information attendue en gras — les encarts jaunes ont disparu.',
      'Codage : un script enregistré tourne vraiment sur ton bot Discord. Les commandes slash sont publiées avec leurs options, les messages surveillés sont lus (mot entier, majuscules ignorées), les événements du serveur sont écoutés et les tâches répétées repartent à chaque connexion.',
      'Codage : ajouter, modifier ou supprimer un script republie les commandes et relance les tâches sans redémarrer le bot ; un bandeau prévient si le bot est hors ligne ou si l’intent « Message Content » manque.',
      'Codage : le bouton « Vérifier le code » affiche la liste des erreurs avec leur numéro de ligne, et l’assistant codage écrit le script à ta place — même sans clé IA : il reconnaît l’action demandée (ban, mute, rôle, sondage, ticket, concours, rappel…), le salon, le rôle et la durée.',
      'Nouvelle page « Documents » dans le menu de gauche : le mode d’emploi complet du studio, lisible par tout le monde, avec un sommaire cliquable et une recherche.',
      'Documents : chaque partie du studio est expliquée pas à pas (créer un bot, commandes, embeds, flux, codage, automatisations, constructeur, formations, API, dépannage) avec un lexique des mots de Discord.',
      'Assistant IA facultatif : le bouton « Assistant IA » de l’éditeur de code affiche ou masque la colonne de l’assistant, et ton choix est retenu — sans lui, le code prend toute la largeur.',
      'Modèles : décris ton projet en une phrase et l’IA prépare un modèle de bot (commandes prêtes) ou une formation, avec un aperçu à relire avant d’installer.',
      'Formations : « Créer une formation avec l’IA » génère le titre, les modules, les leçons et le quiz à partir d’une phrase — tout reste modifiable dans l’éditeur.',
      'Ces trois assistants IA marchent aussi sans clé : le studio utilise ses propres modèles (Discord, JavaScript, modération, design) pour proposer une base correcte.',
      'Nouvel onglet « Serveurs » : chaque serveur Discord se choisit au même endroit, et les commandes restent propres à ce serveur.',
      'Les listes « Actions prêtes à l’emploi » et « Automatisations prêtes à l’emploi » sont repliées : tes blocs déjà en place sont visibles tout de suite, sans faire défiler.',
      '35 automatisations prêtes à configurer (accueil, autorole, niveaux, tickets, modération, anti-spam, anti-raid, bouclier anti-bots, réparation, logs, rappels).',
      'Les statistiques se rafraîchissent toutes les 30 secondes : commandes exécutées, crédits, temps de connexion des bots.',
      'Nouvelle adresse /api/stats pour un rafraîchissement léger, sans recharger tout le studio.',
      'Constructeur : le bot scanne d’abord les rôles et salons déjà présents, les marque ♻ et ne crée jamais de doublon.',
      'Constructeur : l’aperçu devient une vraie conversation avec l’IA — tu écris « ajoute des vocaux », « thème anime », « moins de salons » et le plan se reconstruit aussitôt.',
      'Constructeur : le message prêt à envoyer au serveur reste affiché en haut de la conversation, et le rapport de construction s’ajoute à la fin.',
      'Constructeur : les nombres demandés sont respectés à l’exact (25 salons = 25 salons, 4 vocaux = 4 vocaux, « sans vocaux » = 0) et l’IA ne dépasse plus le volume demandé.',
      'Constructeur : noms de rôles, catégories et salons retravaillés — une seule icône par élément, plus de doublons d’emoji, moins de MAJUSCULES et de séparateurs bizarres.',
      'Constructeur : le thème est mieux reconnu (« serveur gaming » ne devient plus un serveur communautaire) et les commandes générées vont jusqu’à 22.',
      'Constructeur : les demandes rapides (« plus de salons », « moins de vocaux », « plus de commandes ») et le texte libre font vraiment bouger le plan, avec le détail de ce qui a été ajouté ou retiré.',
      'Constructeur : des compteurs en direct (rôles, catégories, salons, texte, vocaux, commandes) restent affichés au-dessus de la conversation, et l’IA ne répète plus les totaux à chaque message.',
      'Constructeur : « déjà présents » ne compte plus les serveurs de démonstration — l’aperçu relit ton vrai serveur Discord avant de dire qu’un salon existe déjà.',
      'Constructeur : plus d’aperçu qui se relance pendant la frappe — tu écris tranquillement et c’est le bouton « Générer l’aperçu complet » qui lance la génération.',
      'Constructeur : des noms enfin lisibles — un seul emoji et un nom clair par rôle et par catégorie, des salons en minuscules avec des tirets, sans décoration aléatoire (✦, ▸, MAJUSCULES).',
      'Constructeur : nouveau thème Sport et meilleure compréhension des demandes (« équipe de foot », « classe de 3e », « mes sons ») avec des rôles et des salons qui parlent du vrai sujet.',
      'Constructeur : le chat répond en vraies phrases (« J’ai ajouté 3 salons : #matchs, #entrainements et #resultats ») et garde le thème choisi d’un message à l’autre.',
      'Constructeur : quatre styles lisibles (Classique, Point médian, Barre, Sobre) — le style Classique devient rare pour varier — et le chip « Nom simple » disparaît de l’aperçu.',
      'Constructeur : les salons de complément suivent le thème (speedrun, tactique, révisions…) au lieu de « discussions-2 » génériques, et le plan s’arrête plutôt que de répéter les mêmes noms.',
      'Constructeur : les demandes nommées sont comprises — « des rôles pour les joueurs et le coach » crée Joueur et Coach, « sans commandes », « sans rôles » et « sans permissions » sont respectés, et un rôle demandé ne disparaît plus au message suivant.',
      'Constructeur : ajouter des vocaux ne supprime plus de salons texte, et un coach ne reçoit plus les droits de modération.',
      'Correction : le studio ne bloque plus quand un bot est connecté (sérialisation du runtime).',
      'Veille : message « veille inactive » retiré et ping renforcé pour rester actif 24h/24.',
      'Éditeur de flux : nouveau bouton « Assistant IA » en haut — tu discutes du flux, l’assistant pose ses questions puis prépare les blocs ; tu appliques d’un clic et tu peux annuler l’application.',
      'Automatisations : bouton « Assistant IA » dans l’onglet — même discussion, mais pour régler ou améliorer une automatisation ; elle reste dans les automatisations et n’apparaît jamais dans les flux.',
      'Quatre nouvelles automatisations qui fonctionnent vraiment : réponses automatiques par mot-clé, message privé de bienvenue, salons vocaux temporaires et rôles par boutons.',
      'Niveaux et XP : l’automatisation donne de l’XP à chaque message (avec délai réglable) et annonce les montées de niveau dans le salon choisi.',
      'Rappels programmés : l’automatisation envoie vraiment son message à l’heure dite (« tous les jours 18:00 », « vendredi 17:00 ») et déclenche le flux lié.',
      'Réponses automatiques, rôles par boutons, vocaux temporaires et MP de bienvenue : quatre nouveaux modèles prêts à activer.',
    ],
  },
  {
    version: '1.1.6',
    date: '2026-11-21',
    title: 'Vue AI, thème libre, blocs Pages et Hiérarchie',
    items: [
      'Salons : les listes de choix ne montrent que les vrais salons de ton serveur Discord ; les salons internes du studio n’apparaissent plus jamais, et le constructeur automatique ne garde plus rien après la page.',
      'Nouveau bloc « Pages » : plusieurs embeds dans un seul message, avec boutons Précédent / Suivant, menu de pages, indicateur « Page x/y » et délai de navigation (jusqu’à 20 pages).',
      'Bloc « Hiérarchie » : plusieurs rôles par page (titre de page facultatif, membres listés rôle par rôle) et retrait d’un ou plusieurs membres via un sélecteur de personne puis de rôles.',
      'Salons : les vrais salons de ton serveur Discord passent en premier ; ceux qui viennent seulement du studio sont rangés à part dans le groupe « ⚠️ Enregistrés, pas sur le serveur », et un salon disparu est isolé dans « ⚠️ Plus sur le serveur ».',
      'Nouveau thème « Personnalisé » dans Paramètres → Style du site : couleur principale, couleur secondaire, fond, panneaux, arrondi des cartes et intensité du halo.',
      'L’aperçu du thème libre est immédiat, puis le thème est enregistré avec ton studio et rechargé sur tous tes appareils.',
      'Le constructeur de serveur ajoute le style « Libre » : emoji, séparateur, suffixe, casse et conservation des emojis déjà présents.',
      'Catégories, salons, rôles et nom du serveur peuvent chacun utiliser un style différent, prêt à l’emploi ou totalement libre.',
      'Le service worker et les pages publiques passent en 1.1.6 pour charger les nouveaux styles sans cache.',
      'Le style libre propose des listes prêtes pour le séparateur et le suffixe : plus besoin de taper les symboles. Les anciennes valeurs restent utilisables et le séparateur « Espace » est accepté.',
      'Commandes : le nom est nettoyé automatiquement (accents, espaces, symboles), la description est limitée à 100 caractères et un nom déjà pris est signalé avant l’envoi.',
      'Commandes : le constructeur ajoute des cooldowns adaptés, des variantes de réponse et des embeds plus utiles, avec /8ball et /pileouface en bonus.',
      'Salons : les demandes en langage naturel comme « des salons build, redstone et serveurs » sont maintenant détectées, avec un topic prêt à compléter.',
      'Vue AI : un onglet réservé au créateur du bot montre la personne, son message et la réponse générée par l’IA, avec les 80 derniers échanges.',
    ],
  },
  {
    version: '1.1.5',
    date: '2026-11-21',
    title: 'IA polyvalente, tickets et AutoMod',
    items: [
      'Tickets améliorés : rôle staff, salon de logs, message d’accueil, préfixe de salon et limite de tickets par membre.',
      'Les tickets ont maintenant des boutons Réclamer et Fermer, avec contrôle du staff et suppression automatique.',
      'Le panneau de tickets envoie un bouton « Ouvrir un ticket » et applique les mêmes options au ticket créé.',
      'AutoMod : nouvelle liste de rôles exemptés, pour ne jamais filtrer le staff, les modérateurs ou les VIP.',
      'Blocage des MP au bot : option claire, réponse personnalisable et une seule réponse par membre.',
      'Création de flux : « Flux vide » est sélectionné par défaut. Le canvas affiche un guide, un bouton « Créer sans canvas » et un exemple prêt à copier.',
      'Création de flux : le mode simple crée un déclencheur et un message sans toucher au canvas 2D, avec les variables et le salon expliqués.',
      'Commandes : 29 actions prêtes à l’emploi (présentation, rôles, ticket, sondage, bug, idée…) s’ajoutent en un clic et restent modifiables.',
      'Automatisations : chaque type propose maintenant un salon et une catégorie, avec des listes Discord et la possibilité d’écrire un nom à la main.',
      'Formations : un panneau explique à quoi sert le côté formation et quatre usages concrets (onboarder, former, certifier, suivre).',
      'Statistiques : badge « Données réelles » et rappel que chaque chiffre vient des événements du studio, sans données inventées.',
      'Équipe : le bouton Vérifier dit si un compte existe vraiment, et chaque membre ou invitation peut être retiré.',
      'Facturation : plan Gratuit clair et sans carte bancaire, récompense quotidienne de 35 à 95 crédits, et avantages des plans payants détaillés.',
      'Chrono du service actuel : nouveau mode du bloc Chronomètre et modèle « Chrono service » avec la commande /chrono, pour afficher le temps de service en cours sans l’arrêter. {{chrono}} fonctionne aussi dans les messages et embeds.',
      'Chrono en ligne : nouvel encadré foncé qui liste chaque personne en service, une par ligne, avec son temps en ligne. Il s’actualise toutes les 30 secondes ou toutes les minutes, se met à jour dès un démarrage/arrêt et se restaure après un redémarrage du bot.',
      'Formulaires : jusqu’à 35 champs, répartis automatiquement en plusieurs fenêtres Discord de 5 champs, et titres de champs jusqu’à 100 caractères (45 en titre, le reste en description).',
      'Le studio garde la position de la page et du formulaire quand tu modifies un champ, au lieu de remonter tout en haut.',
      'Les blocs de flux sont plus grands : le titre et le texte du message sont plus lisibles, et le canevas s’ouvre à 90 % sur le bloc de départ.',
      'Le bloc « Réponse IA » utilise maintenant la vraie IA dans les flux : fini le texte simulé.',
      'Messages longs : au-delà de 2000 caractères, le bot envoie automatiquement la suite dans plusieurs messages, sans couper le texte.',
      'L’IA répond à toutes les questions, même hors sujet Discord, avec des faits directs et sans formule vide.',
      'Mémoire de conversation par salon et par membre : elle retient un prénom et le réutilise dans les messages suivants.',
      'Faits vérifiés via Wikipédia et Wikidata, avec les réponses intégrées en secours si le réseau est indisponible.',
      'Les questions sur les planètes, la météo ou les dirigeants français reçoivent une réponse réelle, sans invention.',
    ],
  },
  {
    version: '1.1.4',
    date: '2026-11-21',
    title: 'Sécurité, automatisations et expérience',
    items: [
      'Connexion renforcée : un code de sécurité à 6 chiffres est obligatoire, avec un code de secours pour retrouver son studio.',
      'Les sauvegardes restent liées au compte après une déconnexion : rien n’est effacé.',
      'Nouvelle animation d’entrée et nouveau visuel de cœur numérique KyllBot.',
      'Automatisations prêtes à l’emploi en un clic : accueil, rôles, AutoMod, anti-spam, anti-raid, tickets, logs, niveaux et réparation.',
      'Nouveau bouclier anti-bots : score des comptes suspects, quarantaine, exclusion, expulsion ou bannissement.',
      'AutoMod enrichi : invitations, faux Nitro, liens, mots interdits, majuscules, mentions, messages répétés, zalgo et rafales d’emojis.',
      'Commandes prêtes à l’emploi : 13 modèles (bienvenue, règles, ticket, sondage, giveaway, vérification…).',
      'Nouveau bloc « Lancer une automatisation » et modèle de flux « Bouclier anti-bots » dans l’éditeur 2D.',
      'Statistiques calculées uniquement à partir de votre activité réelle, sans profils fictifs.',
      'Récompense quotidienne en crédits et boutique : achats immédiats avec le solde, sans carte bancaire.',
      'Plan Gratuit amélioré : 60 commandes par bot, AutoMod, bouclier anti-bots et statistiques réelles.',
      'Fiches apprenants et équipe : badge « compte lié » et suppression directe des personnes.',
      'Formations : explication concrète de l’utilité, des bénéfices et du suivi des apprenants.',
      'Création de bot guidée avec le Token Discord et le choix du serveur.',
      'Éditeur de flux 2D : démarrage guidé, blocs prêts à l’emploi et aperçu des réactions.',
    ],
  },
  {
    version: '1.1.3',
    date: '2026-11-21',
    title: 'Commandes par serveur et connexion sécurisée',
    items: [
      'Correction du bloc « Réponse IA » : réponses locales naturelles, sans message répétitif sur l’API.',
      'Nouveau sélecteur de serveur dans l’onglet Commandes : choisis clairement le serveur Discord cible, ajoute le bot à un nouveau serveur et synchronise ses commandes en un clic.',
      'Bouton « Ajouter le bot » : invitation directe vers le serveur de ton choix.',
      'Bouton « Mes serveurs » : liste les serveurs où le bot est déjà présent et permet de les configurer en un clic.',
      'Chaque commande peut contenir autant de variantes de réponse que tu veux, tirées au hasard selon un poids configurable.',
      'Connexion email renforcée : limitation des tentatives, comparaison sécurisée des codes et code de démonstration masqué en production.',
      'Les blocs webhook et musique refusent les adresses locales ou privées.',
      'Les diagnostics techniques détaillés sont désormais réservés au créateur du studio.',
    ],
  },
  {
    version: '1.1.2',
    date: '2026-11-21',
    title: 'Contrôle total des messages et de l’apparence',
    items: [
      'Nouveau choix de visibilité pour tous les envois : public, éphémère (seul le membre voit) ou message privé.',
      'Chrono, compte à rebours et blocs de service peuvent maintenant envoyer leurs messages dans un autre salon.',
      'Bloc de modération complet : avertir, exclure, expulser, bannir, softban, débannir, purger, verrouiller, ralentir, mute vocal et plus.',
      'Éditeur de flux amélioré : fond personnalisable, meilleure palette, nœuds plus lisibles et bouton variantes disponible partout.',
      'Nouveaux thèmes et interrupteurs d’interface : Néon, Océan, Sunset, Forêt, Mono, Bonbon et effets visuels.',
      'Nouvelles automatisations prêtes à configurer : départ, boost, mentions abusives, majuscules, fils automatiques et messages de congé.',
      'Avertissement clair en mode démonstration : aucune modification n’est conservée.',
      'Badge de version discret en bas à droite et page Nouveautés.',
    ],
  },
  {
    version: '1.1.1',
    date: '2026-11-21',
    title: 'Persistance Supabase renforcée',
    items: [
      'Sauvegarde Supabase plus fiable avec reprise automatique.',
      'Diagnostic de stockage visible dans /healthz.',
      'Correction du service worker pour éviter les anciennes interfaces en cache.',
    ],
  },
];

const APPEARANCE_THEMES = {
  classic: {
    label: 'Classique',
    hint: 'Le violet KyllBot original.',
    accent: '#7c5cff',
    accent2: '#22d3ee',
    bg: '#07060d',
    surface: '#110f1d',
  },
  neon: {
    label: 'Néon',
    hint: 'Cyber, glow et contrastes électriques.',
    accent: '#00f5d4',
    accent2: '#ff2e88',
    bg: '#03040a',
    surface: '#0a0d18',
  },
  ocean: {
    label: 'Océan',
    hint: 'Bleu profond et vagues cyan.',
    accent: '#38bdf8',
    accent2: '#2dd4bf',
    bg: '#041018',
    surface: '#0a1c2a',
  },
  sunset: {
    label: 'Sunset',
    hint: 'Orange chaud et rose corail.',
    accent: '#fb923c',
    accent2: '#f43f5e',
    bg: '#120806',
    surface: '#24110d',
  },
  forest: {
    label: 'Forêt',
    hint: 'Vert naturel et brume douce.',
    accent: '#4ade80',
    accent2: '#a3e635',
    bg: '#050d09',
    surface: '#0c1a12',
  },
  mono: {
    label: 'Mono',
    hint: 'Minimal, gris et élégant.',
    accent: '#e5e7eb',
    accent2: '#94a3b8',
    bg: '#08090b',
    surface: '#14161a',
  },
  candy: {
    label: 'Bonbon',
    hint: 'Rose, lilas et pêche.',
    accent: '#f472b6',
    accent2: '#c084fc',
    bg: '#120714',
    surface: '#24102a',
  },
  aurora: {
    label: 'Aurore',
    hint: 'Violet céleste et vert boréal.',
    accent: '#8b5cf6',
    accent2: '#2dd4bf',
    bg: '#060817',
    surface: '#10142a',
  },
  sakura: {
    label: 'Sakura',
    hint: 'Rose poudré et lilas doux.',
    accent: '#f9a8d4',
    accent2: '#a78bfa',
    bg: '#140711',
    surface: '#271226',
  },
  ember: {
    label: 'Braise',
    hint: 'Orange chaud et or solaire.',
    accent: '#f97316',
    accent2: '#facc15',
    bg: '#0e0805',
    surface: '#24140a',
  },
  custom: {
    label: 'Personnalisé',
    hint: 'Tes couleurs, tes coins, ton halo.',
    accent: '#7c6cff',
    accent2: '#22d3ee',
    bg: '#07060d',
    surface: '#11101d',
  },
};

const CUSTOM_THEME_DEFAULTS = {
  accent: '#7c5cff',
  accent2: '#22d3ee',
  bg: '#07060d',
  surface: '#110f1d',
  radius: 18,
  glow: 60,
};
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeHexColor(value, fallback) {
  const raw = String(value || '').trim();
  if (!HEX_COLOR.test(raw)) return fallback;
  if (raw.length === 4) return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toLowerCase();
  return raw.toLowerCase();
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function sanitizeCustomTheme(input = {}, previous = {}) {
  const base = {
    ...CUSTOM_THEME_DEFAULTS,
    ...(previous && typeof previous === 'object' ? previous : {}),
  };
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  return {
    accent: normalizeHexColor(source.accent, normalizeHexColor(base.accent, CUSTOM_THEME_DEFAULTS.accent)),
    accent2: normalizeHexColor(source.accent2, normalizeHexColor(base.accent2, CUSTOM_THEME_DEFAULTS.accent2)),
    bg: normalizeHexColor(source.bg, normalizeHexColor(base.bg, CUSTOM_THEME_DEFAULTS.bg)),
    surface: normalizeHexColor(source.surface, normalizeHexColor(base.surface, CUSTOM_THEME_DEFAULTS.surface)),
    radius: clampNumber(source.radius, 6, 32, clampNumber(base.radius, 6, 32, CUSTOM_THEME_DEFAULTS.radius)),
    glow: clampNumber(source.glow, 0, 100, clampNumber(base.glow, 0, 100, CUSTOM_THEME_DEFAULTS.glow)),
  };
}

const APPEARANCE_TOGGLES = {
  neon: { label: 'Néon', hint: 'Halo lumineux autour des boutons et des cartes.' },
  glass: { label: 'Verre', hint: 'Panneaux translucides avec flou.' },
  animations: { label: 'Animations', hint: 'Transitions et apparitions animées.' },
  compact: { label: 'Compact', hint: 'Réduit les espacements pour voir plus de contenu.' },
  rounded: { label: 'Arrondi', hint: 'Coins plus doux sur les cartes et boutons.' },
  grid: { label: 'Grille', hint: 'Affiche la grille de fond du studio.' },
  glowText: { label: 'Texte lumineux', hint: 'Titres et accents avec un léger glow.' },
  reducedMotion: { label: 'Réduire les mouvements', hint: 'Désactive les animations non essentielles.' },
};

const state = {
  user: null,
  ws: null,
  stats: null,
  billing: null,
  storage: null,
  config: {},
  route: { name: 'dashboard', id: null },
  botTab: 'commands',
  search: '',
  feedback: null,
  feedbackSummary: null,
  feedbackFilter: 'all',
  feedbackLoading: false,
};

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmt = (n) => new Intl.NumberFormat('fr-FR').format(Number(n) || 0);

// Repères dans les messages des assistants : **gras**, __souligné__, `code`.
const richText = (value) =>
  esc(value)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<u>$1</u>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

const DISCORD_SNOWFLAKE = /^\d{17,20}$/;

// Sépare les salons réellement présents sur Discord (ID neige) de ceux qui
// viennent seulement du studio (modèle ou construction automatique).
function discordChannelBuckets(discord) {
  const list = (Array.isArray(discord?.channels) ? discord.channels : [])
    .map((channel) => (typeof channel === 'string'
      ? { name: channel.replace(/^#/, ''), type: 'text', category: '' }
      : channel))
    .filter((channel) => channel?.name);
  const live = list.filter((channel) => DISCORD_SNOWFLAKE.test(String(channel.id || '')));
  const key = (channel) => `${String(channel.name).toLowerCase()}|${String(channel.category || '').toLowerCase()}`;
  const liveKeys = new Set(live.map(key));
  const stored = list.filter(
    (channel) => !DISCORD_SNOWFLAKE.test(String(channel.id || '')) && !liveKeys.has(key(channel)),
  );
  return { live, stored, all: [...live, ...stored] };
}

const initials = (name) => {
  const words = String(name || '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const value = words
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return value || 'K';
};

const preferredName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'toi';
  return parts.find((part) => part.replace(/[.'’\-]/g, '').length > 1) || parts[0];
};

function avatarHtml(user, size = 34, radius = 10) {
  if (user?.avatar) {
    return `<span class="avatar" style="width:${size}px;height:${size}px;border-radius:${radius}px"><img src="${esc(user.avatar)}" alt=""></span>`;
  }
  return `<span class="avatar" style="width:${size}px;height:${size}px;border-radius:${radius}px;font-size:${Math.round(size * 0.38)}px">${esc(initials(user?.name))}</span>`;
}

function durationLabel(ms) {
  const total = Math.max(0, Math.round((Number(ms) || 0) / 60000));
  if (total < 1) return 'moins d’1 min';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours} h ${String(minutes).padStart(2, '0')}` : `${hours} h`;
}

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (!Number.isFinite(diff)) return '';
  if (diff < 90) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  const days = Math.floor(diff / 86400);
  if (days === 1) return 'hier';
  if (days < 30) return `il y a ${days} j`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

const ICONS = {
  grid: '<rect x="2.5" y="2.5" width="6" height="6" rx="1.6" stroke="currentColor" stroke-width="1.5"/><rect x="11.5" y="2.5" width="6" height="6" rx="1.6" stroke="currentColor" stroke-width="1.5"/><rect x="2.5" y="11.5" width="6" height="6" rx="1.6" stroke="currentColor" stroke-width="1.5"/><rect x="11.5" y="11.5" width="6" height="6" rx="1.6" stroke="currentColor" stroke-width="1.5"/>',
  bot: '<rect x="3" y="5" width="14" height="11" rx="3.4" stroke="currentColor" stroke-width="1.5"/><circle cx="7.6" cy="10.5" r="1.2" fill="currentColor"/><circle cx="12.4" cy="10.5" r="1.2" fill="currentColor"/><path d="M10 5V2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  book: '<path d="M10 4.5 2.8 7.6 10 10.7l7.2-3.1L10 4.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M5.2 9.4v4.1c0 1.2 2.1 2.4 4.8 2.4s4.8-1.2 4.8-2.4V9.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  users: '<circle cx="7.5" cy="7" r="2.8" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 16.5c0-2.7 2.2-4.8 5-4.8s5 2.1 5 4.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M13.4 6.2a2.4 2.4 0 0 1 0 4.7M15.4 16c0-1.9-.8-3.2-2-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  chart: '<path d="M3 16.5V10M7.7 16.5V5M12.3 16.5v-4.5M17 16.5V7.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  template: '<rect x="2.5" y="3" width="15" height="14" rx="2.4" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 7.5h15M7 7.5V17" stroke="currentColor" stroke-width="1.5"/>',
  team: '<circle cx="7" cy="7.5" r="2.6" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 16c0-2.5 2-4.4 4.5-4.4S11.5 13.5 11.5 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="14" cy="7" r="2" stroke="currentColor" stroke-width="1.5"/>',
  code: '<path d="M7.5 6 3.5 10l4 4M12.5 6l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  card: '<rect x="2" y="5" width="16" height="11" rx="2.4" stroke="currentColor" stroke-width="1.5"/><path d="M2 9h16" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 13h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  gear: '<circle cx="10" cy="10" r="2.6" stroke="currentColor" stroke-width="1.5"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  plus: '<path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  trash: '<path d="M4 6h12M8 6V4.5c0-.6.4-1 1-1h2c.6 0 1 .4 1 1V6M6 6l.7 10c0 .6.5 1 1 1h4.6c.5 0 1-.4 1-1L14 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  edit: '<path d="M12.6 3.9a1.6 1.6 0 0 1 2.3 2.3l-8 8-3 .7.7-3 8-8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  play: '<path d="M6 4.5 14.5 10 6 15.5v-11Z" fill="currentColor"/>',
  stop: '<rect x="5" y="5" width="10" height="10" rx="1.8" fill="currentColor"/>',
  check: '<path d="M3.5 10.5 7.5 14.5l9-9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  x: '<path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  clock: '<circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.5"/><path d="M10 6v4.3l2.8 1.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  music: '<path d="M7.5 14.5V5.2l7-1.4v9.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="5.5" cy="14.5" r="2" stroke="currentColor" stroke-width="1.5"/><circle cx="12.5" cy="13" r="2" stroke="currentColor" stroke-width="1.5"/>',
  video: '<rect x="2.5" y="5" width="11" height="10" rx="2.2" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 8.5 17.5 6v8l-4-2.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  file: '<path d="M5 2.5h6l4 4v11H5v-15Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M11 2.5v4h4M7.5 10.5h5M7.5 13.5h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  quiz: '<circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.5"/><path d="M8 8a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6 1v.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="10" cy="14" r=".9" fill="currentColor"/>',
  key: '<circle cx="7" cy="10" r="3.2" stroke="currentColor" stroke-width="1.5"/><path d="M10 10h7M14 10v2.5M16.5 10v2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  copy: '<rect x="7" y="7" width="9.5" height="9.5" rx="1.8" stroke="currentColor" stroke-width="1.4"/><path d="M12.5 7V4.8c0-.7-.6-1.3-1.3-1.3H4.8c-.7 0-1.3.6-1.3 1.3v6.4c0 .7.6 1.3 1.3 1.3H7" stroke="currentColor" stroke-width="1.4"/>',
  download: '<path d="M10 3v9m0 0 3.5-3.5M10 12 6.5 8.5M3.5 15.5h13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  refresh: '<path d="M16.5 10a6.5 6.5 0 1 1-2-4.7M16.5 3.5v3.2h-3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  shield: '<path d="M10 2.5 16 5v5c0 3.8-2.5 6.5-6 7.5-3.5-1-6-3.7-6-7.5V5l6-2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  zap: '<path d="M11 2 4 11h5l-1 7 8-9.5h-5L11 2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  arrow: '<path d="M3.5 10h12M11 5.5 15.5 10 11 14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  arrowLeft: '<path d="M16.5 10h-12M9 5.5 4.5 10 9 14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  spark: '<path d="M8 1.5 9.8 6l4.7.4-3.6 3.1 1.1 4.6L8 11.6l-4 2.5 1.1-4.6L1.5 6.4 6.2 6 8 1.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>',
  star: '<path d="M10 2.4l2.3 4.9 5.2.7-3.8 3.6 1 5.3L10 14.3l-4.7 2.6 1-5.3L2.5 8l5.2-.7L10 2.4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  mail: '<rect x="2.5" y="4.5" width="15" height="11" rx="2.2" stroke="currentColor" stroke-width="1.5"/><path d="m3.5 6 6.5 4.7L16.5 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  ticket: '<path d="M3 7.5V5.5h14v2a2.5 2.5 0 0 0 0 5v2H3v-2a2.5 2.5 0 0 0 0-5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 5.5v9" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>',
  award: '<circle cx="10" cy="8" r="4.5" stroke="currentColor" stroke-width="1.5"/><path d="M7 11.8 6 17.5l4-2 4 2-1-5.7" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  external: '<path d="M11 4h5v5M16 4l-7 7M8 5H4.5v10.5H15V12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  alert: '<path d="M10 3 18 17H2L10 3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 8v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="10" cy="14.6" r=".9" fill="currentColor"/>',
  link: '<path d="M8 12 12 8M7 6.5 8.7 4.8a3 3 0 0 1 4.2 4.2L11.2 10.7M13 13.5l-1.7 1.7a3 3 0 0 1-4.2-4.2L8.8 9.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  globe: '<circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.5"/><path d="M2.8 10h14.4M10 2.8c2 2 3 4.5 3 7.2s-1 5.2-3 7.2c-2-2-3-4.5-3-7.2s1-5.2 3-7.2Z" stroke="currentColor" stroke-width="1.3"/>',
  logout: '<path d="M12.5 6.5V4.8c0-.7-.6-1.3-1.3-1.3H4.8c-.7 0-1.3.6-1.3 1.3v10.4c0 .7.6 1.3 1.3 1.3h6.4c.7 0 1.3-.6 1.3-1.3v-1.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M8.5 10h8m-2.5-2.5L16.5 10 14 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  message: '<path d="M3 5.5h14v8H9.5L5 16.5v-3H3v-8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  layers: '<path d="M10 3 3 6.4l7 3.4 7-3.4L10 3Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="m3 10 7 3.4 7-3.4M3 13.6 10 17l7-3.4" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  branch: '<circle cx="5" cy="5" r="2.1" stroke="currentColor" stroke-width="1.5"/><circle cx="5" cy="15" r="2.1" stroke="currentColor" stroke-width="1.5"/><circle cx="15" cy="10" r="2.1" stroke="currentColor" stroke-width="1.5"/><path d="M5 7.1v5.8M7.1 5h4.4c1.4 0 2.4 1 2.4 2.4v.5M7.1 15H11c1.4 0 2.4-1 2.4-2.4v-.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  variable: '<path d="M4 5.5c2 0 3 1.2 3 3v3c0 1.8 1 3 3 3M16 5.5c-2 0-3 1.2-3 3v3c0 1.8-1 3-3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  shuffle: '<path d="M3 6h3l7 8h4M3 14h3l2.2-2.5M14 6h3M14 6l2.5-2.5M14 6l2.5 2.5M14 14l2.5-2.5M14 14l2.5 2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  terminal: '<rect x="2.5" y="4" width="15" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="m6 8.5 2 2-2 2M10.5 12.5h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  smile: '<circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.5"/><path d="M7 11.5c.7 1.4 1.7 2 3 2s2.3-.6 3-2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="7.6" cy="8" r=".9" fill="currentColor"/><circle cx="12.4" cy="8" r=".9" fill="currentColor"/>',
  cursor: '<path d="M5 3.5 15.5 9l-4.4 1.3L9.6 15 5 3.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  userPlus: '<circle cx="7.5" cy="7" r="2.7" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 16.4c0-2.6 2.2-4.6 5-4.6 1 0 2 .3 2.7.8M14 9.5v4M12 11.5h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  userMinus: '<circle cx="7.5" cy="7" r="2.7" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 16.4c0-2.6 2.2-4.6 5-4.6 1 0 2 .3 2.7.8M12 11.5h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  slash: '<path d="M12.5 3 7.5 17" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  flow: '<circle cx="4.5" cy="5" r="1.8" stroke="currentColor" stroke-width="1.4"/><circle cx="4.5" cy="15" r="1.8" stroke="currentColor" stroke-width="1.4"/><circle cx="15.5" cy="10" r="1.8" stroke="currentColor" stroke-width="1.4"/><path d="M6.3 5h3.2c1.5 0 2.5 1 2.5 2.5v0M6.3 15h3.2c1.5 0 2.5-1 2.5-2.5v0" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  save: '<path d="M4 3.5h8.5L16.5 7v9.5H4V3.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7 3.5v4h5v-4M7 16.5v-4.5h6v4.5" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  duplicate: '<rect x="6.5" y="6.5" width="10" height="10" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M13.5 6.5V5.2c0-.9-.8-1.7-1.7-1.7H5.2c-.9 0-1.7.8-1.7 1.7v6.6c0 .9.8 1.7 1.7 1.7h1.3" stroke="currentColor" stroke-width="1.4"/>',
  up: '<path d="M10 15.5V5M5.5 9.5 10 5l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  pin: '<path d="M7 3.5h6l-.7 3.4 2.7 2.6H5l2.7-2.6L7 3.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M10 9.5v7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  keyboard: '<rect x="2.5" y="5.5" width="15" height="9" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 8.5h1M8.5 8.5h1M11.5 8.5h1M14 8.5h.5M6.5 11.5h7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  calc: '<rect x="4.5" y="2.5" width="11" height="15" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M7 6h6M7 9.5h1.5M11 9.5h1.5M7 13h1.5M11 13h1.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  plug: '<path d="M7 3v4M13 3v4M5 7h10v3a5 5 0 0 1-10 0V7ZM10 15v2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  hashtag: '<path d="M7.5 3 6 17M14 3l-1.5 14M3.5 7.5h13M3 12.5h13" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  down: '<path d="M10 4.5V15M5.5 10.5 10 15l4.5-4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
};

const icon = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 20 20" fill="none" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

let serverDownPoll = null;

function showServerDown() {
  if (document.getElementById('serverDownOverlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'serverDownOverlay';
  overlay.className = 'server-down';
  overlay.innerHTML = `
    <div class="server-down-card" role="alertdialog" aria-modal="true" aria-labelledby="serverDownTitle">
      <div class="server-down-mark" aria-hidden="true">K</div>
      <h2 id="serverDownTitle">Le site/application est déconnecté</h2>
      <p>Le serveur ne répond plus. Tu peux le relancer sans fermer cet onglet.</p>
      <button type="button" data-restart-server>Redémarrer le site/application</button>
      <p class="server-down-status" data-server-down-status role="status" aria-live="polite"></p>
    </div>`;
  document.body.appendChild(overlay);

  const button = overlay.querySelector('[data-restart-server]');
  const status = overlay.querySelector('[data-server-down-status]');

  button.addEventListener('click', async () => {
    button.disabled = true;
    status.classList.remove('error');
    status.textContent = 'Redémarrage du site/application…';
    try {
      const response = await fetch('/__restart', { method: 'POST', headers: { Accept: 'application/json' } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) throw new Error(data.error || 'Le redémarrage a échoué.');
      status.textContent = 'Site/application redémarré. Rechargement…';
      setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      status.textContent = error.message || 'Redémarrage impossible. Réessaie dans quelques secondes.';
      status.classList.add('error');
      button.disabled = false;
    }
  });

  if (!serverDownPoll) {
    serverDownPoll = setInterval(async () => {
      try {
        const response = await fetch('/__gateway/health', { cache: 'no-store' });
        const data = await response.json();
        if (data.app === 'up') window.location.reload();
      } catch {
        /* le gateway ne répond pas encore */
      }
    }, 4000);
  }
}

async function api(path, { quiet = false, ...options } = {}) {
  let response;
  try {
    response = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch (error) {
    if (!quiet) showServerDown();
    const failure = new Error('Le site/application est déconnecté.');
    failure.status = 0;
    throw failure;
  }
  if (response.status === 401) {
    window.location.href = '/login';
    throw new Error('Session expirée.');
  }
  if (!quiet && [502, 503, 504].includes(response.status)) showServerDown();
  let data = {};
  try {
    data = await response.json();
  } catch {
    /* réponse vide */
  }
  if (!response.ok) {
    const failure = new Error(data.error || `Erreur ${response.status}.`);
    failure.status = response.status;
    failure.data = data;
    throw failure;
  }
  return data;
}

async function refresh() {
  const data = await api('/api/workspace');
  state.user = data.user;
  state.ws = data.workspace;
  state.stats = data.stats;
  state.billing = data.billing;
  state.server = data.workspace?.server || null;
  state.storage = data.storage || null;
  if (typeof i18nSetLang === 'function' && state.ws?.settings?.language) i18nSetLang(state.ws.settings.language);
  applyAppearance();
  updateChrome();
  render();
}

function appearanceSettings() {
  const saved = state.ws?.settings?.appearance || {};
  return {
    theme: APPEARANCE_THEMES[saved.theme] ? saved.theme : 'classic',
    canvasStyle: ['dots', 'grid', 'aurora', 'plain'].includes(saved.canvasStyle) ? saved.canvasStyle : 'dots',
    custom: sanitizeCustomTheme(saved.custom),
    ...Object.fromEntries(Object.keys(APPEARANCE_TOGGLES).map((key) => [key, Boolean(saved[key])])),
  };
}

function applyAppearance() {
  const appearance = appearanceSettings();
  const theme = APPEARANCE_THEMES[appearance.theme];
  const custom = appearance.theme === 'custom';
  const palette = custom ? appearance.custom : theme;
  const root = document.documentElement;
  root.dataset.theme = appearance.theme;
  root.style.setProperty('--primary', palette.accent);
  root.style.setProperty('--primary-soft', `${palette.accent}24`);
  root.style.setProperty('--violet', palette.accent2);
  root.style.setProperty('--cyan', palette.accent2);
  root.style.setProperty('--bg', palette.bg);
  root.style.setProperty('--bg-soft', palette.surface);
  root.style.setProperty('--surface', palette.surface);
  root.style.setProperty('--surface-2', custom ? `color-mix(in srgb, ${palette.surface} 80%, white 20%)` : palette.surface);
  root.style.setProperty('--surface-3', custom ? `color-mix(in srgb, ${palette.surface} 64%, white 36%)` : palette.surface);
  root.style.setProperty('--gradient', `linear-gradient(120deg, ${palette.accent} 0%, ${palette.accent2} 100%)`);
  root.style.setProperty('--gradient-soft', `linear-gradient(120deg, ${palette.accent}24, ${palette.accent2}18)`);
  if (custom) {
    root.style.setProperty('--radius', `${palette.radius}px`);
    root.style.setProperty('--radius-sm', `${Math.max(5, Math.round(palette.radius * 0.66))}px`);
    root.style.setProperty('--radius-lg', `${Math.round(palette.radius * 1.45)}px`);
    root.style.setProperty('--glow-a', `${Math.round(palette.glow * 0.36)}%`);
    root.style.setProperty('--glow-b', `${Math.round(palette.glow * 0.22)}%`);
    root.style.setProperty('--glow-c', `${Math.round(palette.glow * 0.24)}%`);
  } else {
    root.style.removeProperty('--radius');
    root.style.removeProperty('--radius-sm');
    root.style.removeProperty('--radius-lg');
    root.style.removeProperty('--glow-a');
    root.style.removeProperty('--glow-b');
    root.style.removeProperty('--glow-c');
  }
  for (const [key, enabled] of Object.entries(appearance)) {
    if (key !== 'theme' && key !== 'custom') root.classList.toggle(`ui-${key}`, Boolean(enabled));
  }
  const version = document.getElementById('appVersion');
  if (version) {
    version.textContent = `v${APP_VERSION}`;
    if (!version.dataset.buildLoaded) {
      version.dataset.buildLoaded = '1';
      fetch('/api/build').then((response) => response.json()).then((data) => {
        if (data?.build) {
          window.KB_BUILD = data.build;
          version.textContent = `v${APP_VERSION} · ${data.build.replace('kyllbot-studio-', '')}`;
          version.title = data.build;
        }
      }).catch(() => {});
    }
  }
  syncDemoBanner();
}

const STATS_POLL_MS = 60000;
const STATS_ROUTES = new Set(['dashboard', 'stats', 'bots']);

function startStatsPoll() {
  if (window.__statsPollStarted) return;
  window.__statsPollStarted = true;
  const tick = async () => {
    if (document.hidden) return;
    try {
      const data = await api('/api/stats', { quiet: true });
      if (data.stats) state.stats = data.stats;
      if (state.billing) {
        if (typeof data.credits === 'number') state.billing.credits = data.credits;
        if (data.dailyReward) state.billing.dailyReward = data.dailyReward;
      }
      for (const info of data.bots || []) {
        const bot = state.ws?.bots?.find((entry) => entry.id === info.id);
        if (!bot) continue;
        bot.uptime = info.uptime;
        bot.lastSyncAt = info.lastSyncAt || bot.lastSyncAt;
        if (bot.runtime) bot.runtime.status = info.status;
      }
      state.statsAt = data.at;
      if (STATS_ROUTES.has(state.route?.name) && !document.querySelector('dialog[open]')) render();
    } catch {
      /* le prochain tick réessaie */
    }
  };
  setInterval(tick, STATS_POLL_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });
}

function syncDemoBanner() {
  const banner = document.getElementById('demoBanner');
  if (!banner) return;
  const isDemo = state.user?.provider === 'demo';
  const dismissed = sessionStorage.getItem('kyll-demo-banner-dismissed') === '1';
  banner.hidden = !isDemo || dismissed;
  const codeSlot = document.getElementById('demoCode');
  if (codeSlot) codeSlot.textContent = state.user?.demoCode || '—';
  if (banner.dataset.bound === '1') return;
  banner.dataset.bound = '1';
  banner.querySelector('[data-dismiss-demo]')?.addEventListener('click', () => {
    sessionStorage.setItem('kyll-demo-banner-dismissed', '1');
    banner.hidden = true;
  });
}

/* ------------------------------------------------------------------ */
/* toasts & modales                                                    */
/* ------------------------------------------------------------------ */

function toast(message, type = 'success') {
  const root = document.getElementById('toastRoot');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const glyph = type === 'error' ? icon('alert') : type === 'info' ? icon('spark') : icon('check');
  el.innerHTML = `<span class="t-ic">${glyph}</span><span>${esc(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 250);
  }, 3600);
}

function closeModal() {
  document.getElementById('modalRoot').innerHTML = '';
  document.body.style.overflow = '';
}

function openModal({ title, subtitle = '', body, submitLabel = 'Enregistrer', wide = false, fullscreen = false, danger = false, onSubmit, hideFooter = false, autoFocus = true }) {
  const root = document.getElementById('modalRoot');
  root.innerHTML = `
    <div class="modal-backdrop${fullscreen ? ' fullscreen' : ''}">
      <div class="modal ${wide ? 'wide' : ''}${fullscreen ? ' fullscreen' : ''}" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
        <form id="modalForm" novalidate>
          <div class="modal-head">
            <div>
              <h2 id="modalTitle">${esc(title)}</h2>
              ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
            </div>
            <button type="button" class="icon-btn" data-close aria-label="Fermer">${icon('x')}</button>
          </div>
          <div class="modal-body">${body}</div>
          ${
            hideFooter
              ? ''
              : `<div class="modal-foot">
                  <button type="button" class="btn btn-ghost" data-close>Annuler</button>
                  <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modalSubmit">${esc(submitLabel)}</button>
                </div>`
          }
        </form>
      </div>
    </div>`;

  const backdrop = root.querySelector('.modal-backdrop');
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) closeModal();
  });
  root.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', closeModal));

  const form = root.querySelector('#modalForm');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('#modalSubmit');
    const label = button?.textContent;
    if (button) {
      button.disabled = true;
      button.textContent = 'Enregistrement…';
    }
    try {
      const result = await onSubmit?.(new FormData(form), form);
      if (result !== false) closeModal();
    } catch (error) {
      toast(error.message, 'error');
      if (button) {
        button.disabled = false;
        button.textContent = label;
      }
    }
  });

  if (autoFocus) {
    const first = form.querySelector('input:not([type=hidden]), textarea, select');
    setTimeout(() => first?.focus(), 60);
  }
  return form;
}

function confirmDialog({ title, message, confirmLabel = 'Confirmer', onConfirm }) {
  openModal({
    title,
    body: `<p style="font-size:13px;color:var(--muted);line-height:1.65">${esc(message)}</p>`,
    submitLabel: confirmLabel,
    danger: true,
    onSubmit: async () => {
      await onConfirm();
    },
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeModal();
    document.querySelectorAll('.dropdown-menu.open').forEach((menu) => menu.classList.remove('open'));
  }
});

/* ------------------------------------------------------------------ */
/* chrome (sidebar, topbar)                                            */
/* ------------------------------------------------------------------ */

function activityIcon(type) {
  return { bot: 'bot', learner: 'users', course: 'book', team: 'team', certificate: 'award' }[type] || 'spark';
}

function updateChrome() {
  const { user, ws } = state;
  if (!user || !ws) return;
  document.getElementById('sideName').textContent = user.name;
  document.getElementById('sideEmail').textContent = user.email;
  document.getElementById('sideAvatar').outerHTML = avatarHtml(user, 32, 9).replace('class="avatar"', 'class="avatar" id="sideAvatar"');
  document.getElementById('topName').textContent = user.name.split(' ')[0];
  document.getElementById('topAvatar').outerHTML = avatarHtml(user, 26, 8).replace('class="avatar"', 'class="avatar" id="topAvatar"');
  document.getElementById('navBotCount').textContent = String(ws.bots.length);
  document.getElementById('planName').textContent = ws.owner ? 'Créateur' : ws.plan;
  const limits = state.billing?.limits;
  const hint = document.getElementById('planHint');
  if (hint) {
    hint.textContent = ws.owner
      ? 'Accès créateur · limites maximales'
      : limits
        ? `${limits.bots} bots · ${limits.courses} formations · ${fmt(limits.learners)} apprenants`
        : 'Votre abonnement et vos limites.';
  }
  const creditHint = document.getElementById('creditHint');
  if (creditHint) creditHint.textContent = `${fmt(ws.credits || 0)} crédit${(ws.credits || 0) > 1 ? 's' : ''}`;
  document.getElementById('userMenuHead').textContent = user.email;

  const storageBanner = document.getElementById('storageBanner');
  if (storageBanner) {
    const storage = state.storage || {};
    const problem = storage.error || (storage.remote && storage.mode !== 'supabase');
    storageBanner.hidden = !problem;
    if (problem) {
      storageBanner.innerHTML = `<b>⚠️ Sauvegarde Supabase indisponible.</b> Tes dernières modifications risquent de disparaître après un redéploiement. Vérifie les variables <code>SUPABASE_URL</code> et <code>SUPABASE_SERVICE_ROLE_KEY</code> sur Render.${storage.error ? `<br><span style="opacity:.8">${esc(storage.error)}</span>` : ''}`;
    }
  }

  const navName = ['bot', 'flow'].includes(state.route.name) ? 'bots' : state.route.name === 'course' ? 'courses' : state.route.name;
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.nav === navName);
  });

  const labels = {
    dashboard: "Vue d'ensemble",
    bots: 'Mes bots',
    news: 'Nouveautés',
    bot: 'Détail du bot',
    flow: 'Éditeur de flux',
    courses: 'Formations',
    course: 'Éditeur de formation',
    learners: 'Apprenants',
    templates: 'Modèles',
    stats: 'Statistiques',
    team: 'Équipe',
    feedback: 'Avis & idées',
    api: 'API & webhooks',
    billing: 'Facturation',
    settings: 'Paramètres',
    docs: 'Documents',
  };
  const crumb = labels[state.route.name] || "Vue d'ensemble";
  document.getElementById('crumbCurrent').textContent = crumb;
  document.title = `${crumb} — KyllBot Studio`;

  const notifList = document.getElementById('notifList');
  notifList.innerHTML =
    ws.activity
      .slice(0, 6)
      .map(
        (item) => `<div class="notif">
          <span class="n-ic">${icon(activityIcon(item.type))}</span>
          <div>${esc(item.message)}<time>${esc(timeAgo(item.at))}</time></div>
        </div>`,
      )
      .join('') || '<div class="notif">Aucune activité pour le moment.</div>';
}

/* ------------------------------------------------------------------ */
/* routeur                                                             */
/* ------------------------------------------------------------------ */

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [base, id, sub, subId] = raw.split('/');
  let name = base || 'dashboard';
  if (id && name === 'bots') name = sub === 'flows' && subId ? 'flow' : 'bot';
  if (id && name === 'courses') name = 'course';
  return { name, id: id || null, sub: sub || null, subId: subId || null };
}

let lastRenderedRoute = null;

function renderRouteKey(route = state.route) {
  return [route.name, route.id, route.sub, route.subId].join('/');
}

function captureScrollState() {
  const scroll = { window: window.scrollY, panels: {} };
  for (const selector of ['.flow-side', '.flow-test', '.content']) {
    const panel = document.querySelector(selector);
    if (panel) scroll.panels[selector] = panel.scrollTop;
  }
  return scroll;
}

function restoreScrollState(scroll) {
  const html = document.documentElement;
  const previousBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(0, scroll.window);
  html.style.scrollBehavior = previousBehavior;
  for (const [selector, top] of Object.entries(scroll.panels)) {
    const panel = document.querySelector(selector);
    if (panel) panel.scrollTop = top;
  }
}

function render() {
  const view = document.getElementById('view');
  const { name, id } = state.route;
  const routeKey = renderRouteKey();
  const scroll = lastRenderedRoute === routeKey ? captureScrollState() : null;
  const routes = {
    dashboard: viewDashboard,
    bots: viewBots,
    news: viewNews,
    bot: () => viewBotDetail(id),
    flow: () => viewFlowEditor(id, state.route.subId),
    courses: viewCourses,
    course: () => viewCourseDetail(id),
    learners: viewLearners,
    templates: viewTemplates,
    stats: viewStats,
    team: viewTeam,
    feedback: viewFeedback,
    api: viewApi,
    billing: viewBilling,
    settings: viewSettings,
    docs: viewDocs,
    ai: viewAI,
  };
  const renderer = routes[name] || viewDashboard;
  view.innerHTML = renderer();
  if (typeof i18nApply === 'function') i18nApply(view);
  view.classList.remove('view');
  void view.offsetWidth;
  view.classList.add('view');
  lastRenderedRoute = routeKey;
  if (scroll) requestAnimationFrame(() => restoreScrollState(scroll));
}

/* ------------------------------------------------------------------ */
/* actions déléguées                                                   */
/* ------------------------------------------------------------------ */

const ACTIONS = {};
const onAction = (name, handler) => {
  ACTIONS[name] = handler;
};

document.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const handler = ACTIONS[el.dataset.action];
  if (!handler) return;
  event.preventDefault();
  try {
    await handler(el, event);
  } catch (error) {
    toast(error.message, 'error');
  }
});

/* ------------------------------------------------------------------ */
/* composants                                                          */
/* ------------------------------------------------------------------ */

function statCard(label, value, hint, iconName) {
  return `<div class="stat-card">
    <span class="sl">${esc(label)}</span>
    <b>${esc(value)}</b>
    <div class="sx">${hint}</div>
    <span class="stat-ic">${icon(iconName)}</span>
  </div>`;
}

function areaChart(series) {
  const width = 620;
  const height = 230;
  const padding = { top: 18, right: 14, bottom: 26, left: 34 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const commands = series.map((point) => point.commands);
  const learners = series.map((point) => point.learners);
  const maxC = Math.max(...commands, 1) * 1.12;
  const maxL = Math.max(...learners, 1) * 1.12;

  const point = (value, max, index) => {
    const x = padding.left + (index * innerW) / Math.max(series.length - 1, 1);
    const y = padding.top + innerH - (value / max) * innerH;
    return [x, y];
  };

  const line = (values, max) =>
    values.map((value, index) => point(value, max, index).map((n) => n.toFixed(1)).join(',')).join(' ');

  const area = (values, max) => {
    const pts = values.map((value, index) => point(value, max, index));
    return `M${pts[0][0].toFixed(1)},${(padding.top + innerH).toFixed(1)} L${pts
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' L')} L${pts[pts.length - 1][0].toFixed(1)},${(padding.top + innerH).toFixed(1)} Z`;
  };

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((ratio) => {
      const y = padding.top + innerH - ratio * innerH;
      return `<line x1="${padding.left}" y1="${y.toFixed(1)}" x2="${width - padding.right}" y2="${y.toFixed(1)}"/>`;
    })
    .join('');

  const xLabels = series
    .map((pointData, index) => {
      if (index % 3 !== 0 && index !== series.length - 1) return '';
      const [x] = point(0, 1, index);
      const label = new Date(`${pointData.date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
      return `<text class="chart-label" x="${x.toFixed(1)}" y="${height - 8}" text-anchor="middle">${esc(label)}</text>`;
    })
    .join('');

  const yLabels = [0, 0.5, 1]
    .map((ratio) => {
      const y = padding.top + innerH - ratio * innerH;
      return `<text class="chart-label" x="${padding.left - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end">${fmt(Math.round(maxC * ratio))}</text>`;
    })
    .join('');

  return `<div class="chart-wrap">
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Graphique d'activité sur 14 jours">
      <defs>
        <linearGradient id="gradC" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#7c5cff" stop-opacity=".38"/>
          <stop offset="1" stop-color="#7c5cff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="gradL" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#22d3ee" stop-opacity=".26"/>
          <stop offset="1" stop-color="#22d3ee" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g class="chart-grid">${gridLines}</g>
      <path d="${area(learners, maxL)}" fill="url(#gradL)"/>
      <path d="${area(commands, maxC)}" fill="url(#gradC)"/>
      <polyline points="${line(learners, maxL)}" fill="none" stroke="#22d3ee" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>
      <polyline points="${line(commands, maxC)}" fill="none" stroke="#8f74ff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      ${yLabels}${xLabels}
    </svg>
  </div>`;
}

function perBotBars(perBot) {
  if (!perBot.length) return '<p style="font-size:12.5px;color:var(--muted-2)">Aucun bot pour le moment.</p>';
  const max = Math.max(...perBot.map((bot) => bot.uses), 1);
  return perBot
    .map(
      (bot) => `<div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:6px">
          <span style="display:flex;align-items:center;gap:7px"><i style="width:7px;height:7px;border-radius:2px;background:${esc(bot.color)}"></i>${esc(bot.name)}</span>
          <b style="color:var(--muted)">${fmt(bot.uses)}</b>
        </div>
        <div class="progress"><i style="width:${Math.max(4, (bot.uses / max) * 100)}%;background:${esc(bot.color)}"></i></div>
      </div>`,
    )
    .join('');
}

function statusPill(status) {
  const map = {
    online: ['green', 'Connecté à Discord'],
    starting: ['amber', 'Connexion…'],
    connecting: ['amber', 'Connexion…'],
    error: ['red', 'Erreur Discord'],
    offline: ['gray', 'Hors ligne'],
    draft: ['amber', 'Brouillon'],
    published: ['green', 'Publiée'],
  };
  const [cls, label] = map[status] || ['gray', status];
  return `<span class="pill ${cls}">${esc(label)}</span>`;
}

function emptyState(title, text, actionLabel, action) {
  return `<div class="empty">
    <div class="ic">${icon('spark')}</div>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${actionLabel ? `<button class="btn btn-primary" data-action="${action}">${esc(actionLabel)}</button>` : ''}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* formulaires inline                                                  */
/* ------------------------------------------------------------------ */

const FORM_HANDLERS = {};
const onForm = (name, handler) => {
  FORM_HANDLERS[name] = handler;
};

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const handler = FORM_HANDLERS[form.dataset.form];
  if (!handler) return;
  const button = form.querySelector('button[type="submit"]');
  const label = button?.textContent;
  if (button) {
    button.disabled = true;
    button.textContent = 'Enregistrement…';
  }
  try {
    await handler(form, new FormData(form));
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = label;
    }
  }
});
