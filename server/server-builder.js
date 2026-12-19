import { flowTemplate, sanitizeFlow } from './flows.js';

const MAX_CATEGORIES = 50;
const MAX_CHANNELS = 200;
const MAX_COMMANDS = 24;
const MAX_FLOWS = 16;
const MAX_AUTOMATIONS = 16;

const SCALE_LIMITS = {
  mini: { maxPriority: 4, categories: 6, channelsPerCategory: 99, channels: 40, commands: 10, flows: 3, automations: 4, panels: 3 },
  standard: { maxPriority: 9, categories: 12, channelsPerCategory: 99, channels: 120, commands: 16, flows: 5, automations: 6, panels: 5 },
  full: { maxPriority: 99, categories: 50, channelsPerCategory: 99, channels: 200, commands: 22, flows: 8, automations: 10, panels: 6 },
};

export const ROLE_LIMITS = { mini: 6, standard: 9, full: 13 };

const SCALE_LABELS = {
  mini: 'Compact',
  standard: 'Équilibré',
  full: 'Complet',
};

const PANEL_PRIORITY = {
  accueil: 1,
  regles: 2,
  support: 3,
  roles: 4,
  presentation: 5,
  annonces: 6,
};

const ROLE_STYLES = {
  owner: { emoji: '👑', color: '#f5b942', permissions: ['administrator'], hoist: true },
  admin: { emoji: '⚡', color: '#f97316', permissions: ['manageChannels', 'manageRoles', 'manageMessages', 'kickMembers', 'banMembers', 'moderateMembers', 'manageNicknames', 'viewAuditLog'], hoist: true },
  mod: { emoji: '🛡️', color: '#ef4444', permissions: ['manageMessages', 'manageThreads', 'kickMembers', 'moderateMembers', 'manageNicknames', 'viewAuditLog'], hoist: true },
  staff: { emoji: '💼', color: '#38bdf8', permissions: ['manageMessages', 'manageThreads', 'viewAuditLog'], hoist: true },
  member: { emoji: '✨', color: '#7c5cff', permissions: [], hoist: false },
  bot: { emoji: '🤖', color: '#22d3ee', permissions: ['manageMessages', 'embedLinks', 'attachFiles', 'readMessageHistory'], hoist: false },
  artist: { emoji: '🎨', color: '#f472b6', permissions: [], hoist: false },
  student: { emoji: '📚', color: '#22d3ee', permissions: [], hoist: false },
  teacher: { emoji: '🎓', color: '#a3e635', permissions: ['manageMessages', 'manageThreads'], hoist: true },
  client: { emoji: '🛍️', color: '#fbbf24', permissions: [], hoist: false },
  partner: { emoji: '🤝', color: '#b45cff', permissions: [], hoist: false },
  player: { emoji: '🎮', color: '#7c5cff', permissions: [], hoist: false },
  gm: { emoji: '🎭', color: '#b45cff', permissions: ['manageMessages', 'manageThreads'], hoist: true },
  dev: { emoji: '💻', color: '#22d3ee', permissions: [], hoist: false },
  otaku: { emoji: '🌸', color: '#f472b6', permissions: [], hoist: false },
  music: { emoji: '🎵', color: '#a3e635', permissions: [], hoist: false },
  guest: { emoji: '👋', color: '#94a3b8', permissions: [], hoist: false },
  support: { emoji: '🎫', color: '#38bdf8', permissions: ['manageMessages', 'manageThreads', 'viewAuditLog'], hoist: true },
  notifications: { emoji: '📣', color: '#fbbf24', permissions: [], hoist: false },
  events: { emoji: '🎉', color: '#a78bfa', permissions: [], hoist: false },
  verified: { emoji: '✅', color: '#a3e635', permissions: [], hoist: false },
  grade: { emoji: '🎖️', color: '#41c48b', permissions: [], hoist: false },
};

const THEMES = [
  {
    key: 'roleplay',
    label: 'Roleplay',
    emoji: '🎭',
    accent: '#b45cff',
    tagline: 'Un univers immersif avec des espaces pour le lore, les personnages et les scènes.',
    keywords: ['roleplay', 'role play', 'jeu de role', 'jeu de role grandeur nature', 'jdr', 'lore', 'personnage', 'personnages', 'donjon', 'donjons', 'mj', 'maitre du jeu', 'univers', 'rp', 'medieval', 'fantasy', 'heroic fantasy', 'surnaturel', 'quete', 'quetes', 'aventure', 'aventures'],
    member: '🎭 Joueur RP',
    extraRoles: [
      { name: '🎭 Maître du jeu', style: 'gm' },
      { name: '🧙 Personnage', style: 'member' },
    ],
    category: {
      name: '🎭 Roleplay',
      channels: [
        { name: 'lore', type: 'text', topic: 'L’histoire et l’univers du serveur.' },
        { name: 'personnages', type: 'text', topic: 'Présente ton personnage et sa fiche.' },
        { name: 'scènes', type: 'text', topic: 'Les scènes et aventures du roleplay.' },
        { name: 'hors-rp', type: 'text', topic: 'Discussions entre deux scènes.' },
        { name: '🔊 Table RP', type: 'voice' },
      ],
    },
  },
  {
    key: 'study',
    label: 'Études',
    emoji: '📚',
    accent: '#22d3ee',
    tagline: 'Un serveur organisé pour apprendre, réviser et s’entraider sans perdre le fil.',
    keywords: ['etude', 'etudes', 'etudiant', 'etudiante', 'ecole', 'lycee', 'college', 'universite', 'formation', 'cours', 'revision', 'revisions', 'reviser', 'devoir', 'devoirs', 'apprendre', 'professeur', 'examens', 'examen', 'brevet', 'bac', 'classe', 'classes', 'controle', 'controles', 'primaire', 'terminale', 'premiere', 'seconde', '3e', '4e', '5e', '6e'],
    member: '📚 Étudiant',
    extraRoles: [
      { name: '🎓 Professeur', style: 'teacher' },
      { name: '🧠 Mentor', style: 'staff' },
    ],
    category: {
      name: '📚 Études',
      channels: [
        { name: 'cours', type: 'text', topic: 'Les cours, fiches et explications.' },
        { name: 'devoirs', type: 'text', topic: 'Demande de l’aide sur tes devoirs.' },
        { name: 'révisions', type: 'text', topic: 'Organise tes révisions et tes objectifs.' },
        { name: 'ressources', type: 'text', topic: 'Les meilleurs sites, livres et outils.' },
        { name: '🔊 Salle d’étude', type: 'voice' },
      ],
    },
  },
  {
    key: 'business',
    label: 'Business',
    emoji: '💼',
    accent: '#fbbf24',
    tagline: 'Une vitrine pro pour vendre, accompagner tes clients et gérer tes commandes.',
    keywords: ['business', 'boutique', 'vente', 'vendre', 'client', 'clients', 'entreprise', 'freelance', 'service', 'services', 'prestation', 'prestations', 'commande', 'commandes', 'shop', 'marketing', 'commerce', 'ecommerce', 'e-commerce', 'produit', 'produits', 'devis', 'tarif', 'tarifs', 'artisan', 'artisanat'],
    member: '🛍️ Client',
    extraRoles: [
      { name: '🤝 Partenaire', style: 'partner' },
      { name: '💼 Équipe', style: 'staff' },
    ],
    category: {
      name: '💼 Business',
      channels: [
        { name: 'boutique', type: 'text', topic: 'Présente tes produits et services.' },
        { name: 'commandes', type: 'text', topic: 'Suis les commandes et les demandes.' },
        { name: 'partenariats', type: 'text', topic: 'Propose un partenariat ou une collaboration.' },
        { name: 'avis-clients', type: 'text', topic: 'Les retours de tes clients.' },
        { name: '🔊 Réunion', type: 'voice' },
      ],
    },
  },
  {
    key: 'creative',
    label: 'Créatif',
    emoji: '🎨',
    accent: '#f472b6',
    tagline: 'Un atelier visuel pour partager tes créations, progresser et trouver de l’inspiration.',
    keywords: ['art', 'artiste', 'dessin', 'creation', 'creatif', 'creative', 'photo', 'video', 'montage', 'design', 'graphisme', 'ecriture', 'ecrivain', 'dessinateur', 'peinture', 'illustration'],
    member: '🎨 Artiste',
    extraRoles: [
      { name: '🖌️ Créateur', style: 'artist' },
      { name: '🌟 Inspirateur', style: 'member' },
    ],
    category: {
      name: '🎨 Créatif',
      channels: [
        { name: 'galerie', type: 'text', topic: 'Montre tes plus belles créations.' },
        { name: 'wips', type: 'text', topic: 'Partage tes travaux en cours.' },
        { name: 'défis', type: 'text', topic: 'Les défis créatifs de la communauté.' },
        { name: 'critiques', type: 'text', topic: 'Des retours bienveillants pour progresser.' },
        { name: '🔊 Atelier', type: 'voice' },
      ],
    },
  },
  {
    key: 'music',
    label: 'Musique',
    emoji: '🎵',
    accent: '#a3e635',
    tagline: 'Une scène ouverte pour les sons, les playlists et les découvertes musicales.',
    keywords: ['musique', 'music', 'chanteur', 'chanteuse', 'prod', 'beatmaker', 'dj', 'rap', 'rock', 'kpop', 'concert', 'instrument', 'guitare', 'piano', 'sons', 'son', 'playlist', 'playlists', 'spotify', 'chanson', 'chansons', 'album', 'albums', 'studio', 'mix', 'beat', 'beats'],
    member: '🎵 Mélomane',
    extraRoles: [
      { name: '🎧 DJ', style: 'music' },
      { name: '🎤 Artiste', style: 'artist' },
    ],
    category: {
      name: '🎵 Musique',
      channels: [
        { name: 'découvertes', type: 'text', topic: 'Les sons et artistes à découvrir.' },
        { name: 'playlists', type: 'text', topic: 'Partage tes playlists du moment.' },
        { name: 'concerts', type: 'text', topic: 'Les concerts et sorties à ne pas rater.' },
        { name: 'créations', type: 'text', topic: 'Tes prods, covers et compositions.' },
        { name: '🔊 Salon musique', type: 'voice' },
      ],
    },
  },
  {
    key: 'sport',
    label: 'Sport',
    emoji: '⚽',
    accent: '#22c55e',
    tagline: 'Un vestiaire en ligne pour l’équipe : matchs, entraînements et vie du club.',
    keywords: ['sport', 'sports', 'foot', 'football', 'soccer', 'basket', 'basketball', 'rugby', 'tennis', 'handball', 'volley', 'volleyball', 'hockey', 'stade', 'club de foot', 'club de basket', 'equipe de foot', 'equipe de basket'],
    member: '⚽ Joueur',
    extraRoles: [
      { name: '🧤 Gardien', style: 'member' },
      { name: '🎽 Coach', style: 'teacher' },
      { name: '📣 Supporter', style: 'member' },
    ],
    category: {
      name: '⚽ Sport',
      channels: [
        { name: 'matchs', type: 'text', topic: 'Les prochains matchs, les horaires et les convocations.' },
        { name: 'entrainements', type: 'text', topic: 'Le planning des entraînements et les présences.' },
        { name: 'résultats', type: 'text', topic: 'Les scores et les résumés des rencontres.' },
        { name: 'compositions', type: 'text', topic: 'Les compositions d’équipe et les tactiques.' },
        { name: '🔊 Vestiaire', type: 'voice' },
      ],
    },
  },
  {
    key: 'anime',
    label: 'Anime',
    emoji: '🌸',
    accent: '#f472b6',
    tagline: 'Un coin pour les animés, les mangas, les cosplays et les théories.',
    keywords: ['anime', 'animes', 'manga', 'mangas', 'otaku', 'cosplay', 'japon', 'naruto', 'one piece', 'dragon ball', 'jujutsu', 'demon slayer', 'animation japonaise', 'shonen', 'seinen', 'webtoon', 'webtoons', 'convention', 'conventions', 'openings'],
    member: '🌸 Otaku',
    extraRoles: [
      { name: '📖 Lecteur', style: 'member' },
      { name: '🎭 Cosplayer', style: 'artist' },
    ],
    category: {
      name: '🌸 Anime & Manga',
      channels: [
        { name: 'animés', type: 'text', topic: 'Tes animés du moment.' },
        { name: 'mangas', type: 'text', topic: 'Les mangas, scans et sorties.' },
        { name: 'cosplay', type: 'text', topic: 'Tes cosplays et conventions.' },
        { name: 'théories', type: 'text', topic: 'Les théories et spoilers balisés.' },
        { name: '🔊 Watch party', type: 'voice' },
      ],
    },
  },
  {
    key: 'dev',
    label: 'Dev',
    emoji: '💻',
    accent: '#22d3ee',
    tagline: 'Un espace technique pour coder, déboguer et construire des projets ensemble.',
    keywords: ['dev', 'developpeur', 'developpeuse', 'developpement', 'code', 'coder', 'coding', 'programmation', 'programmeur', 'python', 'javascript', 'typescript', 'java', 'node', 'web', 'site web', 'html', 'css', 'api', 'github', 'ia', 'intelligence artificielle', 'hacking', 'cyber', 'cybersecurite', 'robot', 'robotique', 'arduino', 'algorithme'],
    member: '💻 Développeur',
    extraRoles: [
      { name: '🧑‍💻 Codeur', style: 'dev' },
      { name: '🚀 Projet', style: 'member' },
    ],
    category: {
      name: '💻 Dev',
      channels: [
        { name: 'code', type: 'text', topic: 'Montre ton code et pose tes questions.' },
        { name: 'aide', type: 'text', topic: 'Demande de l’aide sur un bug.' },
        { name: 'projets', type: 'text', topic: 'Présente tes projets et avancées.' },
        { name: 'ressources', type: 'text', topic: 'Docs, outils et bonnes pratiques.' },
        { name: '🔊 Pair programming', type: 'voice' },
      ],
    },
  },
  {
    key: 'gaming',
    label: 'Gaming',
    emoji: '🎮',
    accent: '#7c5cff',
    tagline: 'Une base nerveuse pour rassembler ta communauté de joueurs et lancer des sessions.',
    keywords: ['gaming', 'game', 'gamer', 'jeu', 'jeux', 'jeu video', 'jeux video', 'esport', 'fps', 'rpg', 'mmo', 'minecraft', 'roblox', 'fortnite', 'valorant', 'gta', 'lol', 'league of legends', 'apex', 'clash', 'pokemon', 'serveur de jeu', 'twitch', 'stream', 'streaming', 'youtubeur', 'console', 'playstation', 'xbox', 'nintendo', 'switch', 'pc gamer', 'team de jeu', 'speedrun', 'speedruns', 'speedrunner', 'speedrunning'],
    member: '🎮 Joueur',
    extraRoles: [
      { name: '🎯 Compétiteur', style: 'player' },
      { name: '🎙️ Streamer', style: 'artist' },
    ],
    category: {
      name: '🎮 Gaming',
      channels: [
        { name: 'général-gaming', type: 'text', topic: 'Parle de tes jeux du moment.' },
        { name: 'recherche-coéquipiers', type: 'text', topic: 'Trouve des joueurs pour tes sessions.' },
        { name: 'clips-et-highlights', type: 'text', topic: 'Partage tes meilleurs moments.' },
        { name: 'tournois', type: 'text', topic: 'Les tournois et événements du serveur.' },
        { name: '🔊 Salon gaming', type: 'voice' },
      ],
    },
  },
  {
    key: 'military',
    label: 'Opérations',
    emoji: '🎖️',
    accent: '#4b7f52',
    tagline: 'Une unité structurée : briefings, opérations, entraînement et recrutement.',
    keywords: ['gign', 'swat', 'commando', 'police', 'gendarmerie', 'militaire', 'armee', 'armée', 'soldat', 'soldats', 'regiment', 'régiment', 'brigade', 'legion', 'légion', 'troupe', 'troupes', 'forces speciales', 'forces spéciales', 'tactique', 'operateur', 'opérateur', 'intervention', 'grades'],
    member: '🎖️ Équipier',
    roleCatalog: {
      grades: [
        'Général', 'Colonel', 'Lieutenant-colonel', 'Commandant', 'Capitaine', 'Lieutenant',
        'Adjudant-chef', 'Adjudant', 'Sergent-chef', 'Sergent', 'Caporal-chef', 'Caporal',
        'Équipier', 'Recrue',
      ],
      specialties: [
        'Négociateur', 'Tireur d’élite', 'Démineur', 'Plongeur', 'Maître-chien',
        'Médecin', 'Instructeur', 'Renseignement', 'Pilote', 'Opérateur radio',
      ],
    },
    extraRoles: [
      { name: '🎖️ Officier', style: 'grade' },
      { name: '🎯 Tireur d’élite', style: 'grade' },
    ],
    category: {
      name: '🎖️ Opérations',
      channels: [
        { name: 'briefing', type: 'text', topic: 'Les briefings et les ordres avant chaque opération.' },
        { name: 'opérations', type: 'text', topic: 'Le suivi des opérations en cours.' },
        { name: 'rapports', type: 'text', topic: 'Les rapports et retours d’opération.' },
        { name: 'médias', type: 'text', topic: 'Captures et vidéos des opérations.' },
        { name: '🔊 Briefing vocal', type: 'voice' },
      ],
    },
    extraCategories: [
      {
        key: 'command',
        name: '📋 Commandement',
        channels: [
          { name: 'ordres', type: 'text', topic: 'Les ordres et consignes du commandement.', access: 'readonly' },
          { name: 'planning', type: 'text', topic: 'Le planning des gardes et des opérations.' },
          { name: 'promotions', type: 'text', topic: 'Les promotions et changements de grade.', access: 'readonly' },
        ],
      },
      {
        key: 'training',
        name: '🏋️ Entraînement',
        channels: [
          { name: 'entraînement', type: 'text', topic: 'Le programme et les sessions d’entraînement.' },
          { name: 'évaluations', type: 'text', topic: 'Les évaluations et les résultats des recrues.' },
          { name: 'tactiques', type: 'text', topic: 'Les tactiques, procédures et schémas d’intervention.' },
        ],
      },
      {
        key: 'recruitment',
        name: '🪖 Recrutement',
        channels: [
          { name: 'recrutement', type: 'text', topic: 'Les postes ouverts et les conditions d’engagement.', access: 'readonly' },
          { name: 'candidatures', type: 'text', topic: 'Dépose ta candidature et suis son avancement.', access: 'staff' },
          { name: 'tests-entree', type: 'text', topic: 'Les épreuves de sélection et les tests d’entrée.' },
        ],
      },
    ],
  },
  {
    key: 'chill',
    label: 'Chill',
    emoji: '🌙',
    accent: '#38bdf8',
    tagline: 'Un serveur calme et chaleureux pour discuter, partager et se détendre.',
    keywords: ['chill', 'detente', 'zen', 'calme', 'amis', 'amie', 'amities', 'amitie', 'potes', 'copains', 'copines', 'famille', 'familial', 'lounge', 'discussion', 'discuter', 'papoter', 'communauté', 'communaute', 'decontracte', 'relax'],
    member: '🌙 Membre',
    extraRoles: [
      { name: '☕ Habitué', style: 'member' },
      { name: '🌙 Nocturne', style: 'member' },
    ],
    category: {
      name: '🌙 Chill',
      channels: [
        { name: 'lounge', type: 'text', topic: 'Pose-toi et discute de tout et de rien.' },
        { name: 'musique', type: 'text', topic: 'Partage ce que tu écoutes.' },
        { name: 'films-et-series', type: 'text', topic: 'Tes découvertes et recommandations.' },
        { name: 'bonne-humeur', type: 'text', topic: 'Des messages positifs et des petits wins.' },
        { name: '🔊 Chill vocal', type: 'voice' },
      ],
    },
  },
  {
    key: 'community',
    label: 'Communauté',
    emoji: '✨',
    accent: '#7c5cff',
    tagline: 'Une structure claire et accueillante pour lancer une communauté qui vit bien.',
    keywords: ['communaute', 'community', 'serveur', 'discord', 'groupe', 'association', 'club', 'collectif', 'public'],
    member: '✨ Membre',
    extraRoles: [
      { name: '🌟 Actif', style: 'member' },
      { name: '🎉 Animateur', style: 'staff' },
    ],
    category: {
      name: '✨ Vie du serveur',
      channels: [
        { name: 'événements', type: 'text', topic: 'Les événements et animations du serveur.' },
        { name: 'idées', type: 'text', topic: 'Propose tes idées pour faire grandir le serveur.' },
        { name: 'entraide', type: 'text', topic: 'Aide les autres membres.' },
        { name: '🔊 Salon communautaire', type: 'voice' },
      ],
    },
  },
];

