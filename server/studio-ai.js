import { chatComplete } from './ai.js';
import { capabilitiesPrompt } from './capabilities.js';

const MAX_PROMPT = 600;

function cleanPrompt(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_PROMPT);
}

function slug(value, fallback = 'commande') {
  const text = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return text || fallback;
}

function text(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function sentence(value, max) {
  const clean = text(value, max);
  if (!clean) return '';
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

/* ------------------------------------------------------------------ */
/* modèles de bots                                                     */
/* ------------------------------------------------------------------ */

const BOT_THEMES = [
  {
    match: /mod[ée]ration|mod[ée]rer|sanction|anti[- ]?spam|raid/i,
    name: 'Modération & tranquillité',
    description: 'Sanctions, nettoyage de salon et rappels de règles pour garder un serveur calme.',
    color: '#f472b6',
    prefix: '?',
    commands: [
      ['avertir', 'Avertit un membre', '**{user}** reçoit un avertissement. Reste cool !'],
      ['expulser', 'Expulse un membre du serveur', '**{user}** a été expulsé.'],
      ['nettoyer', 'Supprime les derniers messages', 'Salon nettoyé : les derniers messages ont été supprimés.'],
      ['regles', 'Rappelle les règles du serveur', 'Rappel : respect, pas de spam, pas de pub. Merci !'],
    ],
  },
  {
    match: /jeu|minijeu|mini-jeu|quiz|animation|event/i,
    name: 'Mini-jeux & animations',
    description: 'Jeux rapides et animations pour occuper le serveur entre deux discussions.',
    color: '#7c5cff',
    prefix: '!',
    commands: [
      ['de', 'Lance un dé à 6 faces', '{user} lance le dé… **{roll}** !'],
      ['pile', 'Pile ou face', 'La pièce retombe sur **{flip}**.'],
      ['devinette', 'Propose une devinette', 'Devinette : plus j’en prends, plus j’en laisse. Qui suis-je ?'],
      ['sondage', 'Crée un sondage rapide', 'Sondage lancé : réagissez avec 👍 ou 👎.'],
    ],
  },
  {
    match: /musique|music|son|radio/i,
    name: 'Musique & ambience',
    description: 'File d’attente, lecture et contrôle du son pour animer les salons vocaux.',
    color: '#38bdf8',
    prefix: '!',
    commands: [
      ['jouer', 'Ajoute une musique à la file', 'Musique ajoutée à la file : **{query}**.'],
      ['pause', 'Met la musique en pause', 'Musique en pause.'],
      ['file', 'Affiche la file d’attente', 'La file d’attente est vide pour le moment.'],
      ['stop', 'Coupe la musique', 'Musique arrêtée, à bientôt !'],
    ],
  },
  {
    match: /[ée]cole|classe|cours|formation|[ée]tudiant|prof|r[ée]viser|devoir/i,
    name: 'Classe & entraide',
    description: 'Rappels de devoirs, entraide et quiz pour un serveur scolaire ou une promo.',
    color: '#34d399',
    prefix: '!',
    commands: [
      ['devoir', 'Affiche le devoir du jour', 'Devoir du jour : révise la leçon et note tes questions.'],
      ['quiz', 'Pose une question de quiz', 'Question : quel est le sujet du cours d’aujourd’hui ?'],
      ['aide', 'Ouvre un salon d’entraide', 'Un membre du staff arrive pour t’aider.'],
      ['planning', 'Affiche le planning de la semaine', 'Planning affiché : pense à vérifier les horaires.'],
    ],
  },
  {
    match: /boutique|commerce|vente|shop|produit|prix/i,
    name: 'Boutique & commandes',
    description: 'Catalogue, suivi de commande et questions fréquentes pour un serveur boutique.',
    color: '#f59e0b',
    prefix: '!',
    commands: [
      ['catalogue', 'Affiche les produits disponibles', 'Voici le catalogue : précise le produit qui t’intéresse.'],
      ['commande', 'Passe une commande', 'Commande enregistrée : un vendeur te répond vite.'],
      ['suivi', 'Suit une commande', 'Donne ton numéro de commande et je te dis où elle en est.'],
      ['contact', 'Contacte le vendeur', 'Un vendeur est prévenu, il arrive dans un instant.'],
    ],
  },
  {
    match: /ticket|support|aide|assistance|sav/i,
    name: 'Support & tickets',
    description: 'Ouverture de tickets, prise en charge et clôture propre des demandes.',
    color: '#a78bfa',
    prefix: '!',
    commands: [
      ['ticket', 'Ouvre un ticket support', 'Ticket ouvert : un membre du staff arrive.'],
      ['fermer', 'Ferme le ticket en cours', 'Ticket fermé, merci de ton message !'],
      ['prendre', 'Prend en charge le ticket', 'Ticket pris en charge par le staff.'],
      ['attente', 'Affiche la file d’attente', 'Un instant, un membre du staff va te répondre.'],
    ],
  },
  {
    match: /minecraft|roblox|gaming|jeu vid[ée]o|serveur de jeu/i,
    name: 'Communauté gaming',
    description: 'Infos serveur, recherche d’équipe et événements pour une communauté de joueurs.',
    color: '#22d3ee',
    prefix: '!',
    commands: [
      ['ip', 'Donne l’adresse du serveur de jeu', 'Adresse du serveur : à compléter dans les réglages.'],
      ['equipe', 'Cherche des coéquipiers', '{user} cherche des coéquipiers pour une partie.'],
      ['event', 'Annonce un événement', 'Événement annoncé : réagis avec ✅ pour participer.'],
      ['regles', 'Rappelle les règles du serveur', 'Rappel : fair-play, pas d’insultes, pas de triche.'],
    ],
  },
  {
    match: /anime|manga|otaku|japon/i,
    name: 'Communauté anime',
    description: 'Fiches, recommandations et sondages pour les fans d’anime et de manga.',
    color: '#fb7185',
    prefix: '!',
    commands: [
      ['anime', 'Donne une recommandation d’anime', 'Recommandation : commence par un classique court, puis dis-moi ce que tu as aimé.'],
      ['fiche', 'Affiche la fiche d’un personnage', 'Fiche en préparation : donne le nom du personnage.'],
      ['sondage', 'Lance un sondage anime', 'Sondage lancé : réagis avec ton choix préféré.'],
      ['planning', 'Affiche les sorties de la semaine', 'Voici les sorties de la semaine : à compléter.'],
    ],
  },
  {
    match: /accueil|communaut[ée]|bienvenue|pr[ée]sentation|r[ôo]le/i,
    // Thème générique : il ne doit pas voler la vedette à un thème précis.
    weight: 0.5,
    name: 'Communauté & accueil',
    description: 'Accueil personnalisé, présentation et distribution des rôles.',
    color: '#7c5cff',
    prefix: '!',
    commands: [
      ['bienvenue', 'Souhaite la bienvenue', 'Bienvenue {user} sur **{server}** !'],
      ['presentation', 'Explique comment se présenter', 'Présente-toi en trois lignes : prénom, passions, ce que tu cherches ici.'],
      ['roles', 'Affiche le panneau des rôles', 'Choisis tes rôles avec les boutons du panneau.'],
      ['aide', 'Liste les commandes du bot', 'Voici ce que je sais faire : tape /aide pour la liste complète.'],
    ],
  },
];

const BOT_FALLBACK = {
  name: 'Bot de démarrage',
  description: 'Trois commandes essentielles pour lancer un serveur sans partir de zéro.',
  color: '#7c5cff',
  prefix: '!',
  commands: [
    ['aide', 'Liste les commandes du bot', 'Voici ce que je sais faire : tape /aide pour la liste complète.'],
    ['presentation', 'Explique comment se présenter', 'Présente-toi en trois lignes : prénom, passions, ce que tu cherches ici.'],
    ['sondage', 'Crée un sondage rapide', 'Sondage lancé : réagissez avec 👍 ou 👎.'],
  ],
};

// Commandes utiles sur tous les serveurs : elles complètent un thème pour
// obtenir un pack réellement utilisable au lieu de quatre commandes isolées.
const UNIVERSAL_COMMANDS = [
  ['aide', 'Liste les commandes du bot', 'Voici ce que je sais faire, {user} : tape /aide pour la liste complète et découvre les salons utiles de **{server}**.'],
  ['bienvenue', 'Souhaite la bienvenue à un membre', 'Bienvenue {user} sur **{server}** ! Lis les règles, présente-toi et rejoins la discussion.'],
  ['regles', 'Rappelle les règles du serveur', 'Les règles de **{server}** : respect, pas de spam, pas de liens douteux. Le détail est dans le salon des règles.'],
  ['sondage', 'Lance un sondage rapide', 'Sondage lancé par {user} : vote avec 👍 ou 👎 et donne ton avis en message.'],
  ['presentation', 'Explique comment se présenter', 'Présente-toi en trois lignes, {user} : ton pseudo, ce que tu aimes et ce que tu cherches ici.'],
  ['profil', 'Affiche la carte de membre', '{user}, tu es niveau **{level}** avec **{xp} XP**. Continue à discuter pour débloquer de nouveaux rôles.'],
  ['support', 'Ouvre un ticket ou contacte le staff', 'Besoin d’aide, {user} ? Ouvre un ticket dans le salon support : l’équipe de **{server}** arrive.'],
  ['idee', 'Propose une idée pour le serveur', 'Ton idée est notée, {user} ! Décris-la en quelques lignes pour que l’équipe puisse la lire et voter.'],
  ['stats', 'Affiche l’activité du serveur', 'Voici l’activité de **{server}** : membres actifs, messages et événements de la semaine.'],
  ['merci', 'Remercie un membre', '{user} remercie la personne juste au-dessus : merci pour ton aide sur **{server}** !'],
];

// Le thème le plus cité l'emporte ; à égalité, celui mentionné en premier.
function bestTheme(themes, prompt) {
  const clean = String(prompt || '');
  let best = null;
  let bestScore = 0;
  let bestWeight = 0;
  let bestIndex = Number.POSITIVE_INFINITY;
  for (const theme of themes) {
    const flags = theme.match.flags.includes('g') ? theme.match.flags : `${theme.match.flags}g`;
    const hits = clean.match(new RegExp(theme.match.source, flags)) || [];
    const index = clean.search(theme.match);
    if (!hits.length || index === -1) continue;
    const weight = theme.weight || 1;
    const score = hits.length * weight;
    const better =
      score > bestScore ||
      (score === bestScore && weight > bestWeight) ||
      (score === bestScore && weight === bestWeight && index < bestIndex);
    if (better) {
      best = theme;
      bestScore = score;
      bestWeight = weight;
      bestIndex = index;
    }
  }
  return best;
}

function botThemeFor(prompt) {
  return bestTheme(BOT_THEMES, prompt);
}

function uniqueCommandNames(commands) {
  const seen = new Set();
  return commands.map((command) => {
    let name = slug(command.name, 'commande');
    let suffix = 2;
    while (seen.has(name)) {
      name = `${slug(command.name, 'commande')}-${suffix}`;
      suffix += 1;
    }
    seen.add(name);
    return { ...command, name };
  });
}

function packCommands(primary, extraLists, maximum = 14) {
  const seen = new Set();
  const commands = [];
  for (const row of [...primary, ...extraLists.flat()]) {
    const name = slug(row?.[0], 'commande');
    const description = text(row?.[1], 100);
    const response = text(row?.[2], 240);
    if (!name || !description || !response || seen.has(name)) continue;
    seen.add(name);
    commands.push({ name, description, response });
  }
  return commands.slice(0, maximum);
}

function botTemplateFrom(theme, prompt) {
  const source = theme || BOT_FALLBACK;
  const commands = packCommands(source.commands, [UNIVERSAL_COMMANDS]);
  const topic = cleanPrompt(prompt);
  return {
    kind: 'bot',
    name: text(theme ? source.name : topic ? `Bot ${topic.slice(0, 40)}` : source.name, 60),
    description: sentence(theme ? source.description : `Modèle créé pour : ${topic}`, 140),
    color: source.color,
    prefix: source.prefix,
    commands,
  };
}

/* ------------------------------------------------------------------ */
/* formations                                                          */
/* ------------------------------------------------------------------ */

const COURSE_THEMES = [
  {
    match: /discord|bot|serveur/i,
    category: 'Discord',
    title: 'Créer et animer son serveur Discord',
    description: 'Comprendre les salons, les rôles et les bots pour lancer une communauté vivante.',
    modules: [
      ['Découvrir Discord', [
        ['Salons, catégories et permissions', 'Un serveur Discord s’organise en catégories qui contiennent des salons. Chaque salon a ses permissions : qui peut voir, écrire ou réagir. Commence simple : un salon d’accueil, un salon général, un salon d’entraide, puis un vocal.'],
        ['Rôles et hiérarchie', 'Les rôles donnent des droits et servent de repères visuels. Crée peu de rôles au début : membre, modérateur, admin. L’ordre des rôles compte : un rôle placé plus haut passe avant les autres.'],
      ]],
      ['Mettre en place un bot', [
        ['Créer le bot et récupérer son token', 'Sur le portail développeur Discord, crée une application, ouvre l’onglet Bot puis récupère le token. Ce token est un mot de passe : ne le montre jamais et régénère-le s’il fuite.'],
        ['Inviter le bot et tester une commande', 'Utilise le lien d’invitation pour ajouter le bot au serveur, puis tape une commande slash. Si rien ne se passe, vérifie que le bot est en ligne et qu’il a la permission d’écrire dans le salon.'],
      ]],
      ['Animer la communauté', [
        ['Automatisations utiles', 'Message de bienvenue, autorôle, panneau de tickets : ces automatisations évitent de tout faire à la main. Active-en une par semaine pour voir l’effet sur ton serveur.'],
        ['Modération sereine', 'Prévois des règles courtes et affichées. Un avertissement clair vaut mieux qu’une sanction surprise. Garde un salon de logs pour suivre ce qui se passe.'],
      ]],
    ],
    quiz: [
      ['À quoi sert un rôle sur Discord ?', ['À donner des droits et à organiser les membres', 'À changer la couleur du serveur', 'À supprimer les salons', 'À créer des bots'], 0],
      ['Que faire du token du bot ?', ['Le garder secret', 'Le partager dans le chat', 'Le mettre dans un message public', 'Le diffuser en capture d’écran'], 0],
      ['Quel est le bon réflexe quand un bot ne répond pas ?', ['Vérifier qu’il est en ligne et a les permissions', 'Supprimer le serveur', 'Changer de compte', 'Attendre un mois'], 0],
      ['Combien de rôles créer au départ ?', ['Peu, puis ajouter au besoin', 'Toujours trente', 'Un par membre', 'Aucun'], 0],
    ],
  },
  {
    match: /javascript|js\b|code|programmation|d[ée]veloppeur/i,
    category: 'Programmation',
    title: 'Premiers pas en JavaScript',
    description: 'Variables, fonctions et logique : écrire ses premiers scripts sans se perdre.',
    modules: [
      ['Les bases', [
        ['Variables et types', 'Une variable garde une valeur : nombre, texte (string), booléen. Utilise const quand la valeur ne change pas, let sinon. Évite var, inutile aujourd’hui.'],
        ['Conditions et boucles', 'if exécute du code selon une condition ; for et while répètent des instructions. Une boucle doit toujours pouvoir s’arrêter, sinon la page se bloque.'],
      ]],
      ['Écrire du code utile', [
        ['Fonctions', 'Une fonction regroupe des instructions et peut recevoir des paramètres puis renvoyer un résultat avec return. Un nom clair vaut mieux qu’un commentaire.'],
        ['Tableaux et objets', 'Un tableau est une liste ordonnée ; un objet associe des noms à des valeurs. map, filter et find évitent la plupart des boucles écrites à la main.'],
      ]],
      ['Aller plus loin', [
        ['Lire les erreurs', 'Un message d’erreur donne le fichier et la ligne. Lis la première ligne, corrige une chose à la fois, relance.'],
        ['Bonnes habitudes', 'Petites fonctions, noms explicites, un test après chaque changement. Versionne ton code avec git pour pouvoir revenir en arrière.'],
      ]],
    ],
    quiz: [
      ['Quelle déclaration pour une valeur qui ne change pas ?', ['const', 'let', 'var', 'function'], 0],
      ['Que fait return dans une fonction ?', ['Elle renvoie un résultat', 'Elle supprime la fonction', 'Elle affiche une alerte', 'Elle crée une boucle'], 0],
      ['Quelle méthode garde seulement certains éléments d’un tableau ?', ['filter', 'push', 'join', 'pop'], 0],
      ['Où trouver l’erreur signalée par JavaScript ?', ['Fichier et ligne indiqués dans le message', 'Toujours à la fin du fichier', 'Dans le CSS', 'Nulle part'], 0],
    ],
  },
  {
    match: /mod[ée]ration|community manager|animation de communaut[ée]/i,
    category: 'Communauté',
    title: 'Modérer et animer une communauté',
    description: 'Règles claires, sanctions justes et animations régulières pour un serveur agréable.',
    modules: [
      ['Poser le cadre', [
        ['Des règles courtes et visibles', 'Trois à cinq règles suffisent. Affiche-les à l’arrivée et rappelle-les quand un conflit démarre, sans menacer.'],
        ['Sanctions graduées', 'Rappel, avertissement, retrait temporaire, exclusion : chaque étape doit être expliquée et notée. La même faute reçoit la même réponse.'],
      ]],
      ['Faire vivre le serveur', [
        ['Rituels et rendez-vous', 'Un rendez-vous hebdomadaire (quiz, soirée jeu, atelier) crée l’habitude. Annonce-le, tiens-le, remercie les participants.'],
        ['Accueillir les nouveaux', 'Un message d’accueil personnalisé et une question simple suffisent à lancer la conversation.'],
      ]],
      ['Gérer les conflits', [
        ['Écouter avant de trancher', 'Demande les faits aux deux parties, séparément. Décide ensuite, explique la décision, et passe à autre chose.'],
        ['Se protéger en équipe', 'Deux modérateurs valent mieux qu’un. Note les décisions importantes pour éviter les incohérences.'],
      ]],
    ],
    quiz: [
      ['Combien de règles afficher au départ ?', ['Trois à cinq, courtes et visibles', 'Cinquante', 'Aucune', 'Une seule, très longue'], 0],
      ['Que faire avant de sanctionner ?', ['Écouter les faits des deux côtés', 'Bannir directement', 'Ignorer', 'Supprimer le serveur'], 0],
      ['Pourquoi noter les décisions ?', ['Pour rester cohérent en équipe', 'Pour faire joli', 'Pour occuper le staff', 'Ce n’est pas utile'], 0],
      ['Comment créer une habitude sur un serveur ?', ['Un rendez-vous régulier annoncé', 'Des messages au hasard', 'Beaucoup de salons vides', 'Aucune animation'], 0],
    ],
  },
  {
    match: /design|css|graphi|interface|ui/i,
    category: 'Design',
    title: 'Bases du design d’interface',
    description: 'Couleurs, espacements et hiérarchie pour des interfaces lisibles et agréables.',
    modules: [
      ['Voir juste', [
        ['Hiérarchie visuelle', 'Un écran doit se lire dans l’ordre : titre, information principale, action. La taille et le poids du texte guident l’œil avant la couleur.'],
        ['Espacement', 'Un espace régulier (8, 16, 24 px) rend l’interface calme. Mieux vaut aérer que remplir.'],
      ]],
      ['Choisir', [
        ['Couleurs et contraste', 'Deux couleurs d’accent suffisent. Vérifie le contraste texte/fond : un texte gris clair sur noir fatigue vite.'],
        ['Typographie', 'Une police pour les titres, une pour le texte, ou une seule bien utilisée. Reste entre 14 et 18 px pour le corps.'],
      ]],
      ['Vérifier', [
        ['Tester sur téléphone', 'La majorité des visites sont mobiles. Vérifie les tailles de boutons (au moins 40 px) et la lisibilité au soleil.'],
        ['Corriger par petites touches', 'Change une chose, regarde le résultat, garde ce qui marche. Les refontes complètes cassent souvent ce qui fonctionnait.'],
      ]],
    ],
    quiz: [
      ['Quel espacement choisir pour rester régulier ?', ['Un pas de 8 px', 'Un nombre aléatoire', 'Toujours 3 px', 'Aucun espacement'], 0],
      ['Pourquoi vérifier le contraste ?', ['Pour que le texte reste lisible', 'Pour faire joli', 'Pour réduire le poids', 'Ce n’est pas utile'], 0],
      ['Taille minimale confortable d’un bouton tactile ?', ['Environ 40 px', '10 px', '4 px', '2 px'], 0],
      ['Comment améliorer une interface sans la casser ?', ['Petites modifications testées', 'Tout refaire d’un coup', 'Changer au hasard', 'Ne rien tester'], 0],
    ],
  },
];

const COURSE_FALLBACK = {
  category: 'Général',
  description: 'Un parcours court pour découvrir le sujet, pratiquer puis aller plus loin.',
  modules: [
    ['Découvrir', [
      ['C’est quoi, exactement ?', 'Commence par une définition simple et un exemple concret. Note ce que tu sais déjà et ce qui reste flou : c’est la base du parcours.'],
      ['Les trois notions de base', 'Trois idées suffisent pour démarrer. Apprends-les, puis explique-les à quelqu’un : si tu peux l’expliquer, tu les as comprises.'],
    ]],
    ['Pratiquer', [
      ['Un premier exercice guidé', 'Reproduis un exemple pas à pas, sans copier-coller. L’objectif est de comprendre chaque étape, pas d’aller vite.'],
      ['Un cas concret', 'Prends un cas de la vie réelle et applique la méthode. Note ce qui a marché et ce qui a coincé.'],
    ]],
    ['Aller plus loin', [
      ['Les erreurs classiques', 'La plupart des blocages viennent de trois erreurs répétées. Repère-les tôt et corrige une chose à la fois.'],
      ['Continuer seul', 'Choisis une ressource fiable, fixe un objectif hebdomadaire et mesure ta progression.'],
    ]],
  ],
  quiz: [
    ['Quel est le bon premier réflexe pour apprendre ?', ['Partir des bases et pratiquer régulièrement', 'Tout apprendre en un jour', 'Lire sans jamais essayer', 'Attendre d’être motivé'], 0],
    ['Comment vérifier qu’une notion est comprise ?', ['L’expliquer avec ses mots', 'La relire dix fois', 'La surligner', 'La copier'], 0],
    ['Que faire quand on bloque ?', ['Isoler une cause et corriger une chose à la fois', 'Tout recommencer', 'Abandonner', 'Changer de sujet'], 0],
    ['Comment progresser sur la durée ?', ['Un objectif hebdomadaire mesurable', 'Un marathon de 12 h', 'Aucun objectif', 'Attendre l’inspiration'], 0],
  ],
};

function courseThemeFor(prompt) {
  return bestTheme(COURSE_THEMES, prompt);
}

function lessonsFrom(list) {
  return list.map(([title, content]) => ({
    title: text(title, 100),
    type: 'text',
    duration: Math.max(3, Math.min(20, Math.round(content.length / 40))),
    content: text(content, 1200),
  }));
}

function courseDraftFrom(theme, prompt, { level, category } = {}) {
  const source = theme || COURSE_FALLBACK;
  const topic = cleanPrompt(prompt);
  const rows = [...source.modules, PRACTICE_MODULE];
  const modules = rows.map(([title, lessons], index) => ({
    title: text(`${index + 1}. ${title}`, 100),
    lessons: lessonsFrom([...lessons, ...practiceLesson(title)]),
  }));
  const quiz = [...source.quiz, ...METHOD_QUIZ].map(([question, options, answer]) => ({
    question: text(question, 300),
    options: options.map((option) => text(option, 120)),
    answer: Math.max(0, Math.min(options.length - 1, Number(answer) || 0)),
    points: 1,
  }));
  const fallbackTitle = topic ? `Formation : ${topic}` : 'Nouvelle formation';
  return {
    kind: 'course',
    title: text(theme ? source.title : fallbackTitle, 100),
    description: sentence(theme ? source.description : `Parcours généré à partir de : ${topic}`, 400),
    category: text(category || source.category || 'Général', 40),
    level: ['Débutant', 'Intermédiaire', 'Avancé'].includes(level) ? level : 'Débutant',
    modules,
    quiz,
  };
}

// Une leçon d'application par module : sans exercice, un parcours reste théorique.
function practiceLesson(moduleTitle) {
  const label = String(moduleTitle || '').replace(/^[\d.\s]+/, '').trim() || 'la notion';
  return [
    [
      `Exercice — ${label}`,
      `À toi de jouer : reprends « ${label} » et applique-la sur ton propre serveur ou ton propre projet. Écris les trois étapes que tu as suivies, puis note ce qui a coincé. Tu peux comparer ton résultat avec la leçon précédente et corriger une seule chose à la fois.`,
    ],
  ];
}

const PRACTICE_MODULE = [
  'Mettre en pratique',
  [
    ['Défi de la semaine', 'Choisis un seul objectif mesurable pour la semaine (par exemple : créer un salon utile, écrire une fonction, modérer une situation). Note ton objectif, la date et le résultat obtenu. Un petit défi tenu vaut mieux qu’un grand projet abandonné.'],
    ['Auto-évaluation', 'Relis tes notes de la semaine et entoure ce que tu sais expliquer avec tes propres mots. Pour chaque point encore flou, refais l’exercice correspondant. C’est la meilleure façon de savoir si le parcours est vraiment acquis.'],
  ],
];

const METHOD_QUIZ = [
  ['Quel est le meilleur moyen de retenir une leçon ?', ['La mettre en pratique tout de suite', 'La relire sans jamais essayer', 'La recopier sans comprendre', 'Attendre le jour du quiz'], 0],
  ['Que faire juste après un exercice réussi ?', ['Noter ce qui a marché et passer au suivant', 'Tout recommencer', 'Arrêter la formation', 'Sauter le quiz'], 0],
];

/* ------------------------------------------------------------------ */
/* appels IA                                                           */
/* ------------------------------------------------------------------ */

const BOT_SYSTEM = [
  'Tu conçois des modèles de bots Discord complets en français pour des créateurs débutants.',
  'Réponds UNIQUEMENT par un objet JSON valide, sans texte autour ni balises de code.',
  'Forme attendue : {"name":"...","description":"...","prefix":"!","color":"#7c5cff","commands":[{"name":"...","description":"...","response":"..."}]}.',
  'Règles : name ≤ 60 caractères, description ≤ 140 caractères, entre 10 et 14 commandes complémentaires (jamais de doublon),',
  'nom de commande en minuscules sans espace ni accent, description ≤ 100 caractères,',
  'response ≤ 240 caractères, en une ou deux phrases utiles et peut utiliser {user} et {server}.',
  'Couvre tout le parcours du serveur : accueil, règles, aide, rôles, animation, support et modération légère.',
  'Interdit : promesse de Nitro gratuit, demande de token ou de mot de passe, paiement réel, raid ou contenu caché.',
].join(' ');

const COURSE_SYSTEM = [
  'Tu conçois des formations complètes en français pour des débutants.',
  'Réponds UNIQUEMENT par un objet JSON valide, sans texte autour ni balises de code.',
  'Forme attendue : {"title":"...","description":"...","category":"...","level":"Débutant|Intermédiaire|Avancé",',
  '"modules":[{"title":"...","lessons":[{"title":"...","content":"..."}]}],',
  '"quiz":[{"question":"...","options":["...","..."],"answer":0}]}.',
  'Règles : 4 à 6 modules, 3 à 4 leçons par module, contenu de leçon ≤ 900 caractères et vraiment concret,',
  '6 à 10 questions de quiz avec 3 ou 4 options et un seul index de bonne réponse.',
  'Chaque module se termine par une leçon d’exercice pratique. Écris des phrases courtes, vraies, sans promesse commerciale.',
].join(' ');

function parseJSON(raw) {
  if (!raw) return null;
  const textValue = String(raw).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = textValue.indexOf('{');
  const end = textValue.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(textValue.slice(start, end + 1));
  } catch {
    return null;
  }
}

function sanitizeBotTemplate(raw, prompt) {
  if (!raw || typeof raw !== 'object') return null;
  const theme = botThemeFor(prompt);
  const commands = Array.isArray(raw.commands) ? raw.commands : [];
  const clean = commands
    .map((command) => ({
      name: command?.name,
      description: text(command?.description, 100),
      response: text(command?.response, 240),
    }))
    .filter((command) => command.description && command.response);
  if (clean.length < 2) return null;
  const fallback = botTemplateFrom(theme, prompt);
  const packed = packCommands(
    clean.map((command) => [command.name, command.description, command.response]),
    [theme?.commands || [], UNIVERSAL_COMMANDS],
  );
  return {
    kind: 'bot',
    name: text(raw.name, 60) || fallback.name,
    description: sentence(raw.description, 140) || fallback.description,
    color: /^#[0-9a-f]{6}$/i.test(String(raw.color || '')) ? String(raw.color) : fallback.color,
    prefix: text(raw.prefix, 2) || fallback.prefix,
    commands: packed.length >= clean.length ? packed : uniqueCommandNames(clean).slice(0, 14),
  };
}

function sanitizeCourse(raw, prompt, { level, category } = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const modules = (Array.isArray(raw.modules) ? raw.modules : [])
    .map((module) => ({
      title: text(module?.title, 100),
      lessons: (Array.isArray(module?.lessons) ? module.lessons : [])
        .map((lesson) => ({
          title: text(lesson?.title, 100),
          type: 'text',
          duration: Math.max(3, Math.min(60, Math.round(Number(lesson?.duration) || 6))),
          content: text(lesson?.content, 1200),
        }))
        .filter((lesson) => lesson.title && lesson.content)
        .slice(0, 4),
    }))
    .filter((module) => module.title && module.lessons.length)
    .slice(0, 6);
  if (!modules.length) return null;
  const quiz = (Array.isArray(raw.quiz) ? raw.quiz : [])
    .map((item) => {
      const options = (Array.isArray(item?.options) ? item.options : [])
        .map((option) => text(option, 120))
        .filter(Boolean)
        .slice(0, 4);
      if (options.length < 2) return null;
      return {
        question: text(item?.question, 300),
        options,
        answer: Math.max(0, Math.min(options.length - 1, Number(item?.answer) || 0)),
        points: Math.max(1, Math.min(10, Number(item?.points) || 1)),
      };
    })
    .filter((item) => item && item.question)
    .slice(0, 10);
  const fallback = courseDraftFrom(courseThemeFor(prompt), prompt, { level, category });
  const mergedModules = modules.length >= 4 ? modules : [...modules, ...fallback.modules.slice(modules.length)];
  const mergedQuiz = quiz.length >= 6 ? quiz : [...quiz, ...fallback.quiz.slice(quiz.length)];
  return {
    kind: 'course',
    title: text(raw.title, 100) || fallback.title,
    description: sentence(raw.description, 400) || fallback.description,
    category: text(raw.category || category || fallback.category, 40),
    level: ['Débutant', 'Intermédiaire', 'Avancé'].includes(raw.level) ? raw.level : fallback.level,
    modules: mergedModules,
    quiz: mergedQuiz,
  };
}

async function askModel({ system, prompt, ai, maxTokens }) {
  if (String(process.env.AI_BUILDER || 'auto').toLowerCase() === 'local') return null;
  const raw = await chatComplete({
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: prompt },
    ],
    maxTokens,
    temperature: 0.5,
    json: true,
    model: ai?.model || '',
    provider: ai?.provider || '',
    apiKey: ai?.key || '',
    timeoutMs: 30000,
  }).catch(() => null);
  return parseJSON(raw);
}

