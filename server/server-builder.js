const MAX_ROLES = 10;
const MAX_CATEGORIES = 8;
const MAX_CHANNELS = 30;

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
};

const THEMES = [
  {
    key: 'roleplay',
    label: 'Roleplay',
    emoji: '🎭',
    accent: '#b45cff',
    tagline: 'Un univers immersif avec des espaces pour le lore, les personnages et les scènes.',
    keywords: ['roleplay', 'role play', 'jeu de role', 'jdr', 'lore', 'personnage', 'personnages', 'donjon', 'mj', 'univers', 'rp'],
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
    keywords: ['etude', 'etudes', 'etudiant', 'etudiante', 'ecole', 'lycee', 'college', 'universite', 'formation', 'cours', 'revision', 'revisions', 'devoir', 'devoirs', 'apprendre', 'professeur', 'examens'],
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
    keywords: ['business', 'boutique', 'vente', 'vendre', 'client', 'clients', 'entreprise', 'freelance', 'service', 'prestation', 'commande', 'commandes', 'shop', 'marketing', 'commerce'],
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
    keywords: ['art', 'artiste', 'dessin', 'creation', 'creatif', 'creative', 'photo', 'video', 'montage', 'design', 'graphisme', 'ecriture', 'ecrivain', 'musique', 'dessinateur'],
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
    keywords: ['musique', 'music', 'chanteur', 'chanteuse', 'prod', 'beatmaker', 'dj', 'rap', 'rock', 'kpop', 'concert', 'instrument', 'guitare', 'piano'],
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
    key: 'anime',
    label: 'Anime',
    emoji: '🌸',
    accent: '#f472b6',
    tagline: 'Un coin pour les animés, les mangas, les cosplays et les théories.',
    keywords: ['anime', 'animes', 'manga', 'mangas', 'otaku', 'cosplay', 'japon', 'naruto', 'one piece', 'dragon ball', 'jujutsu', 'demon slayer'],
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
    keywords: ['dev', 'developpeur', 'developpement', 'code', 'coder', 'programmation', 'programmeur', 'python', 'javascript', 'web', 'html', 'css', 'ia', 'intelligence artificielle', 'hacking', 'cyber', 'robot'],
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
    keywords: ['gaming', 'game', 'gamer', 'jeu', 'jeux', 'jeu video', 'esport', 'fps', 'rpg', 'minecraft', 'roblox', 'fortnite', 'valorant', 'gta', 'lol', 'league of legends', 'apex', 'clash', 'pokemon', 'serveur de jeu'],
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
    key: 'chill',
    label: 'Chill',
    emoji: '🌙',
    accent: '#38bdf8',
    tagline: 'Un serveur calme et chaleureux pour discuter, partager et se détendre.',
    keywords: ['chill', 'detente', 'zen', 'calme', 'amis', 'amitie', 'lounge', 'discussion', 'discuter', 'papoter', 'communauté', 'communaute'],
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
    keywords: ['communaute', 'community', 'serveur', 'discord', 'groupe', 'equipe', 'club', 'association'],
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

const GAME_PRESETS = [
  { match: /minecraft|redstone|skyblock|survie|build/, name: 'Minecraft', emoji: '⛏️', channels: ['minecraft', 'redstone', 'build', 'serveurs'], roles: [{ name: '⛏️ Builder', style: 'artist' }, { name: '⚔️ PvP', style: 'player' }] },
  { match: /roblox/, name: 'Roblox', emoji: '🟥', channels: ['roblox', 'avatar', 'jeux-roblox', 'entraide'], roles: [{ name: '🟥 Robloxien', style: 'player' }] },
  { match: /fortnite/, name: 'Fortnite', emoji: '🏗️', channels: ['fortnite', 'build', 'duos', 'tournois'], roles: [{ name: '🏗️ Builder', style: 'player' }] },
  { match: /valorant/, name: 'Valorant', emoji: '🎯', channels: ['valorant', 'rank-up', 'équipes', 'clips'], roles: [{ name: '🎯 Radiant', style: 'player' }] },
  { match: /gta|fivem/, name: 'GTA / FiveM', emoji: '🚗', channels: ['gta', 'fivem', 'serveurs', 'clips'], roles: [{ name: '🚗 Pilote', style: 'player' }] },
  { match: /league of legends|\blol\b/, name: 'League of Legends', emoji: '⚔️', channels: ['lol', 'duo', 'ranked', 'clips'], roles: [{ name: '⚔️ Challenger', style: 'player' }] },
  { match: /apex/, name: 'Apex Legends', emoji: '🪂', channels: ['apex', 'escouades', 'ranked', 'clips'], roles: [{ name: '🪂 Légende', style: 'player' }] },
  { match: /pokemon|pokémon/, name: 'Pokémon', emoji: '⚡', channels: ['pokemon', 'échanges', 'combats', 'shiny'], roles: [{ name: '⚡ Dresseur', style: 'player' }] },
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
  const label = cleanLabel(name);
  return hasEmoji(label) ? label : `${emoji} ${label}`.trim();
}

function extractList(prompt, pattern) {
  const match = String(prompt || '').match(pattern);
  if (!match?.[1]) return [];
  return match[1]
    .split(/\s*(?:,|;|\/|\+|\bet\b|\n)\s*/i)
    .map((entry) => cleanLabel(entry, 34))
    .filter(
      (entry) =>
        entry.length >= 2 &&
        !/^(?:des?|les?|un|une|avec|pour|sur|dans|mon|ma|mes|ton|ta|tes|du|de la)\s+/i.test(entry) &&
        !/^(?:serveur|serveurs|salon|salons|role|roles|rôle|rôles|catégorie|catégories)$/i.test(entry),
    );
}

function pickTheme(prompt) {
  const text = normalize(prompt);
  let best = THEMES[THEMES.length - 1];
  let bestScore = 0;
  for (const theme of THEMES) {
    let score = 0;
    const seen = new Set();
    for (const keyword of theme.keywords) {
      const normalized = normalize(keyword);
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      if (text.includes(normalized)) score += keyword.includes(' ') ? 2 : 1;
    }
    if (score > bestScore) {
      best = theme;
      bestScore = score;
    }
  }
  return best;
}

function roleStyleFor(name, fallback = 'member') {
  const key = plainName(name);
  if (/fondateur|owner|proprietaire|directeur|chef/.test(key)) return 'owner';
  if (/admin|administrateur|gerant|manager/.test(key)) return 'admin';
  if (/modo|moderateur|staff|surveillant|responsable|gestion/.test(key)) return 'mod';
  if (/prof|professeur|teacher|formateur|mentor|coach|mj|maitre/.test(key)) return 'teacher';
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

function makeRole(name, styleKey) {
  const style = ROLE_STYLES[styleKey] || ROLE_STYLES.member;
  return {
    name: withEmoji(name, style.emoji),
    color: style.color,
    permissions: [...style.permissions],
    hoist: style.hoist,
    mentionable: ['member', 'player', 'student', 'client'].includes(styleKey),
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

function buildCategories(theme, game, explicitChannels, explicitCategories) {
  const categories = [
    {
      name: '📢 Accueil',
      channels: [
        { name: 'annonces', type: 'text', topic: 'Les annonces importantes du serveur.', access: 'readonly' },
        { name: 'règles', type: 'text', topic: 'Les règles à lire avant de participer.', access: 'readonly' },
        { name: 'bienvenue', type: 'text', topic: 'Souhaite la bienvenue aux nouveaux membres.', access: 'readonly' },
      ],
    },
    {
      name: '💬 Communauté',
      channels: [
        { name: 'général', type: 'text', topic: 'Le salon principal pour discuter.' },
        { name: 'présentations', type: 'text', topic: 'Présente-toi en quelques mots.' },
        { name: 'suggestions', type: 'text', topic: 'Propose tes idées pour le serveur.' },
        { name: 'mèmes', type: 'text', topic: 'Le meilleur du web, version communauté.' },
      ],
    },
    theme.category,
  ];

  if (game && theme.key === 'gaming') {
    categories.push({
      name: `${game.emoji} ${game.name}`,
      channels: game.channels.map((name) => ({
        name,
        type: 'text',
        topic: `Tout sur ${game.name} : sessions, astuces et partages.`,
      })).concat([{ name: `🔊 ${game.name}`, type: 'voice' }]),
    });
  }

  const knownChannels = new Set(
    categories.flatMap((category) => (category.channels || []).map((channel) => plainName(channel.name))),
  );
  const customChannels = explicitChannels.filter((name) => !knownChannels.has(plainName(name)));
  if (customChannels.length) {
    categories.push({
      name: '✨ Tes salons',
      channels: customChannels.map((name) => ({
        name: channelSlug(name),
        type: 'text',
        topic: `Salon demandé dans ton prompt : ${cleanLabel(name, 80)}.`,
      })),
    });
  }

  for (const name of explicitCategories) {
    categories.push({ name: withEmoji(name, '📁'), channels: [] });
  }

  categories.push({
    name: '🎫 Support',
    channels: [
      { name: 'support', type: 'text', topic: 'Besoin d’aide ? Ouvre un ticket.', access: 'staff' },
      { name: 'signaler', type: 'text', topic: 'Signale un problème à l’équipe.', access: 'staff' },
    ],
  });
  categories.push({
    name: '🔊 Vocaux',
    channels: [
      { name: '🔊 Général', type: 'voice' },
      { name: '🔊 Chill', type: 'voice' },
    ],
  });

  const uniqueCategories = dedupeBy(categories, (category) => plainName(category.name));
  let channelBudget = MAX_CHANNELS;
  return uniqueCategories.slice(0, MAX_CATEGORIES).map((category) => {
    const channels = dedupeBy(category.channels || [], (channel) => `${channel.type}:${plainName(channel.name)}`).slice(0, channelBudget);
    channelBudget -= channels.length;
    return { ...category, channels };
  });
}

export function normalizePlanName(value) {
  return plainName(value);
}

export function buildServerPlan(prompt, { botName = 'KyllBot' } = {}) {
  const text = String(prompt || '').trim();
  const game = detectGame(text);
  const theme = game ? THEMES.find((entry) => entry.key === 'gaming') || pickTheme(text) : pickTheme(text);
  const explicitRoleNames = extractList(text, /(?:^|[\s,;:])r[ôo]les?(?=\s|:|$)\s*(?::|=|sont|avec)?\s*([^.;\n]+)/i);
  const explicitChannelNames = dedupeBy(
    [
      ...[...text.matchAll(/#([\p{L}\p{N}_-]{2,32})/gu)].map((match) => match[1]),
      ...extractList(text, /(?:salons?|channels?)\s*(?::|=)\s*([^.;\n]+)/i),
    ],
    (name) => plainName(name),
  );
  const explicitCategories = extractList(text, /(?:cat[ée]gories?)\s*(?::|=)\s*([^.;\n]+)/i);

  const baseRoles = [
    makeRole('Fondateur', 'owner'),
    makeRole('Modérateur', 'mod'),
    makeRole(theme.member, roleStyleFor(theme.member, 'member')),
    makeRole('Bot', 'bot'),
  ];
  const customRoles = explicitRoleNames.map((name) => makeRole(name, roleStyleFor(name)));
  const themeRoles = (theme.extraRoles || []).map((role) => makeRole(role.name, role.style));
  const gameRoles = game?.roles?.map((role) => makeRole(role.name, role.style)) || [];
  const roles = dedupeBy([...baseRoles, ...customRoles, ...themeRoles, ...gameRoles], (role) => plainName(role.name)).slice(0, MAX_ROLES);

  const categories = buildCategories(theme, game, explicitChannelNames, explicitCategories);
  const channelCount = categories.reduce((total, category) => total + category.channels.length, 0);
  const summary = text
    ? `${cleanLabel(text, 150)}${text.length > 150 ? '…' : ''}`
    : `Une base ${theme.label.toLowerCase()} prête pour ${botName}.`;

  return {
    theme: {
      key: theme.key,
      label: theme.label,
      emoji: theme.emoji,
      accent: theme.accent,
      tagline: theme.tagline,
    },
    summary,
    roles,
    categories,
    stats: {
      roles: roles.length,
      categories: categories.length,
      channels: channelCount,
      textChannels: categories.reduce((total, category) => total + category.channels.filter((channel) => channel.type !== 'voice').length, 0),
      voiceChannels: categories.reduce((total, category) => total + category.channels.filter((channel) => channel.type === 'voice').length, 0),
    },
  };
}