const STYLISH_THEME_CATEGORIES = {
  military: {
    name: '🎖️ Opérations & Briefings',
    channels: [
      { name: 'briefing', type: 'text', topic: 'Les briefings et les ordres avant chaque opération.' },
      { name: 'opérations', type: 'text', topic: 'Le suivi des opérations en cours.' },
      { name: 'rapports', type: 'text', topic: 'Les rapports et retours d’opération.' },
      { name: 'médias', type: 'text', topic: 'Captures et vidéos des opérations.' },
      { name: '🔊 Briefing vocal', type: 'voice' },
    ],
  },
  gaming: {
    name: '🎮 Arène & Sessions',
    channels: [
      { name: 'discussion-jeux', type: 'text', topic: 'Parle des jeux du moment et de tes découvertes.' },
      { name: 'recherche-coéquipiers', type: 'text', topic: 'Trouve ta team pour la prochaine partie.' },
      { name: 'clips-héroïques', type: 'text', topic: 'Tes meilleurs moments, clips et highlights.' },
      { name: 'tournois-express', type: 'text', topic: 'Les tournois et défis de la communauté.' },
      { name: 'entraide-gaming', type: 'text', topic: 'Astuces, builds et coups de main entre joueurs.' },
      { name: 'setup-et-astuces', type: 'text', topic: 'Montre ton setup et partage tes réglages.' },
      { name: '🔊 Escouade 1', type: 'voice' },
      { name: '🔊 Escouade 2', type: 'voice' },
    ],
  },
  study: {
    name: '📚 Bibliothèque & Révisions',
    channels: [
      { name: 'fiches-express', type: 'text', topic: 'Des fiches claires pour réviser vite et bien.' },
      { name: 'devoirs-entraide', type: 'text', topic: 'Demande de l’aide sur un devoir ou un exercice.' },
      { name: 'révisions-focus', type: 'text', topic: 'Organise tes sessions de révision.' },
      { name: 'ressources-premium', type: 'text', topic: 'Les meilleurs sites, livres et outils.' },
      { name: 'objectifs-semaine', type: 'text', topic: 'Partage tes objectifs et tes progrès.' },
      { name: 'methodes-apprentissage', type: 'text', topic: 'Des méthodes pour apprendre plus efficacement.' },
      { name: '🔊 Salle de travail', type: 'voice' },
      { name: '🔊 Groupe d’étude', type: 'voice' },
    ],
  },
  business: {
    name: '💼 Vitrine & Commandes',
    channels: [
      { name: 'vitrine-produits', type: 'text', topic: 'Présente tes produits et services.' },
      { name: 'suivi-des-commandes', type: 'text', topic: 'Passe et suis tes commandes clients.' },
      { name: 'devis-sur-mesure', type: 'text', topic: 'Demande un devis personnalisé.' },
      { name: 'avis-clients', type: 'text', topic: 'Les retours et preuves de satisfaction.' },
      { name: 'partenariats', type: 'text', topic: 'Propose une collaboration ou un partenariat.' },
      { name: 'veille-business', type: 'text', topic: 'Idées, tendances et conseils pour entreprendre.' },
      { name: '🔊 Réunion clients', type: 'voice' },
    ],
  },
  creative: {
    name: '🎨 Atelier & Galerie',
    channels: [
      { name: 'galerie-étoilée', type: 'text', topic: 'Tes plus belles créations à l’honneur.' },
      { name: 'travaux-en-cours', type: 'text', topic: 'Montre tes projets en cours.' },
      { name: 'défis-créatifs', type: 'text', topic: 'Les défis et thèmes de la semaine.' },
      { name: 'retours-bienveillants', type: 'text', topic: 'Des critiques constructives et bienveillantes.' },
      { name: 'inspirations', type: 'text', topic: 'Les références et idées qui te inspirent.' },
      { name: 'outils-creatifs', type: 'text', topic: 'Logiciels, pinceaux et ressources utiles.' },
      { name: '🔊 Atelier live', type: 'voice' },
    ],
  },
  music: {
    name: '🎵 Scène & Playlists',
    channels: [
      { name: 'découvertes-sonores', type: 'text', topic: 'Les sons et artistes à découvrir.' },
      { name: 'playlists-partagées', type: 'text', topic: 'Tes playlists du moment.' },
      { name: 'prods-maison', type: 'text', topic: 'Tes productions, covers et compositions.' },
      { name: 'concerts-à-venir', type: 'text', topic: 'Les concerts et sorties à ne pas rater.' },
      { name: 'instruments-et-setup', type: 'text', topic: 'Instruments, matériel et home studio.' },
      { name: '🔊 Scène ouverte', type: 'voice' },
    ],
  },
  anime: {
    name: '🌸 Univers Anime',
    channels: [
      { name: 'animés-du-moment', type: 'text', topic: 'Les animés que tu regardes en ce moment.' },
      { name: 'mangas-recommandés', type: 'text', topic: 'Les mangas et scans à découvrir.' },
      { name: 'cosplay-coulisses', type: 'text', topic: 'Tes cosplays, conventions et coulisses.' },
      { name: 'théories-et-spoilers', type: 'text', topic: 'Théories et spoilers, toujours balisés.' },
      { name: 'ost-et-openings', type: 'text', topic: 'Les meilleures musiques et openings.' },
      { name: '🔊 Watch party', type: 'voice' },
    ],
  },
  dev: {
    name: '💻 Lab & Projets',
    channels: [
      { name: 'code-review', type: 'text', topic: 'Montre ton code et demande une relecture.' },
      { name: 'debug-express', type: 'text', topic: 'Un bug ? Explique-le et trouve de l’aide.' },
      { name: 'projets-en-cours', type: 'text', topic: 'Présente tes projets et leurs avancées.' },
      { name: 'veille-techno', type: 'text', topic: 'Les nouveautés et outils à suivre.' },
      { name: 'ressources-dev', type: 'text', topic: 'Docs, tutoriels et bonnes pratiques.' },
      { name: 'showcase-dev', type: 'text', topic: 'Montre ce que tu as construit.' },
      { name: '🔊 Pair programming', type: 'voice' },
    ],
  },
  chill: {
    name: '🌙 Salon Cosy',
    channels: [
      { name: 'lounge-cosy', type: 'text', topic: 'Pose-toi et discute de tout et de rien.' },
      { name: 'musique-douce', type: 'text', topic: 'Partage ce que tu écoutes pour te détendre.' },
      { name: 'films-et-séries', type: 'text', topic: 'Tes découvertes et recommandations.' },
      { name: 'petits-bonheurs', type: 'text', topic: 'Des messages positifs et des petits wins.' },
      { name: 'nuit-blanche', type: 'text', topic: 'Pour les discussions tardives.' },
      { name: '🔊 Feu de camp', type: 'voice' },
    ],
  },
  community: {
    name: '✨ Place du Village',
    channels: [
      { name: 'place-du-village', type: 'text', topic: 'Le cœur de la communauté.' },
      { name: 'idées-brillantes', type: 'text', topic: 'Propose tes idées pour faire grandir le serveur.' },
      { name: 'entraide', type: 'text', topic: 'Aide les autres membres.' },
      { name: 'coups-de-cœur', type: 'text', topic: 'Tes découvertes et recommandations.' },
      { name: 'présentations', type: 'text', topic: 'Présente-toi en quelques mots.' },
      { name: '🔊 Place publique', type: 'voice' },
    ],
  },
  roleplay: {
    name: '🎭 Théâtre & Légendes',
    channels: [
      { name: 'grand-livre-du-lore', type: 'text', topic: 'L’histoire et l’univers du serveur.' },
      { name: 'fiches-personnages', type: 'text', topic: 'Présente ton personnage et sa fiche.' },
      { name: 'scènes-immersives', type: 'text', topic: 'Les scènes et aventures du roleplay.' },
      { name: 'hors-scène', type: 'text', topic: 'Discussions entre deux scènes.' },
      { name: 'quêtes-et-rumeurs', type: 'text', topic: 'Les quêtes, rumeurs et intrigues.' },
      { name: '🔊 Table des légendes', type: 'voice' },
    ],
  },
};

const ROLE_NEEDS = {
  pilote: 'aviation',
  plongeur: 'mer',
  nageur: 'mer',
  'maître chien': 'chien',
  'maitre chien': 'chien',
  démineur: 'explosif',
  demineur: 'explosif',
  cavalier: 'cheval',
  mécanicien: 'vehicule',
  mecanicien: 'vehicule',
};

const NEED_TESTS = {
  aviation: /avion|h[ée]lico|a[ée]rien|drone|pilote|a[ée]roport/,
  mer: /plong|oc[ée]an|bateau|naval|sous-marin/,
  chien: /chien|canin|\bk9\b/,
  explosif: /d[ée]mineur|bombe|explosif|\bc4\b|\bied\b/,
  cheval: /cheval|cavalier|[ée]quitation/,
  vehicule: /v[ée]hicule|voiture|moto|camion|\bchar\b|\btank\b|course/,
};

const WANTS_ALL_ROLES = /tous les r[ôo]les|toutes les sp[ée]cialit|hi[ée]rarchie compl[èe]te/;

function promptNeeds(text) {
  const normalized = normalize(text);
  const needs = new Set();
  for (const [need, test] of Object.entries(NEED_TESTS)) {
    if (test.test(normalized)) needs.add(need);
  }
  return needs;
}

function roleNeedAllowed(name, needs, features) {
  const need = ROLE_NEEDS[singularName(name)];
  if (!need) return true;
  return needs.has(need) || (features || []).includes(need);
}