export async function templateAssist({ prompt = '', kind = 'bot', ai = {} } = {}) {
  const request = cleanPrompt(prompt);
  if (request.length < 6) {
    return { error: 'Décris ton projet en quelques mots (par exemple « un bot Minecraft avec tickets et rôles »).' };
  }
  const wantsCourse = kind === 'course' || /formation|parcours|cours|apprendre/i.test(request);
  if (wantsCourse) {
    const draft = await courseAssist({ prompt: request, ai });
    return draft?.error ? draft : { ...draft, source: draft.source };
  }
  const raw = await askModel({
    system: `${BOT_SYSTEM}\n\n${capabilitiesPrompt()}`,
    prompt: `Projet demandé : ${request}`,
    ai,
    maxTokens: 3200,
  });
  const draft = sanitizeBotTemplate(raw, request);
  if (draft) return { ...draft, source: 'ai' };
  return { ...botTemplateFrom(botThemeFor(request), request), source: 'local' };
}

export async function courseAssist({ prompt = '', level = '', category = '', ai = {} } = {}) {
  const request = cleanPrompt(prompt);
  if (request.length < 6) {
    return { error: 'Décris la formation en quelques mots (par exemple « apprendre à modérer un serveur Discord »).' };
  }
  const raw = await askModel({
    system: `${COURSE_SYSTEM}\n\n${capabilitiesPrompt()}`,
    prompt: `Formation demandée : ${request}${level ? `\nNiveau visé : ${level}` : ''}${category ? `\nCatégorie : ${category}` : ''}`,
    ai,
    maxTokens: 4200,
  });
  const draft = sanitizeCourse(raw, request, { level, category });
  if (draft) return { ...draft, source: 'ai' };
  return { ...courseDraftFrom(courseThemeFor(request), request, { level, category }), source: 'local' };
}
