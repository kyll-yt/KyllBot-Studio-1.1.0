'use strict';

/* ------------------------------------------------------------------ */
/* vue : documents (mode d'emploi complet, lisible par tout le monde)   */
/* ------------------------------------------------------------------ */

const DOCS_SECTIONS = [
  {
    id: 'presentation',
    title: 'C’est quoi KyllBot Studio ?',
    icon: 'book',
    html: `
      <p>KyllBot Studio est un site qui fait deux choses :</p>
      <ul>
        <li><b>construire des bots Discord</b>, de deux façons : <b>sans code</b> (flux visuels, commandes, messages, automatisations, constructeur de serveur) ou <b>en code</b> (tes scripts JavaScript pour les commandes, les messages, les événements et les tâches planifiées) ;</li>
        <li><b>créer des formations</b> avec des leçons, des quiz, un suivi des apprenants et des certificats.</li>
      </ul>
      <p>Les deux façons se mélangent : un même bot peut avoir des commandes créées à la souris et des scripts
      écrits à la main, plus des réponses IA. Les assistants IA préparent le flux, le réglage ou le code, et tu vérifies ensuite.</p>
      <p>À côté de « Mes bots » et « Formations », le menu propose aussi : <b>Modèles</b>, <b>Statistiques</b>,
      <b>Équipe</b>, <b>Avis &amp; idées</b>, <b>API &amp; webhooks</b>, <b>Facturation</b>, <b>Paramètres</b> et ces <b>Documents</b>.
      Le studio enregistre ton travail automatiquement, et tu le retrouves sur tes autres appareils en te connectant avec le même compte.</p>
      <div class="docs-callout"><b>Bon à savoir :</b> un bot Discord est un programme qui tourne sur un serveur.
      Ton script ou ta commande ne s’exécute pas dans le navigateur : c’est le bot connecté qui la fait vivre sur Discord.</div>`,
  },
  {
    id: 'demarrer',
    title: 'Créer ton premier bot en 5 étapes',
    icon: 'bot',
    html: `
      <ol class="docs-steps">
        <li><b>Ouvre « Mes bots »</b> puis clique sur « Nouveau bot ». Donne-lui un nom et une couleur.</li>
        <li><b>Récupère le token.</b> Va sur <span class="docs-kbd">discord.com/developers/applications</span>, crée une
        application, onglet <span class="docs-kbd">Bot</span>, puis « Reset Token » et copie la longue suite de caractères.</li>
        <li><b>Colle le token dans le studio</b> et enregistre. Le token est un mot de passe : ne le montre à personne.</li>
        <li><b>Invite le bot sur ton serveur</b> avec le lien d’invitation proposé (il demande les permissions nécessaires).</li>
        <li><b>Clique sur « Connecter ».</b> Quand le statut passe au vert, le bot est en ligne et écoute Discord.</li>
      </ol>
      <div class="docs-callout warn"><b>Attention :</b> si tu changes le token sur Discord, l’ancien ne marche plus.
      Il faut alors le recoller dans le studio et reconnecter le bot.</div>`,
  },
  {
    id: 'onglets',
    title: 'Les onglets d’un bot',
    icon: 'layers',
    html: `
      <div class="docs-table">
        <div class="docs-row"><b>Commandes</b><span>Les commandes slash (<span class="docs-kbd">/salut</span>) que les membres tapent sur Discord.</span></div>
        <div class="docs-row"><b>Serveurs</b><span>Le serveur Discord utilisé par le bot, avec ses rôles et ses salons.</span></div>
        <div class="docs-row"><b>Vue AI</b><span>Les derniers échanges entre les membres et l’IA du bot.</span></div>
        <div class="docs-row"><b>Constructeur</b><span>Décris un serveur en une phrase, le studio prépare les rôles, catégories et salons.</span></div>
        <div class="docs-row"><b>Messages</b><span>Les messages et embeds que le bot peut envoyer ou modifier.</span></div>
        <div class="docs-row"><b>Flux</b><span>Des scénarios : un déclencheur, puis des blocs qui s’enchaînent.</span></div>
        <div class="docs-row"><b>Codage</b><span>Ton propre JavaScript, exécuté par le bot (commandes, messages, événements, tâches).</span></div>
        <div class="docs-row"><b>Automatisations</b><span>35 réglages prêts à l’emploi : accueil, autorole, tickets, modération, logs…</span></div>
        <div class="docs-row"><b>Messages programmés</b><span>Des messages envoyés à une heure ou à intervalle régulier.</span></div>
        <div class="docs-row"><b>Paramètres</b><span>Nom, couleur, token, statut du bot et suppression.</span></div>
      </div>`,
  },
  {
    id: 'commandes',
    title: 'Commandes slash',
    icon: 'zap',
    html: `
      <p>Une commande slash commence par <span class="docs-kbd">/</span> sur Discord. Dans l’onglet « Commandes » :</p>
      <ul>
        <li><b>Nom</b> : en minuscules, sans espace (ex. <span class="docs-kbd">bienvenue</span>).</li>
        <li><b>Description</b> : la phrase affichée dans Discord (100 caractères maximum).</li>
        <li><b>Options</b> : texte, nombre, membre, salon, rôle, avec ou sans obligation.</li>
        <li><b>Réponse</b> : texte simple, embed, boutons, ou les deux.</li>
        <li><b>Réglages</b> : salon autorisé, permissions, délai entre deux utilisations (cooldown).</li>
      </ul>
      <p>Après l’enregistrement, la commande est publiée sur Discord. Si elle n’apparaît pas tout de suite,
      ferme et rouvre Discord : la liste des commandes peut mettre quelques minutes à se mettre à jour.</p>
      <p>Le bouton « Actions prêtes » ouvre la liste des modèles : un clic ajoute une commande complète
      (présentation, rôle, ticket, sondage, bug, idée…). Dans le formulaire, le menu « Action prête à l’emploi »
      remplit les champs d’un coup. Tu peux ensuite tout modifier.</p>`,
  },
  {
    id: 'messages',
    title: 'Messages, embeds et boutons',
    icon: 'message',
    html: `
      <p>Un <b>embed</b> est la carte colorée que les bots affichent dans Discord : un titre, une description,
      des champs, une image et un pied de page. L’onglet « Messages » sert à les composer et à les envoyer dans un salon.</p>
      <ul>
        <li><b>Boutons</b> : jusqu’à 5 par ligne, avec une couleur (bleu, gris, vert, rouge) et une action.</li>
        <li><b>Pages</b> : plusieurs embeds dans un seul message, avec Précédent / Suivant et un menu de pages.</li>
        <li><b>Variables</b> : des morceaux de texte remplacés automatiquement (nom du membre, du serveur, date…).</li>
      </ul>`,
  },
  {
    id: 'flux',
    title: 'Flux : des scénarios sans code',
    icon: 'layers',
    html: `
      <p>Un flux se lit comme une recette : <b>quand</b> quelque chose arrive, <b>alors</b> le bot fait une suite d’actions.</p>
      <ol class="docs-steps">
        <li>Choisis un déclencheur : un message, une commande, l’arrivée d’un membre, un bouton cliqué…</li>
        <li>Ajoute des blocs : répondre, donner un rôle, créer un ticket, attendre, poser une question.</li>
        <li>Relie les blocs dans l’ordre voulu, puis teste avec le bouton « Tester ».</li>
      </ol>
      <p>Le mode simple crée un déclencheur et une réponse sans toucher au dessin. Le mode avancé ouvre le canvas
      où tu relies les blocs à la souris.</p>
      <p><b>Assistant IA du flux :</b> le bouton « Assistant IA » en haut de l’éditeur ouvre une discussion. Tu écris
      ce que tu veux (« quand un membre arrive, dis bienvenue dans #bienvenue et donne le rôle Membre »). S’il manque une
      information, l’assistant pose ses questions ; sinon il affiche le plan des blocs. Rien n’est enregistré avant
      « Appliquer au flux », et le bouton « Annuler la dernière application » remet le flux précédent.
      Sur grand écran, le panneau de discussion ne recouvre pas le canvas : la zone de travail se rétrécit.</p>
      <p>L’assistant reprend les mots que tu écris : le texte entre guillemets part tel quel dans le message, le salon
      cité (#général) est recopié, et seul le dernier message décide des blocs — une ancienne demande ne reste plus
      collée à la nouvelle.</p>
      <p><b>Assistant des automatisations :</b> il propose une automatisation complète (type, salon, mot-clé, rôle,
      durée) que tu relis avant « Créer l’automatisation ». Une réponse comme « réponds « bonjour » quand un membre dit
      salut dans #général » donne le mot-clé <span class="docs-kbd">salut</span> et la réponse
      <span class="docs-kbd">bonjour</span>, sans guillemets.</p>`,
  },
  {
    id: 'codage',
    title: 'Codage : ton JavaScript sur le bot',
    icon: 'code',
    html: `
      <p>L’onglet « Codage » ouvre un <b>éditeur en plein écran</b> : le code, les réglages et l’assistant sont côte à côte,
      sans faire défiler la page. Touche <span class="docs-kbd">Échap</span> ou la croix pour fermer.</p>
      <p>Un script est un module JavaScript qui exporte une fonction <span class="docs-kbd">execute()</span>.
      Le studio l’enregistre, puis le bot l’exécute sur Discord.</p>
      <div class="docs-table">
        <div class="docs-row"><b>Commande slash</b><span>Le code tourne quand un membre tape la commande. Reçoit <span class="docs-kbd">interaction</span>.</span></div>
        <div class="docs-row"><b>Message surveillé</b><span>Le code tourne quand un message contient le mot-clé. Reçoit <span class="docs-kbd">message</span>.</span></div>
        <div class="docs-row"><b>Événement du serveur</b><span>Arrivée, départ, suppression de message, changement de rôle ou de vocal.</span></div>
        <div class="docs-row"><b>Tâche répétée</b><span>Le code tourne tout seul toutes les X minutes (<span class="docs-kbd">every: 30</span>).</span></div>
      </div>
      <p>Exemple de script « message surveillé » :</p>
      <pre class="docs-code">module.exports = {
  match: 'salut',
  async execute({ message }) {
    await message.reply('Salut !');
  },
};</pre>
      <p>Dans <span class="docs-kbd">execute()</span> tu disposes de <span class="docs-kbd">client</span>,
      <span class="docs-kbd">guild</span>, <span class="docs-kbd">channel</span>, <span class="docs-kbd">config</span>
      (nom du serveur, identifiant, nom du bot) et <span class="docs-kbd">log()</span> pour écrire dans les journaux du studio.</p>
      <ul>
        <li><b>Assistant IA</b> (en haut à droite) affiche ou masque la colonne de l’assistant. Cache-la si tu
        préfères écrire seul : le code prend alors toute la largeur. Ton choix est retenu pour la prochaine fois.</li>
        <li><b>Assistant codage</b> écrit le script à ta place. Il recopie le texte entre guillemets et le salon cité,
        remplit le nom du script et le déclencheur, et choisit la bonne « Façon » : « tous les jours à 18h » passe tout
        seul en « Tâche répétée », « quand un membre arrive » en « Événement du serveur ».</li>
        <li><b>Vérifier</b> contrôle la syntaxe et affiche les erreurs avec leur numéro de ligne.</li>
        <li><b>Enregistrer</b> publie la commande et active le script immédiatement, même si le bot est déjà connecté.</li>
        <li><b>Télécharger .js</b> garde une copie du fichier sur ton ordinateur.</li>
      </ul>
      <div class="docs-callout warn"><b>Important :</b> pour lire le texte des messages, active l’intent
      « Message Content » sur le portail Discord (onglet Bot), puis reconnecte le bot. Sans ça, un script
      « message surveillé » ne reçoit rien.</div>
      <div class="docs-callout"><b>Sécurité :</b> un script ne peut pas lire tes fichiers, lancer un programme ni
      utiliser le réseau en dehors de Discord. Seuls <span class="docs-kbd">client</span>, les objets Discord et
      <span class="docs-kbd">log()</span> sont disponibles.</div>`,
  },
  {
    id: 'automatisations',
    title: 'Automatisations',
    icon: 'shield',
    html: `
      <p>Une automatisation est un réglage prêt à l’emploi, activé par un interrupteur. Tu choisis le salon,
      le rôle ou le message, et le bot s’en occupe.</p>
      <p>Il y en a 39 : message d’accueil, autorole, niveaux et XP, tickets, modération, anti-spam, anti-raid,
      bouclier anti-bots, réparation du serveur, journaux de logs, rappels programmés, réponses automatiques,
      message privé de bienvenue, salons vocaux temporaires et rôles par boutons.</p>
      <p>Les automatisations agissent vraiment : les réponses automatiques répondent aux mots-clés, les niveaux donnent
      de l’XP à chaque message et annoncent les montées, les rappels partent à l’heure dite, les vocaux temporaires
      sont créés puis supprimés, et les panneaux de rôles s’envoient dans le salon choisi.</p>
      <p><b>Assistant IA des automatisations :</b> le bouton « Assistant IA » de l’onglet ouvre la même discussion que
      pour les flux, mais pour les automatisations. Il pose ses questions, prépare les réglages, puis tu cliques sur
      « Créer l’automatisation » (ou « Mettre à jour »). Une automatisation créée ici reste dans l’onglet
      Automatisations : elle n’apparaît jamais dans les flux.</p>
      <p>Les listes de modèles sont repliées : tes automatisations déjà installées restent visibles en haut,
      et tu déplies seulement ce dont tu as besoin.</p>`,
  },
  {
    id: 'constructeur',
    title: 'Constructeur de serveur',
    icon: 'grid',
    html: `
      <p>Décris ton serveur en français : « un serveur gaming avec 6 salons texte, 2 vocaux et des rôles pour les joueurs ».
      L’aperçu affiche le plan complet, et tu peux discuter avec l’IA pour le modifier
      (« ajoute des vocaux », « thème anime », « moins de salons »).</p>
      <ul>
        <li>Les rôles et salons déjà présents sont marqués <b>♻</b> : le studio ne crée pas de doublon.</li>
        <li>Les compteurs (rôles, catégories, salons, vocaux, commandes) restent affichés au-dessus de la conversation.</li>
        <li>Quand le plan te plaît, clique sur « Appliquer » : le bot crée tout sur le serveur.</li>
      </ul>`,
  },
  {
    id: 'formations',
    title: 'Formations et apprenants',
    icon: 'book',
    html: `
      <p>Le côté formation sert à apprendre quelque chose à un groupe, pas à programmer un bot.</p>
      <ul>
        <li><b>Formations</b> : un parcours contient des leçons (texte, vidéo, quiz) dans l’ordre que tu choisis.</li>
        <li><b>Apprenants</b> : la liste des personnes, avec leur progression et leurs résultats.</li>
        <li><b>Certificats</b> : un certificat est délivré quand le parcours est terminé à 100 %.</li>
      </ul>
      <p>Quatre usages courants : accueillir les nouveaux membres, former une équipe de modération,
      certifier des bénévoles, suivre une classe.</p>
      <p><b>Créer une formation avec l’IA</b> (facultatif) : en haut de la page Formations, écris ce que les
      apprenants doivent savoir faire, choisis un niveau, puis clique sur « Générer ». L’assistant propose un titre,
      une description, des modules, des leçons et un quiz. Tu relis, puis « Créer la formation » enregistre le tout :
      chaque leçon et chaque question restent modifiables dans l’éditeur.</p>
      <div class="docs-callout"><b>À savoir :</b> sans clé IA dans les Réglages, le studio utilise ses propres
      modèles (Discord, JavaScript, modération, design). Avec une clé, le résultat est écrit sur mesure.</div>`,
  },
  {
    id: 'modeles',
    title: 'Modèles',
    icon: 'template',
    html: `
      <p>Un modèle est une configuration prête à copier : un serveur complet, une série de commandes ou une formation.
      Ouvre « Modèles », choisis celui qui ressemble à ton projet, puis applique-le à un bot.
      Tu gagnes le temps de tout recréer à la main, et tu modifies ensuite ce qui ne te plaît pas.</p>
      <p><b>Créer un modèle avec l’IA</b> (facultatif) : décris ton projet en une phrase, par exemple
      « un bot Minecraft avec tickets et annonces ». Choisis « Modèle de bot » ou « Formation », clique sur
      « Générer », vérifie l’aperçu, puis « Installer ce modèle ». Un modèle de bot crée le bot et ses commandes ;
      une formation crée les modules, les leçons et le quiz.</p>
      <div class="docs-callout"><b>Bon réflexe :</b> l’aperçu n’installe rien tant que tu ne cliques pas.
      « Recommencer » efface la proposition.</div>
      <h4>Créer ton propre modèle</h4>
      <p>Bouton <b>« Créer un modèle »</b> : l’assistant avance en trois étapes.</p>
      <ol>
        <li><b>Le type</b> : Commandes, Flux, Formation ou Bot complet.</li>
        <li><b>Les infos</b> : nom, description, prix en crédits et statut.</li>
        <li><b>Le contenu</b> : l’éditeur du type choisi s’ouvre et tu écris directement dedans — les commandes et
        leurs réponses, le déclencheur et les messages d’un flux, les modules et les leçons d’une formation, ou le nom
        et les commandes d’un bot complet. Rien n’est ajouté à tes bots : le contenu vit dans le modèle.</li>
      </ol>
      <p>Clique ensuite sur <b>« Enregistrer le modèle »</b>. Le bouton <b>« Utiliser »</b> d’un modèle en crée une
      copie dans le bot que tu choisis. Avec le crayon, tu modifies le nom, la description, le prix et le statut, et
      « Modifier le contenu » rouvre le même éditeur.</p>
      <p>Tu as déjà un bot, un flux ou une formation tout prêt ? Le lien <b>« Importer depuis mon studio »</b> en
      garde une <b>copie figée</b> : si tu modifies le bot ensuite, le modèle ne change pas.</p>
      <h4>En test, en bêta ou public</h4>
      <div class="docs-table">
        <div class="docs-row"><b>En test</b><span>Le modèle reste privé : il n’apparaît que dans « Mes modèles », personne d’autre ne le voit.</span></div>
        <div class="docs-row"><b>En bêta</b><span>Le modèle est publié dans « Communauté » avec la pastille « Bêta » : les autres peuvent l’installer ou l’acheter, et tu peux encore le retoucher.</span></div>
        <div class="docs-row"><b>Public</b><span>Le modèle est publié pour tous les membres, avec son prix en crédits (0 = gratuit).</span></div>
      </div>
      <div class="docs-callout"><b>Bon réflexe :</b> commence « En test », vérifie le rendu sur un bot, puis passe en
      bêta avant de publier. Une description de 10 caractères minimum est demandée pour publier.</div>
      <h4>Les quatre sous-catégories</h4>
      <ul>
        <li><b>Mes modèles</b> : ceux que tu as enregistrés (brouillons et modèles publiés).</li>
        <li><b>Modèles en favoris</b> : ceux que tu as marqués avec l’étoile, qu’ils viennent de toi, du site ou de la communauté.</li>
        <li><b>Communauté</b> : les modèles publiés par les autres membres, avec leur prix en crédits. Un modèle déjà acheté s’y réinstalle gratuitement.</li>
        <li><b>Modèles du site</b> : les modèles officiels du studio, gratuits et entretenus par KyllBot Studio.</li>
      </ul>
      <div class="docs-callout"><b>À savoir :</b> un modèle payant se règle en crédits, pas en euros. Tu gagnes des
      crédits avec le bonus quotidien, ton abonnement et la vente de tes modèles.</div>`,
  },
  {
    id: 'statistiques',
    title: 'Statistiques',
    icon: 'chart',
    html: `
      <p>La page « Statistiques » rassemble les chiffres réels de ton studio : commandes exécutées, automatisations
      actives, progression moyenne, certificats délivrés et activité sur 14 jours. Les chiffres se rafraîchissent
      toutes les 30 secondes, sans recharger la page. Le bouton « Exporter le rapport » télécharge un fichier.</p>`,
  },
  {
    id: 'equipe',
    title: 'Équipe',
    icon: 'team',
    html: `
      <p>« Équipe » sert à travailler à plusieurs sur le même studio. Tu invites une personne avec son adresse email,
      elle reçoit un accès, et tu peux retirer un membre ou une invitation à tout moment.
      Le bouton « Vérifier » indique si un compte existe vraiment avant l’invitation.</p>`,
  },
  {
    id: 'api',
    title: 'API et webhooks',
    icon: 'key',
    html: `
      <p>Une clé API permet à un autre site ou à un script extérieur d’envoyer des informations dans ton studio.
      Chaque clé a un nom, des droits limités et peut être révoquée immédiatement.</p>
      <div class="docs-callout warn"><b>Règle d’or :</b> une clé API est un mot de passe. Ne la publie jamais dans un
      message, une capture d’écran ou un dépôt public.</div>`,
  },
  {
    id: 'facturation',
    title: 'Facturation et crédits',
    icon: 'card',
    html: `
      <p>Le menu du bas indique ton plan et le nombre de crédits restants. Les crédits servent aux actions qui coûtent
      du calcul (génération par IA, par exemple) et à l’achat des modèles payants. La page « Facturation » montre les
      limites de ton plan : nombre de bots, de formations et d’apprenants.</p>`,
  },
  {
    id: 'parametres',
    title: 'Paramètres',
    icon: 'gear',
    html: `
      <ul>
        <li><b>Profil</b> : nom affiché, email, photo.</li>
        <li><b>Sécurité</b> : mot de passe et code de récupération.</li>
        <li><b>Style du site</b> : thème sombre, clair ou personnalisé (couleurs, arrondis, halo).</li>
        <li><b>Application</b> : installe le studio comme une application sur ton téléphone ou ton ordinateur.</li>
      </ul>`,
  },
  {
    id: 'depannage',
    title: 'Ça ne marche pas : que faire ?',
    icon: 'alert',
    html: `
      <div class="docs-table">
        <div class="docs-row"><b>Le bot est hors ligne</b><span>Ouvre le bot et clique sur « Connecter ». Un bot hors ligne ne réagit à rien.</span></div>
        <div class="docs-row"><b>Le bot répond à tous les messages</b><span>Ouvre le flux, clique sur le bloc « Réponse IA » et règle « Quand répondre ? » sur « Seulement si on me mentionne ou me répond ». Pour un bot de discussion, utilise aussi le déclencheur « Mention ou réponse au bot ». Les insultes sont ignorées par défaut : le bot ne se défend pas.</span></div>
        <div class="docs-row"><b>Le bot se déconnecte souvent</b><span>Le studio le reconnecte tout seul après une coupure réseau (le délai grandit si Discord refuse). Si les journaux disent « Token refusé » ou « Intents privilégiés refusés », recolle le token ou active « Server Members » et « Message Content » sur le portail Discord.</span></div>
        <div class="docs-row"><b>La commande n’apparaît pas</b><span>Attends quelques minutes, ferme et rouvre Discord, puis vérifie que la commande est enregistrée et que le bon serveur est sélectionné.</span></div>
        <div class="docs-row"><b>Un script « message » ne réagit pas</b><span>Active l’intent « Message Content » sur le portail Discord, puis reconnecte le bot.</span></div>
        <div class="docs-row"><b>Le bot ne peut pas écrire</b><span>Vérifie ses permissions dans le salon (Voir le salon, Envoyer des messages) et l’ordre des rôles.</span></div>
        <div class="docs-row"><b>Mes modifications ont disparu</b><span>Regarde le bandeau rouge en haut : la sauvegarde Supabase est peut-être indisponible.</span></div>
        <div class="docs-row"><b>La page semble ancienne</b><span>Recharge avec Ctrl + Maj + R, ou ferme puis rouvre l’application installée.</span></div>
      </div>
      <p>Les journaux du bot (onglet du bot, partie « Journaux ») affichent la dernière erreur avec sa date.
      C’est le premier endroit à regarder avant de demander de l’aide.</p>`,
  },
  {
    id: 'lexique',
    title: 'Lexique',
    icon: 'file',
    html: `
      <div class="docs-table">
        <div class="docs-row"><b>Token</b><span>Le mot de passe du bot, fourni par Discord. Il ne se partage jamais.</span></div>
        <div class="docs-row"><b>Intent</b><span>Une autorisation que tu donnes à Discord pour que le bot reçoive certains événements (messages, membres…).</span></div>
        <div class="docs-row"><b>Commande slash</b><span>Une commande qui commence par / et s’affiche dans le menu de Discord.</span></div>
        <div class="docs-row"><b>Embed</b><span>La carte colorée d’un message de bot : titre, description, champs, image.</span></div>
        <div class="docs-row"><b>Webhook</b><span>Une adresse qui reçoit un message automatique envoyé par un autre service.</span></div>
        <div class="docs-row"><b>Cooldown</b><span>Le temps d’attente imposé entre deux utilisations d’une commande.</span></div>
        <div class="docs-row"><b>Crédit</b><span>Une unité qui paie les actions coûteuses, comme une génération par IA ou l’achat d’un modèle payant.</span></div>
        <div class="docs-row"><b>Script</b><span>Un fichier JavaScript enregistré dans l’onglet Codage et exécuté par le bot.</span></div>
      </div>`,
  },
];