const GAME_PRESETS = [
  {
    match: /minecraft|redstone|skyblock|survie|build/,
    name: 'Minecraft',
    features: ['construction', 'redstone'],
    emoji: '⛏️',
    roles: [
      { name: '⛏️ Builder', style: 'artist' },
      { name: '🔴 Redstoneur', style: 'player' },
      { name: '🧩 Moddeur', style: 'dev' },
      { name: '⚔️ PvP', style: 'player' },
      { name: '🌾 Farmeur', style: 'player' },
      { name: '💨 Speedrunner', style: 'player' },
    ],
    categories: [
      {
        name: '⛏️ Minecraft',
        channels: [
          { name: 'discussion-minecraft', topic: 'Parle de ton monde, de tes farms et de tes découvertes.' },
          { name: 'serveurs', topic: 'Présente ton serveur ou rejoins celui de la communauté.' },
          { name: 'mods-datapacks', topic: 'Les mods, datapacks et shaders que tu utilises.' },
        ],
      },
      {
        name: '🧱 Build & Redstone',
        channels: [
          { name: 'builds', topic: 'Montre tes constructions et demande des conseils.' },
          { name: 'redstone', topic: 'Circuits, fermes automatiques et astuces de redstone.' },
          { name: 'schematics', topic: 'Partage tes schémas et tes fichiers de construction.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'recherche-de-joueurs', topic: 'Trouve des joueurs pour jouer maintenant.' },
          { name: 'smp', topic: 'Organisation du serveur survie multijoueur.' },
          { name: 'speedrun', topic: 'Runs, records et routes de speedrun.' },
        ],
      },
    ],
  },
  {
    match: /roblox/,
    name: 'Roblox',
    features: [],
    emoji: '🟥',
    roles: [
      { name: '🟥 Robloxien', style: 'player' },
      { name: '🛠️ Dev Roblox', style: 'dev' },
      { name: '📜 Scripter Lua', style: 'dev' },
      { name: '🎨 Designer UGC', style: 'artist' },
    ],
    categories: [
      {
        name: '🟥 Roblox',
        channels: [
          { name: 'discussion-roblox', topic: 'Tes jeux préférés, tes découvertes et tes avis.' },
          { name: 'jeux-roblox', topic: 'Les expériences à tester entre membres.' },
          { name: 'codes-promo', topic: 'Les codes et récompenses du moment.' },
        ],
      },
      {
        name: '🛠️ Création',
        channels: [
          { name: 'studio-roblox', topic: 'Aide sur Roblox Studio et tes projets.' },
          { name: 'scripts-lua', topic: 'Scripts, erreurs et astuces Lua.' },
          { name: 'showcase', topic: 'Montre tes créations et tes maps.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'recherche-de-joueurs', topic: 'Trouve des joueurs pour une session.' },
          { name: 'échanges', topic: 'Échanges d’items et de comptes dans les règles.' },
          { name: 'clips', topic: 'Tes meilleurs moments en jeu.' },
        ],
      },
    ],
  },
  {
    match: /fortnite/,
    name: 'Fortnite',
    features: [],
    emoji: '🏗️',
    roles: [
      { name: '🏗️ Builder', style: 'player' },
      { name: '🎯 Zéro Build', style: 'player' },
      { name: '🏆 Compétiteur', style: 'player' },
    ],
    categories: [
      {
        name: '🏗️ Fortnite',
        channels: [
          { name: 'discussion-fortnite', topic: 'Saison en cours, skins et nouveautés.' },
          { name: 'patch-notes', topic: 'Les mises à jour et leurs changements.' },
          { name: 'clips', topic: 'Tes meilleurs clutchs et constructions.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'duos', topic: 'Cherche un coéquipier pour jouer en duo.' },
          { name: 'escouades', topic: 'Compose ton escouade pour la session.' },
          { name: 'créatif', topic: 'Maps créatives, entraînement et 1v1.' },
        ],
      },
      {
        name: '🏆 Compétition',
        channels: [
          { name: 'tournois', topic: 'Tournois internes et inscriptions.' },
          { name: 'classement', topic: 'Résultats et classement de la communauté.' },
          { name: 'stratégies', topic: 'Rotations, builds et tactiques de fin de partie.' },
        ],
      },
    ],
  },
  {
    match: /valorant/,
    name: 'Valorant',
    features: [],
    emoji: '🎯',
    roles: [
      { name: '🎯 Dueliste', style: 'player' },
      { name: '🛡️ Sentinelle', style: 'player' },
      { name: '💨 Initiateur', style: 'player' },
      { name: '🌫️ Contrôleur', style: 'player' },
      { name: '🧠 Coach', style: 'teacher' },
    ],
    categories: [
      {
        name: '🎯 Valorant',
        channels: [
          { name: 'discussion-valorant', topic: 'Patchs, agents et meta actuelle.' },
          { name: 'agents', topic: 'Guides et astuces par agent.' },
          { name: 'maps', topic: 'Callouts, line-ups et stratégies par map.' },
        ],
      },
      {
        name: '🏆 Ranked',
        channels: [
          { name: 'recherche-equipe', topic: 'Trouve une équipe pour la ranked.' },
          { name: 'rank-up', topic: 'Tes montées de rang et tes objectifs.' },
          { name: 'vods', topic: 'Analyse de tes replays et conseils.' },
        ],
      },
      {
        name: '🎬 Clips',
        channels: [
          { name: 'clips', topic: 'Tes plus beaux clips et ace.' },
          { name: 'highlights', topic: 'Les meilleurs moments de la semaine.' },
        ],
      },
    ],
  },
  {
    match: /gta|fivem/,
    name: 'GTA / FiveM',
    features: ['vehicule', 'aviation', 'mer'],
    emoji: '🚗',
    roles: [
      { name: '🚗 Pilote', style: 'player' },
      { name: '🚓 Policier RP', style: 'staff' },
      { name: '🔧 Mécanicien', style: 'member' },
      { name: '💼 Civil', style: 'member' },
      { name: '🎭 Gang', style: 'member' },
    ],
    categories: [
      {
        name: '🚗 GTA & FiveM',
        channels: [
          { name: 'discussion-gta', topic: 'Actualités, mises à jour et discussions GTA.' },
          { name: 'serveurs-fivem', topic: 'Les serveurs FiveM de la communauté.' },
          { name: 'annonces-serveur', topic: 'Annonces officielles du serveur RP.', access: 'readonly' },
        ],
      },
      {
        name: '🎭 Roleplay',
        channels: [
          { name: 'personnages', topic: 'Présente ton personnage et son histoire.' },
          { name: 'histoires-rp', topic: 'Récits, événements et intrigues du serveur.' },
          { name: 'recrutement-rp', topic: 'Recrutements police, gang, entreprises.' },
        ],
      },
      {
        name: '🎬 Clips & Courses',
        channels: [
          { name: 'clips', topic: 'Tes meilleurs moments et poursuites.' },
          { name: 'courses', topic: 'Organisation des courses et défis.' },
          { name: 'tuning', topic: 'Tes véhicules, réglages et créations.' },
        ],
      },
    ],
  },
  {
    match: /league of legends|\blol\b/,
    name: 'League of Legends',
    features: [],
    emoji: '⚔️',
    roles: [
      { name: '⚔️ Top', style: 'player' },
      { name: '🌲 Jungle', style: 'player' },
      { name: '🔮 Mid', style: 'player' },
      { name: '🏹 ADC', style: 'player' },
      { name: '🛡️ Support', style: 'player' },
      { name: '🧠 Coach', style: 'teacher' },
    ],
    categories: [
      {
        name: '⚔️ League of Legends',
        channels: [
          { name: 'discussion-lol', topic: 'Patchs, champions et meta.' },
          { name: 'champions', topic: 'Builds et runes par champion.' },
          { name: 'patch-notes', topic: 'Les notes de patch et leurs impacts.' },
        ],
      },
      {
        name: '🏆 Ranked',
        channels: [
          { name: 'duo', topic: 'Cherche un partenaire de duo.' },
          { name: 'recherche-equipe', topic: 'Compose une équipe pour la flex.' },
          { name: 'coaching', topic: 'Conseils et analyses de parties.' },
        ],
      },
      {
        name: '🎬 Clips',
        channels: [
          { name: 'clips', topic: 'Tes meilleurs outplays.' },
          { name: 'montages', topic: 'Montages et edits de la communauté.' },
        ],
      },
    ],
  },
  {
    match: /apex/,
    name: 'Apex Legends',
    features: [],
    emoji: '🪂',
    roles: [
      { name: '💥 Assaut', style: 'player' },
      { name: '🔭 Reconnaissance', style: 'player' },
      { name: '🩹 Soutien', style: 'player' },
      { name: '🌀 Contrôle', style: 'player' },
    ],
    categories: [
      {
        name: '🪂 Apex Legends',
        channels: [
          { name: 'discussion-apex', topic: 'Saisons, légendes et équilibrage.' },
          { name: 'légendes', topic: 'Guides et astuces par légende.' },
          { name: 'patch-notes', topic: 'Les changements de chaque saison.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'escouades', topic: 'Trouve deux coéquipiers pour jouer.' },
          { name: 'ranked', topic: 'Objectifs de rang et recherche d’équipe.' },
          { name: 'entraînement', topic: 'Aim training, rotations et stratégies.' },
        ],
      },
      {
        name: '🎬 Clips',
        channels: [
          { name: 'clips', topic: 'Tes meilleurs moments.' },
          { name: 'highlights', topic: 'Les actions de la semaine.' },
        ],
      },
    ],
  },
  {
    match: /pokemon|pokémon/,
    name: 'Pokémon',
    features: ['chien'],
    emoji: '⚡',
    roles: [
      { name: '⚡ Dresseur', style: 'player' },
      { name: '💎 Shiny Hunter', style: 'player' },
      { name: '🔄 Échangeur', style: 'member' },
      { name: '⚔️ Combattant', style: 'player' },
    ],
    categories: [
      {
        name: '⚡ Pokémon',
        channels: [
          { name: 'discussion-pokemon', topic: 'Jeux, annonces et discussions Pokémon.' },
          { name: 'team-building', topic: 'Compose et améliore tes équipes.' },
          { name: 'actus', topic: 'Nouveautés, events et sorties.', access: 'readonly' },
        ],
      },
      {
        name: '🔄 Échanges',
        channels: [
          { name: 'échanges', topic: 'Propose et cherche des échanges.' },
          { name: 'shiny', topic: 'Tes trouvailles shiny et tes recherches.' },
          { name: 'recherche-pokemon', topic: 'Demande un Pokémon précis.' },
        ],
      },
      {
        name: '⚔️ Combats',
        channels: [
          { name: 'combats', topic: 'Défie les autres membres.' },
          { name: 'tournois', topic: 'Tournois et inscriptions.' },
          { name: 'stratégies', topic: 'Sets, natures et stratégies compétitives.' },
        ],
      },
    ],
  },
  {
    match: /rocket league|\brl\b/,
    name: 'Rocket League',
    features: ['vehicule'],
    emoji: '🚀',
    roles: [
      { name: '🚀 Attaquant', style: 'player' },
      { name: '🛡️ Défenseur', style: 'player' },
      { name: '🧤 Gardien', style: 'player' },
      { name: '🧠 Coach', style: 'teacher' },
    ],
    categories: [
      {
        name: '🚀 Rocket League',
        channels: [
          { name: 'discussion-rl', topic: 'Saisons, voitures et gameplay.' },
          { name: 'réglages', topic: 'Caméra, deadzone et réglages de contrôle.' },
          { name: 'clips', topic: 'Tes plus beaux buts et saves.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'recherche-equipe', topic: 'Trouve des coéquipiers pour jouer.' },
          { name: 'ranked', topic: 'Objectifs de rang et montées.' },
          { name: 'entraînement', topic: 'Pack d’entraînement et mécaniques.' },
        ],
      },
      {
        name: '🏆 Tournois',
        channels: [
          { name: 'tournois', topic: 'Tournois internes et inscriptions.' },
          { name: 'classement', topic: 'Résultats et classement.' },
        ],
      },
    ],
  },
  {
    match: /counter-strike|\bcs2\b|\bcsgo\b/,
    name: 'Counter-Strike 2',
    features: [],
    emoji: '🔫',
    roles: [
      { name: '🎯 AWPer', style: 'player' },
      { name: '💥 Entry', style: 'player' },
      { name: '🛡️ Support', style: 'player' },
      { name: '🧠 IGL', style: 'teacher' },
      { name: '🥷 Lurker', style: 'player' },
    ],
    categories: [
      {
        name: '🔫 Counter-Strike 2',
        channels: [
          { name: 'discussion-cs2', topic: 'Patchs, meta et actualité compétitive.' },
          { name: 'strats', topic: 'Stratégies, smokes et line-ups.' },
          { name: 'clips', topic: 'Tes meilleurs rounds et clutchs.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'recherche-equipe', topic: 'Compose une équipe pour le matchmaking.' },
          { name: 'premier', topic: 'Objectifs de rang et recherche de mates.' },
          { name: 'entraînement', topic: 'Aim, utilitaire et serveurs de pratique.' },
        ],
      },
      {
        name: '🏆 Compétition',
        channels: [
          { name: 'tournois', topic: 'Tournois internes et inscriptions.' },
          { name: 'résultats', topic: 'Scores, brackets et classement.' },
        ],
      },
    ],
  },
  {
    match: /call of duty|warzone|\bcod\b/,
    name: 'Call of Duty',
    emoji: '🎖️',
    features: [],
    roles: [
      { name: '💥 Assaut', style: 'player' },
      { name: '🎯 Sniper', style: 'player' },
      { name: '⚡ Rusher', style: 'player' },
      { name: '🛡️ Support tactique', style: 'player' },
      { name: '🧠 Chef d’escouade', style: 'teacher' },
    ],
    categories: [
      {
        name: '🎖️ Call of Duty',
        channels: [
          { name: 'discussion-cod', topic: 'Saisons, armes et équilibrage.' },
          { name: 'loadouts', topic: 'Tes classes et tes réglages d’armes.' },
          { name: 'patch-notes', topic: 'Les mises à jour du jeu.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'recherche-equipe', topic: 'Trouve une escouade pour jouer.' },
          { name: 'warzone', topic: 'Sessions et stratégies Warzone.' },
          { name: 'ranked', topic: 'Objectifs de rang et recherche de mates.' },
        ],
      },
      {
        name: '🎬 Clips',
        channels: [
          { name: 'clips', topic: 'Tes meilleures actions.' },
          { name: 'highlights', topic: 'Les moments forts de la semaine.' },
        ],
      },
    ],
  },
  {
    match: /rainbow six|\br6\b|siege/,
    name: 'Rainbow Six Siege',
    emoji: '🛡️',
    features: [],
    roles: [
      { name: '⚔️ Attaquant', style: 'player' },
      { name: '🛡️ Défenseur', style: 'player' },
      { name: '🏃 Roamer', style: 'player' },
      { name: '⚓ Anchor', style: 'player' },
      { name: '🧠 IGL', style: 'teacher' },
    ],
    categories: [
      {
        name: '🛡️ Rainbow Six',
        channels: [
          { name: 'discussion-r6', topic: 'Saisons, opérateurs et meta.' },
          { name: 'operateurs', topic: 'Guides et astuces par opérateur.' },
          { name: 'patch-notes', topic: 'Les changements de chaque saison.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'recherche-equipe', topic: 'Compose une escouade pour jouer.' },
          { name: 'ranked', topic: 'Objectifs de rang et recherche de mates.' },
          { name: 'scrims', topic: 'Matchs d’entraînement entre équipes.' },
        ],
      },
      {
        name: '🎬 Clips',
        channels: [
          { name: 'clips', topic: 'Tes meilleurs rounds.' },
          { name: 'highlights', topic: 'Les actions de la semaine.' },
        ],
      },
    ],
  },
  {
    match: /overwatch|\bow2\b/,
    name: 'Overwatch 2',
    emoji: '🦾',
    features: [],
    roles: [
      { name: '🛡️ Tank', style: 'player' },
      { name: '💥 DPS', style: 'player' },
      { name: '🩹 Soigneur', style: 'player' },
      { name: '🧠 Coach', style: 'teacher' },
    ],
    categories: [
      {
        name: '🦾 Overwatch 2',
        channels: [
          { name: 'discussion-overwatch', topic: 'Saisons, héros et équilibrage.' },
          { name: 'héros', topic: 'Guides et astuces par héros.' },
          { name: 'patch-notes', topic: 'Les notes de patch et leurs impacts.' },
        ],
      },
      {
        name: '🎮 Sessions',
        channels: [
          { name: 'recherche-equipe', topic: 'Trouve des coéquipiers pour jouer.' },
          { name: 'ranked', topic: 'Objectifs de rang et montées.' },
          { name: 'entraînement', topic: 'Aim, compositions et stratégies.' },
        ],
      },
      {
        name: '🎬 Clips',
        channels: [
          { name: 'clips', topic: 'Tes meilleurs plays.' },
          { name: 'highlights', topic: 'Les moments forts de la communauté.' },
        ],
      },
    ],
  },
  {
    match: /genshin|honkai|zelda|elden ring/,
    name: 'Genshin Impact',
    emoji: '🌏',
    features: [],
    roles: [
      { name: '⚔️ Main DPS', style: 'player' },
      { name: '🌀 Sub DPS', style: 'player' },
      { name: '🩹 Soigneur', style: 'player' },
      { name: '📐 Théoricien', style: 'teacher' },
    ],
    categories: [
      {
        name: '🌏 Genshin Impact',
        channels: [
          { name: 'discussion-genshin', topic: 'Régions, quêtes et nouveautés.' },
          { name: 'personnages', topic: 'Guides et builds par personnage.' },
          { name: 'tirages', topic: 'Tes tirages et tes objectifs de bannière.' },
        ],
      },
      {
        name: '🎯 Progression',
        channels: [
          { name: 'abysses', topic: 'Compositions et conseils pour l’Abîme.' },
          { name: 'farm', topic: 'Routes de farm et matériaux.' },
          { name: 'entraide', topic: 'Aide sur les donjons et les boss.' },
        ],
      },
      {
        name: '🎬 Clips',
        channels: [
          { name: 'clips', topic: 'Tes meilleurs combats.' },
          { name: 'captures', topic: 'Paysages et captures du jeu.' },
        ],
      },
    ],
  },
];

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function plainName(value) {
  return normalize(value)
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function cleanLabel(value, max = 70) {
  return String(value || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[#:\-–—\s]+/, '')
    .replace(/[.;,:\s]+$/, '')
    .trim()
    .slice(0, max);
}

function channelSlug(value) {
  return normalize(value)
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'salon';
}

function hasEmoji(value) {
  return /[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/u.test(String(value || ''));
}

function withEmoji(name, emoji) {
  const label = styleSeparator(cleanLabel(name));
  return hasEmoji(label) ? label : `${emoji}・${label}`.trim();
}

function styleSeparator(value) {
  return String(value || '').replace(/^(\p{Extended_Pictographic}(?:\uFE0F)?)\s+/u, '$1・');
}

const LIST_STOPWORDS = new Set([
  'un', 'une', 'des', 'de', 'du', 'la', 'le', 'les', 'et', 'ou', 'avec', 'pour', 'sans', 'dans', 'sur', 'par',
  'au', 'aux', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos',
  'ce', 'cet', 'cette', 'ces', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'qui', 'que', 'quoi',
  'plus', 'tres', 'trop', 'aussi', 'puis', 'ensuite', 'chaque', 'tout', 'toute', 'tous', 'toutes',
]);

const QUALITY_WORDS = new Set([
  'utile', 'utiles', 'inutile', 'inutiles', 'necessaire', 'necessaires', 'sympa', 'sympas', 'cool', 'cools',
  'bon', 'bons', 'bonne', 'bonnes', 'bien', 'top', 'super', 'genial', 'geniaux', 'beau', 'beaux', 'belle', 'belles',
  'propre', 'propres', 'clair', 'clairs', 'simple', 'simples', 'petit', 'petits', 'petite', 'petites',
  'grand', 'grands', 'grande', 'grandes', 'agreable', 'agreables', 'joli', 'jolis', 'jolie', 'jolies',
  'fun', 'meilleur', 'meilleurs', 'meilleure', 'meilleures', 'original', 'originaux', 'unique', 'uniques',
]);

const STRUCTURAL_WORDS = new Set([
  'salon', 'salons', 'role', 'roles', 'categorie', 'categories', 'commande', 'commandes',
  'flux', 'automatisation', 'automatisations', 'panneau', 'panneaux', 'vocal', 'vocaux',
]);

function isLabelLike(entry) {
  const words = normalize(entry).split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length || words.length > 3) return false;
  if (words.every((word) => LIST_STOPWORDS.has(word) || QUALITY_WORDS.has(word))) return false;
  return !words.some((word) => STRUCTURAL_WORDS.has(word));
}

function prepareExtractionText(value) {
  return String(value || '')
    .replace(/\(\s*(?:grades?|r[ôo]les?|salons?|cat[ée]gories?|commandes?|vocaux?)\s*\)/gi, ' ')
    .replace(/[()]/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractList(prompt, pattern, { stripArticles = false } = {}) {
  const match = prepareExtractionText(prompt).match(pattern);
  if (!match?.[1]) return [];
  return match[1]
    .split(/\s*(?:,|;|\/|\+|\bet\b|\n)\s*/i)
    .map((entry) => {
      const colon = entry.indexOf(':');
      return cleanLabel(colon >= 0 ? entry.slice(colon + 1) : entry, 34);
    })
    .map((entry) =>
      stripArticles
        ? entry.replace(/^(?:(?:et|puis|avec|pour|sur|dans|de|du|des|la|le|les|un|une)\s+|d['\u2019]|l['\u2019])+/i, '')
        : entry,
    )
    .filter(
      (entry) =>
        entry.length >= 2 &&
        isLabelLike(entry) &&
        (stripArticles || !/^(?:de|du|la|le|les|des?|un|une|avec|pour|sur|dans|mon|ma|mes|ton|ta|tes)\s+/i.test(entry)),
    );
}

// « serveur » et « communauté » sont trop génériques : ils ne doivent pas
// voler le thème à un mot précis comme « gaming » ou « anime ».
const GENERIC_THEME_WORDS = new Set(['serveur', 'serveurs', 'communaute', 'community', 'discord', 'salon', 'salons']);

// Un mot-clé doit être un mot entier : « ia » ne doit pas matcher « ambiance ».
function keywordIndex(text, keyword) {
  const normalized = normalize(keyword);
  if (!normalized) return -1;
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'u').exec(text);
  if (!match) return -1;
  return match.index + match[1].length;
}

// Les consignes de comptage injectées par le chat (« avec 19 commandes ») ne
// doivent pas peser sur le choix du thème : « commandes » n'est pas Business.
const COUNT_FRAGMENT = /\b(?:avec|sans)\s+\d*\s*(?:commandes?|salons?|vocaux?|voix|roles?|grades?|categories?)\b/g;

function stripCountFragments(text) {
  return text.replace(COUNT_FRAGMENT, ' ').replace(/\s{2,}/g, ' ').trim();
}

function pickTheme(prompt) {
  const text = stripCountFragments(normalize(prompt));
  let best = THEMES[THEMES.length - 1];
  let bestScore = 0;
  let bestPosition = Infinity;
  for (const theme of THEMES) {
    let score = 0;
    let position = Infinity;
    const seen = new Set();
    for (const keyword of theme.keywords) {
      const normalized = normalize(keyword);
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      const at = keywordIndex(text, normalized);
      if (at < 0) continue;
      position = Math.min(position, at);
      if (keyword.includes(' ')) score += 3;
      else if (GENERIC_THEME_WORDS.has(normalized)) score += 1;
      else score += 3;
    }
    // À score égal, le thème nommé le plus tôt l'emporte : la dernière
    // consigne du chat (« thème anime ») passe donc devant le prompt initial.
    if (score > bestScore || (score === bestScore && score > 0 && position < bestPosition)) {
      best = theme;
      bestScore = score;
      bestPosition = position;
    }
  }
  return best;
}

function roleStyleFor(name, fallback = 'member') {
  const key = plainName(name);
  if (/fondateur|owner|proprietaire|directeur|chef/.test(key)) return 'owner';
  if (/admin|administrateur|gerant|manager/.test(key)) return 'admin';
  if (/modo|moderateur|staff|surveillant|responsable|gestion/.test(key)) return 'mod';
  if (/prof|professeur|teacher|formateur|mentor|mj|maitre/.test(key)) return 'teacher';
  if (/bot|robot/.test(key)) return 'bot';
  if (/artiste|createur|designer|graphiste|cosplay/.test(key)) return 'artist';
  if (/etudiant|eleve|apprenti/.test(key)) return 'student';
  if (/client|acheteur/.test(key)) return 'client';
  if (/partenaire|partner/.test(key)) return 'partner';
  if (/joueur|player|gamer|builder|pvp/.test(key)) return 'player';
  if (/developpeur|dev|codeur|programmeur/.test(key)) return 'dev';
  if (/otaku|manga|anime/.test(key)) return 'otaku';
  if (/melomane|musique|dj/.test(key)) return 'music';
  return fallback;
}

// « coachs » → « coach » : un nom de rôle se lit au singulier.
function singularRoleName(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const last = words[words.length - 1];
  if (/^[\p{L}]{4,}s$/u.test(last) && !/(?:ss|us|is|as|os)$/i.test(last)) {
    words[words.length - 1] = last.slice(0, -1);
  }
  return words.join(' ');
}

function makeRole(name, styleKey) {
  const style = ROLE_STYLES[styleKey] || ROLE_STYLES.member;
  return {
    name: withEmoji(name, style.emoji),
    color: style.color,
    permissions: [...style.permissions],
    hoist: style.hoist,
    mentionable: ['member', 'player', 'student', 'client', 'guest', 'notifications', 'events'].includes(styleKey),
  };
}

function dedupeBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function detectGame(prompt) {
  const text = normalize(prompt);
  return GAME_PRESETS.find((game) => game.match.test(text)) || null;
}

function detectScale(prompt) {
  const text = normalize(prompt);
  const miniHits = (text.match(/\b(?:petit|petite|mini|minimal|minimale|simple|leger|legere|basique|debutant|debutante|intime)\b/g) || []).length;
  const fullHits = (text.match(/\b(?:grand|grande|complet|complete|enorme|gros|grosse|professionnel|professionnelle|pro|avance|avancee|maximal|maximale|ambitieux|ambitieuse)\b/g) || []).length;
  if (fullHits > miniHits) return 'full';
  if (miniHits > fullHits) return 'mini';
  return 'standard';
}

const PLAN_STOP_WORDS = new Set([
  'dont', 'avec', 'et', 'de', 'des', 'du', 'pour', 'sur', 'dans', 'un', 'une', 'le', 'la', 'les',
  'serveur', 'serveurs', 'complet', 'complete', 'petit', 'petite', 'grand', 'grande', 'moyen',
  'environ', 'maximum', 'minimum', 'plus', 'moins', 'beaucoup', 'tres', 'aussi',
]);

function isJunkPlanName(name) {
  const words = String(name || '').toLowerCase().split(/[\s\-_]+/).filter(Boolean);
  if (!words.length) return true;
  if (/^\d+$/.test(words[0])) return true;
  return words.every((word) => PLAN_STOP_WORDS.has(word) || /^\d+$/.test(word));
}

// Uniquement des rôles qui correspondent à une vraie fonction : jamais
// « Annonces » ou « Événements », qui sont des salons, pas des rôles.
const EXTRA_ROLE_NAMES = [
  'Invité', 'Partenaire', 'Créateur', 'Vétéran', 'Nouveau', 'Aidant',
  'Supporter', 'Artiste', 'Gamer', 'Booster', 'Testeur', 'Traducteur',
  'Responsable événements', 'Responsable partenariats', 'Modérateur junior', 'Curieux',
];

// Rôles de complément utiles quand on demande « plus de rôles » : ils ont un
// vrai rôle sur le serveur, contrairement à des rôles fourre-tout.
const THEME_PAD_ROLES = {
  sport: ['Arbitre', 'Capitaine', 'Remplaçant', 'Kiné', 'Buteur'],
  gaming: ['Coach e-sport', 'Caster', 'Créateur de contenu', 'Testeur', 'Recrue'],
  study: ['Délégué', 'Tuteur', 'Bibliothécaire', 'Ancien'],
  business: ['Commercial', 'Livreur', 'Support client', 'Partenaire'],
  creative: ['Client commande', 'Mécène', 'Critique', 'Modèle'],
  music: ['Ingé son', 'Beatmaker', 'Choriste', 'Fan'],
  anime: ['Subber', 'Traducteur', 'Cosplayer', 'Collectionneur'],
  dev: ['Reviewer', 'Mainteneur', 'Testeur QA', 'Contributeur'],
  military: ['Instructeur', 'Recrue', 'Vétéran', 'Médecin'],
  chill: ['Habitué', 'Animateur', 'Nouveau'],
  community: ['Animateur', 'Bénévole', 'Partenaire', 'Membre actif'],
  roleplay: ['Conteur', 'Chroniqueur', 'Cartographe', 'Spectateur'],
};

const EXTRA_CHANNEL_TOPICS = {
  discussions: 'Les discussions du quotidien entre membres.',
  entraide: 'Un coup de main quand quelqu’un bloque.',
  coulisses: 'Les échanges réservés à l’équipe du serveur.',
  projets: 'Présente tes projets et leur avancement.',
  idées: 'Propose tes idées pour améliorer le serveur.',
  partage: 'Partage tes trouvailles, liens et contenus.',
  défis: 'Les défis du moment et les participations.',
  créations: 'Montre ce que tu as créé.',
  ressources: 'Les liens, outils et documents utiles.',
  suggestions: 'Tes suggestions pour faire évoluer le serveur.',
  memes: 'Les memes et l’humour de la communauté.',
  musique: 'Ce que tu écoutes en ce moment.',
  cinéma: 'Films et séries : avis et recommandations.',
  lecture: 'Livres, mangas et lectures du moment.',
  cuisine: 'Recettes, astuces et bonnes adresses.',
  voyages: 'Voyages, sorties et bons plans.',
  sport: 'Actus sportives et résultats.',
  technologie: 'Nouveautés tech et outils à tester.',
  rétro: 'Souvenirs, vieux jeux et culture rétro.',
  café: 'Discussions détendues autour d’un café.',
  photo: 'Tes photos et conseils de prise de vue.',
  sorties: 'Organise des sorties entre membres.',
  'bons-plans': 'Les bons plans et réductions à partager.',
  quiz: 'Les quiz et leurs réponses.',
  blagues: 'Les blagues et devinettes du serveur.',
  art: 'Dessins, illustrations et créations visuelles.',
  jeux: 'Organise des parties avec les autres membres.',
  vlogs: 'Tes vidéos et coulisses.',
  podcasts: 'Podcasts à écouter et à recommander.',
  'bien-être': 'Astuces et soutien pour se sentir bien.',
  motivation: 'Objectifs, progrès et encouragements.',
  collabs: 'Propose une collaboration.',
  anniversaires: 'Les anniversaires de la communauté.',
  découvertes: 'Ce que tu as découvert récemment.',
};

const VOICE_CHANNEL_NAMES = [
  'Salon vocal', 'Discussion vocale', 'Session de jeu', 'Chill vocal', 'Réunion',
  'Entraînement', 'Table ronde', 'Musique', 'Coaching', 'Événement',
];

const EXTRA_CHANNEL_NAMES = [
  'discussions', 'entraide', 'coulisses', 'projets', 'idées', 'partage', 'défis', 'créations',
  'ressources', 'suggestions', 'memes', 'musique', 'cinéma', 'lecture', 'cuisine', 'voyages',
  'sport', 'technologie', 'rétro', 'café', 'photo', 'sorties', 'bons-plans', 'quiz',
  'blagues', 'art', 'jeux', 'vlogs', 'podcasts', 'bien-être', 'motivation', 'collabs',
  'anniversaires', 'découvertes', 'animaux', 'jardinage', 'bricolage', 'mode', 'voitures',
  'science', 'histoire', 'langues', 'astronomie', 'gaming-retro', 'citations', 'devoirs',
  'entraide-code', 'astuces-maison', 'playlists', 'debats', 'defis-photo', 'challenges',
];

// Salons de complément : quand la demande dépasse le plan de base, on ajoute
// des salons utiles au thème plutôt que des « discussions-2 » génériques.
const THEME_FILLER = {
  roleplay: [
    { name: 'quêtes', topic: 'Les quêtes en cours et les prochaines aventures.' },
    { name: 'rumeurs', topic: 'Les rumeurs qui circulent dans l’univers.' },
    { name: 'fiches-pnj', topic: 'Les personnages secondaires et leurs histoires.' },
    { name: 'lore-étendu', topic: 'Les détails de l’univers et son histoire.' },
    { name: 'objets-magiques', topic: 'Les objets, reliques et artefacts à découvrir.' },
    { name: 'carte-du-monde', topic: 'Les lieux, régions et cartes de l’univers.' },
  ],
  study: [
    { name: 'annales', topic: 'Les sujets d’examens des années précédentes.' },
    { name: 'méthodes', topic: 'Des méthodes de travail qui marchent vraiment.' },
    { name: 'exposés', topic: 'Prépare et partage tes exposés.' },
    { name: 'orientation', topic: 'Questions sur les études et les métiers.' },
    { name: 'quiz-révisions', topic: 'Des quiz rapides pour réviser.' },
    { name: 'bibliographie', topic: 'Les livres et ressources à consulter.' },
  ],
  business: [
    { name: 'nouveautés', topic: 'Les nouveaux produits et services.' },
    { name: 'suivi-commandes', topic: 'Où en est ma commande ?' },
    { name: 'promotions', topic: 'Les offres et promotions du moment.' },
    { name: 'témoignages', topic: 'Les retours de clients satisfaits.' },
    { name: 'catalogue', topic: 'Le catalogue complet des offres.' },
    { name: 'facturation', topic: 'Factures, paiements et justificatifs.' },
  ],
  creative: [
    { name: 'portfolio', topic: 'Ton portfolio et tes meilleures pièces.' },
    { name: 'commandes-art', topic: 'Passe et suis une commande de création.' },
    { name: 'croquis', topic: 'Les croquis et travaux en cours.' },
    { name: 'concours-art', topic: 'Les concours et votes de créations.' },
    { name: 'matériel', topic: 'Matériel, logiciels et réglages utiles.' },
    { name: 'palette', topic: 'Les palettes de couleurs et styles partagés.' },
  ],
  music: [
    { name: 'sorties', topic: 'Les nouvelles sorties musicales.' },
    { name: 'collabs-musicales', topic: 'Trouve un partenaire pour créer.' },
    { name: 'matos', topic: 'Instruments, matériel et home studio.' },
    { name: 'cours-de-musique', topic: 'Apprends et partage des conseils.' },
    { name: 'karaoké', topic: 'Chante et partage tes reprises.' },
    { name: 'concerts', topic: 'Les concerts et dates à venir.' },
  ],
  sport: [
    { name: 'tactique', topic: 'Les schémas de jeu et les idées tactiques.' },
    { name: 'transferts', topic: 'Les arrivées, départs et rumeurs de transfert.' },
    { name: 'blessures', topic: 'Les blessures et les retours à l’entraînement.' },
    { name: 'statistiques-joueurs', topic: 'Les stats et performances de l’équipe.' },
    { name: 'débriefs', topic: 'Les débriefs d’après-match.' },
    { name: 'pronostics', topic: 'Les pronostics et les paris amicaux.' },
  ],
  anime: [
    { name: 'saisons', topic: 'Les saisons et épisodes en cours.' },
    { name: 'recommandations', topic: 'Les animés et mangas à découvrir.' },
    { name: 'fanarts', topic: 'Les fanarts et créations de la communauté.' },
    { name: 'conventions', topic: 'Les conventions et rencontres IRL.' },
    { name: 'goodies', topic: 'Figurines, goodies et collections.' },
    { name: 'classements', topic: 'Les tops et classements de la communauté.' },
  ],
  dev: [
    { name: 'snippets', topic: 'Des bouts de code prêts à réutiliser.' },
    { name: 'pull-requests', topic: 'Les contributions et relectures de code.' },
    { name: 'tutoriels', topic: 'Des tutoriels pas à pas.' },
    { name: 'outils', topic: 'Les outils et extensions à connaître.' },
    { name: 'architecture', topic: 'Les choix techniques et l’architecture des projets.' },
    { name: 'open-source', topic: 'Les projets open source à soutenir.' },
  ],
  gaming: [
    { name: 'speedrun', topic: 'Les runs, records et tentatives de la communauté.' },
    { name: 'streams', topic: 'Qui streame quoi et quand.' },
    { name: 'lfg', topic: 'Trouve une équipe en quelques secondes.' },
    { name: 'patch-notes', topic: 'Les mises à jour et équilibrages des jeux.' },
    { name: 'configs', topic: 'Réglages, sensibilité et optimisation.' },
    { name: 'challenges', topic: 'Les défis et parties à contraintes.' },
  ],
  military: [
    { name: 'entraînements', topic: 'Les entraînements et exercices de l’unité.' },
    { name: 'recrutement', topic: 'Les candidatures et le recrutement.' },
    { name: 'matériel', topic: 'Équipement, matériel et procédures.' },
    { name: 'opérations', topic: 'Le suivi des opérations en cours.' },
    { name: 'débriefs', topic: 'Les retours d’opération et débriefs.' },
  ],
  chill: [
    { name: 'films-et-séries', topic: 'Films et séries : avis et recommandations.' },
    { name: 'lectures', topic: 'Livres et lectures du moment.' },
    { name: 'photos', topic: 'Tes photos et celles de la communauté.' },
    { name: 'cuisine', topic: 'Recettes et bonnes adresses.' },
    { name: 'sorties', topic: 'Les sorties et activités à partager.' },
    { name: 'bonnes-nouvelles', topic: 'Les petites victoires et bonnes nouvelles.' },
  ],
  community: [
    { name: 'rencontres', topic: 'Présente-toi et rencontre les autres membres.' },
    { name: 'événements', topic: 'Les événements de la communauté.' },
    { name: 'projets', topic: 'Les projets portés par les membres.' },
    { name: 'débats', topic: 'Les débats et discussions sérieuses.' },
    { name: 'anniversaires', topic: 'Les anniversaires de la communauté.' },
    { name: 'mèmes', topic: 'Les mèmes et l’humour du serveur.' },
  ],
};

function detectRequestedCounts(prompt) {
  const text = normalize(prompt);
  const grab = (pattern) => {
    const match = text.match(pattern);
    return match ? Number(match[1]) || 0 : 0;
  };
  return {
    roles: Math.min(40, grab(/(\d{1,3})\s*(?:roles?|grades?)\b/)),
    channels: Math.min(200, grab(/(\d{1,3})\s*(?:salons?|channels?|canaux)\b/)),
    voice: Math.min(40, grab(/(\d{1,3})\s*(?:vocaux?|vocales?|voice)\b/)),
    categories: Math.min(20, grab(/(\d{1,3})\s*(?:categories?)\b/)),
    commands: Math.min(40, grab(/(\d{1,3})\s*(?:commandes?)\b/)),
  };
}

const ESSENTIAL_ROLE_KEYS = new Set(['admin', 'mod', 'support', 'bot', 'member', 'owner']);

function trimRoles(roles, target) {
  if (!target || roles.length <= target) return roles;
  const out = [...roles];
  for (let guard = 0; out.length > target && guard < 80; guard += 1) {
    let index = -1;
    for (let position = out.length - 1; position >= 0; position -= 1) {
      const key = roleKey(out[position].name);
      if (key && ESSENTIAL_ROLE_KEYS.has(key)) continue;
      index = position;
      break;
    }
    if (index < 0) break;
    out.splice(index, 1);
  }
  return out;
}

function padRoles(roles, target, theme) {
  if (!target || roles.length >= target) return roles;
  const padded = [...roles];
  const seen = new Set(padded.map((role) => normalizePlanName(role.name)));
  const pool = [
    ...(THEME_PAD_ROLES[theme?.key] || []),
    ...(theme.extraRoles || []).map((role) => role.name),
    ...EXTRA_ROLE_NAMES,
  ];
  for (const name of pool) {
    if (padded.length >= target) break;
    const key = normalizePlanName(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    padded.push(makeRole(name, roleStyleFor(name)));
  }
  // Deux rôles ne doivent pas porter le même emoji : on en donne un libre
  // aux rôles ajoutés pour compléter.
  const used = new Set();
  let cursor = 0;
  return padded.map((role) => {
    const emoji = leadingNameEmoji(role.name);
    if (emoji && !used.has(emoji)) {
      used.add(emoji);
      return role;
    }
    while (cursor < ROLE_EMOJI_POOL.length && used.has(ROLE_EMOJI_POOL[cursor])) cursor += 1;
    const next = ROLE_EMOJI_POOL[cursor];
    if (!next) return role;
    used.add(next);
    cursor += 1;
    return { ...role, name: `${next} ${stripNameEmoji(role.name)}` };
  });
}

function topUpChannels(categories, counts, limits, styles, wantsVoice = true, theme = null) {
  const target = Math.min(counts.channels || 0, limits.channels);
  const voiceTarget = wantsVoice ? Math.min(counts.voice || 0, limits.channels) : 0;
  const out = categories.map((category) => ({ ...category, channels: [...(category.channels || [])] }));
  const total = () => out.reduce((sum, category) => sum + (category.channels || []).length, 0);
  const voiceTotal = () => out.reduce(
    (sum, category) => sum + (category.channels || []).filter((channel) => channel.type === 'voice').length,
    0,
  );
  const names = new Set(out.flatMap((category) => (category.channels || []).map((channel) => normalizePlanName(channel.name))));
  const bucket = () => {
    let extras = out.find((category) => category.key === 'extras');
    if (!extras) {
      extras = {
        key: 'extras',
        name: styles ? styleCategoryName('✨ Vie du serveur', styles.categories, styles.custom, styles.recipes?.categories) : '✨ Vie du serveur',
        priority: 60,
        channels: [],
        custom: true,
      };
      out.push(extras);
    }
    return extras;
  };
  const styled = (base, type) => {
    let name = styles ? styleChannelName(base, styles.channels, '✨', styles.custom, styles.recipes?.channels, type) : base;
    let suffix = 2;
    while (names.has(normalizePlanName(name))) {
      name = `${base}-${suffix}`;
      if (styles) name = styleChannelName(name, styles.channels, '✨', styles.custom, styles.recipes?.channels, type);
      suffix += 1;
    }
    names.add(normalizePlanName(name));
    return name;
  };
  const themeCategory = () => out.find((category) => category.key === 'theme');
  const pool = [
    ...(THEME_FILLER[theme?.key] || []).map((entry) => ({ ...entry, themed: true })),
    ...EXTRA_CHANNEL_NAMES.map((base) => ({ name: base, topic: EXTRA_CHANNEL_TOPICS[base], themed: false })),
  ];
  let cursor = 0;
  let stall = 0;
  // Un tour complet sans pouvoir ajouter de nom = on s'arrête, au lieu de
  // tourner en boucle sur des suffixes « -2, -3 » sans intérêt.
  // Les vocaux demandés occupent une place dans le total : on ne remplit pas
  // tous les salons texte avant de les ajouter, sinon on les supprime ensuite.
  const voiceRoom = () => Math.max(0, voiceTarget - voiceTotal());
  for (let guard = 0; target && total() < target - voiceRoom() && guard < 600 && stall < pool.length * 2; guard += 1) {
    const entry = pool[cursor % pool.length];
    const lap = Math.floor(cursor / pool.length);
    // Au-delà de deux tours, les noms se répètent : mieux vaut un plan plus
    // court qu'une série de « memes-4 » sans intérêt.
    if (lap > 1) break;
    const emoji = CHANNEL_EMOJI_POOL[cursor % CHANNEL_EMOJI_POOL.length];
    cursor += 1;
    const label = lap ? `${entry.name}-${lap + 1}` : entry.name;
    const name = styles
      ? styleChannelName(`${emoji} ${label}`, styles.channels, '✨', styles.custom, styles.recipes?.channels, 'text')
      : label;
    const key = normalizePlanName(name);
    if (!key || names.has(key)) {
      stall += 1;
      continue;
    }
    stall = 0;
    names.add(key);
    const destination = entry.themed && themeCategory() ? themeCategory() : bucket();
    destination.channels.push({
      name,
      type: 'text',
      topic: entry.topic || 'Espace pour échanger avec les autres membres.',
      custom: true,
    });
  }
  // Les vocaux comptent dans le total demandé : on libère un salon texte
  // facultatif avant d'en ajouter un de plus.
  const freeTextSlot = () => {
    for (let index = out.length - 1; index >= 0; index -= 1) {
      const category = out[index];
      for (let position = category.channels.length - 1; position >= 0; position -= 1) {
        const channel = category.channels[position];
        if (channel.type !== 'text') continue;
        if (CORE_CHANNEL_KEYS.has(plainName(channel.name).replace(/\s+/g, '-'))) continue;
        category.channels.splice(position, 1);
        return true;
      }
    }
    return false;
  };
  for (let index = 0; voiceTarget && voiceTotal() < voiceTarget && index < 60; index += 1) {
    if (target && total() >= target && !freeTextSlot()) break;
    const position = voiceTotal();
    const label = VOICE_CHANNEL_NAMES[position % VOICE_CHANNEL_NAMES.length];
    const lap = Math.floor(position / VOICE_CHANNEL_NAMES.length);
    bucket().channels.push({ name: styled(`🔊 ${lap ? `${label} ${lap + 1}` : label}`, 'voice'), type: 'voice', custom: true });
  }
  return out;
}

function shapeChannels(categories, requested, limits, styles, wantsVoice, theme = null) {
  const padded = topUpChannels(categories, requested, limits, styles, wantsVoice, theme);
  const trimmed = trimToRequest(padded, requested, wantsVoice);
  return topUpChannels(trimmed, requested, limits, styles, wantsVoice, theme);
}

const CORE_CHANNEL_KEYS = new Set(['annonces', 'regles', 'general', 'bienvenue', 'verification', 'support', 'logs', 'signalements', 'presentations']);

// Le plan ne doit ni dépasser le nombre de salons demandé, ni garder plus de
// vocaux que demandé : on retire d'abord les salons ajoutés, puis les salons
// facultatifs, en gardant toujours les salons indispensables.
function trimToRequest(categories, counts, wantsVoice = true) {
  const out = categories.map((category) => ({ ...category, channels: [...(category.channels || [])] }));
  const total = () => out.reduce((sum, category) => sum + category.channels.length, 0);
  const voiceTotal = () => out.reduce(
    (sum, category) => sum + category.channels.filter((channel) => channel.type === 'voice').length,
    0,
  );
  const removeLast = (predicate) => {
    for (let index = out.length - 1; index >= 0; index -= 1) {
      const category = out[index];
      for (let position = category.channels.length - 1; position >= 0; position -= 1) {
        const channel = category.channels[position];
        if (!predicate(channel, category)) continue;
        category.channels.splice(position, 1);
        return true;
      }
    }
    return false;
  };
  const isCore = (channel) => CORE_CHANNEL_KEYS.has(plainName(channel.name).replace(/\s+/g, '-'));

  const voiceTarget = wantsVoice ? Math.min(counts.voice || 0, 40) : 0;
  for (let guard = 0; wantsVoice && voiceTarget && voiceTotal() > voiceTarget && guard < 60; guard += 1) {
    if (!removeLast((channel, category) => channel.type === 'voice' && category.key === 'extras')) {
      if (!removeLast((channel) => channel.type === 'voice' && !isCore(channel))) break;
    }
  }
  const channelTarget = Math.min(counts.channels || 0, MAX_CHANNELS);
  for (let guard = 0; channelTarget && total() > channelTarget && guard < 200; guard += 1) {
    const removed = removeLast((channel, category) => category.key === 'extras')
      || removeLast((channel, category) => ['progression', 'events', 'resources'].includes(category.key) && !isCore(channel))
      || removeLast((channel, category) => channel.type === 'voice' && category.key === 'extras')
      || removeLast((channel, category) => channel.type === 'voice' && category.key !== 'voice' && voiceTarget > 0 && voiceTotal() > voiceTarget)
      || removeLast((channel) => !isCore(channel));
    if (!removed) break;
  }
  return out.filter((category) => category.channels.length);
}

function normalizeExistingItems(existing) {
  const roleKeys = new Set();
  const channelKeys = new Set();
  for (const role of existing?.roles || []) {
    const key = normalizePlanName(typeof role === 'string' ? role : role?.name);
    if (key) roleKeys.add(key);
  }
  for (const channel of existing?.channels || []) {
    const key = normalizePlanName(typeof channel === 'string' ? channel : channel?.name);
    if (key) channelKeys.add(key);
  }
  return { roleKeys, channelKeys, roles: roleKeys.size, channels: channelKeys.size };
}

function detectExclusions(prompt) {
  const text = normalize(prompt);
  const exclusions = [];
  if (/\b(?:sans|pas de|aucun|aucune)\s+(?:salons?\s+)?(?:vocaux?|vocal|voix|voice)\b/.test(text)) {
    exclusions.push({ key: 'voice', label: 'Salons vocaux' });
  }
  if (/\b(?:sans|pas de|aucun|aucune)\s+(?:salons?\s+)?(?:texte|textuel|textuels|ecrit|ecrits)\b/.test(text)) {
    exclusions.push({ key: 'text', label: 'Salons texte' });
  }
  if (/\b(?:sans|pas de|aucune?)\s+(?:commandes?|slash\s*commandes?)\b/.test(text)) {
    exclusions.push({ key: 'commands', label: 'Commandes' });
  }
  if (/\b(?:sans|pas de|aucune?)\s+(?:roles?|grades?)\b/.test(text)) {
    exclusions.push({ key: 'roles', label: 'Rôles' });
  }
  if (/\b(?:sans|pas de|aucune?)\s+(?:permissions?)\b/.test(text)) {
    exclusions.push({ key: 'permissions', label: 'Permissions' });
  }
  if (/\b(?:sans|pas de|aucune?)\s+(?:panneaux?|boutons?)\b/.test(text)) {
    exclusions.push({ key: 'panels', label: 'Panneaux' });
  }
  if (/\b(?:sans|pas de|aucune?)\s+(?:automatisations?|automod)\b/.test(text)) {
    exclusions.push({ key: 'automations', label: 'Automatisations' });
  }
  if (/\b(?:sans|pas de|aucune?)\s+(?:flux|bienvenue automatique)\b/.test(text)) {
    exclusions.push({ key: 'flows', label: 'Flux' });
  }
  return exclusions;
}

function limitPlanCategories(categories, intent) {
  const limits = SCALE_LIMITS[intent.scale] || SCALE_LIMITS.standard;
  const excluded = new Set(intent.exclusions.map((entry) => entry.key));
  let channelBudget = limits.channels;
  const categoryCap = intent.requested?.categories
    ? Math.min(limits.categories, Math.max(2, intent.requested.categories))
    : limits.categories;
  const selected = [];
  const ordered = [...categories].sort((left, right) => (left.priority || 99) - (right.priority || 99));
  for (const category of ordered) {
    const key = plainName(category.name);
    const isVoiceCategory = key.includes('vocal') || key.includes('vocaux') || key.includes('voix') || key.includes('voice');
    const keepForVoice = intent.wantsVoice && isVoiceCategory;
    if ((category.priority || 99) > limits.maxPriority && !category.custom && !category.game && !keepForVoice) continue;
    let channels = (category.channels || []).filter(
      (channel) => !(excluded.has('voice') && channel.type === 'voice') && !(excluded.has('text') && channel.type !== 'voice'),
    );
    channels = channels.slice(0, channelBudget);
    channelBudget -= channels.length;
    if (!channels.length && !category.custom) continue;
    selected.push({ ...category, channels });
    if (selected.length >= categoryCap) break;
  }
  return selected;
}

function limitPlanPanels(panels, limit) {
  return [...panels]
    .sort((left, right) => (PANEL_PRIORITY[left.key] || 99) - (PANEL_PRIORITY[right.key] || 99))
    .slice(0, limit);
}

export function recomputePlanStats(plan) {
  const categories = plan.categories || [];
  const channels = categories.flatMap((category) => category.channels || []);
  plan.stats = {
    roles: (plan.roles || []).length,
    categories: categories.length,
    channels: channels.length,
    textChannels: channels.filter((channel) => channel.type !== 'voice').length,
    voiceChannels: channels.filter((channel) => channel.type === 'voice').length,
    commands: (plan.commands || []).length,
    flows: (plan.flows || []).length,
    automations: (plan.automations || []).length,
    panels: (plan.panels || []).length,
    live: (plan.live || []).length,
    buttons: (plan.panels || []).reduce((total, panel) => total + (panel.buttons || []).length, 0),
    reusedRoles: (plan.roles || []).filter((role) => role.reused).length,
    reusedChannels: channels.filter((channel) => channel.reused).length,
    requestedRoles: plan.requested?.roles || 0,
    requestedChannels: plan.requested?.channels || 0,
    requestedVoice: plan.requested?.voice || 0,
  };
  return plan;
}

// Le plan IA peut proposer 50 salons quand on en demande 25 : on réaligne
// toujours le résultat fusionné sur les compteurs réellement demandés.
export function enforcePlanCounts(plan, prompt, { theme = null } = {}) {
  if (!plan || typeof plan !== 'object') return plan;
  const text = normalize(prompt);
  const requested = detectRequestedCounts(text);
  if (!requested.roles && !requested.channels && !requested.voice && !requested.categories && !requested.commands) {
    return plan;
  }
  const exclusions = detectExclusions(text);
  const wantsVoice = !exclusions.some((entry) => entry.key === 'voice')
    && /\b(?:vocal|vocaux|voix|voice)\b/.test(text);
  const limits = SCALE_LIMITS[detectScale(text)] || SCALE_LIMITS.standard;
  let categories = Array.isArray(plan.categories) ? plan.categories : [];
  if (requested.categories && categories.length > requested.categories) {
    categories = categories.slice(0, Math.max(2, requested.categories));
  }
  plan.categories = shapeChannels(categories, requested, limits, plan.styles || null, wantsVoice);
  const themeEntry = theme || plan.theme || THEMES[THEMES.length - 1];
  const roles = padRoles(Array.isArray(plan.roles) ? plan.roles : [], requested.roles, themeEntry);
  plan.roles = trimRoles(roles, requested.roles);
  if (requested.commands) {
    plan.commands = (plan.commands || []).slice(0, requested.commands);
  }
  return recomputePlanStats(plan);
}

function buildBuilderAnnouncement(plan) {
  const stats = plan.stats || {};
  const existing = plan.existing || {};
  const theme = plan.theme || {};
  const botName = plan.botName || 'KyllBot';
  const guildName = plan.guildName || 'ton serveur';
  const alreadyThere = existing.channels || existing.roles
    ? `J’ai d’abord regardé ce qu’il y avait déjà : ${existing.channels || 0} salon(s) et ${existing.roles || 0} rôle(s). Je les garde tels quels et je complète sans rien dupliquer.`
    : 'Le serveur était presque vide, donc je pars d’une base propre et complète.';
  return [
    `👋 Salut tout le monde ! Ici **${botName}**, l’assistant qui vient de préparer **${guildName}**.`,
    '',
    alreadyThere,
    '',
    `Au programme : ${stats.roles || 0} rôles, ${stats.categories || 0} catégories, ${stats.channels || 0} salons (${stats.textChannels || 0} en texte et ${stats.voiceChannels || 0} ${stats.voiceChannels > 1 ? 'vocaux' : 'vocal'}), ${stats.commands || 0} commandes, ${stats.flows || 0} flux et ${stats.automations || 0} automatisations.`,
    `Thème : ${theme.emoji || '✨'} ${theme.label || 'Communauté'} — ${theme.tagline || 'une base prête à vivre.'}`,
    '',
    'Dis-moi ce que tu veux changer (plus de salons, moins de vocaux, plus de rôles…) et je reconstruis aussitôt.',
  ].join('\n');
}

function buildBuilderQuestions(plan) {
  const stats = plan.stats || {};
  const questions = [];
  if ((stats.channels || 0) < 30) {
    questions.push({ label: 'Plus de salons', add: 'serveur complet avec 30 salons' });
  } else {
    questions.push({ label: 'Version compacte', add: 'petit serveur' });
  }
  if ((stats.voiceChannels || 0) < 4) {
    questions.push({ label: 'Ajouter des vocaux', add: 'avec 5 salons vocaux' });
  } else {
    questions.push({ label: 'Moins de vocaux', add: 'sans salons vocaux' });
  }
  if ((stats.roles || 0) < 12) questions.push({ label: 'Plus de rôles', add: 'avec 14 rôles' });
  if ((stats.commands || 0) < 16) questions.push({ label: 'Plus de commandes', add: 'serveur complet' });
  return questions.slice(0, 3);
}

function buildPlanQuality(plan, options = {}) {
  const categories = plan.categories || [];
  const channels = categories.flatMap((category) => category.channels || []);
  const categoryNames = categories.map((category) => plainName(category.name));
  const channelNames = channels.map((channel) => plainName(channel.name));
  const roleNames = (plan.roles || []).map((role) => plainName(role.name));
  const panels = plan.panels || [];
  const automations = plan.automations || [];
  const commands = plan.commands || [];
  const flows = plan.flows || [];
  const hasChannel = (...needles) => channelNames.some((name) => needles.some((needle) => name.includes(needle)));
  const hasCategory = (...needles) => categoryNames.some((name) => needles.some((needle) => name.includes(needle)));
  const hasRole = (...needles) => roleNames.some((name) => needles.some((needle) => name.includes(needle)));
  const categoriesOff = options.categories === false;
  const channelsOff = categoriesOff || options.channels === false;
  const textExcluded = (plan.intent?.exclusions || []).some((entry) => entry.key === 'text');
  const textUnavailable = channelsOff || options.textChannels === false || textExcluded;
  const rolesOff = options.roles === false;
  const checks = [];
  const add = (label, ok, detail, off = false) => {
    checks.push({ label, status: off ? 'off' : ok ? 'ok' : 'warn', detail });
  };

  add(
    'Accueil & règles',
    hasChannel('annonce', 'regle', 'bienvenue'),
    textUnavailable ? 'Les salons texte sont désactivés dans les options.' : hasChannel('annonce', 'regle', 'bienvenue') ? 'Les nouveaux membres ont un parcours clair.' : 'Ajoute #annonces, #règles et #bienvenue pour accueillir les membres.',
    textUnavailable,
  );
  add(
    'Salon principal',
    hasChannel('general', 'discussion'),
    textUnavailable ? 'Les salons texte sont désactivés dans les options.' : hasChannel('general', 'discussion') ? 'Un salon central est prêt pour la communauté.' : 'Ajoute un salon #général ou #discussion.',
    textUnavailable,
  );
  add(
    'Rôles de modération',
    hasRole('admin', 'moderateur', 'modo'),
    rolesOff ? 'Les rôles sont désactivés dans les options.' : hasRole('admin', 'moderateur', 'modo') ? 'Les rôles Admin et Modérateur sont prêts.' : 'Ajoute un rôle Admin et un rôle Modérateur.',
    rolesOff,
  );
  add(
    'Support & tickets',
    hasCategory('support') || panels.some((panel) => panel.key === 'support') || automations.some((automation) => automation.type === 'ticketPanel'),
    textUnavailable ? 'Le support a besoin de salons texte.' : hasCategory('support') || panels.some((panel) => panel.key === 'support') ? 'Un espace support et un panneau de tickets sont prévus.' : 'Ajoute une catégorie Support et un panneau de tickets.',
    textUnavailable,
  );
  const commandTarget = plan.intent?.scale === 'mini' ? 6 : 8;
  add(
    'Commandes utiles',
    commands.length >= commandTarget,
    options.commands === false ? 'Les commandes sont désactivées dans les options.' : commands.length >= commandTarget ? `${commands.length} commandes couvrent l’essentiel sans surcharger le serveur.` : `Ajoute au moins ${commandTarget} commandes pour couvrir les besoins de base.`,
    options.commands === false,
  );
  add(
    'Flux automatiques',
    flows.length >= 2,
    options.flows === false ? 'Les flux sont désactivés dans les options.' : flows.length >= 2 ? `${flows.length} flux automatisent l’arrivée et la vie du serveur.` : 'Ajoute un flux de bienvenue et un flux de vérification.',
    options.flows === false,
  );
  add(
    'Automatisations',
    automations.length >= 3,
    options.automations === false ? 'Les automatisations sont désactivées dans les options.' : automations.length >= 3 ? `${automations.length} automatisations protègent et animent le serveur.` : 'Ajoute l’accueil, l’autorole et les niveaux.',
    options.automations === false,
  );
  const panelsOff = options.panels === false || textUnavailable;
  add(
    'Panneaux interactifs',
    panels.length >= 2,
    panelsOff ? 'Les panneaux ont besoin de salons texte.' : panels.length >= 2 ? `${panels.length} panneaux rendent le serveur autonome.` : 'Ajoute un panneau d’accueil et un panneau de règles.',
    panelsOff,
  );
  const voiceExcluded = (plan.intent?.exclusions || []).some((entry) => entry.key === 'voice');
  const voiceExpected = options.voiceChannels !== false && !channelsOff && !voiceExcluded && (plan.intent?.wantsVoice || plan.intent?.scale !== 'mini');
  add(
    'Salons vocaux',
    plan.stats.voiceChannels > 0,
    options.voiceChannels === false || channelsOff ? 'Les vocaux sont désactivés dans les options.' : plan.stats.voiceChannels > 0 ? 'Des salons vocaux sont prêts pour les sessions live.' : voiceExpected ? 'Ajoute au moins un salon vocal pour les moments en groupe.' : 'Aucun vocal demandé : le plan reste compact.',
    !voiceExpected,
  );
  add(
    'Permissions des salons',
    channels.some((channel) => channel.access),
    options.permissions === false || textUnavailable ? 'Les permissions automatiques sont désactivées.' : channels.some((channel) => channel.access) ? 'Les salons sensibles ont des permissions dédiées.' : 'Ajoute des permissions en lecture seule ou staff sur les salons sensibles.',
    options.permissions === false || textUnavailable,
  );

  const active = checks.filter((check) => check.status !== 'off');
  const ok = active.filter((check) => check.status === 'ok').length;
  const score = active.length ? Math.max(40, Math.round(55 + (ok / active.length) * 45)) : 100;
  const warnings = [...new Set(active.filter((check) => check.status === 'warn').map((check) => check.detail))];
  const suggestions = [...warnings];
  const wantedChannels = Number(plan.requested?.channels || 0);
  if (wantedChannels && wantedChannels > plan.stats.channels) {
    suggestions.push(`${plan.stats.channels} salons nommés clairement valent mieux que ${wantedChannels} dont la moitié se répète : ajoute-les à la main si besoin.`);
  }
  if (plan.intent?.scale === 'mini') suggestions.push('Mode compact : tu pourras ajouter des salons et des rôles plus tard.');
  if (plan.intent?.scale === 'full') suggestions.push('Mode complet : vérifie que le bot a « Gérer les rôles » et « Gérer les salons ».');
  return {
    score,
    label: score >= 90 ? 'Excellent' : score >= 78 ? 'Très bon' : score >= 65 ? 'Bon' : 'À compléter',
    summary: `${ok}/${active.length} point(s) validé(s)`,
    checks,
    warnings,
    suggestions: [...new Set(suggestions)].slice(0, 4),
  };
}

export function filterServerPlan(plan, options = {}) {
  const filtered = { ...plan };
  if (options.roles === false) filtered.roles = [];
  if (options.commands === false) filtered.commands = [];
  if (options.flows === false) filtered.flows = [];
  if (options.automations === false) filtered.automations = [];
  if (options.panels === false) filtered.panels = [];
  if (options.categories === false) {
    filtered.categories = [];
  } else {
    const keepText = options.textChannels !== false;
    const keepVoice = options.voiceChannels !== false;
    filtered.categories = (plan.categories || [])
      .map((category) => ({
        ...category,
        channels: (category.channels || [])
          .filter((channel) => (channel.type === 'voice' ? keepVoice : keepText))
          .map((channel) => {
            const clean = options.permissions === false ? { ...channel, access: '' } : { ...channel };
            if (clean.type !== 'voice' && !clean.topic) clean.topic = 'Espace pour échanger avec la communauté.';
            return clean;
          }),
      }))
      .filter((category) => category.channels.length);
  }
  if (options.channels === false) {
    filtered.categories = (filtered.categories || []).map((category) => ({ ...category, channels: [] }));
  }
  const availableChannels = new Set((filtered.categories || []).flatMap((category) => (category.channels || []).map((channel) => plainName(channel.name))));
  if (options.panels !== false) {
    filtered.panels = (filtered.panels || []).filter((panel) => availableChannels.has(plainName(panel.channelName)));
  }
  if (!filtered.panels.length) {
    filtered.live = (filtered.live || []).filter((system) => system.key !== 'panels');
  }
  if (options.automations === false) {
    filtered.live = (filtered.live || []).filter((system) => !['levels', 'moderation', 'logs'].includes(system.key));
  }
  if (options.flows === false) {
    filtered.live = (filtered.live || []).filter((system) => system.key !== 'service');
  }
  if (options.panels === false) {
    filtered.live = (filtered.live || []).filter((system) => system.key !== 'panels');
  }
  if (options.automations === false && options.flows === false && options.panels === false) {
    filtered.live = (filtered.live || []).filter((system) => system.key !== 'tickets');
  }
  const existingKeys = plan.existingKeys || null;
  if (existingKeys) {
    const roleKeys = new Set(existingKeys.roles || []);
    const channelKeys = new Set(existingKeys.channels || []);
    filtered.roles = (filtered.roles || []).map((role) => ({ ...role, reused: roleKeys.has(normalizePlanName(role.name)) }));
    filtered.categories = (filtered.categories || []).map((category) => ({
      ...category,
      channels: (category.channels || []).map((channel) => ({ ...channel, reused: channelKeys.has(normalizePlanName(channel.name)) })),
    }));
  }
  recomputePlanStats(filtered);
  filtered.quality = buildPlanQuality(filtered, options);
  filtered.announcement = buildBuilderAnnouncement(filtered);
  filtered.questions = buildBuilderQuestions(filtered);
  return filtered;
}


const CHANNEL_EMOJIS = {
  annonces: '📢',
  regles: '📜',
  bienvenue: '👋',
  verification: '✅',
  faq: '❓',
  boosters: '💎',
  general: '💬',
  presentations: '🪪',
  suggestions: '💡',
  memes: '😂',
  entraide: '🤝',
  'coups-de-coeur': '💜',
  'coups-de-cœur': '💜',
  clips: '🎥',
  'hors-sujet': '🌍',
  'commandes-bot': '🤖',
  niveaux: '📈',
  classement: '🏆',
  'defis-du-jour': '🎯',
  recompenses: '🏅',
  statistiques: '📊',
  giveaways: '🎁',
  sondages: '📊',
  calendrier: '🗓️',
  soirees: '🎬',
  logs: '📝',
  signalements: '🚨',
  candidatures: '📝',
  tickets: '🎟️',
  'notes-staff': '📌',
  support: '🎫',
  signaler: '⚠️',
  contact: '📩',
  build: '🧱',
  redstone: '🔴',
  serveurs: '🖥️',
  minecraft: '⛏️',
  pvp: '⚔️',
  'rôles': '🎭',
  roles: '🎭',
  questions: '❔',
  partage: '📤',
  concours: '🏁',
  'guide-du-serveur': '🗺️',
  'liens-utiles': '🔗',
  astuces: '🪄',
  archives: '🗄️',
  recrutement: '📣',
  'planning-staff': '🗓️',
  bugs: '🐞',
  'idées': '💡',
  'idees': '💡',
};

function decorateChannelName(name, fallback = '💬') {
  const slug = channelSlug(name);
  if (!slug) return name;
  return `${CHANNEL_EMOJIS[slug] || fallback}・${slug}`.slice(0, 100);
}

function decorateChannel(channel, fallback) {
  if (!channel) return channel;
  if (channel.type === 'voice') return { ...channel, name: styleSeparator(channel.name) };
  if (hasEmoji(channel.name)) return channel;
  return { ...channel, name: decorateChannelName(channel.name, fallback) };
}

const PLAN_STYLES = new Set(['classic', 'minimal', 'fun', 'pro', 'custom']);
const STYLE_CASES = new Set(['normal', 'lower', 'upper']);
const CUSTOM_STYLE_DEFAULTS = {
  emoji: '✨',
  separator: '・',
  suffix: '',
  case: 'normal',
  keepEmoji: false,
};

// Les formats sobres sont répétés : un serveur « classe » reste lisible,
// les variantes décoratives ne tombent qu'occasionnellement.
const ROLE_STYLE_FORMATS = ['emoji-name', 'emoji-name', 'emoji-name', 'emoji-name', 'name', 'name', 'emoji-name-suffix', 'name-emoji', 'prefix', 'upper', 'brackets', 'spark', 'suffix'];
const CATEGORY_STYLE_FORMATS = ['emoji-name', 'emoji-name', 'emoji-name', 'name', 'name', 'emoji-upper', 'prefix', 'upper', 'brackets', 'spark'];
const CHANNEL_STYLE_FORMATS = ['emoji-slug', 'emoji-slug', 'emoji-slug', 'emoji-slug', 'emoji-slug', 'emoji-slug', 'prefix', 'prefix', 'slug-emoji', 'slug', 'brackets', 'dash', 'double', 'spark'];
const SERVER_STYLE_FORMATS = ['name', 'name', 'name', 'emoji-name', 'emoji-name', 'name-emoji', 'name-suffix', 'brackets', 'theme'];

const STYLE_FORMATS = {
  roles: new Set(ROLE_STYLE_FORMATS),
  categories: new Set(CATEGORY_STYLE_FORMATS),
  channels: new Set(CHANNEL_STYLE_FORMATS),
  serverName: new Set(SERVER_STYLE_FORMATS),
};

const STYLE_FORMAT_LABELS = {
  'emoji-name': 'Emoji',
  'emoji-name-suffix': 'Emoji + signature',
  name: 'Sobre',
  lower: 'Minuscules',
  upper: 'Majuscules',
  'name-emoji': 'Emoji final',
  brackets: 'Crochets',
  spark: 'Étincelle',
  prefix: 'Préfixe',
  suffix: 'Suffixe',
  'emoji-upper': 'Emoji + capitales',
  'emoji-slug': 'Emoji + salon',
  'slug-emoji': 'Salon + emoji',
  double: 'Double emoji',
  arrow: 'Flèche',
  dot: 'Point',
  dash: 'Tiret',
  slug: 'Salon brut',
  theme: 'Thème',
  'name-suffix': 'Nom + signature',
};

const STYLE_PALETTES = [
  { key: 'nebula', label: 'Nébuleuse', emoji: '🌌', separator: '・', suffix: ' ✦', case: 'normal', themes: ['gaming', 'dev', 'roleplay', 'community', 'anime'] },
  { key: 'sakura', label: 'Sakura', emoji: '🌸', separator: '・', suffix: ' ❀', case: 'normal', themes: ['anime', 'creative', 'music', 'chill', 'community'] },
  { key: 'arcade', label: 'Arcade', emoji: '🕹️', separator: '▸', suffix: ' ⚡', case: 'upper', themes: ['gaming', 'dev', 'community'] },
  { key: 'terminal', label: 'Terminal', emoji: '💻', separator: '・', suffix: '', case: 'lower', themes: ['dev', 'gaming', 'study'] },
  { key: 'royal', label: 'Royal', emoji: '👑', separator: '・', suffix: ' ♛', case: 'normal', themes: ['roleplay', 'business', 'community'] },
  { key: 'zen', label: 'Zen', emoji: '🍃', separator: '・', suffix: '', case: 'normal', themes: ['chill', 'study', 'creative', 'community'] },
  { key: 'neon', label: 'Néon', emoji: '⚡', separator: '・', suffix: ' ⚡', case: 'upper', themes: ['gaming', 'dev', 'music'] },
  { key: 'pastel', label: 'Pastel', emoji: '🎨', separator: '・', suffix: ' ✧', case: 'normal', themes: ['creative', 'anime', 'music', 'chill'] },
  { key: 'vinyl', label: 'Vinyle', emoji: '🎧', separator: '•', suffix: ' ♪', case: 'normal', themes: ['music', 'chill', 'creative'] },
  { key: 'cosmos', label: 'Cosmos', emoji: '🪐', separator: '・', suffix: ' ✦', case: 'normal', themes: ['anime', 'roleplay', 'gaming', 'community'] },
  { key: 'ember', label: 'Braise', emoji: '🔥', separator: '▸', suffix: ' 🔥', case: 'normal', themes: ['gaming', 'roleplay', 'music'] },
  { key: 'frost', label: 'Givre', emoji: '❄️', separator: '・', suffix: ' ❄', case: 'normal', themes: ['study', 'dev', 'chill', 'business'] },
  { key: 'forest', label: 'Forêt', emoji: '🌿', separator: '・', suffix: ' 🌿', case: 'normal', themes: ['chill', 'creative', 'study', 'community'] },
  { key: 'ocean', label: 'Océan', emoji: '🌊', separator: '~', suffix: ' 🌊', case: 'normal', themes: ['chill', 'study', 'music', 'community'] },
  { key: 'candy', label: 'Bonbon', emoji: '🍬', separator: '・', suffix: ' 🍭', case: 'normal', themes: ['anime', 'creative', 'chill', 'music'] },
  { key: 'retro', label: 'Rétro', emoji: '📼', separator: '▸', suffix: ' ✦', case: 'upper', themes: ['gaming', 'music', 'creative'] },
  { key: 'minimal', label: 'Épuré', emoji: '✨', separator: '・', suffix: '', case: 'lower', themes: ['study', 'business', 'dev', 'community'] },
  { key: 'luxury', label: 'Prestige', emoji: '💎', separator: '|', suffix: ' 💎', case: 'normal', themes: ['business', 'roleplay', 'community'] },
  { key: 'comic', label: 'Comics', emoji: '💥', separator: '・', suffix: ' 💥', case: 'upper', themes: ['gaming', 'anime', 'community'] },
  { key: 'moon', label: 'Lune', emoji: '🌙', separator: '・', suffix: ' ☾', case: 'normal', themes: ['chill', 'anime', 'roleplay'] },
  { key: 'sun', label: 'Soleil', emoji: '☀️', separator: '・', suffix: ' ☀', case: 'normal', themes: ['community', 'study', 'creative'] },
  { key: 'pixel', label: 'Pixel', emoji: '👾', separator: '▸', suffix: '', case: 'lower', themes: ['gaming', 'dev', 'anime'] },
  { key: 'paper', label: 'Papier', emoji: '📚', separator: '·', suffix: '', case: 'normal', themes: ['study', 'business', 'roleplay'] },
  { key: 'spark', label: 'Étincelle', emoji: '✨', separator: '・', suffix: ' ✨', case: 'normal', themes: ['community', 'creative', 'music'] },
  { key: 'cyber', label: 'Cyber', emoji: '🛰️', separator: '╱', suffix: ' ⚡', case: 'upper', themes: ['dev', 'gaming', 'business'] },
  { key: 'garden', label: 'Jardin', emoji: '🌷', separator: '・', suffix: ' 🌷', case: 'normal', themes: ['chill', 'creative', 'study'] },
  { key: 'noir', label: 'Noir', emoji: '🖤', separator: '・', suffix: '', case: 'lower', themes: ['business', 'roleplay', 'dev'] },
  { key: 'sunset', label: 'Crépuscule', emoji: '🌅', separator: '›', suffix: ' 🌅', case: 'normal', themes: ['music', 'chill', 'creative', 'community'] },
];

const CATEGORY_VARIANTS = {
  home: ['🚀・Accueil', '👋・Bienvenue', '🚪・Point d’entrée', '🌟・Premiers pas', '🏡・Hall d’accueil'],
  general: ['💬・Discussions', '🏠・Salon principal', '☕・Discussion libre', '🧩・Espace commun', '🗨️・Blabla'],
  progression: ['📈・Progression', '🏆・Ascension', '🎯・Objectifs', '⚡・Montée en puissance', '🧗・Progression'],
  events: ['🎁・Événements', '🎉・Animations', '🗓️・Rendez-vous', '🎪・Temps forts', '🎊・Fêtes'],
  resources: ['📌・Ressources', '🗺️・Boîte à outils', '📚・Bibliothèque', '🧰・Coin utile', '🔗・Liens & guides'],
  staff: ['🛠️・Staff', '🧑‍💼・Coulisses', '🗝️・QG de l’équipe', '📋・Bureau', '🛡️・Équipe'],
  support: ['🎫・Support', '🆘・Support & aide', '🤝・Support', '🧭・Support', '🛟・Support'],
  voice: ['🔊・Vocaux', '🎧・Sessions', '🗣️・Salons vocaux', '🎙️・Live', '🎶・Vocal'],
};

function hashString(value) {
  let hash = 2166136261;
  const text = String(value || '');
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pickRng(rng, values) {
  return values[Math.floor(rng() * values.length)] || values[0];
}

function sanitizeBuilderCustomStyle(input = {}, previous = {}) {
  const base = { ...CUSTOM_STYLE_DEFAULTS, ...(previous && typeof previous === 'object' ? previous : {}) };
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const text = (value, fallback, maxLength, trim = true) => {
    if (value === undefined) return String(fallback ?? '');
    const raw = String(value ?? '');
    return (trim ? raw.trim() : raw).slice(0, maxLength);
  };
  return {
    emoji: text(source.emoji, base.emoji, 8),
    separator: text(source.separator, base.separator, 4, false),
    suffix: text(source.suffix, base.suffix, 12),
    case: STYLE_CASES.has(String(source.case || '')) ? String(source.case) : (STYLE_CASES.has(String(base.case)) ? String(base.case) : 'normal'),
    keepEmoji: source.keepEmoji === undefined ? Boolean(base.keepEmoji) : Boolean(source.keepEmoji),
  };
}

function sanitizeStyleRecipe(input, fallback = {}, formats = STYLE_FORMATS.roles) {
  const source = input && typeof input === 'object' ? input : {};
  const fallbackFormat = formats.has(String(fallback.format || '')) ? String(fallback.format) : [...formats][0] || 'emoji-name';
  return {
    emoji: String(source.emoji ?? fallback.emoji ?? '✨').slice(0, 8),
    separator: String(source.separator ?? fallback.separator ?? '・').slice(0, 4),
    suffix: String(source.suffix ?? fallback.suffix ?? '').slice(0, 12),
    case: STYLE_CASES.has(String(source.case || ''))
      ? String(source.case)
      : (STYLE_CASES.has(String(fallback.case || '')) ? String(fallback.case) : 'normal'),
    format: formats.has(String(source.format || '')) ? String(source.format) : fallbackFormat,
    palette: String(source.palette || fallback.palette || '').slice(0, 24),
  };
}

function sanitizePlanStyles(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const pick = (value) => (PLAN_STYLES.has(String(value || '')) ? String(value) : 'classic');
  const custom = sanitizeBuilderCustomStyle(source.custom);
  const recipes = {};
  if (source.recipes && typeof source.recipes === 'object') {
    for (const part of ['roles', 'categories', 'channels', 'serverName']) {
      if (source.recipes[part] && typeof source.recipes[part] === 'object') {
        recipes[part] = sanitizeStyleRecipe(
          source.recipes[part],
          { emoji: custom.emoji, separator: custom.separator, suffix: custom.suffix, case: custom.case },
          STYLE_FORMATS[part],
        );
      }
    }
  }
  const labels = {};
  if (source.labels && typeof source.labels === 'object') {
    for (const part of ['roles', 'categories', 'channels', 'serverName']) {
      if (source.labels[part]) labels[part] = String(source.labels[part]).slice(0, 60);
    }
  }
  const palette = source.palette && typeof source.palette === 'object'
    ? {
        key: String(source.palette.key || '').slice(0, 24),
        label: String(source.palette.label || '').slice(0, 40),
        emoji: String(source.palette.emoji || '').slice(0, 8),
      }
    : null;
  return {
    roles: pick(source.roles),
    categories: pick(source.categories),
    channels: pick(source.channels),
    serverName: pick(source.serverName),
    custom,
    recipes,
    labels,
    palette,
    signature: String(source.signature || '').slice(0, 80),
    seed: String(source.seed || '').slice(0, 80),
    manual: Boolean(source.manual),
  };
}

// Trois présentations seulement, toutes lisibles : le nom reste toujours
// compréhensible, seule la décoration change (« Changer de style »).
const STYLE_VARIANTS = [
  {
    key: 'classic',
    label: 'Classique',
    roles: { separator: ' ', format: 'emoji-name' },
    categories: { separator: ' ', format: 'emoji-name' },
    channels: { separator: '', format: 'slug' },
  },
  {
    key: 'dotted',
    label: 'Point médian',
    roles: { separator: '・', format: 'emoji-name' },
    categories: { separator: '・', format: 'emoji-name' },
    channels: { separator: '・', format: 'prefix' },
  },
  {
    key: 'bar',
    label: 'Barre',
    roles: { separator: ' | ', format: 'emoji-name' },
    categories: { separator: ' | ', format: 'emoji-name' },
    channels: { separator: '-', format: 'prefix' },
  },
  {
    key: 'sober',
    label: 'Sobre',
    roles: { format: 'name' },
    categories: { format: 'name' },
    channels: { format: 'slug' },
  },
];

// Chaque génération reçoit une graine : mêmes prompt et graine donnent le même
// plan (aperçu puis construction), mais deux créations différentes changent de style.
function chooseAutoStyles(theme, intent = {}, prompt = '', seed = '') {
  const key = theme?.key || 'community';
  const scale = intent.scale || 'standard';
  const rng = makeRng(hashString(`${seed}|${prompt}|${key}|${scale}`));
  const compatible = STYLE_PALETTES.filter((palette) => !palette.themes || palette.themes.includes(key));
  const palette = pickRng(rng, compatible.length ? compatible : STYLE_PALETTES);
  // « Classique » reste possible mais rare : les autres présentations sortent plus souvent.
  const variant = pickRng(rng, [STYLE_VARIANTS[0], STYLE_VARIANTS[1], STYLE_VARIANTS[1], STYLE_VARIANTS[2], STYLE_VARIANTS[2], STYLE_VARIANTS[3]]);
  const recipe = (part) => ({
    emoji: '',
    separator: variant[part].separator || '',
    suffix: '',
    case: 'normal',
    format: variant[part].format,
    palette: palette.key,
  });
  const recipes = {
    roles: recipe('roles'),
    categories: recipe('categories'),
    channels: recipe('channels'),
    serverName: { emoji: '', separator: '', suffix: '', case: 'normal', format: 'name', palette: palette.key },
  };
  return {
    roles: 'custom',
    categories: 'custom',
    channels: 'custom',
    serverName: 'custom',
    custom: { ...CUSTOM_STYLE_DEFAULTS, emoji: '', separator: '', suffix: '', case: 'normal' },
    recipes,
    labels: {
      roles: variant.label,
      categories: variant.label,
      channels: variant.label,
      serverName: 'Nom simple',
    },
    palette: { key: palette.key, label: palette.label, emoji: palette.emoji },
    signature: `${palette.key}:${variant.key}`,
    seed: String(seed || '').slice(0, 80),
    manual: false,
  };
}

function styleCase(value, mode) {
  if (mode === 'lower') return value.toLocaleLowerCase('fr');
  if (mode === 'upper') return value.toLocaleUpperCase('fr');
  return value;
}

function customStyleName(value, custom = {}, original = value) {
  const settings = sanitizeBuilderCustomStyle(custom);
  const emoji = settings.keepEmoji ? leadingNameEmoji(original) || settings.emoji : settings.emoji;
  const prefix = emoji ? `${emoji}${settings.separator}` : settings.separator;
  return styleCase(`${prefix}${value}${settings.suffix}`.trim(), settings.case);
}

function safeChannelStyled(value) {
  return String(value || '')
    .toLocaleLowerCase('fr')
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}\p{Extended_Pictographic}\uFE0F\u200D._~|・•▸✦╱┃❯★☾⚡🌿🧩【】›-]+/gu, '')
    .replace(/^[-_.]+|[-_.]+$/g, '')
    .slice(0, 100) || 'salon';
}

function formatRoleName(value, recipe) {
  const clean = stripNameEmoji(value) || 'Membre';
  const emoji = leadingNameEmoji(value) || recipe.emoji || '';
  const separator = recipe.separator ?? '・';
  const prefix = emoji ? `${emoji}${separator}` : '';
  const suffix = recipe.suffix && emoji && !recipe.suffix.includes(emoji) ? recipe.suffix : '';
  let name;
  switch (recipe.format) {
    case 'name': name = clean; break;
    case 'lower': name = clean.toLocaleLowerCase('fr'); break;
    case 'upper': name = clean.toLocaleUpperCase('fr'); break;
    case 'name-emoji': name = emoji ? `${clean}${separator}${emoji}` : clean; break;
    case 'brackets': name = emoji ? `【${emoji}】${clean}` : clean; break;
    case 'spark': name = emoji ? `✦${emoji}${separator}${clean}` : clean; break;
    case 'suffix': name = suffix ? `${clean}${suffix}` : clean; break;
    case 'prefix': name = `${prefix}${clean}`; break;
    case 'emoji-name-suffix': name = `${prefix}${clean}${suffix}`; break;
    case 'emoji-name':
    default: name = `${prefix}${clean}`;
  }
  return styleCase(name, recipe.case).slice(0, 100);
}

function formatCategoryName(value, recipe) {
  const clean = capitalizeFr(stripNameEmoji(value) || 'Catégorie');
  const emoji = leadingNameEmoji(value) || recipe.emoji || '';
  const separator = recipe.separator ?? '・';
  const prefix = emoji ? `${emoji}${separator}` : '';
  const suffix = recipe.suffix && emoji && !recipe.suffix.includes(emoji) ? recipe.suffix : '';
  let name;
  switch (recipe.format) {
    case 'name': name = clean; break;
    case 'upper': name = clean.toLocaleUpperCase('fr'); break;
    case 'emoji-upper': name = `${prefix}${clean.toLocaleUpperCase('fr')}`; break;
    case 'brackets': name = emoji ? `【${emoji}】${clean}` : clean; break;
    case 'spark': name = emoji ? `✦${emoji}${separator}${clean}` : clean; break;
    case 'prefix': name = `${prefix}${clean}`; break;
    case 'suffix': name = suffix ? `${clean}${suffix}` : clean; break;
    case 'emoji-name':
    default: name = `${prefix}${clean}`;
  }
  return styleCase(name, recipe.case).slice(0, 100);
}

function formatChannelName(value, recipe, fallback = '✨', type = 'text') {
  const baseSlug = channelSlug(stripNameEmoji(value));
  const slug = type === 'voice' && ['general', 'chill', 'musique', 'stream', 'detente', 'session-2'].includes(baseSlug)
    ? `vocal-${baseSlug}`
    : baseSlug;
  const emoji = leadingNameEmoji(value) || CHANNEL_EMOJIS[baseSlug] || recipe.emoji || '';
  const separator = recipe.separator ?? '・';
  const prefix = emoji ? `${emoji}${separator}` : '';
  let name;
  switch (recipe.format) {
    case 'slug': name = slug; break;
    case 'slug-emoji': name = emoji ? `${slug}${separator}${emoji}` : slug; break;
    case 'double': name = emoji ? `✦${emoji}${separator}${slug}` : slug; break;
    case 'brackets': name = emoji ? `【${emoji}】${slug}` : slug; break;
    case 'arrow': name = emoji ? `▸${emoji}${separator}${slug}` : slug; break;
    case 'dot': name = emoji ? `•${emoji}${separator}${slug}` : slug; break;
    case 'spark': name = emoji ? `✦${emoji}${separator}${slug}` : slug; break;
    case 'dash': name = emoji ? `${emoji}-${slug}` : slug; break;
    case 'prefix':
    default: name = `${prefix}${slug}`;
  }
  return safeChannelStyled(name);
}

function formatServerName(value, theme, recipe) {
  const base = cleanLabel(value, 70) || 'KyllBot Studio';
  const emoji = recipe.emoji || '✨';
  const suffix = recipe.suffix && !recipe.suffix.includes(emoji) ? recipe.suffix : '';
  let name;
  switch (recipe.format) {
    case 'name': name = base; break;
    case 'emoji-name': name = `${emoji} ${base}`; break;
    case 'name-emoji': name = `${base} ${emoji}`; break;
    case 'name-suffix': name = suffix ? `${base}${suffix}` : base; break;
    case 'brackets': name = `【${emoji}】${base}`; break;
    case 'upper': name = base.toLocaleUpperCase('fr'); break;
    case 'lower': name = base.toLocaleLowerCase('fr'); break;
    case 'theme': name = `${base} | ${theme.label}`; break;
    default: name = base;
  }
  return styleCase(name, recipe.case).slice(0, 100);
}

function capitalizeFr(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
}

function stripNameEmoji(value) {
  return String(value || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, '')
    .replace(/\s*[・|•]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function leadingNameEmoji(value) {
  const match = String(value || '').match(/^(\p{Extended_Pictographic}(?:\uFE0F)?)/u);
  return match?.[1] || '';
}

function styleRoleName(value, style, custom = {}, recipe = null) {
  if (recipe) return formatRoleName(value, recipe);
  const clean = stripNameEmoji(value) || 'Membre';
  if (style === 'minimal') return clean.toLowerCase();
  if (style === 'pro') return clean;
  if (style === 'fun') return `${leadingNameEmoji(value) || '✨'}・${clean} ✦`;
  if (style === 'custom') return customStyleName(clean, custom, value).slice(0, 100);
  return String(value || clean);
}

function styleCategoryName(value, style, custom = {}, recipe = null) {
  if (recipe) return formatCategoryName(value, recipe);
  const clean = stripNameEmoji(value) || 'Catégorie';
  if (style === 'minimal') return clean;
  if (style === 'pro') return clean.toLocaleUpperCase('fr');
  if (style === 'fun') return `${leadingNameEmoji(value) || '✨'}・${clean} ✦`;
  if (style === 'custom') return customStyleName(clean, custom, value).slice(0, 100);
  return String(value || clean);
}

function styleChannelName(value, style, fallback = '✨', custom = {}, recipe = null, type = 'text') {
  if (recipe) return formatChannelName(value, recipe, fallback, type);
  const slug = channelSlug(stripNameEmoji(value));
  if (style === 'minimal' || style === 'pro') return slug;
  if (style === 'custom') return customStyleName(slug, custom, value).slice(0, 100);
  const emoji = leadingNameEmoji(value) || CHANNEL_EMOJIS[slug] || fallback;
  if (style === 'fun') return `✦${emoji}・${slug}`.slice(0, 100);
  return `${emoji}・${slug}`.slice(0, 100);
}

function suggestGuildName(botName, theme, style, custom = {}, recipe = null) {
  if (recipe) return formatServerName(botName, theme, recipe);
  const base = cleanLabel(botName, 70) || 'KyllBot Studio';
  if (style === 'minimal') return base.slice(0, 100);
  if (style === 'fun') return `✨ ${base} ✨`.slice(0, 100);
  if (style === 'pro') return `${base} | ${theme.label}`.slice(0, 100);
  if (style === 'custom') return customStyleName(base, custom).slice(0, 100);
  return `${base} • ${theme.label}`.slice(0, 100);
}

const ROLE_EMOJI_POOL = ['👑', '⚡', '🛡️', '🎫', '🤖', '✨', '🌟', '🎉', '🤝', '🎨', '📣', '🎓', '💎', '🔥', '🌿', '🪐', '🎵', '🧩', '💼', '🛠️', '📚', '🎮', '🌸', '🏆', '💜', '🎯', '🧠', '🛰️', '📌', '🔧'];
const CATEGORY_EMOJI_POOL = ['🚀', '💬', '📌', '🎁', '🛠️', '🎫', '🔊', '📈', '🏆', '🌿', '🎨', '🪐', '🎧', '📚', '💼', '🧩', '🗂️', '🌙'];
const CHANNEL_EMOJI_POOL = ['💬', '🌿', '🎯', '🧩', '📎', '🎨', '📚', '🎵', '🍿', '🧠', '☕', '🌍', '🔗', '📝', '🎲', '🪄', '📸', '🗺️', '💡', '🎬'];

// Un même emoji ne doit pas se répéter d'un rôle à l'autre : on complète les
// noms qui n'en ont pas avec une icône encore libre.
function assignDistinctEmoji(items, pool) {
  const used = new Set(items.map((item) => leadingNameEmoji(item.name)).filter(Boolean));
  let cursor = 0;
  return items.map((item) => {
    if (leadingNameEmoji(item.name)) return item;
    while (cursor < pool.length && used.has(pool[cursor])) cursor += 1;
    const emoji = pool[cursor];
    if (!emoji) return item;
    used.add(emoji);
    cursor += 1;
    return { ...item, name: `${emoji} ${item.name}` };
  });
}

function applyPlanStyles(plan, styles) {
  const cleanStyles = sanitizePlanStyles(styles);
  plan.styles = cleanStyles;
  plan.roles = assignDistinctEmoji(plan.roles || [], ROLE_EMOJI_POOL);
  plan.categories = assignDistinctEmoji(plan.categories || [], CATEGORY_EMOJI_POOL);
  plan.categories = (plan.categories || []).map((category) => ({
    ...category,
    channels: assignDistinctEmoji(category.channels || [], CHANNEL_EMOJI_POOL),
  }));
  plan.roles = (plan.roles || []).map((role) => ({
    ...role,
    name: styleRoleName(role.name, cleanStyles.roles, cleanStyles.custom, cleanStyles.recipes.roles),
  }));
  plan.categories = (plan.categories || []).map((category) => ({
    ...category,
    name: styleCategoryName(category.name, cleanStyles.categories, cleanStyles.custom, cleanStyles.recipes.categories),
    channels: (category.channels || []).map((channel) => ({
      ...channel,
      name: styleChannelName(channel.name, cleanStyles.channels, '✨', cleanStyles.custom, cleanStyles.recipes.channels, channel.type),
    })),
  }));
  return plan;
}

function channelNameInPlan(categories, slug) {
  for (const category of categories || []) {
    for (const channel of category.channels || []) {
      if (plainName(channel.name) === plainName(slug)) return String(channel.name || '').replace(/^#/, '');
    }
  }
  return channelSlug(slug);
}

function buildPanels(theme, categories, memberRole, botName, roles = []) {
  const roleNames = new Set(roles.map((role) => plainName(role.name)));
  const hasRole = (name) => roleNames.has(plainName(name));
  const roleBullets = [
    hasRole('Annonces') ? '• **Annonces** : reçois les nouveautés' : '',
    hasRole('Événements') ? '• **Événements** : sois prévenu des animations' : '',
    hasRole('Bot') ? '• **Bot** : accède aux commandes du bot' : '',
    hasRole('Invité') ? '• **Invité** : découvre le serveur tranquillement' : '',
  ]
    .filter(Boolean)
    .join('\n');
  const roleButtons = [
    hasRole('Annonces')
      ? { label: 'Annonces', emoji: '📣', style: 'primary', response: 'Le rôle Annonces t’est réservé. Un membre du staff peut te l’ajouter depuis le panneau.' }
      : null,
    hasRole('Événements')
      ? { label: 'Événements', emoji: '🎉', style: 'secondary', response: 'Le rôle Événements te permet de ne rien rater des animations du serveur.' }
      : null,
    { label: 'Retirer mes rôles', emoji: '🧹', style: 'danger', response: 'Demande à l’équipe de retirer tes rôles, ou utilise le panneau de rôles du serveur.' },
  ].filter(Boolean);
  return [
    {
      key: 'accueil',
      name: '👋 Panneau d’accueil',
      channelName: channelNameInPlan(categories, 'bienvenue'),
      embed: {
        title: `Bienvenue sur ${botName}`,
        description: `Ici, tout est prêt pour que tu trouves ta place.\n\n**1.** Lis les règles\n**2.** Présente-toi dans #présentations\n**3.** Choisis tes rôles\n**4.** Viens discuter dans #général\n\nTon rôle ${memberRole} est activé automatiquement à l’arrivée.`,
        color: theme.accent,
        footer: 'KyllBot Studio • Accueil automatique',
      },
      buttons: [
        { label: 'Lire les règles', emoji: '📜', style: 'primary', response: 'Lis le panneau des règles, puis accepte-les pour débloquer le serveur.' },
        { label: 'Choisir mes rôles', emoji: '🎭', style: 'secondary', response: 'Ouvre le salon #rôles et clique sur les réactions pour personnaliser ton profil.' },
        { label: 'Besoin d’aide', emoji: '🎫', style: 'success', response: 'Ouvre un ticket dans #support : un membre de l’équipe arrive.' },
      ],
    },
    {
      key: 'regles',
      name: '📜 Panneau des règles',
      channelName: channelNameInPlan(categories, 'règles'),
      embed: {
        title: '📜 Les règles du serveur',
        description: `**1. Respect** — Sois bienveillant avec tout le monde.\n**2. Pas de spam** — Évite les messages répétés et les mentions inutiles.\n**3. Pas de liens douteux** — Les arnaques et le phishing sont interdits.\n**4. Bonne ambiance** — Les débats restent calmes et constructifs.\n**5. Signalements** — Contacte l’équipe dans #support en cas de problème.\n\nEn restant sur le serveur, tu acceptes ces règles.`,
        color: '#fbbf24',
        footer: 'KyllBot Studio • Règles claires, communauté sereine',
      },
      buttons: [
        { label: 'J’accepte les règles', emoji: '✅', style: 'success', response: 'Merci ! Tu peux maintenant profiter de tous les salons.' },
        { label: 'Signaler un problème', emoji: '🚨', style: 'danger', response: 'Ouvre un ticket dans #support avec une capture et l’heure du problème.' },
      ],
    },
    {
      key: 'roles',
      name: '🎭 Panneau des rôles',
      channelName: channelNameInPlan(categories, 'rôles'),
      embed: {
        title: '🎭 Personnalise ton profil',
        description: `Choisis les rôles qui te correspondent.\n\n${roleBullets || '• **Membre** : accède aux salons de la communauté'}\n\nClique sur les boutons ou réagis aux messages pour recevoir tes rôles.`,
        color: theme.accent,
        footer: 'KyllBot Studio • Rôles à la carte',
      },
      buttons: roleButtons,
    },
    {
      key: 'presentation',
      name: '🪪 Panneau de présentation',
      channelName: channelNameInPlan(categories, 'présentations'),
      embed: {
        title: '🪪 Présente-toi en quelques mots',
        description: `Bienvenue parmi nous ! Pour aider la communauté à te connaître, présente-toi avec ces quelques infos :\n\n**Prénom ou pseudo :**\n**Ce que tu aimes :**\n**Pourquoi tu nous rejoins :**\n**Un fun fact sur toi :**\n\nRéponds simplement dans #présentations.`,
        color: '#38bdf8',
        footer: 'KyllBot Studio • Une communauté qui se connaît',
      },
      buttons: [
        { label: 'Voir les présentations', emoji: '👀', style: 'secondary', response: 'Ouvre #présentations et découvre les autres membres de la communauté.' },
      ],
    },
    {
      key: 'support',
      name: '🎫 Panneau de support',
      channelName: channelNameInPlan(categories, 'support'),
      embed: {
        title: '🎫 Besoin d’un coup de main ?',
        description: `L’équipe est là pour t’aider.\n\n• **Question rapide** → #questions\n• **Bug ou problème** → #bugs\n• **Demande privée** → ouvre un ticket avec le bouton ci-dessous\n• **Signalement** → #signaler\n\nDécris précisément ton besoin et joins une capture si possible.`,
        color: '#a3e635',
        footer: 'KyllBot Studio • Support réactif',
      },
      buttons: [
        { label: 'Ouvrir un ticket', emoji: '🎟️', style: 'success', response: 'Le panneau de tickets est actif : clique sur le bouton du système de tickets dans #support.' },
        { label: 'Voir la FAQ', emoji: '❓', style: 'secondary', response: 'La FAQ est disponible dans #faq. Si la réponse manque, ouvre un ticket.' },
      ],
    },
    {
      key: 'annonces',
      name: '📢 Panneau des annonces',
      channelName: channelNameInPlan(categories, 'annonces'),
      embed: {
        title: '📢 Les annonces du serveur',
        description: `Retrouve ici les nouveautés, les événements et les informations importantes.\n\n**À venir :**\n• Nouveaux salons et systèmes\n• Événements de la communauté\n• Mises à jour du bot\n\nActive le rôle **Annonces** pour ne rien rater.`,
        color: theme.accent,
        footer: 'KyllBot Studio • Infos importantes',
      },
      buttons: [
        { label: 'Recevoir les annonces', emoji: '🔔', style: 'primary', response: 'Le rôle Annonces est disponible dans le panneau des rôles.' },
        { label: 'Voir le calendrier', emoji: '🗓️', style: 'secondary', response: 'Ouvre #calendrier pour voir les prochains événements.' },
      ],
    },
  ];
}

function buildLiveSystems(theme) {
  return [
    { key: 'tickets', emoji: '🎫', label: 'Support en direct', detail: 'Tickets privés, panneau et journalisation staff.' },
    { key: 'service', emoji: '⏱️', label: 'Chrono de service', detail: 'Prise de service, fin de service et classement en direct.' },
    { key: 'levels', emoji: '📈', label: 'Niveaux & récompenses', detail: 'XP par message, classement et rôles de progression.' },
    { key: 'moderation', emoji: '🛡️', label: 'Modération automatique', detail: 'Anti-spam, anti-raid et bouclier anti-bots.' },
    { key: 'logs', emoji: '📝', label: 'Journal du serveur', detail: 'Actions staff, tickets et alertes centralisés.' },
    { key: 'panels', emoji: '🪧', label: 'Panneaux interactifs', detail: 'Accueil, règles, rôles, support et annonces.' },
  ];
}

function buildCategories(theme, game, explicitChannels, explicitCategories, variationRng = null) {
  const variant = (key, fallback) => (variationRng ? pickRng(variationRng, CATEGORY_VARIANTS[key] || [fallback]) : fallback);
  const themedCategory = {
    ...(STYLISH_THEME_CATEGORIES[theme.key] || theme.category),
    key: 'theme',
    priority: 3,
    name: styleSeparator((STYLISH_THEME_CATEGORIES[theme.key] || theme.category).name),
  };
  const extraCategories = (theme.extraCategories || []).map((category) => ({
    ...category,
    priority: category.priority || 3,
    name: styleSeparator(category.name),
  }));
  const categories = [
    {
      key: 'home',
      name: variant('home', '🚀・Accueil'),
      priority: 1,
      channels: [
        { name: 'annonces', type: 'text', topic: 'Les annonces importantes du serveur.', access: 'readonly' },
        { name: 'règles', type: 'text', topic: 'Les règles à lire avant de participer.', access: 'readonly' },
        { name: 'bienvenue', type: 'text', topic: 'Souhaite la bienvenue aux nouveaux membres.', access: 'readonly' },
        { name: 'rôles', type: 'text', topic: 'Choisis tes rôles et personnalise ton profil.', access: 'readonly' },
        { name: 'vérification', type: 'text', topic: 'Valide ton arrivée et débloque le serveur.', access: 'readonly' },
        { name: 'faq', type: 'text', topic: 'Les questions fréquentes et les réponses utiles.', access: 'readonly' },
        { name: 'boosters', type: 'text', topic: 'Merci aux membres qui boostent le serveur.', access: 'readonly' },
      ],
    },
    {
      key: 'general',
      name: variant('general', '💬・Quartier général'),
      priority: 2,
      channels: [
        { name: 'général', type: 'text', topic: 'Le salon principal pour discuter.' },
        { name: 'présentations', type: 'text', topic: 'Présente-toi en quelques mots.' },
        { name: 'suggestions', type: 'text', topic: 'Propose tes idées pour le serveur.' },
        { name: 'mèmes', type: 'text', topic: 'Le meilleur du web, version communauté.' },
        { name: 'entraide', type: 'text', topic: 'Un coup de main entre membres.' },
        { name: 'coups-de-cœur', type: 'text', topic: 'Tes découvertes et recommandations.' },
        { name: 'questions', type: 'text', topic: 'Pose une question rapide à la communauté.' },
        { name: 'partage', type: 'text', topic: 'Partage tes découvertes, musiques, images et trouvailles.' },
        { name: 'clips', type: 'text', topic: 'Les meilleurs clips et moments de la communauté.' },
        { name: 'hors-sujet', type: 'text', topic: 'Pour parler de tout et de rien.' },
        { name: 'commandes-bot', type: 'text', topic: 'Utilise les commandes du bot ici.' },
      ],
    },
    ...(game && theme.key === 'gaming' ? [] : [themedCategory, ...extraCategories]),
    {
      key: 'progression',
      name: variant('progression', '📈・Progression'),
      priority: 7,
      channels: [
        { name: 'niveaux', type: 'text', topic: 'Les montées de niveau et les récompenses.' },
        { name: 'classement', type: 'text', topic: 'Le top des membres les plus actifs.' },
        { name: 'défis-du-jour', type: 'text', topic: 'Un défi rapide pour gagner de l’XP.' },
        { name: 'récompenses', type: 'text', topic: 'Les récompenses et badges à débloquer.' },
        { name: 'statistiques', type: 'text', topic: 'Les chiffres et l’activité du serveur.' },
      ],
    },
    {
      key: 'events',
      name: variant('events', '🎁・Événements'),
      priority: 8,
      channels: [
        { name: 'giveaways', type: 'text', topic: 'Les cadeaux et tirages du serveur.', access: 'readonly' },
        { name: 'sondages', type: 'text', topic: 'Les sondages de la communauté.' },
        { name: 'calendrier', type: 'text', topic: 'Les prochains événements à ne pas rater.', access: 'readonly' },
        { name: 'soirées', type: 'text', topic: 'Les soirées et sorties de la communauté.' },
        { name: 'concours', type: 'text', topic: 'Les concours, défis et participations.' },
      ],
    },
    {
      key: 'resources',
      name: variant('resources', '📌・Ressources'),
      priority: 9,
      channels: [
        { name: 'guide-du-serveur', type: 'text', topic: 'Le guide complet pour bien démarrer.', access: 'readonly' },
        { name: 'liens-utiles', type: 'text', topic: 'Les sites, outils et liens recommandés.' },
        { name: 'astuces', type: 'text', topic: 'Les astuces et raccourcis de la communauté.' },
        { name: 'archives', type: 'text', topic: 'Les anciens événements et ressources importantes.', access: 'readonly' },
      ],
    },
    {
      key: 'staff',
      name: variant('staff', '🛠️・Staff'),
      priority: 5,
      channels: [
        { name: 'logs', type: 'text', topic: 'Les journaux et alertes du bot.', access: 'staff' },
        { name: 'signalements', type: 'text', topic: 'Les signalements traités par l’équipe.', access: 'staff' },
        { name: 'notes-staff', type: 'text', topic: 'Les notes et décisions de l’équipe.', access: 'staff' },
      ],
    },
    {
      key: 'support',
      name: variant('support', '🎫・Support'),
      priority: 4,
      channels: [
        { name: 'support', type: 'text', topic: 'Clique sur le panneau pour ouvrir un ticket privé.', access: 'readonly' },
        { name: 'bugs', type: 'text', topic: 'Signale un bug ou un problème technique.' },
        { name: 'idées', type: 'text', topic: 'Propose une amélioration ou une nouvelle idée.' },
      ],
    },
    {
      key: 'voice',
      name: variant('voice', '🔊・Vocaux'),
      priority: 6,
      channels: [
        { name: '🔊・Général', type: 'voice' },
        { name: '🔊・Chill', type: 'voice' },
        { name: '🔊・Session 2', type: 'voice' },
        { name: '🔊・Musique', type: 'voice' },
        { name: '🔊・Stream', type: 'voice' },
        { name: '🔊・Détente', type: 'voice' },
      ],
    },
  ];

  if (game && theme.key === 'gaming') {
    const gameCategories = game.categories?.length
      ? game.categories
      : [{ name: `${game.emoji}・${game.name}`, channels: (game.channels || []).map((name) => ({ name })) }];
    const built = gameCategories.map((entry, index) => ({
      key: `game-${index}`,
      name: entry.name,
      priority: 3,
      game: true,
      channels: entry.channels.map((channel) => ({
        name: channel.name,
        type: channel.type || 'text',
        topic: channel.topic || `Tout sur ${game.name} : sessions, astuces et partages.`,
        access: channel.access || '',
      })),
    }));
    categories.splice(2, 0, ...built);
  }

  const knownChannels = new Set(
    categories.flatMap((category) => (category.channels || []).map((channel) => singularName(channel.name))),
  );
  const customChannels = explicitChannels.filter((name) => !knownChannels.has(singularName(name)));
  if (customChannels.length === 1) {
    const general = categories.find((category) => category.key === 'general');
    if (general) {
      general.channels.unshift({
        name: channelSlug(customChannels[0]),
        type: 'text',
        custom: true,
        topic: `Salon « ${cleanLabel(customChannels[0], 80)} » ajouté depuis ta demande.`,
      });
    }
  } else if (customChannels.length) {
    categories.push({
      name: '🗂️・Salons demandés',
      priority: 2,
      custom: true,
      channels: customChannels.map((name) => ({
        name: channelSlug(name),
        type: 'text',
        topic: `Salon « ${cleanLabel(name, 80)} » ajouté depuis ta demande. Épingle les infos utiles et lance la discussion.`,
      })),
    });
  }

  for (const name of explicitCategories) {
    const slug = channelSlug(name);
    categories.push({
      name: withEmoji(name, '📁'),
      priority: 2,
      custom: true,
      channels: slug
        ? [{ name: slug, type: 'text', topic: `Salon principal de la catégorie ${cleanLabel(name, 60)}.` }]
        : [],
    });
  }

  const uniqueCategories = dedupeBy(categories, (category) => plainName(category.name));
  const rank = (category) => {
    if (category.game) return 0;
    if (category.key === 'home') return 1;
    if (category.custom) return 2;
    if (category.key === 'general') return 4;
    return category.priority ?? 5;
  };
  const order = uniqueCategories.map((category, index) => ({ category, index })).sort((a, b) => rank(a.category) - rank(b.category));
  const seenChannels = new Set();
  const kept = new Map();
  for (const { category, index } of order) {
    const channels = (category.channels || []).filter((channel) => {
      const key = `${channel.type}:${singularName(channel.name)}`;
      if (seenChannels.has(key)) return false;
      seenChannels.add(key);
      return true;
    });
    kept.set(index, channels);
  }
  let channelBudget = MAX_CHANNELS;
  return uniqueCategories.slice(0, MAX_CATEGORIES).map((category, index) => {
    const channels = (kept.get(index) || []).slice(0, channelBudget);
    channelBudget -= channels.length;
    return { ...category, channels: channels.map((channel) => decorateChannel(channel, theme.emoji)) };
  });
}


export function normalizePlanName(value) {
  return plainName(value);
}


function commandSlug(value) {
  return normalize(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'commande';
}

function oneLine(value, max = 500) {
  return String(value || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function planCommand(theme, botName, name, description, response, options = {}) {
  const slug = commandSlug(name);
  const variants = (Array.isArray(options.variants) ? options.variants : [])
    .map((text, index) => ({ id: `${slug}-${index + 1}`, text: oneLine(text, 1200), weight: 1 }))
    .filter((variant) => variant.text);
  return {
    name: slug,
    description: oneLine(description, 100),
    response: oneLine(response, 1200),
    embed: {
      title: `${theme.emoji} ${oneLine(description, 90)}`,
      description: oneLine(options.embedDescription || '', 500),
      color: theme.accent,
      footer: `KyllBot Studio • ${botName}`,
    },
    cooldown: Math.min(600, Math.max(0, Number(options.cooldown) || 3)),
    variants,
    variantMode: Boolean(options.variantMode && variants.length),
    enabled: true,
  };
}

const THEME_COMMANDS = {
  gaming: [
    ['trouver-equipe', 'Trouve une escouade pour ta prochaine partie', 'Recherche lancée ! {user} cherche une équipe pour jouer. Réponds ici avec ton pseudo et ton rôle préféré.'],
    ['defi-du-jour', 'Découvre le défi gaming du jour', 'Le défi du jour est prêt, {user} ! Montre ton meilleur build, clip ou stratégie dans le salon du thème.'],
    ['clips-heroiques', 'Partage ton meilleur clip', 'Balance ton clip le plus héroïque, {user} ! Les meilleurs moments seront mis en avant sur le serveur.'],
  ],
  study: [
    ['fiche-express', 'Reçois une fiche de révision express', 'Ta fiche express est prête, {user} ! Choisis une matière et révise en 10 minutes chrono.'],
    ['objectif-semaine', 'Fixe ton objectif de la semaine', 'Nouvel objectif, nouvelle énergie ! {user}, écris ton objectif de la semaine et reviens cocher tes progrès.'],
    ['quiz-eclair', 'Lance un quiz éclair de révision', 'Quiz éclair lancé ! {user}, réponds aux questions et gagne de l’XP de révision.'],
  ],
  business: [
    ['vitrine', 'Découvre la vitrine du serveur', 'Bienvenue dans la vitrine de **{server}** ! Découvre les produits, les services et les offres du moment.'],
    ['demande-devis', 'Demande un devis personnalisé', 'Demande de devis envoyée, {user} ! Décris ton besoin et l’équipe te répond avec une proposition sur mesure.'],
    ['suivi-commande', 'Suis l’avancement de ta commande', 'Suivi de commande pour {user} : ton dossier est bien enregistré. L’équipe te tient informé ici.'],
  ],
  creative: [
    ['galerie', 'Ouvre la galerie des créations', 'La galerie de **{server}** est ouverte ! {user}, viens admirer les créations et partager les tiennes.'],
    ['defi-creatif', 'Découvre le défi créatif du moment', 'Nouveau défi créatif pour {user} ! Sors de ta zone de confort et montre ton imagination.'],
    ['feedback', 'Demande un retour bienveillant', '{user} demande un retour constructif. Donne ton avis avec bienveillance et précision.'],
  ],
  music: [
    ['playlist-du-jour', 'Découvre la playlist du jour', 'La playlist du jour est prête, {user} ! Ajoute ton titre préféré et fais découvrir de nouveaux sons.'],
    ['decouverte-sonore', 'Partage une découverte musicale', 'Découverte sonore de {user} ! Un artiste, un titre, une pépite à écouter ensemble.'],
    ['concert-du-soir', 'Annonce le concert ou la session du soir', 'Concert du soir pour {user} ! Donne l’heure, le style et le lien d’écoute pour rassembler la communauté.'],
    ['collab-sonore', 'Trouve un partenaire musical', 'Collab sonore pour {user} ! Cherche un beatmaker, un chanteur ou un instrumentiste pour créer un morceau.'],
  ],
  anime: [
    ['anime-du-jour', 'Découvre l’animé du jour', 'L’animé du jour pour {user} est prêt ! Regarde, commente et partage ton avis sans spoiler.'],
    ['manga-reco', 'Reçois une recommandation manga', 'Recommandation manga pour {user} : une lecture à découvrir et à débattre dans le salon dédié.'],
    ['opening-du-jour', 'Partage l’opening du jour', 'Opening du jour pour {user} ! Balance ton générique préféré et fais découvrir de nouvelles pépites.'],
    ['cosplay', 'Montre ton cosplay ou ton fan-art', 'Cosplay et fan-art de {user} ! Partage ta création, ton personnage et les détails de ta réalisation.'],
  ],
  dev: [
    ['debug-express', 'Demande de l’aide sur un bug', '{user} a un bug ? Décris le problème, le code et ce que tu as déjà essayé. La communauté arrive.'],
    ['projet-du-jour', 'Présente ton projet du jour', 'Projet du jour de {user} ! Montre ton avancement, tes choix techniques et ce qu’il te reste à faire.'],
    ['veille-dev', 'Reçois la veille tech du jour', 'La veille tech de {user} est prête : un outil, une actu et une bonne pratique à tester aujourd’hui.'],
  ],
  chill: [
    ['humeur-du-jour', 'Partage ton humeur du jour', 'Comment va {user} aujourd’hui ? Partage ton humeur et prends un moment pour souffler.'],
    ['playlist-chill', 'Découvre la playlist chill', 'La playlist chill de **{server}** est prête. Pose-toi, écoute et partage ton son doux du moment.'],
    ['moment-calme', 'Lance un moment calme et bienveillant', 'Moment calme lancé par {user}. Pose ton téléphone, respire et partage une pensée positive.'],
    ['serie-du-soir', 'Choisis la série ou le film du soir', 'Série du soir pour {user} ! Propose un titre, un genre et une ambiance pour la soirée détente.'],
  ],
  roleplay: [
    ['fiche-personnage', 'Crée ou affiche ta fiche de personnage', 'Fiche de personnage de {user} : nom, histoire, caractère et objectif. Le lore n’attend que toi.'],
    ['lore-du-jour', 'Découvre le lore du jour', 'Le lore du jour pour {user} : une légende, un secret et une piste à explorer dans l’univers du serveur.'],
    ['scene-rapide', 'Lance une scène rapide', 'Scène rapide lancée ! {user}, choisis un lieu, une intention et un premier geste pour démarrer l’histoire.'],
  ],
  community: [
    ['idee-serveur', 'Propose une idée pour le serveur', '{user} a une idée pour **{server}** ! Partage-la, la communauté vote et l’équipe étudie les meilleures propositions.'],
    ['evenement', 'Découvre le prochain événement', 'Le prochain événement de **{server}** arrive ! {user}, consulte le calendrier et prépare-toi.'],
    ['coup-de-coeur', 'Partage ton coup de cœur', 'Coup de cœur de {user} ! Une découverte, une œuvre ou une personne à mettre en avant aujourd’hui.'],
  ],
};

function buildCommands(theme, botName, memberRole, scale = 'standard') {
  const universal = [
    planCommand(theme, botName, 'accueil', 'Affiche le message d’accueil et les infos clés', `Bienvenue {user} sur **{server}** ! Tu as maintenant le rôle ${memberRole}. Lis les règles, présente-toi et rejoins la conversation.`),
    planCommand(theme, botName, 'carte-du-serveur', 'Découvre les salons, les rôles et l’ambiance du serveur', `Voici la carte de **{server}** : accueil, quartier général, salons du thème, progression, événements et support. Tout est pensé pour que tu trouves ta place.`, { cooldown: 5 }),
    planCommand(theme, botName, 'profil', 'Affiche ta carte de membre', `{user}, tu es niveau **{level}** avec **{xp} XP**. Continue à discuter pour débloquer de nouvelles récompenses.`, { cooldown: 5, embedDescription: 'Ta progression, ton XP et ton niveau en un coup d’œil.' }),
    planCommand(theme, botName, 'aide', 'Ouvre le guide des commandes et des salons', `Besoin d’un coup de main, {user} ? Utilise les salons d’entraide, ouvre un ticket dans #support, et découvre les commandes du serveur avec /aide.`, { cooldown: 3, embedDescription: 'Les commandes principales, les salons utiles et le contact du staff.' }),
    planCommand(theme, botName, 'sondage', 'Lance un sondage élégant pour la communauté', `Sondage lancé par {user} ! Donne ton avis, vote et découvre le résultat avec la communauté.`, { cooldown: 15, embedDescription: 'Pose une question claire, puis laisse la communauté voter.' }),
    planCommand(theme, botName, 'classement', 'Affiche le top des membres les plus actifs', `Le classement de **{server}** arrive ! Les membres les plus actifs grimpent en XP et débloquent des rôles exclusifs.`, { cooldown: 10, embedDescription: 'Les membres les plus actifs du serveur, classés par XP.' }),
    planCommand(theme, botName, 'rituel-du-jour', 'Récupère ton bonus quotidien', `Ton rituel du jour est prêt, {user} ! Passe dire bonjour, gagne de l’XP et reviens demain pour continuer ta série.`, { cooldown: 10, embedDescription: 'Un bonus quotidien pour revenir, gagner de l’XP et garder ta série.', variantMode: true, variants: ['Ton rituel du jour est prêt, {user} ! Passe dire bonjour, gagne de l’XP et reviens demain pour continuer ta série.', 'Petit rituel accompli, {user} ! Un message, un peu d’XP et ta série continue.', 'C’est l’heure de ton rituel, {user} ! Montre-toi, gagne ton bonus et reviens demain.'] }),
    planCommand(theme, botName, 'regles', 'Affiche les règles du serveur en version claire', `Les règles de **{server}** : respect, bienveillance, pas de spam, pas de liens douteux et amusement maximal. Lis #règles pour la version complète.`, { cooldown: 5, embedDescription: 'Respect, bienveillance, pas de spam et pas de liens douteux. La version complète est dans #règles.' }),
    planCommand(theme, botName, 'support', 'Ouvre un ticket ou contacte l’équipe', `Besoin d’aide, {user} ? Ouvre un ticket dans #support ou contacte un membre du staff. L’équipe de **{server}** arrive.`, { cooldown: 10, embedDescription: 'Ouvre un ticket privé ou contacte le staff avec une capture et l’heure du problème.' }),
    planCommand(theme, botName, 'statistiques', 'Affiche les chiffres et l’activité du serveur', `Voici les statistiques de **{server}**, {user} : membres, messages, tickets et activité. Les chiffres sont calculés en temps réel par KyllBot.`, { cooldown: 10, embedDescription: 'Membres, messages, tickets et activité du serveur, calculés en temps réel.' }),
    planCommand(theme, botName, 'service', 'Découvre le système de service de l’équipe', `Le système de service est actif sur **{server}**. Utilise /service-start pour commencer, /service-stop pour terminer, /chrono-en-ligne pour voir le tableau en direct et /service-classement pour le classement.`, { cooldown: 5, embedDescription: 'Pointage de service, temps en ligne et classement de l’équipe.' }),
    planCommand(theme, botName, 'roles', 'Affiche les rôles disponibles et comment les obtenir', `Les rôles de **{server}** sont disponibles dans #rôles, {user}. Choisis tes préférences, active les annonces et personnalise ton profil.`, { cooldown: 5, embedDescription: 'Choisis tes rôles, active les annonces et personnalise ton profil.' }),
    planCommand(theme, botName, 'presentation', 'Explique comment se présenter dans le serveur', `Pour te présenter, {user}, ouvre #présentations et partage ton pseudo, ce que tu aimes, pourquoi tu nous rejoins et un fun fact.`, { cooldown: 5, embedDescription: 'Pseudo, passions, raison de ta venue et un fun fact : tout pour te présenter.' }),
    planCommand(theme, botName, 'signaler', 'Guide vers le bon salon pour signaler un problème', `Un problème, {user} ? Ouvre un ticket dans #support ou utilise #signaler. Décris la situation avec une capture et l’heure exacte.`, { cooldown: 10, embedDescription: 'Décris le problème, joins une capture et indique l’heure exacte.' }),
    planCommand(theme, botName, '8ball', 'Pose une question à la boule de cristal', '🎱 La boule réfléchit…', {
      cooldown: 4,
      embedDescription: 'Pose une question fermée (oui/non) et la boule te répond.',
      variantMode: true,
      variants: ['🎱 Oui, absolument !', '🎱 Non, pas maintenant.', '🎱 Peut-être… demande encore plus tard.', '🎱 C’est certain.', '🎱 Les astres disent non.', '🎱 Très bonne idée !'],
    }),
    planCommand(theme, botName, 'pileouface', 'Lance une pièce pour choisir', '🪙 **Pile !**', {
      cooldown: 3,
      embedDescription: 'Lance une pièce virtuelle pour trancher une décision.',
      variantMode: true,
      variants: ['🪙 **Pile !**', '🪙 **Face !**'],
    }),
  ];
  const themed = (THEME_COMMANDS[theme.key] || THEME_COMMANDS.community).map(([name, description, response]) =>
    planCommand(theme, botName, name, description, response),
  );
  const essentialNames = ['accueil', 'aide', 'regles', 'support', 'profil', 'sondage'];
  const essential = essentialNames
    .map((name) => universal.find((command) => command.name === name))
    .filter(Boolean);
  const rest = universal.filter((command) => !essential.includes(command));
  const themedCount = scale === 'mini' ? 1 : scale === 'full' ? 4 : 2;
  return [...essential, ...themed.slice(0, themedCount), ...rest].slice(0, MAX_COMMANDS);
}

function replaceFlowStrings(value, replacements) {
  if (typeof value === 'string') {
    let next = value;
    for (const [from, to] of Object.entries(replacements)) {
      if (!from || to === undefined || to === null) continue;
      next = next.split(from).join(String(to));
    }
    return next;
  }
  if (Array.isArray(value)) return value.map((entry) => replaceFlowStrings(entry, replacements));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, replaceFlowStrings(entry, replacements)]));
  }
  return value;
}

function buildFlows(theme, memberRole, staffRoles, supportCategory, botName, botRole, wants = {}) {
  const welcome = sanitizeFlow({
    name: `🚪 Sas d’arrivée ・ ${theme.label}`,
    description: `Accueil automatique, rôle ${memberRole} et message privé de bienvenue.`,
    trigger: { type: 'join' },
    blocks: [
      { type: 'typing', seconds: 2 },
      {
        type: 'message',
        channel: '#bienvenue',
        text: `Bienvenue {{user.mention}} sur **{{server.name}}** ! Tu es maintenant ${memberRole}. Lis #règles, présente-toi dans #présentations et viens dire bonjour dans #général.`,
      },
      { type: 'role', action: 'add', role: memberRole },
      { type: 'dm', text: `Salut {{user.name}}, bienvenue sur {{server.name}} ! Ton rôle ${memberRole} est activé. À très vite dans les salons.` },
      { type: 'react', emoji: '👋' },
    ],
  });

  const verification = flowTemplate('verification', botName);
  verification.name = `✅ Sas de vérification ・ ${theme.label}`;
  verification.description = 'Un bouton de vérification, une fiche rapide et le rôle de membre à la clé.';
  verification.blocks = replaceFlowStrings(verification.blocks, {
    '#bienvenue': '#bienvenue',
    '#logs': '#logs',
    'Vérifié': memberRole,
  });

  const ticket = flowTemplate('ticket', botName);
  ticket.name = `🎫 Guichet privé ・ ${theme.label}`;
  ticket.description = 'Ouvre un ticket privé avec le staff, avec journalisation et limite par membre.';
  ticket.blocks = ticket.blocks.map((block) =>
    block.type === 'ticket'
      ? {
          ...block,
          category: supportCategory,
          staffRoles: staffRoles.length ? staffRoles : ['Support'],
          logChannel: '#logs',
          reason: 'Demande d’aide',
          welcomeMessage: `Ton ticket est ouvert. Décris ta demande, l’équipe ${staffRoles.join(' / ') || 'support'} arrive.`,
          namePrefix: 'ticket',
          maxOpen: 1,
        }
      : block,
  );

  const giveaway = flowTemplate('giveaway', botName);
  giveaway.name = `🎉 Roue des cadeaux ・ ${theme.label}`;
  giveaway.description = 'Un tirage avec réaction, sondage et annonce automatique.';

  let themeFlow;
  let themeFlowKey = 'booster';
  if (['study', 'anime', 'roleplay'].includes(theme.key)) {
    themeFlowKey = 'quiz';
    themeFlow = flowTemplate('quiz', botName);
    themeFlow.name = `🧠 Quiz éclair ・ ${theme.label}`;
    themeFlow.description = 'Un quiz rapide pour tester les connaissances et gagner de l’XP.';
  } else if (['gaming', 'dev'].includes(theme.key)) {
    themeFlowKey = 'moderation';
    themeFlow = flowTemplate('moderation', botName);
    themeFlow.name = `🛡️ Bouclier des liens ・ ${theme.label}`;
    themeFlow.description = 'Filtre les liens et les invitations avec une réponse automatique.';
    themeFlow.blocks = replaceFlowStrings(themeFlow.blocks, { Membre: memberRole });
  } else if (theme.key === 'business') {
    themeFlowKey = 'service';
    themeFlow = flowTemplate('servicechrono', botName);
    themeFlow.name = `⏱️ Chrono de service ・ ${theme.label}`;
    themeFlow.description = 'Un chrono de service pour suivre les sessions de l’équipe.';
  } else {
    themeFlow = flowTemplate('booster', botName);
    themeFlow.name = `💜 Élan des boosts ・ ${theme.label}`;
    themeFlow.description = 'Remercie automatiquement les membres qui boostent le serveur.';
  }

  const botguard = flowTemplate('botguard', botName);
  botguard.name = `🤖 Bouclier anti-bots ・ ${theme.label}`;
  botguard.description = 'Analyse les comptes suspects et isole les arrivées à risque.';

  const botjoin = flowTemplate('botjoin', botName);
  botjoin.name = `🤝 Arrivée d’un bot ・ ${theme.label}`;
  botjoin.description = 'Journalise l’arrivée d’un bot et lui donne le rôle dédié.';
  botjoin.blocks = replaceFlowStrings(botjoin.blocks, { '#logs': '#logs', 'Bots': botRole });

  const raidAlert = flowTemplate('automation', botName);
  raidAlert.name = `🚨 Alerte anti-raid ・ ${theme.label}`;
  raidAlert.description = 'Prévient le staff et journalise chaque déclenchement anti-raid.';
  raidAlert.blocks = replaceFlowStrings(raidAlert.blocks, { '#logs': '#logs' });

  const serviceStart = sanitizeFlow({
    name: `🟢 Prise de service ・ ${theme.label}`,
    description: 'Démarre une session de service et prévient l’équipe.',
    trigger: { type: 'slash', command: 'service-start' },
    blocks: [
      {
        type: 'serviceStart',
        channel: '#logs',
        startText: '🟢 {{user.mention}} a pris son service. Bon courage !',
        alreadyText: '⚠️ {{user.mention}} est déjà en service.',
        ephemeral: true,
      },
    ],
  });

  const serviceStop = sanitizeFlow({
    name: `🔴 Fin de service ・ ${theme.label}`,
    description: 'Termine une session de service et enregistre le temps.',
    trigger: { type: 'slash', command: 'service-stop' },
    blocks: [
      {
        type: 'serviceStop',
        channel: '#logs',
        stopText: '🔴 {{user.mention}} a terminé son service. Merci pour ton aide !',
        emptyText: '⚠️ {{user.mention}} n’a pas de service en cours.',
        ephemeral: true,
      },
    ],
  });

  const serviceOnline = flowTemplate('serviceonline', botName);
  serviceOnline.name = `🟢 Chrono en ligne ・ ${theme.label}`;
  serviceOnline.description = 'Affiche en direct qui est en service et depuis combien de temps.';
  serviceOnline.blocks = serviceOnline.blocks.map((block) => ({ ...block, channel: '#logs' }));

  const serviceLeaderboard = sanitizeFlow({
    name: `🏆 Classement du service ・ ${theme.label}`,
    description: 'Affiche les membres qui ont le plus aidé cette période.',
    trigger: { type: 'slash', command: 'service-classement' },
    blocks: [
      {
        type: 'serviceLeaderboard',
        channel: '#logs',
        title: '🏆 Classement du service',
        top: 10,
      },
    ],
  });

  const core = [welcome, verification, ticket];
  if (wants.giveaway) core.push(giveaway);
  if (themeFlowKey !== 'booster' || wants.booster) core.push(themeFlow);
  const extras = [botguard, botjoin, raidAlert, serviceStart, serviceStop, serviceOnline, serviceLeaderboard];
  return [...core, ...extras]
    .slice(0, MAX_FLOWS)
    .map((flow) => sanitizeFlow(flow, null));
}

function buildAutomations(theme, memberRole, staffRoles, botName, supportCategory, homeCategory = 'Accueil') {
  const automations = [
    {
      type: 'welcome',
      label: `👋 Accueil ・ ${theme.label}`,
      enabled: true,
      config: {
        channel: '#bienvenue',
        category: homeCategory,
        message: `Bienvenue {user} sur **{server}** ! Lis #règles, présente-toi dans #présentations et rejoins la conversation. 🎉`,
      },
    },
    {
      type: 'autorole',
      label: `🎭 Rôle ・ ${memberRole}`,
      enabled: true,
      config: { roles: [memberRole], category: homeCategory },
    },
    {
      type: 'levels',
      label: `📈 Progression ・ ${theme.label}`,
      enabled: true,
      config: { channel: '#niveaux', xpPerMessage: 15 },
    },
    { type: 'logs', label: '📝 Journal • Staff', enabled: true, config: { channel: '#logs' } },
    { type: 'antiSpam', label: '🚫 Anti-spam • Rapide', enabled: true, config: { channel: '#général', threshold: 5 } },
    {
      type: 'autoMod',
      label: '🛡️ AutoMod • Bouclier',
      enabled: true,
      config: {
        blockLinks: true,
        blockInvites: true,
        blockNitro: true,
        blockBadWords: true,
        badWords: 'scam, arnaque, free nitro, hack, cheat',
        blockCaps: true,
        capsThreshold: 80,
        blockMentions: true,
        maxMentions: 5,
        blockRepeat: true,
        repeatWindow: 15,
        blockZalgo: true,
        blockEmojiSpam: true,
        action: 'timeout',
        timeoutMinutes: 10,
        warnMessage: 'Ce message ne respecte pas les règles du serveur.',
        exemptRoles: staffRoles,
        logChannel: '#logs',
      },
    },
    {
      type: 'antiRaid',
      label: '🚨 Anti-raid • Vigie',
      enabled: true,
      config: { joinThreshold: 8, joinWindow: 10, minAccountAgeDays: 7, action: 'kick', lockdown: true, logChannel: '#logs' },
    },
    {
      type: 'ticketPanel',
      label: `🎫 Tickets ・ ${theme.label}`,
      enabled: true,
      config: {
        channel: '#support',
        category: supportCategory,
        staffRoles,
        deniedRoles: [],
        logChannel: '#logs',
        panelTitle: `🎫 Support ・ ${theme.label}`,
        panelMessage: `Besoin d’aide sur **${botName}** ? Clique sur le bouton pour ouvrir un ticket privé avec l’équipe.`,
        buttonLabel: 'Ouvrir mon ticket',
        reason: 'Demande d’aide',
        welcomeMessage: 'Ton ticket est ouvert. Décris ta demande, un membre de l’équipe arrive.',
        namePrefix: 'ticket',
        maxOpen: 1,
      },
    },
    {
      type: 'botGuard',
      label: '🤖 Bouclier • Anti-bots',
      enabled: true,
      config: {
        minAccountAgeDays: 3,
        requireAvatar: true,
        suspiciousNames: true,
        blockBotAccounts: true,
        scoreThreshold: 5,
        action: 'timeout',
        timeoutMinutes: 60,
        logChannel: '#logs',
        scanMessages: true,
      },
    },
  ];

  automations.push({
    type: 'reminders',
    label: `⏰ Rappels ・ ${theme.label}`,
    enabled: true,
    config: { channel: '#annonces', cron: 'lundi 09:00' },
  });
  automations.push({
    type: 'repair',
    label: '🔧 Réparation • Salons & rôles',
    enabled: true,
    config: {
      channelDeleteThreshold: 3,
      roleDeleteThreshold: 2,
      windowSeconds: 60,
      restoreMessages: true,
      repairChannels: true,
      repairRoles: true,
      logChannel: '#logs',
    },
  });

  return automations.slice(0, MAX_AUTOMATIONS);
}

export const ROLE_ALIAS_GROUPS = {
  owner: ['fondateur', 'fondatrice', 'owner', 'proprietaire', 'proprio', 'directeur', 'directrice'],
  admin: ['administrateur', 'administratrice', 'admin', 'admins', 'gerant', 'gestionnaire'],
  mod: ['moderateur', 'moderatrice', 'modo', 'modos', 'mod', 'mods', 'surveillant', 'surveillante'],
  staff: ['support', 'staff', 'helper', 'helpers', 'soutien', 'assistance'],
  teacher: ['professeur', 'professeurs', 'prof', 'profs', 'formateur', 'formatrice', 'mentor', 'mentors', 'tuteur', 'tuteurs'],
  member: [
    'membre', 'membres', 'member', 'members', 'joueur', 'joueuse', 'joueurs', 'joueuses',
    'eleve', 'eleves', 'etudiant', 'etudiante', 'etudiants', 'etudiantes', 'client', 'clients',
    'abonne', 'abonnes', 'fan', 'fans', 'invite', 'invites', 'guest', 'guests', 'visiteur', 'visiteurs',
  ],
  bot: ['bot', 'bots', 'robot', 'robots'],
};

export function roleKey(name) {
  for (const word of plainName(name).split(/\s+/).filter(Boolean)) {
    for (const [key, aliases] of Object.entries(ROLE_ALIAS_GROUPS)) {
      if (aliases.includes(word)) return key;
    }
  }
  return '';
}

export const singularName = (value) => plainName(value).replace(/(?:s|x)$/, '');

const CATEGORY_REQUIRED_CHANNELS = {
  home: new Set(['annonces', 'regles', 'bienvenue', 'roles', 'verification']),
  general: new Set(['general']),
  staff: new Set(['logs', 'signalements', 'notes-staff']),
  support: new Set(['support', 'bugs', 'idees']),
};

const CATEGORY_OPTIONAL_CHANNELS = {
  home: { faq: /faq|question/, boosters: /boost/ },
  general: {
    suggestions: /suggestion|idee/,
    memes: /meme|humour/,
    entraide: /entraide/,
    'coups-de-coeur': /coup de coeur|recommandation/,
    questions: /question/,
    partage: /partage/,
    clips: /clip/,
    'hors-sujet': /hors sujet|detente/,
    'commandes-bot': /commande/,
    presentations: /presentation|presente|bienvenue|accueil|arriv|nouveau/,
  },
  staff: {},
  support: {},
};

function trimCategoriesForRequest(categories, plainText, wantsVoice) {
  const enabled = {
    progression: /niveau|niveaux|\bxp\b|classement|progression|badge|recompense|statistique/.test(plainText),
    events: /evenement|event|giveaway|concours|tournoi|sondage|calendrier/.test(plainText),
    resources: /ressource|guide|lien|astuce|archive|tutoriel/.test(plainText),
  };
  // « sans commandes » : le salon des commandes du bot n'a plus de raison d'être.
  const noCommands = /\b(sans|pas de|aucune?|zero)\b[^.]{0,24}\bcommandes?\b/.test(plainText);
  return (categories || [])
    .filter((category) => {
      if (category.key === 'voice') return wantsVoice;
      if (category.key in enabled) return enabled[category.key];
      return true;
    })
    .map((category) => {
      const required = CATEGORY_REQUIRED_CHANNELS[category.key];
      if (!required) return category;
      const optional = CATEGORY_OPTIONAL_CHANNELS[category.key] || {};
      const channels = (category.channels || []).filter((channel) => {
        if (channel.custom) return true;
        const key = plainName(channel.name).replace(/\s+/g, '-');
        if (required.has(key)) return true;
        if (noCommands && key === 'commandes-bot') return false;
        const pattern = optional[key];
        return pattern ? pattern.test(plainText) : false;
      });
      return { ...category, channels };
    })
    .filter((category) => (category.channels || []).length);
}

function reconcileChannelRefs(plan) {
  const channels = (plan.categories || []).flatMap((category) => (category.channels || []).map((channel) => channel.name));
  const byPlain = new Map(channels.map((name) => [plainName(name), name]));
  const fallback = byPlain.get('general') || channels.find((name) => plainName(name) === 'presentations') || channels[0] || '';
  const fixText = (text) =>
    text.replace(/#([\p{L}\p{N}_-]+)/gu, (match, name) => {
      const target = byPlain.get(plainName(name));
      if (target) return `#${target}`;
      return fallback ? `#${fallback}` : match;
    });
  const fix = (value) => {
    if (typeof value === 'string') return fixText(value);
    if (Array.isArray(value)) return value.map(fix);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, fix(entry)]));
    }
    return value;
  };
  return {
    ...plan,
    flows: fix(plan.flows || []),
    automations: fix(plan.automations || []),
  };
}

export function findThemeByText(text) {
  const value = normalize(text);
  if (!value) return null;
  let best = null;
  let bestScore = 0;
  for (const theme of THEMES) {
    let score = 0;
    for (const keyword of theme.keywords) {
      const normalized = normalize(keyword);
      if (!normalized || keywordIndex(value, normalized) < 0) continue;
      score += GENERIC_THEME_WORDS.has(normalized) ? 1 : keyword.includes(' ') ? 3 : 2;
    }
    if (score > bestScore) {
      best = theme;
      bestScore = score;
    }
  }
  return best;
}

export function buildServerPlan(prompt, { botName = 'KyllBot', serverName = '', styles = {}, styleSeed = '', existing = null, theme: themeKey = '', keywordText = '', keepRoles = [] } = {}) {
  const text = String(prompt || '').trim();
  const game = detectGame(text);
  const forced = themeKey ? THEMES.find((entry) => entry.key === themeKey) : null;
  const theme = forced || (game ? THEMES.find((entry) => entry.key === 'gaming') || pickTheme(text) : pickTheme(text));
  const explicitRoleNames = extractList(
    text,
    /(?:^|[\s,;:;])(?:r[ôo]les?|grades?)(?=\s|:|$)\s*(?::|=|sont|avec|pour|comme)?\s*([^.;\n]+?)(?=(?:,?\s*(?:et\s+)?(?:des\s+)?(?:salons?|vocaux?|cat[ée]gories?|commandes?|flux|automatisations?|th[èe]me|avec|sans|dont)\b)|[.;\n]|$)/i,
    { stripArticles: true },
  )
    .filter((name) => !/^(?:salons?|vocaux?|cat[ée]gories?|commandes?|flux|automatisations?|th[èe]me|avec|sans|dont|serveur|plus|moins)\b/i.test(name))
    .filter((name) => !isJunkPlanName(name));
  const explicitChannelNames = dedupeBy(
    [
      ...[...text.matchAll(/#([\p{L}\p{N}_-]{2,32})/gu)].map((match) => match[1]),
      ...extractList(text, /(?:salons?|channels?)\s*(?::|=)\s*([^.;\n]+)/i, { stripArticles: true }),
      ...extractList(
        text,
        /(?:avec\s+)?(?:des\s+)?salons?\s+(?!:|=)([^.;\n]+?)(?=(?:,?\s*(?:et\s+)?(?:des\s+)?(?:r[ôo]les?|grades?|cat[ée]gories?|commandes?|vocaux?|flux|automatisations?)\b)|[.;\n]|$)/i,
        { stripArticles: true },
      ),
      // « un salon pour les entraînements », « des salons sur la musique »
      ...[...text.matchAll(/salons?\s+(?:pour|sur|autour\s+de|consacr[ée]s?\s+[àa])\s+([^.,;\n]+?)(?=\s+(?:th[èe]me|avec|sans|dont|serveur|salons?|r[ôo]les?|grades?|cat[ée]gories?|commandes?|vocaux?|flux|automatisations?)\b|[.,;\n]|$)/gi)]
        .map((match) => cleanLabel(String(match[1] || '').replace(/^(?:(?:les?|la|des|un|une|mes|tes|nos)\s+)+/i, ''), 34)),
    ]
    .filter((name) => !isJunkPlanName(name))
    // Un vrai nom de salon ne contient pas le mot « salon » ou « rôle » :
    // sinon « ajoute des salons pour X » devenait un salon nommé « ajoute des salons… ».
    .filter((name) => !/\b(salons?|roles?|cat[ée]gories?|commandes?)\b/i.test(name))
    // Et il reste court : trois mots maximum, comme un vrai nom de salon.
    .filter((name) => String(name).split(/[\s-]+/).filter(Boolean).length <= 3),
    (name) => plainName(name),
  );
  const explicitCategories = dedupeBy(
    [
      ...extractList(text, /(?:cat[ée]gories?)\s*(?::|=)\s*([^.;\n]+)/i),
      ...extractList(
        text,
        /(?:avec\s+)?(?:des\s+)?cat[ée]gories?\s+(?!:|=)([^.;\n]+?)(?=(?:,?\s*(?:et\s+)?(?:des\s+)?(?:salons?|r[ôo]les?|commandes?)\b)|[.;\n]|$)/i,
      ),
    ],
    (name) => plainName(name),
  );
  const scale = detectScale(text);
  const requested = detectRequestedCounts(text);
  const existingItems = normalizeExistingItems(existing);
  const exclusions = detectExclusions(text);
  const excludedKeys = new Set(exclusions.map((entry) => entry.key));
  const wantsVoice = !excludedKeys.has('voice') && /\b(?:vocal|vocaux|voix|voice)\b/.test(normalize(text));
  const requestedStyles = sanitizePlanStyles(styles);
  const autoStyles = requestedStyles.manual ? requestedStyles : chooseAutoStyles(theme, { scale }, text, styleSeed);
  const intent = {
    scale,
    scaleLabel: SCALE_LABELS[scale],
    theme: theme.label,
    game: game?.name || '',
    wantsVoice,
    exclusions,
    styles: {
      roles: autoStyles.roles,
      categories: autoStyles.categories,
      channels: autoStyles.channels,
      serverName: autoStyles.serverName,
    },
    detected: {
      roles: explicitRoleNames.length,
      channels: explicitChannelNames.length,
      categories: explicitCategories.length,
    },
    explicitRoles: explicitRoleNames.slice(0, 8),
    explicitChannels: explicitChannelNames.slice(0, 8),
  };
  const limits = SCALE_LIMITS[scale] || SCALE_LIMITS.standard;

  // Les mots-clés du prompt d'origine décident des salons facultatifs : sans
  // ça, « combien de salons ? » dans le chat changeait la structure du plan.
  const plainText = normalize(text);
  const plainKeywords = keywordText ? normalize(keywordText) : plainText;
  const wantsOwner = /\b(?:fondateur|owner|proprietaire|directeur|direction)\b/.test(plainText);
  const wantsGuest = /\b(?:invite|invites|guest|visiteur|public)\b/.test(plainText);
  const wantsAnnouncements = /\b(?:annonce|annonces|news|actualite|actualites)\b/.test(plainText);
  const wantsEvents = /\b(?:evenement|evenements|event|events|giveaway|concours|tournoi|tournois)\b/.test(plainText);

  const explicitKeys = new Set(explicitRoleNames.map(roleKey).filter(Boolean));
  const explicitCovers = (key) => explicitKeys.has(key);
  const hasPlainExplicit = explicitRoleNames.some((name) => {
    const key = roleKey(name);
    return !key || key === 'member' || key === 'teacher';
  });
  const essentialRoles = [
    ...(explicitCovers('admin') ? [] : [makeRole('Administrateur', 'admin')]),
    ...(explicitCovers('mod') ? [] : [makeRole('Modérateur', 'mod')]),
    ...(explicitCovers('staff') ? [] : [makeRole('Support', 'support')]),
    ...(explicitCovers('bot') ? [] : [makeRole('Bot', 'bot')]),
  ];
  const optionalRoles = [
    ...(wantsOwner && !explicitCovers('owner') ? [makeRole('Fondateur', 'owner')] : []),
    ...(explicitCovers('member') || hasPlainExplicit ? [] : [makeRole(theme.member, roleStyleFor(theme.member, 'member'))]),
    ...(wantsAnnouncements && !explicitRoleNames.length ? [makeRole('Annonces', 'notifications')] : []),
    ...(wantsEvents && !explicitRoleNames.length ? [makeRole('Événements', 'events')] : []),
    ...(wantsGuest && !explicitCovers('member') ? [makeRole('Invité', 'guest')] : []),
  ];
  const catalogLookup = new Set(
    theme.roleCatalog ? [...theme.roleCatalog.grades, ...theme.roleCatalog.specialties].map((name) => singularName(name)) : [],
  );
  const canonicalRoleName = new Map();
  for (const name of [
    theme.member,
    ...(theme.extraRoles || []).map((role) => role.name),
    ...(theme.roleCatalog ? [...theme.roleCatalog.grades, ...theme.roleCatalog.specialties] : []),
    ...(game?.roles || []).map((role) => role.name),
  ]) {
    const key = singularName(name);
    if (key && !canonicalRoleName.has(key)) canonicalRoleName.set(key, name);
  }
  const seenCustomKeys = new Set();
  const customRoles = explicitRoleNames
    .filter((name) => {
      const key = roleKey(name);
      if (!key) return true;
      if (seenCustomKeys.has(key)) return false;
      seenCustomKeys.add(key);
      return true;
    })
    .map((name) => {
      const canonical = canonicalRoleName.get(singularName(name)) || capitalizeFr(singularRoleName(name));
      return makeRole(canonical, catalogLookup.has(singularName(canonical)) ? 'grade' : roleStyleFor(canonical));
    });
  // Rôles demandés dans un message précédent du chat : ils survivent aux
  // messages suivants (« plus de rôles » ne doit pas effacer « Coach »).
  const keptRoles = dedupeBy(
    (Array.isArray(keepRoles) ? keepRoles : [])
      .map((name) => String(name || '').trim())
      .filter(Boolean)
      .map((name) => canonicalRoleName.get(singularName(name)) || capitalizeFr(singularRoleName(stripNameEmoji(name)))),
    (name) => singularName(name),
  ).map((name) => makeRole(name, catalogLookup.has(singularName(name)) ? 'grade' : roleStyleFor(name)));
  intent.explicitRoles = dedupeBy(
    [...explicitRoleNames, ...keptRoles.map((role) => stripNameEmoji(role.name))],
    (name) => singularName(name),
  ).slice(0, 12);
  const needs = game && !WANTS_ALL_ROLES.test(normalize(text)) ? promptNeeds(text) : null;
  const allowRole = (name) => !needs || roleNeedAllowed(name, needs, game?.features);
  const catalogNames = theme.roleCatalog && scale !== 'mini'
    ? [...theme.roleCatalog.grades, ...theme.roleCatalog.specialties]
        .filter((name) => !explicitRoleNames.some((explicit) => singularName(explicit) === singularName(name)))
        .filter(allowRole)
    : [];
  const catalogRoles = catalogNames.map((name) => makeRole(name, 'grade'));
  const themeRoles = catalogNames.length || game
    ? []
    : (theme.extraRoles || []).map((role) => makeRole(role.name, role.style));
  const gameRoles = (game?.roles || [])
    .filter((role) => {
      const key = roleKey(role.name);
      return !key || !explicitCovers(key);
    })
    .filter((role) => allowRole(role.name))
    .map((role) => makeRole(role.name, role.style));
  const requiredRoleNames = dedupeBy(
    [...explicitRoleNames, ...catalogNames, ...(game?.roles || []).map((role) => role.name)],
    (name) => singularName(name),
  );
  const roleBudget = Math.min(40, Math.max(ROLE_LIMITS[scale] || ROLE_LIMITS.standard, requiredRoleNames.length + optionalRoles.length + 4));
  const roles = trimRoles(
    padRoles(
      dedupeBy(
        [...essentialRoles, ...customRoles, ...keptRoles, ...catalogRoles, ...optionalRoles, ...themeRoles, ...gameRoles],
        (role) => singularName(role.name),
      ).slice(0, roleBudget),
      requested.roles,
      theme,
    ),
    requested.roles,
  );
  intent.requiredRoles = requiredRoleNames.slice(0, 40);
  intent.requested = requested;

  // La graine du brouillon (et non le texte du prompt) décide des variantes :
  // sans ça, chaque message du chat remélangeait les salons du plan.
  const variationRng = makeRng(hashString(`${styleSeed || text}|${theme.key}|${scale}|categories`));
  const rawCategories = limitPlanCategories(
    buildCategories(theme, game, explicitChannelNames, explicitCategories, variationRng),
    intent,
  );
  const styled = applyPlanStyles({ roles, categories: rawCategories }, autoStyles);
  const styledRoles = styled.roles;
  const cleanStyles = styled.styles || sanitizePlanStyles(autoStyles);
  const categories = shapeChannels(
    trimCategoriesForRequest(styled.categories, plainKeywords, wantsVoice),
    requested,
    limits,
    cleanStyles,
    wantsVoice,
    theme,
  );
  const memberRole = styledRoles.find((role) => plainName(role.name) === plainName(theme.member))?.name
    || styledRoles.find((role) => !(role.permissions || []).length)?.name
    || 'Membre';
  const staffRoles = styledRoles
    .filter((role) => plainName(role.name) !== 'bot')
    .filter((role) =>
      ['administrator', 'manageChannels', 'manageRoles', 'manageMessages', 'manageThreads', 'kickMembers', 'banMembers', 'moderateMembers'].some(
        (permission) => role.permissions.includes(permission),
      ),
    )
    .map((role) => role.name)
    .slice(0, 4);
  const supportCategory = categories.find((category) => category.key === 'support')?.name
    || categories.find((category) => plainName(category.name).includes('support'))?.name
    || 'Support';
  const homeCategory = categories.find((category) => category.key === 'home')?.name || categories[0]?.name || 'Accueil';
  // Une demande explicite de commandes n'est pas bridée par le format choisi :
  // seuls les commandes disponibles pour le thème limitent le total.
  const commandTarget = requested.commands || limits.commands;
  const commands = buildCommands(theme, botName, memberRole, scale).slice(0, commandTarget);
  const botRole = styledRoles.find((role) => plainName(role.name) === 'bot')?.name || '🤖 Bot';
  const wantsGiveaway = /giveaway|concours|tirage|lot(?:s)?\b|evenement/.test(plainText);
  const wantsBooster = /boost|nitro/.test(plainText);
  const flows = buildFlows(theme, memberRole, staffRoles, supportCategory, botName, botRole, { giveaway: wantsGiveaway, booster: wantsBooster }).slice(0, limits.flows);
  const automations = buildAutomations(theme, memberRole, staffRoles, botName, supportCategory, homeCategory).slice(0, limits.automations);
  const panels = limitPlanPanels(buildPanels(theme, categories, memberRole, botName, styledRoles), limits.panels);
  const live = buildLiveSystems(theme);
  const reconciled = reconcileChannelRefs({ categories, flows, automations });
  const guildName = cleanLabel(serverName, 100).length >= 2
    ? cleanLabel(serverName, 100)
    : suggestGuildName(botName, theme, cleanStyles.serverName, cleanStyles.custom, cleanStyles.recipes.serverName);
  const summary = text
    ? `${cleanLabel(text, 150)}${text.length > 150 ? '…' : ''}`
    : `Une base ${theme.label.toLowerCase()} prête pour ${botName}.`;

  const planOptions = {};
  if (excludedKeys.has('roles')) planOptions.roles = false;
  if (excludedKeys.has('commands')) planOptions.commands = false;
  if (excludedKeys.has('permissions')) planOptions.permissions = false;
  if (excludedKeys.has('panels')) planOptions.panels = false;
  if (excludedKeys.has('automations')) planOptions.automations = false;
  if (excludedKeys.has('flows')) planOptions.flows = false;
  return filterServerPlan({
    botName,
    requested,
    existing: { roles: existingItems.roles, channels: existingItems.channels },
    existingKeys: {
      roles: [...existingItems.roleKeys],
      channels: [...existingItems.channelKeys],
    },
    theme: {
      key: theme.key,
      label: theme.label,
      emoji: theme.emoji,
      accent: theme.accent,
      tagline: theme.tagline,
    },
    intent,
    styles: cleanStyles,
    guildName,
    summary,
    roles: styledRoles,
    categories,
    commands,
    flows: reconciled.flows,
    automations: reconciled.automations,
    panels,
    live,
  }, planOptions);
}