function viewDocs() {
  const toc = DOCS_SECTIONS.map(
    (section) => `<button class="docs-toc-link" data-action="docs-jump" data-target="docs-${esc(section.id)}">
      ${icon(section.icon)} <span>${esc(section.title)}</span>
    </button>`,
  ).join('');
  const body = DOCS_SECTIONS.map(
    (section) => `<article class="panel docs-sec" id="docs-${esc(section.id)}" data-docs-section>
      <div class="panel-head">
        <h3 class="code-head">${icon(section.icon)} ${esc(section.title)}</h3>
      </div>
      <div class="panel-body docs-body">${section.html}</div>
    </article>`,
  ).join('');

  return `<div class="page-head">
      <div>
        <span class="pill violet">Documents</span>
        <h1 style="margin-top:10px">Le mode d’emploi du studio</h1>
        <p class="sub">Tout ce que fait KyllBot Studio, expliqué simplement : créer un bot, écrire des commandes,
        coder un script, construire un serveur, former des apprenants. Version ${esc(APP_VERSION)}.</p>
      </div>
    </div>

    <div class="docs-layout">
      <aside class="docs-toc" aria-label="Sommaire des documents">
        <label class="docs-search">
          ${icon('file')}
          <input class="input" data-docs-search placeholder="Chercher dans les documents…" autocomplete="off">
        </label>
        ${toc}
        <p class="docs-toc-empty" hidden>Rien ne correspond à cette recherche.</p>
      </aside>
      <div class="docs-content" id="docsContent">${body}</div>
    </div>`;
}

onAction('docs-jump', (el) => {
  const target = document.getElementById(el.dataset.target || '');
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.addEventListener('input', (event) => {
  const input = event.target.closest('[data-docs-search]');
  if (!input) return;
  const query = input.value.trim().toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);
  let visible = 0;
  document.querySelectorAll('[data-docs-section]').forEach((section) => {
    const text = section.textContent.toLowerCase();
    const match = !terms.length || terms.every((term) => text.includes(term));
    section.hidden = !match;
    if (match) visible += 1;
  });
  document.querySelectorAll('.docs-toc-link').forEach((link) => {
    const section = document.getElementById(link.dataset.target || '');
    link.hidden = Boolean(section?.hidden);
  });
  const empty = document.querySelector('.docs-toc-empty');
  if (empty) empty.hidden = visible > 0;
});
