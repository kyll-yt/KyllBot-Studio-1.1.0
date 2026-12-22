/* ------------------------------------------------------------------ */
/* flux : liste dans la fiche bot + éditeur canvas 2D                  */
/* ------------------------------------------------------------------ */

const FLOW_TRIGGERS = {
  slash: { label: 'Commande slash', icon: 'slash' },
  keyword: { label: 'Mot-clé', icon: 'message' },
  join: { label: 'Arrivée d’un membre', icon: 'userPlus' },
  leave: { label: 'Départ d’un membre', icon: 'userMinus' },
  reaction: { label: 'Réaction', icon: 'smile' },
  button: { label: 'Bouton', icon: 'cursor' },
  schedule: { label: 'Planification', icon: 'clock' },
  dm: { label: 'Message privé reçu', icon: 'mail' },
  botJoin: { label: 'Arrivée d’un bot', icon: 'bot' },
  booster: { label: 'Boost du serveur', icon: 'spark' },
  automation: { label: 'Automatisation', icon: 'zap' },
  ping: { label: 'Ping / mention', icon: 'users' },
  mention: { label: 'Mention ou réponse au bot', icon: 'message' },
};

const FLOW_BLOCKS = {
  message: { label: 'Message', icon: 'message', tone: 'violet', group: 'message', hint: 'Texte, boutons et options de réponse' },
  embed: { label: 'Embed', icon: 'layers', tone: 'cyan', group: 'message', hint: 'Carte enrichie avec champs et images' },
  dm: { label: 'Message privé', icon: 'mail', tone: 'cyan', group: 'message', hint: 'Envoie un message privé au membre' },
  button: { label: 'Boutons', icon: 'cursor', tone: 'violet', group: 'message', hint: 'Jusqu’à 5 boutons cliquables' },
  react: { label: 'Réaction', icon: 'smile', tone: 'grey', group: 'message', hint: 'Ajoute un emoji' },
  random: { label: 'Variantes', icon: 'shuffle', tone: 'pink', group: 'message', hint: 'Réponses aléatoires pondérées' },
  checklist: { label: 'Page de validation (✅/❌)', icon: 'check', tone: 'green', group: 'message', hint: 'Message + bouton vers une page où valider des personnes' },
  role: { label: 'Rôle', icon: 'shield', tone: 'green', group: 'gestion', hint: 'Ajoute ou retire un rôle' },
  channel: { label: 'Salon', icon: 'hashtag', tone: 'green', group: 'gestion', hint: 'Crée un salon textuel ou vocal' },
  pin: { label: 'Épingler', icon: 'pin', tone: 'green', group: 'gestion', hint: 'Épingle le message' },
  delete: { label: 'Supprimer', icon: 'trash', tone: 'pink', group: 'gestion', hint: 'Efface des messages' },
  setvar: { label: 'Variable', icon: 'variable', tone: 'violet', group: 'logique', hint: 'Assigne une valeur' },
  counter: { label: 'Calcul', icon: 'calc', tone: 'violet', group: 'logique', hint: 'Additionne ou retire' },
  condition: { label: 'Condition', icon: 'branch', tone: 'amber', group: 'logique', hint: 'Deux branches vrai / faux' },
  wait: { label: 'Attendre', icon: 'clock', tone: 'grey', group: 'logique', hint: 'Pause avant de continuer' },
  timer: { label: 'Compte à rebours', icon: 'clock', tone: 'amber', group: 'logique', hint: 'Décompte avec message de fin' },
  chrono: { label: 'Chronomètre', icon: 'clock', tone: 'amber', group: 'logique', hint: 'Démarre, arrête ou affiche le chrono du service actuel' },
  serviceStart: { label: 'Service : démarrer', icon: 'play', tone: 'green', group: 'service', hint: 'Démarre le pointage du membre' },
  serviceStop: { label: 'Service : arrêter', icon: 'stop', tone: 'pink', group: 'service', hint: 'Ajoute le temps écoulé au total' },
  servicePenalty: { label: 'Service : pénalité', icon: 'alert', tone: 'amber', group: 'service', hint: 'Demande le membre et la durée de la pénalité' },
  serviceLeaderboard: { label: 'Service : classement', icon: 'award', tone: 'amber', group: 'service', hint: 'Classement service, pénalité et total' },
  serviceOnline: { label: 'Service : chrono en ligne', icon: 'clock', tone: 'green', group: 'service', hint: 'Affiche les personnes en service, une par ligne, et actualise l’encadré' },
  serviceConfig: { label: 'Service : période', icon: 'gear', tone: 'grey', group: 'service', hint: 'Choisit la période et la remise à zéro' },
  serviceReset: { label: 'Service : réinitialiser', icon: 'trash', tone: 'pink', group: 'service', hint: 'Remet les compteurs à zéro' },
  serviceRemove: { label: 'Service : retirer une personne', icon: 'userMinus', tone: 'pink', group: 'service', hint: 'Arrête ou efface le service d’un membre précis' },
  cooldown: { label: 'Anti-spam', icon: 'shield', tone: 'amber', group: 'logique', hint: 'Limite la fréquence' },
  typing: { label: 'Saisie', icon: 'keyboard', tone: 'grey', group: 'technique', hint: 'Affiche « écrit… »' },
  webhook: { label: 'HTTP', icon: 'plug', tone: 'cyan', group: 'technique', hint: 'Appelle une API externe' },
  log: { label: 'Journal', icon: 'terminal', tone: 'grey', group: 'technique', hint: 'Note dans les logs' },
  note: { label: 'Note', icon: 'edit', tone: 'grey', group: 'logique', hint: 'Note interne, stockée mais jamais envoyée' },
  reply: { label: 'Répondre', icon: 'message', tone: 'violet', group: 'message', hint: 'Répond au message déclencheur' },
  edit: { label: 'Modifier un message', icon: 'edit', tone: 'cyan', group: 'message', hint: 'Édite un message envoyé par le bot' },
  thread: { label: 'Créer un fil', icon: 'message', tone: 'cyan', group: 'message', hint: 'Ouvre un fil de discussion' },
  forum: { label: 'Post forum', icon: 'message', tone: 'cyan', group: 'message', hint: 'Publie dans un salon forum' },
  forumAction: { label: 'Forum : message / fermer', icon: 'message', tone: 'cyan', group: 'message', hint: 'Répond ou ferme un post de forum' },
  forumDelete: { label: 'Supprimer un message forum', icon: 'trash', tone: 'pink', group: 'moderation', hint: 'Efface un message dans un post de forum' },
  ai: { label: 'Réponse IA', icon: 'spark', tone: 'cyan', group: 'message', hint: 'Répond sans clé API obligatoire' },
  image: { label: 'Image / GIF', icon: 'file', tone: 'cyan', group: 'message', hint: 'Envoie une image ou un GIF' },
  music: { label: 'Musique', icon: 'music', tone: 'pink', group: 'technique', hint: 'Joue un son en vocal ou en privé' },
  poll: { label: 'Sondage', icon: 'chart', tone: 'amber', group: 'interaction', hint: 'Sondage à boutons avec pourcentages en direct' },
  signup: { label: 'Inscription', icon: 'check', tone: 'green', group: 'interaction', hint: 'Un menu à choix multiple : chaque membre enregistre ses réponses, affichées dans son encadré' },
  select: { label: 'Menu déroulant', icon: 'cursor', tone: 'violet', group: 'interaction', hint: 'Menu de choix interactif' },
  pages: { label: 'Pages', icon: 'layers', tone: 'violet', group: 'interaction', hint: 'Embed multi-pages avec navigation' },
  hierarchy: { label: 'Hiérarchie', icon: 'users', tone: 'green', group: 'gestion', hint: 'Membres par rôle, plusieurs rôles par page, actualisée' },
  modal: { label: 'Formulaire', icon: 'template', tone: 'violet', group: 'interaction', hint: 'Ouvre une fenêtre de saisie' },
  giveaway: { label: 'Giveaway', icon: 'award', tone: 'pink', group: 'interaction', hint: 'Tirage au sort avec durée' },
  event: { label: 'Événement', icon: 'spark', tone: 'pink', group: 'interaction', hint: 'Tirage, annonce ou rendez-vous avec beaucoup d’options' },
  await: { label: 'Attendre interaction', icon: 'clock', tone: 'grey', group: 'interaction', hint: 'Attend un clic, une réaction ou un message' },
  accountCheck: { label: 'Vérifier le compte', icon: 'shield', tone: 'amber', group: 'moderation', hint: 'Âge, avatar et comptes bots' },
  automationRun: { label: 'Lancer une automatisation', icon: 'zap', tone: 'pink', group: 'moderation', hint: 'Déclenche une automatisation du bot' },
  moderation: { label: 'Modération complète', icon: 'shield', tone: 'pink', group: 'moderation', hint: 'Avertir, timeout, kick, ban, purge, lock, mute vocal…' },
  timeout: { label: 'Exclure temporairement', icon: 'clock', tone: 'amber', group: 'moderation', hint: 'Rend le membre muet pendant une durée' },
  kick: { label: 'Expulser', icon: 'userMinus', tone: 'pink', group: 'moderation', hint: 'Retire le membre du serveur' },
  ban: { label: 'Bannir', icon: 'shield', tone: 'pink', group: 'moderation', hint: 'Bannit le membre du serveur' },
  nickname: { label: 'Changer le pseudo', icon: 'edit', tone: 'green', group: 'moderation', hint: 'Modifie le surnom du membre' },
  move: { label: 'Déplacer en vocal', icon: 'video', tone: 'green', group: 'gestion', hint: 'Déplace le membre dans un salon vocal' },
  invite: { label: 'Invitation', icon: 'link', tone: 'green', group: 'gestion', hint: 'Créer, voir ou envoyer un lien d’invitation' },
  ticket: { label: 'Gérer un ticket', icon: 'ticket', tone: 'green', group: 'gestion', hint: 'Ouvre, réclame ou ferme un ticket' },
  level: { label: 'Ajouter de l’XP', icon: 'zap', tone: 'green', group: 'gestion', hint: 'Ajoute ou retire de l’XP' },
  randomNumber: { label: 'Nombre aléatoire', icon: 'shuffle', tone: 'violet', group: 'logique', hint: 'Nombres, dés, lettres, liste, pile ou face, historique' },
  string: { label: 'Manipuler le texte', icon: 'code', tone: 'violet', group: 'logique', hint: 'Majuscules, minuscules, remplacement…' },
  json: { label: 'Extraire du JSON', icon: 'code', tone: 'violet', group: 'logique', hint: 'Lit une valeur dans une réponse JSON' },
  date: { label: 'Date / heure', icon: 'clock', tone: 'violet', group: 'logique', hint: 'Formate la date et l’heure actuelles' },
  stop: { label: 'Arrêter le flux', icon: 'x', tone: 'pink', group: 'logique', hint: 'Stoppe le flux immédiatement' },
  database: { label: 'Base de données', icon: 'layers', tone: 'cyan', group: 'technique', hint: 'Stocke ou lit une valeur persistante' },
  leaderboard: { label: 'Classement', icon: 'chart', tone: 'violet', group: 'logique', hint: 'Top des valeurs : nom du membre + score' },
  captcha: { label: 'Vérification', icon: 'shield', tone: 'amber', group: 'technique', hint: 'Demande une vérification au membre' },
};

const FLOW_GROUPS = [
  ['message', 'Messages'],
  ['interaction', 'Interactions'],
  ['gestion', 'Gestion du serveur'],
  ['moderation', 'Modération'],
  ['service', 'Service & pointage'],
  ['logique', 'Logique'],
  ['technique', 'Technique & données'],
];

const FLOW_OPERATORS = {
  eq: 'est égal à',
  neq: 'est différent de',
  contains: 'contient',
  notContains: 'ne contient pas',
  startsWith: 'commence par',
  endsWith: 'se termine par',
  gt: 'supérieur à',
  lt: 'inférieur à',
  gte: 'supérieur ou égal',
  lte: 'inférieur ou égal',
  hasRole: 'possède le rôle',
  chance: 'chance (%)',
};

const FLOW_TEMPLATES = [
  { value: '', label: 'Flux vide', hint: 'Vous ajoutez les blocs vous-même, avec l’aide affichée sur le canvas.' },
  { value: 'welcome', label: 'Bienvenue', hint: 'Exemple prêt : message, condition, rôle et message privé.' },
  { value: 'ticket', label: 'Ticket support', hint: 'Exemple prêt : ticket privé avec rôle staff, logs et boutons.' },
  { value: 'servicechrono', label: 'Chrono service', hint: 'Commande /chrono qui affiche le temps de service en cours.' },
  { value: 'serviceonline', label: 'Chrono en ligne', hint: 'Encadré actualisé avec chaque personne en service et son temps en ligne.' },
  { value: 'quiz', label: 'Quiz', hint: 'Variantes, attente, condition et score.' },
  { value: 'moderation', label: 'Filtre anti-spam', hint: 'Anti-spam, condition et sanction.' },
  { value: 'support', label: 'Relance support', hint: 'HTTP, message privé, attente et épinglage.' },
  { value: 'botjoin', label: 'Arrivée d’un bot', hint: 'Message, rôle et journal pour un nouveau bot.' },
  { value: 'verification', label: 'Vérification', hint: 'Bouton, formulaire, rôle et journal.' },
  { value: 'giveaway', label: 'Giveaway', hint: 'Tirage, sondage, attente et annonce.' },
  { value: 'booster', label: 'Remerciement boost', hint: 'Message automatique quand un membre booste le serveur.' },
  { value: 'automation', label: 'Réaction automatisation', hint: 'Journal et annonce quand une automatisation se déclenche.' },
  { value: 'botguard', label: 'Bouclier anti-bots', hint: 'Vérifie le compte, isole les suspects et accueille les membres valides.' },
];


const VARIANT_BANK = [
  {
    theme: 'Accueil',
    items: [
      'Bienvenue {{user.mention}}, installe-toi, on est ravis de te voir !',
      'Salut {{user.name}} ! Passe lire les règles puis présente-toi.',
      'Un nouveau visage : bienvenue sur {{server.name}} !',
      'Te voilà parmi nous, {{user.name}} ! Prends un cookie 🍪',
      'Bienvenue ! Ton aventure commence dans #présentations.',
      'Hey {{user.name}}, n’hésite pas à poser tes questions.',
      'Bienvenue à bord ! Le staff est là si besoin.',
      'Nouveau membre détecté : {{user.name}} vient d’arriver !',
    ],
  },
  {
    theme: 'Absence et retour',
    items: [
      'Bon retour {{user.name}}, tu nous as manqué !',
      'Content de te revoir parmi nous.',
      'Te revoilà ! On a gardé ta place.',
      'Absence notée, reviens vite {{user.name}}.',
      'Repos bien mérité, à très vite sur le serveur.',
      'Le serveur est resté calme pendant ton absence… ou presque.',
      'Retour enregistré, tes rôles sont restaurés.',
      'Bon retour ! Tu as raté quelques annonces dans #news.',
    ],
  },
  {
    theme: 'Quiz et formation',
    items: [
      'Question : quelle commande affiche ton niveau ?',
      'Question : combien de modules compte la formation Discord ?',
      'Question : quel rôle obtient-on à 10 messages ?',
      'Question : que fait la commande /ticket ?',
      'Question : à quoi sert un webhook ?',
      'Question : comment obtient-on un certificat ?',
      'Question : que signifie l’acronyme XP ?',
      'Question : quel bloc sert à tester une condition ?',
    ],
  },
  {
    theme: 'Modération',
    items: [
      '{{user.mention}}, merci de garder un ton respectueux.',
      'Ce lien n’est pas autorisé sur le serveur.',
      'Message supprimé : publicité non autorisée.',
      'Doucement sur le spam, {{user.name}}.',
      'Le sujet a déjà été traité dans #faq.',
      'Merci d’éviter les majuscules, c’est considéré comme du cri.',
      'Ce salon est réservé aux annonces du staff.',
      'Sanction appliquée : avertissement 1 sur 3.',
    ],
  },
  {
    theme: 'Événements',
    items: [
      'Le concours commence dans 10 minutes, préparez-vous !',
      'Réagis avec 🎉 pour participer au tirage.',
      'Soirée jeu ce vendredi à 21 h, qui est partant ?',
      'Dernière chance de s’inscrire à l’événement.',
      'Bravo aux participants, le classement arrive.',
      'Le stream démarre, rejoins le salon vocal.',
      'Nouvelle animation : devine le nombre mystère.',
      'Merci à tous pour cette soirée, on remet ça bientôt !',
    ],
  },
  {
    theme: 'Relance et support',
    items: [
      'Petit rappel : ton ticket est toujours ouvert, {{user.name}}.',
      'Le staff a répondu, tu peux jeter un œil au ticket.',
      'Sans réponse d’ici 24 h, le ticket sera fermé automatiquement.',
      'Besoin d’aide ? Ouvre un ticket avec /ticket.',
      'Ta demande a bien été prise en compte.',
      'On revient vers toi dès que possible.',
      'Le problème est résolu, on ferme le ticket ?',
      'N’oublie pas de noter la qualité du support.',
    ],
  },
];

function flowDiscord() {
  const bot = state.ws?.bots?.find((entry) => entry.id === flowEditor.botId);
  const source = bot?.discord || {};
  const isLive = (entry) => DISCORD_SNOWFLAKE.test(String(entry?.id || ''));

  const buckets = discordChannelBuckets({ channels: source.channels?.length ? source.channels : [] });
  const { live: liveChannels, stored: localChannels } = buckets;
  // Salons créés par les blocs « Salon » du flux ouvert : ils existent à
  // l'exécution, donc ils doivent être proposés même avant le premier envoi.
  const declaredChannels = [];
  const channelKey = (name, category) => `${String(name).toLowerCase()}|${String(category || '').toLowerCase()}`;
  const seenDeclared = new Set(liveChannels.map((channel) => channelKey(channel.name, channel.category)));
  for (const block of flowEditor.flow?.blocks || []) {
    if (block?.type !== 'channel' || !block.name) continue;
    const name = String(block.name).replace(/^#/, '').trim();
    const category = String(block.category || '').trim();
    if (!name || seenDeclared.has(channelKey(name, category))) continue;
    seenDeclared.add(channelKey(name, category));
    declaredChannels.push({
      id: '',
      name,
      type: block.kind === 'voice' ? 'voice' : block.kind === 'forum' ? 'forum' : 'text',
      category,
    });
  }
  const withLiveType = (channel) => {
    const liveType = flowLiveType(channel);
    return liveType && liveType !== channel.type ? { ...channel, type: liveType } : channel;
  };
  const channels = [...liveChannels, ...declaredChannels, ...localChannels].map(withLiveType);
  const syncedAt = String(source.syncedAt || '');

  const asRoles = (list) => (Array.isArray(list) ? list : [])
    .map((role) => (typeof role === 'string' ? { name: role, color: '#7c5cff' } : role))
    .filter((role) => role?.name);
  const storedRoles = asRoles(source.roles);
  const seenRoles = new Set();
  const uniqueRoles = (list) => list.filter((role) => !seenRoles.has(role.name) && seenRoles.add(role.name));
  const liveRoles = uniqueRoles(storedRoles.filter(isLive));
  const liveRoleNames = new Set(liveRoles.map((role) => role.name));
  const localRoles = uniqueRoles(storedRoles.filter((role) => !isLive(role) && !liveRoleNames.has(role.name)));
  const everyone = { id: 'everyone', name: 'everyone', color: '#94a3b8' };
  const roles = [...liveRoles, ...localRoles, everyone];

  // Les catégories vides (sans salon synchronisé) doivent rester proposées :
  // on part de la liste synchronisée, puis on ajoute celles des salons connus.
  const categories = [...new Set([
    ...(Array.isArray(source.categories) ? source.categories : []).map((category) => String(category || '').trim()),
    ...[...liveChannels, ...declaredChannels, ...localChannels].map((channel) => String(channel.category || '').trim()),
  ].filter((category) => category && category !== 'Sans catégorie' && category !== 'Général'))];
  return {
    name: source.name || 'Serveur Discord',
    channels,
    liveChannels: liveChannels.map(withLiveType),
    declaredChannels: declaredChannels.map(withLiveType),
    storedChannels: localChannels.map(withLiveType),
    liveRoles,
    storedRoles: localRoles,
    roles,
    categories,
    channelSource: liveChannels.length ? 'discord' : 'stored',
  };
}

function flowRoleList(value) {
  const entries = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(
    entries
      .map((entry) => String(entry || '').trim().replace(/^@/, ''))
      .filter(Boolean),
  )];
}

function flowRoleMultiPicker(block, key, label, hint) {
  const selected = flowRoleList(block[key] ?? (key === 'staffRoles' ? block.staffRole : ''));
  const known = [...new Set(flowDiscord().roles.map((role) => role.name))];
  const knownSet = new Set(known);
  const missing = selected.filter((name) => !knownSet.has(name));
  const row = (name) => `<label class="check-row"><input type="checkbox" data-flow-role-toggle data-node="${esc(block.id)}" data-role-field="${esc(key)}" value="${esc(name)}" ${selected.includes(name) ? 'checked' : ''}> <span>${esc(name)}</span></label>`;
  const list = [
    known.map(row).join(''),
    missing.length ? `<div class="hint" style="margin:8px 0 2px">⚠️ Plus sur le serveur</div>${missing.map(row).join('')}` : '',
  ].join('');
  return `<div class="field"><label>${esc(label)}</label>
    <div class="role-picker" data-flow-role-picker data-node="${esc(block.id)}" data-role-field="${esc(key)}">
      <div class="role-picker-list">
        ${known.length || missing.length ? list : '<p class="hint">Aucun rôle synchronisé pour le moment.</p>'}
      </div>
      <div class="form-row">
        <input class="input" data-flow-role-custom data-node="${esc(block.id)}" data-role-field="${esc(key)}" placeholder="Nom, ID ou @mention du rôle…">
        <button type="button" class="btn btn-ghost btn-sm" data-action="flow-role-multi-add" data-node="${esc(block.id)}" data-role-field="${esc(key)}">${icon('plus')} Ajouter</button>
      </div>
    </div>
    <div class="hint">${esc(hint || 'Coche plusieurs rôles ou ajoute-en un nouveau.')}</div>
  </div>`;
}

function setFlowRoles(block, key, list) {
  block[key] = flowRoleList(list);
  if (key === 'staffRoles') block.staffRole = block[key][0] || '';
}

function flowOption(entry, selected) {
  const value = String(entry?.value ?? '');
  const label = String(entry?.label ?? value);
  return `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`;
}

function flowSelectGroups(groups, selected, emptyLabel = '') {
  const value = String(selected || '');
  const seen = new Set();
  const chunks = [];
  for (const group of groups) {
    const entries = [];
    for (const entry of group.entries || []) {
      const entryValue = String(entry?.value ?? '');
      if (!entryValue || seen.has(entryValue)) continue;
      seen.add(entryValue);
      entries.push({ ...entry, value: entryValue });
    }
    if (!entries.length) continue;
    const html = entries.map((entry) => flowOption(entry, value)).join('');
    chunks.push(group.label ? `<optgroup label="${esc(group.label)}">${html}</optgroup>` : html);
  }
  if (value && !seen.has(value)) {
    chunks.push(`<optgroup label="⚠️ Plus sur le serveur">${flowOption({ value, label: value }, value)}</optgroup>`);
  }
  return `${emptyLabel ? `<option value="">${esc(emptyLabel)}</option>` : ''}${chunks.join('')}`;
}

function flowSelectOptions(values, selected, emptyLabel = '') {
  const entries = (values || [])
    .map((entry) => (entry && typeof entry === 'object'
      ? { value: String(entry.value ?? ''), label: String(entry.label ?? entry.value ?? '') }
      : { value: String(entry), label: String(entry) }))
    .filter((entry) => entry.value);
  return flowSelectGroups([{ label: '', entries }], selected, emptyLabel);
}

const CHANNEL_ICONS = { voice: '🔊', forum: '🧵', announcement: '📣', stage: '🎙️' };

// Discord renvoie parfois le type en nombre (15 = forum) : on le ramène toujours au nom.
const CHANNEL_TYPE_NAMES = { 0: 'text', 2: 'voice', 4: 'category', 5: 'announcement', 13: 'voice', 15: 'forum', 16: 'forum' };
function channelKind(channel) {
  const type = channel?.type;
  if (typeof type === 'number' || /^\d+$/.test(String(type))) return CHANNEL_TYPE_NAMES[Number(type)] || 'text';
  return String(type || 'text');
}

function flowChannelEntry(channel, qualified = false) {
  const name = String(channel.name || '').replace(/^#/, '');
  const kind = channelKind(channel);
  const icon = CHANNEL_ICONS[kind] ? `${CHANNEL_ICONS[kind]} ` : '';
  const rawCategory = String(channel.category || '').trim();
  const category = rawCategory ? ` · ${rawCategory}` : '';
  // Deux salons peuvent porter le même nom dans deux catégories : on les distingue
  // par « #Catégorie/salon » pour que le choix reste unique.
  const value = qualified && rawCategory ? `#${rawCategory}/${name}` : `#${name}`;
  return { value, label: `${icon}#${name}${category}` };
}

function flowChannelSuggestions(types = null) {
  const meta = flowDiscord();
  const known = [...(meta.liveChannels || []), ...(meta.declaredChannels || []), ...(meta.storedChannels || [])]
    .filter((channel) => !types || types.includes(channelKind(channel)));
  const count = new Map();
  for (const channel of known) {
    const name = String(channel?.name || '').toLowerCase();
    if (name) count.set(name, (count.get(name) || 0) + 1);
  }
  return [...new Set(known.map((channel) => flowChannelEntry(channel, count.get(String(channel.name || '').toLowerCase()) > 1).value))];
}

function flowChannelSelect(bind, value, options = {}) {
  const meta = flowDiscord();
  const types = options.types || ['text', 'forum', 'voice', 'announcement', 'stage'];
  const known = [...(meta.liveChannels || []), ...(meta.declaredChannels || []), ...(meta.storedChannels || [])];
  const nameCount = new Map();
  for (const channel of known) {
    const name = String(channel?.name || '').toLowerCase();
    if (name) nameCount.set(name, (nameCount.get(name) || 0) + 1);
  }
  const isAmbiguous = (channel) => nameCount.get(String(channel?.name || '').toLowerCase()) > 1;
  const pick = (list) => (list || [])
    .filter((channel) => types.includes(channelKind(channel)))
    .map((channel) => {
      const entry = flowChannelEntry(channel, isAmbiguous(channel));
      // Un forum doit être visé par son identifiant : un salon texte du même nom existe souvent.
      return options.useId && channel.id ? { ...entry, value: channel.id } : entry;
    });
  const live = pick(meta.liveChannels);
  const declared = pick(meta.declaredChannels);
  const declaredKeys = new Set((meta.declaredChannels || []).map((channel) => `${String(channel.name).toLowerCase()}|${String(channel.category || '').toLowerCase()}`));
  const studio = pick((meta.storedChannels || []).filter((channel) => !declaredKeys.has(`${String(channel.name).toLowerCase()}|${String(channel.category || '').toLowerCase()}`)));
  const postEntry = options.allowPost !== false && types.includes('text')
    ? [{ label: 'Post du membre', entries: [{ value: '@post', label: '🧵 Post créé par l’inscription (ce membre)' }] }]
    : [];
  const groups = [
    ...postEntry,
    ...(live.length ? [{ label: 'Sur Discord', entries: live }] : []),
    ...(declared.length ? [{ label: 'Créés par ce flux', entries: declared }] : []),
    ...(studio.length ? [{ label: 'Plan du studio (pas encore sur Discord)', entries: studio }] : []),
  ];
  const current = String(value || '').trim();
  if (current && !groups.some((group) => group.entries.some((entry) => entry.value === current))) {
    groups.unshift({ label: 'Réglage actuel', entries: [{ value: current, label: current }] });
  }
  const hint = `<div class="hint">${live.length
    ? `Salons mis à jour ${esc(timeAgo(meta.syncedAt || new Date().toISOString()))}.`
    : 'Aucun salon synchronisé pour l’instant : les salons du studio sont proposés ci-dessus, et tu peux aussi les créer depuis le bloc « Salon ».'}
      <button type="button" class="btn btn-ghost btn-sm" data-action="flow-sync" data-id="${esc(flowEditor.botId || '')}">${icon('arrow')} Synchroniser</button></div>`;
  return `<select class="select" ${bind}>${flowSelectGroups(groups, value, options.emptyLabel ?? 'Salon du déclencheur')}</select>${hint}`;
}

// Champ libre : accepte un nom de rôle, un ID, une mention ou une variable {{...}}.
function flowRoleInput(bind, value, placeholder = 'Membre, ID, ou {{choix_role}}') {
  const names = flowDiscord().roles.map((role) => role.name);
  return `<input class="input" list="flowRoleNames" ${bind} value="${esc(value || '')}" placeholder="${esc(placeholder)}">
    <datalist id="flowRoleNames">${names.map((name) => `<option value="${esc(name)}"></option>`).join('')}</datalist>`;
}

// Champ libre : salon (nom, #nom, ID, <#id>) ou variable {{...}}.
function flowChannelInput(bind, value, placeholder = 'Salon, ID ou {{choix_salon}}', types = ['voice']) {
  const names = [...new Set(
    flowDiscord().channels
      .filter((channel) => types.includes(channelKind(channel)))
      .map((channel) => `#${channel.name}`),
  )];
  return `<input class="input" list="flowChannelNames" ${bind} value="${esc(value || '')}" placeholder="${esc(placeholder)}">
    <datalist id="flowChannelNames">${names.map((name) => `<option value="${esc(name)}"></option>`).join('')}</datalist>`;
}

// Champ libre : membre (pseudo, ID, @mention) ou variable {{...}}.
function flowMemberInput(bind, value, placeholder = 'Membre, ID, @mention ou {{pers.id}}') {
  return `<input class="input" ${bind} value="${esc(value || '')}" placeholder="${esc(placeholder)}">`;
}

async function loadFlowMembers() {
  const botId = flowEditor.botId;
  if (!botId || flowEditor.membersLoading) return;
  if (flowEditor.membersBotId === botId && flowEditor.members.length) return;
  flowEditor.membersLoading = true;
  try {
    const data = await api(`/api/bots/${botId}/discord/members`, { quiet: true });
    if (flowEditor.botId !== botId) return;
    flowEditor.members = Array.isArray(data.members) ? data.members : [];
    flowEditor.membersBotId = data.ok === false ? null : botId;
    flowEditor.membersError = data.ok === false ? String(data.reason || '') : '';
  } catch (error) {
    flowEditor.members = [];
    flowEditor.membersBotId = null;
    flowEditor.membersError = error.message || 'Membres indisponibles.';
  } finally {
    flowEditor.membersLoading = false;
    if (flowEditor.editBlockId) refreshBlockEditor(flowEditor.editBlockId);
  }
}

function flowMemberPicker(bind, block, key, label, emptyLabel = 'Vide = membre déclencheur') {
  const list = Array.isArray(flowEditor.members) ? flowEditor.members : [];
  const current = String(block[key] || '');
  const known = list.some((member) => member.name === current || member.id === current);
  const options = [
    `<option value="">${esc(emptyLabel)}</option>`,
    ...list.map(
      (member) =>
        `<option value="${esc(member.name)}" ${member.name === current ? 'selected' : ''}>${esc(member.name)}${member.username ? ` (@${esc(member.username)})` : ''}</option>`,
    ),
    current && !known ? `<option value="${esc(current)}" selected>${esc(current)}</option>` : '',
  ].join('');
  return `<div class="fld-row">
      ${nodeField(`${label} — choisir dans le serveur`, `<select class="select" data-flow-member-pick data-node="${esc(block.id)}" data-field="${esc(key)}" ${list.length ? '' : 'disabled'}>${options}</select>`, 'grow')}
      ${nodeField(`${label} — texte libre`, flowMemberInput(bind, current, 'ID, @mention, {{variable}}'), 'grow')}
    </div>
    <p class="hint">${flowEditor.membersLoading ? 'Chargement des membres…' : list.length ? `${list.length} membre(s) du serveur dans la liste.` : esc(flowEditor.membersError || 'Liste indisponible : le bot doit être en ligne. Le texte libre marche toujours.')}</p>`;
}

function flowRoleSelect(bind, value) {
  return `<select class="select" ${bind}>${flowSelectOptions(flowDiscord().roles.map((role) => role.name), value, 'Choisir un rôle…')}</select>`;
}

function flowCategorySelect(bind, value, emptyLabel = 'Choisir une catégorie…') {
  return `<select class="select" ${bind}>${flowSelectOptions(flowDiscord().categories, value, emptyLabel)}</select>`;
}

function flowTargetSelect(bind, blockId, selected, emptyLabel = 'Aucune sortie') {
  const blocks = (flowEditor.flow?.blocks || []).filter((block) => block.id !== blockId);
  const options = blocks.map((block) => {
    const meta = FLOW_BLOCKS[block.type] || FLOW_BLOCKS.message;
    const detail = block.text || block.title || block.name || block.role || block.reason || '';
    return `<option value="${esc(block.id)}" ${block.id === selected ? 'selected' : ''}>${esc(meta.label)}${detail ? ` · ${esc(flowText(detail, '', 42))}` : ''}</option>`;
  });
  return `<select class="select" ${bind}><option value="">${esc(emptyLabel)}</option>${options.join('')}</select>`;
}

const flowEditor = {
  botId: null,
  flow: null,
  dirty: false,
  view: null,
  sideOpen: true,
  editBlockId: null,
  messageEditorBlockId: null,
  members: [],
  membersBotId: null,
  membersLoading: false,
  membersError: '',
};

let flowLastField = null;
let flowFieldVarSeq = 0;
let flowVarPicker = null;
let flowVarTarget = null;
let roleMentionPop = null;
let roleMentionTarget = null;
let roleMentionStart = -1;
let roleMentionItems = [];
let roleMentionIndex = 0;

const flowClone = (value) => JSON.parse(JSON.stringify(value));
const flowUid = () => window.crypto?.randomUUID?.() || `id-${Math.random().toString(36).slice(2, 10)}`;
const flowNode = (id) => flowEditor.flow?.blocks.find((block) => block.id === id) || null;

function blockButtons(block) {
  if (Array.isArray(block.buttons) && block.buttons.length) return block.buttons;
  return [{
    id: `${block.id}-b0`,
    label: block.label || 'Bouton',
    value: block.value || '',
    style: block.style || 'primary',
    emoji: block.emoji || '',
    disabled: Boolean(block.disabled),
    url: block.url || '',
    target: block.target || '',
    next: block.next || null,
  }];
}

function ensureFlowButtons(block) {
  if (!Array.isArray(block.buttons) || !block.buttons.length) return [];
  block.buttons.forEach((button) => {
    if (!button.id) button.id = flowUid();
    if (button.next === undefined) button.next = null;
  });
  return block.buttons;
}

function ensureBlockButtons(block) {
  if (!Array.isArray(block.buttons) || !block.buttons.length) {
    block.buttons = blockButtons(block).map((button) => ({ ...button, next: button.next || null }));
  }
  return ensureFlowButtons(block);
}

function flowOutputPairs(block) {
  if (block.type === 'signup') {
    return [
      { branch: 'next', target: block.next || null, tone: 'ok', label: 'après envoi' },
      { branch: 'closeNext', target: block.closeNext || null, tone: 'alt', label: 'fin des résultats' },
      { branch: 'answerNext', target: block.answerNext || block.noteNext || null, tone: 'alt', label: 'quand il répond' },
      { branch: 'postNext', target: block.postNext || null, tone: 'alt', label: 'quand le post est créé' },
    ];
  }
  if (block.type === 'condition') {
    return [
      { branch: 'then', target: block.thenId || null, tone: 'ok', label: 'vrai' },
      { branch: 'else', target: block.elseId || null, tone: 'alt', label: 'faux' },
    ];
  }
  if (block.type === 'select') {
    const options = flowOptions(block.options);
    const targets = Array.isArray(block.optionTargets) ? block.optionTargets : [];
    if (options.length) {
      return options.map((option, index) => ({
        branch: `option:${index}`,
        target: targets[index] || block.next || null,
        tone: 'ok',
        label: option,
      }));
    }
    return [{ branch: 'next', target: block.next || null, tone: 'ok', label: 'après le menu' }];
  }
  if (block.type === 'checklist') {
    if (block.panel !== 'check') {
      return [{ branch: 'next', target: block.next || null, tone: 'ok', label: 'après inscription' }];
    }
    return checklistButtons(block).map((button, index) => ({
      branch: `button:${button.id}`,
      target: button.next || null,
      tone: 'ok',
      label: `${button.emoji ? `${button.emoji} ` : ''}${button.label || `Bouton ${index + 1}`}`,
    }));
  }
  if (block.type === 'ticket') {
    const base = {
      branch: 'next',
      target: block.next || null,
      tone: 'ok',
      label: (block.action || 'open') === 'open' ? 'après ouverture' : 'après l’action',
    };
    if ((block.action || 'open') !== 'open') return [base];
    return [base, ...ensureFlowButtons(block).map((button, index) => ({
      branch: `button:${button.id}`,
      target: button.next || null,
      tone: 'ok',
      label: `${button.emoji ? `${button.emoji} ` : ''}${button.label || `Bouton ${index + 1}`}`,
    }))];
  }
  if (block.type === 'button' || (block.type === 'message' && Array.isArray(block.buttons) && block.buttons.length)) {
    if (!Array.isArray(block.buttons) || !block.buttons.length) {
      block.buttons = blockButtons(block);
    }
    const buttons = ensureFlowButtons(block);
    if (buttons.length) {
      return buttons.map((button, index) => ({
        branch: `button:${button.id}`,
        target: button.next || null,
        tone: 'ok',
        label: `${button.emoji ? `${button.emoji} ` : ''}${button.label || `Bouton ${index + 1}`}`,
      }));
    }
  }
  if (block.type === 'random' && Array.isArray(block.variants) && block.variants.length) {
    const total = block.variants.reduce((sum, variant) => sum + (Number(variant.weight) || 1), 0);
    return block.variants.map((variant, index) => ({
      branch: `variant:${variant.id}`,
      target: variant.next || null,
      tone: 'ok',
      label: `V${index + 1} · ${Math.round(((Number(variant.weight) || 1) / total) * 100)} %`,
    }));
  }
  return [{ branch: 'next', target: block.next || null, tone: 'ok', label: '' }];
}

function flowNewBlock(type, x = 120, y = 120) {
  const base = { id: flowUid(), type, x, y, next: null };
  switch (type) {
    case 'embed':
      return { ...base, channel: '', title: 'Titre', url: '', description: '', color: '#7c5cff', footer: '', footerIcon: '', author: '', authorIcon: '', image: '', thumbnail: '', timestamp: false, ephemeral: false, dm: false, deleteAfter: 0, silent: false, fields: [] };
    case 'dm':
      return { ...base, text: '', target: '', embed: false, title: '', description: '', color: '#7c5cff', selectMin: 1, selectMax: 1 };
    case 'button':
      return {
        ...base,
        channel: '',
        buttons: [{ id: flowUid(), label: 'Bouton 1', value: '', style: 'primary', emoji: '', disabled: false, url: '', target: '', next: null }],
      };
    case 'role':
      return { ...base, action: 'add', role: 'Membre', target: '', duration: 0, durationUnit: 'minutes', reason: '' };
    case 'channel':
      return { ...base, name: 'nouveau-salon', kind: 'text', category: '', topic: '', nsfw: false, slowmode: 0 };
    case 'pin':
      return { ...base, unpin: false };
    case 'delete':
      return { ...base, channel: '', count: 1, targetBlock: '', post: false };
    case 'setvar':
      return { ...base, name: 'compteur', value: '1' };
    case 'counter':
      return { ...base, name: 'score', op: 'add', value: '1', target: '' };
    case 'condition':
      return { ...base, mode: 'all', rules: [{ id: flowUid(), left: '{{user.roles}}', op: 'contains', right: 'Membre' }], thenId: null, elseId: null, next: undefined };
    case 'wait':
      return { ...base, seconds: 3 };
    case 'timer':
      return {
        ...base,
        action: 'countdown',
        channel: '',
        duration: 5,
        unit: 'minutes',
        startText: '⏳ Fin {{time}}',
        endText: '⏰ Temps écoulé !',
        wait: false,
        ephemeral: false,
        dm: false,
        silent: false,
      };
    case 'chrono':
      return {
        ...base,
        action: 'start',
        channel: '',
        variable: 'chrono_start',
        startText: '⏱️ Chronomètre démarré.',
        stopText: '⏱️ Temps écoulé : {{elapsed}}',
        serviceText: '⏱️ {{member}} est en service depuis {{elapsed}}.',
        emptyServiceText: '⚠️ Aucun service en cours pour {{member}}.',
        ephemeral: false,
        dm: false,
        silent: false,
      };
    case 'serviceStart':
      return {
        ...base,
        channel: '',
        startText: '▶️ Service démarré pour {{member}}.',
        alreadyText: '⚠️ Service déjà en cours depuis {{since}}.',
        ephemeral: false,
        dm: false,
        silent: false,
      };
    case 'serviceStop':
      return {
        ...base,
        channel: '',
        stopText: '⏹️ Service terminé : {{duration}} ajoutées. Service : {{service}} · Pénalité : {{penalty}} · Total : {{total}}.',
        emptyText: '⚠️ Aucun service en cours pour {{member}}.',
        ephemeral: false,
        dm: false,
        silent: false,
      };
    case 'serviceRemove':
      return {
        ...base,
        channel: '',
        target: '{{user.mention}}',
        mode: 'stop',
        text: '⏹️ Service de {{member}} arrêté : {{duration}} ajoutées.',
        emptyText: '⚠️ {{member}} n’est pas en service.',
        notFoundText: '⚠️ Membre introuvable : {{cible}}.',
        ephemeral: false,
        dm: false,
        silent: false,
      };
    case 'servicePenalty':
      return {
        ...base,
        channel: '',
        title: 'Pénalité de service',
        penaltyText: '✅ Pénalité de {{penalty_added}} ajoutée à {{member}}. Service : {{service}} · Pénalité totale : {{penalty}} · Total : {{total}}.',
      };
    case 'serviceLeaderboard':
      return {
        ...base,
        channel: '',
        title: 'Classement du service',
        top: 10,
        ephemeral: false,
      };
    case 'serviceOnline':
      return {
        ...base,
        channel: '',
        title: '🟢 Chrono en ligne',
        emptyText: 'Personne n’est en service pour le moment.',
        interval: 60,
        maxEntries: 25,
      };
    case 'serviceConfig':
      return {
        ...base,
        channel: '',
        period: 'week',
        resetDay: 1,
        resetHour: 0,
        timezone: 'Europe/Paris',
        message: '✅ Période du service : {{period}}.',
        ephemeral: false,
        dm: false,
        silent: false,
      };
    case 'serviceReset':
      return {
        ...base,
        channel: '',
        message: '🧹 Les compteurs du service ont été réinitialisés.',
        ephemeral: false,
        dm: false,
        silent: false,
      };
    case 'cooldown':
      return { ...base, seconds: 10, scope: 'member' };
    case 'typing':
      return { ...base, seconds: 2 };
    case 'webhook':
      return { ...base, method: 'POST', url: '', body: '' };
    case 'random':
      return {
        ...base,
        channel: '',
        ephemeral: false,
        dm: false,
        deleteAfter: 0,
        silent: false,
        reply: false,
        tts: false,
        suppressEmbeds: false,
        embed: false,
        title: '',
        description: '',
        color: '#7c5cff',
        footer: '',
        footerIcon: '',
        author: '',
        authorIcon: '',
        image: '',
        thumbnail: '',
        timestamp: false,
        fields: [],
        variants: [
          { id: flowUid(), text: 'Première variante', weight: 1, next: null },
          { id: flowUid(), text: 'Deuxième variante', weight: 1, next: null },
        ],
      };
    case 'message':
      return {
        ...base,
        channel: '',
        text: '',
        variantMode: false,
        variants: [],
        buttons: [],
        ephemeral: false,
        dm: false,
        deleteAfter: 0,
        reply: false,
        tts: false,
        silent: false,
        suppressEmbeds: false,
      };
    case 'checklist':
      return {
        ...base,
        channel: '',
        panel: 'register',
        list: 'principale',
        title: 'Inscription',
        intro: 'Clique sur le bouton pour confirmer ton inscription.',
        message: '',
        buttonLabel: 'Ouvrir la page',
        group: 1,
        buttons: [
          { id: 'ok', label: 'Valider', style: 'success', emoji: '✅', text: '✅ {{name}}, c’est validé !', linkLabel: '', linkUrl: '', next: null },
          { id: 'no', label: 'Refuser', style: 'danger', emoji: '❌', text: '❌ {{name}}, ce n’est pas validé.', linkLabel: '', linkUrl: '', next: null },
        ],
      };
    case 'react':
      return { ...base, emoji: '👍' };
    case 'log':
      return { ...base, text: '' };
    case 'reply':
      return { ...base, channel: '', text: '', ping: true, ephemeral: false, dm: false, deleteAfter: 0 };
    case 'edit':
      return { ...base, messageRef: 'dernier', text: '', embed: false, title: '', description: '', color: '#7c5cff' };
    case 'thread':
      return { ...base, name: 'discussion', archive: '1440', private: false };
    case 'forum':
      return { ...base, channel: '', title: 'Nouveau post', content: '', tags: '' };
    case 'forumAction':
      return { ...base, action: 'message', channel: '', post: '', content: '', reason: 'Post fermé par le staff.' };
    case 'forumDelete':
      return { ...base, channel: '', post: '', message: 'last' };
    case 'ai':
      return {
        ...base,
        channel: '',
        prompt: '{{message}}',
        provider: 'auto',
        model: 'gpt-4o-mini',
        maxTokens: 300,
        variable: 'ia',
        replyWhen: 'auto',
        keywords: '',
        insultRule: 'ignore',
      };
    case 'image':
      return { ...base, channel: '', url: '', alt: '' };
    case 'music':
      return { ...base, action: 'play', mode: 'voice', channel: '', url: '', title: '', volume: 80, loop: false };
    case 'poll':
      return { ...base, channel: '', question: 'Votre avis ?', options: 'Oui\nNon\nPeut-être', duration: 24, multiple: false };
    case 'signup':
      return {
        ...base,
        channel: '',
        title: 'Inscription',
        description: 'Choisis une réponse dans chaque menu, écris un message si tu veux, puis attends les résultats.',
        ping: '',
        options: 'Samedi 20h\nDimanche 18h',
        variants: '✅ Oui\n❌ Non\n❔ Peut-être\n🙋 Je participe\n👀 Je regarde\n⏰ En retard\n🚫 Absent\n🔁 Je confirme plus tard\n✍️ Autre (texte libre)',
        info: '',
        closeNext: null,
        answerNext: null,
        postNext: null,
        forumChannel: '',
        forumTitle: '',
        channel: '',
      };
    case 'select':
      return { ...base, channel: '', placeholder: 'Choisissez…', options: 'Option 1\nOption 2', optionTargets: [], min: 1, max: 1 };
    case 'pages':
      return {
        ...base,
        channel: '',
        pages: [
          { id: flowUid(), title: 'Page 1', description: '', image: '' },
          { id: flowUid(), title: 'Page 2', description: '', image: '' },
        ],
        color: '#7c5cff',
        footer: '',
        showIndicator: true,
        prevLabel: '◀ Précédent',
        nextLabel: 'Suivant ▶',
        useSelect: false,
        selectPlaceholder: 'Aller à la page…',
        timeout: 180,
      };
    case 'hierarchy':
      return {
        ...base,
        channel: '',
        pages: [{ title: '', roles: [] }],
        roles: [],
        title: 'Hiérarchie du serveur',
        color: '#7c5cff',
        footer: '',
        showCount: true,
        allowRemove: true,
        refreshMinutes: 30,
      };
    case 'modal':
      return {
        ...base,
        channel: '',
        title: 'Formulaire',
        fields: [
          { id: flowUid(), label: 'Nom', type: 'short', required: true, placeholder: '' },
          { id: flowUid(), label: 'Email', type: 'short', required: false, placeholder: '' },
        ],
        submitLabel: 'Envoyer',
      };
    case 'giveaway':
      return { ...base, channel: '', prize: 'Un mois de Nitro', duration: 24, winners: 1, emoji: '🎉' };
    case 'event':
      return {
        ...base,
        variant: 'tirage',
        channel: '',
        title: 'Soirée jeux',
        description: 'On se retrouve sur le serveur pour une soirée jeux !',
        image: '',
        color: '#7c5cff',
        footer: '',
        pingRole: '',
        date: '',
        duration: 24,
        winners: 1,
        emoji: '🎉',
        remindMinutes: 60,
      };
    case 'await':
      return { ...base, kind: 'button', timeout: 60 };
    case 'automationRun':
      return { ...base, automationType: 'autoMod', notify: true };
    case 'accountCheck':
      return {
        ...base,
        minAgeDays: 7,
        requireAvatar: false,
        blockBots: true,
        failAction: 'stop',
        failMessage: '🚫 Ton compte est trop récent ou suspect. Réessaie dans quelques jours ou contacte le staff.',
        variable: 'account_ok',
        channel: '',
      };
    case 'moderation':
      return {
        ...base,
        action: 'warn',
        target: '',
        duration: 10,
        durationUnit: 'minutes',
        reason: 'Règles du serveur',
        deleteDays: 0,
        deleteMessages: false,
        amount: 10,
        seconds: 10,
        role: '',
        channel: '',
        nickname: '',
        notify: true,
        notifyMessage: 'Tu as reçu une sanction : {{reason}}',
        logChannel: '',
        evidence: '',
      };
    case 'timeout':
      return { ...base, duration: 10, reason: 'Comportement contraire aux règles' };
    case 'kick':
      return { ...base, reason: 'Règles non respectées' };
    case 'ban':
      return { ...base, reason: 'Règles non respectées', deleteDays: 0 };
    case 'nickname':
      return { ...base, nickname: '{{user.name}}' };
    case 'move':
      return { ...base, channel: '#vocal', member: '' };
    case 'invite':
      return {
        ...base,
        action: 'create',
        channel: '#général',
        invite: '',
        maxUses: 0,
        maxAge: 24,
        temporary: false,
        delivery: 'channel',
        message: 'Invitation : {{invite}}',
        variable: 'invite',
      };
    case 'note':
      return { ...base, title: 'Note', text: '' };
    case 'ticket':
      return {
        ...base,
        action: 'open',
        category: '',
        reason: 'Demande de support',
        staffRoles: ['Support'],
        deniedRoles: [],
        logChannel: '#logs',
        welcomeMessage: 'Ton ticket est ouvert. Décris ton problème, un membre du staff arrive.',
        maxOpen: 1,
        namePrefix: 'ticket',
        topicTemplate: 'Ticket de {user} — {reason}',
        closeMode: 'delete',
        closeDelay: 3,
        archiveCategory: '',
        transcript: false,
        pingStaff: true,
        claimButton: true,
        closeButton: true,
        buttons: [],
      };
    case 'level':
      return { ...base, amount: 10, variable: 'xp' };
    case 'randomNumber':
      return {
        ...base,
        mode: 'number',
        min: 1,
        max: 100,
        decimals: 2,
        charset: 'letters',
        customChars: '',
        letters: 1,
        letterCase: 'upper',
        items: 'Minecraft\nValorant\nRocket League',
        dice: 1,
        faces: 6,
        coinA: 'Pile',
        coinB: 'Face',
        count: 1,
        unique: false,
        variable: 'nombre',
        historyVariable: '',
        announce: false,
        announceText: '🎲 {variable} : **{values}**',
        channel: '',
      };
    case 'string':
      return { ...base, operation: 'upper', source: '{{message}}', search: '', replace: '', variable: 'texte' };
    case 'json':
      return { ...base, source: '', path: 'data.value', variable: 'valeur' };
    case 'date':
      return { ...base, format: 'dd/MM/yyyy HH:mm', variable: 'date' };
    case 'stop':
      return { ...base, reason: 'Flux terminé' };
    case 'database':
      return { ...base, action: 'set', key: 'cle', value: '', variable: 'valeur' };
    case 'leaderboard':
      return {
        ...base,
        variant: 'number',
        key: 'score-',
        limit: 10,
        title: 'Classement',
        color: '#7c5cff',
        channel: '',
        emptyText: 'Aucune valeur enregistrée pour le moment.',
      };
    case 'captcha':
      return { ...base, kind: 'button', timeout: 120, role: '' };
    default:
      return { ...base, channel: '', text: '', ephemeral: false, reply: false, tts: false, silent: false, suppressEmbeds: false };
  }
}

function flowCloneBlock(block, offset = 48) {
  const copy = flowClone(block);
  copy.id = flowUid();
  copy.next = null;
  if (copy.thenId !== undefined) {
    copy.thenId = null;
    copy.elseId = null;
  }
  copy.x += offset;
  copy.y += offset;
  if (Array.isArray(copy.rules)) copy.rules.forEach((rule) => (rule.id = flowUid()));
  if (Array.isArray(copy.variants)) copy.variants.forEach((variant) => { variant.id = flowUid(); variant.next = null; });
  if (Array.isArray(copy.buttons)) copy.buttons.forEach((button) => { button.id = flowUid(); button.next = null; });
  if (block.type === 'select') copy.optionTargets = [];
  if (Array.isArray(copy.fields)) copy.fields.forEach((field) => (field.id = flowUid()));
  return copy;
}

function flowLayout() {
  const flow = flowEditor.flow;
  const byId = new Map(flow.blocks.map((block) => [block.id, block]));
  const levels = new Map();
  const queue = [];
  if (flow.start && byId.has(flow.start)) {
    levels.set(flow.start, 0);
    queue.push(flow.start);
  }
  while (queue.length) {
    const id = queue.shift();
    const block = byId.get(id);
    if (!block) continue;
    const targets = flowOutputPairs(block).map((pair) => pair.target);
    for (const target of targets) {
      if (target && byId.has(target) && !levels.has(target)) {
        levels.set(target, levels.get(id) + 1);
        queue.push(target);
      }
    }
  }
  let maxLevel = 0;
  for (const level of levels.values()) maxLevel = Math.max(maxLevel, level);
  const used = new Map();
  const orphans = [];
  for (const block of flow.blocks) {
    if (!levels.has(block.id)) {
      orphans.push(block);
      continue;
    }
    const level = levels.get(block.id);
    const index = used.get(level) || 0;
    used.set(level, index + 1);
    block.x = 60 + level * 400;
    block.y = 60 + index * 260;
  }
  orphans.forEach((block, index) => {
    block.x = 60 + (index % 3) * 400;
    block.y = 60 + (maxLevel + 2) * 260 + Math.floor(index / 3) * 260;
  });
  flowEditor.view = null;
}

/* ------------------------------------------------------------------ */
/* onglet « Flux » de la fiche bot                                     */
/* ------------------------------------------------------------------ */

function viewBotFlows(bot) {
  const server = activeBotServer(bot);
  const serverName = server?.guildName || server?.name || 'ce serveur';
  const flows = server ? (bot.flows || []).filter((flow) => itemServerKey(bot, flow) === server.id) : bot.flows || [];
  const active = flows.filter((flow) => flow.enabled).length;

  return `<div class="panel">
    <div class="panel-head">
      <h3>Flux · ${esc(serverName)}</h3>
      <div class="ph-actions">
        <span class="pill violet">${active} actif(s)</span>
        <button class="btn btn-ghost btn-sm" data-action="new-simple-flow" data-id="${esc(bot.id)}">${icon('spark')} Flux simple</button>
        <button class="btn btn-primary btn-sm" data-action="new-flow" data-id="${esc(bot.id)}">${icon('plus')} Nouveau flux</button>
      </div>
    </div>
    <div class="panel-body">
      ${
        flows.length
          ? `<div class="flow-list">${flows
              .map((flow) => {
                const trigger = FLOW_TRIGGERS[flow.trigger?.type] || FLOW_TRIGGERS.slash;
                const links = (flow.blocks || []).filter((block) => block.next || block.thenId || block.elseId).length;
                const flowServer =
                  botDiscordServers(bot).find((server) => server.id === flow.serverId || server.guildId === flow.serverId) ||
                  activeBotServer(bot);
                return `<div class="flow-card">
                  <span class="fl-ic">${icon(trigger.icon)}</span>
                  <div class="fl-main">
                    <h4>${esc(flow.name)} ${flow.enabled ? '' : '<span class="pill grey">En pause</span>'}</h4>
                    <p>${esc(flow.description || trigger.label)}</p>
                    <div class="fl-meta">
                      ${flow.trigger?.type === 'slash' && flowServer ? `<span>${esc(flowServer.guildName || flowServer.name || 'Serveur Discord')}</span>` : ''}
                      <span>${flow.blocks?.length || 0} bloc(s)</span>
                      <span>${links} connexion(s)</span>
                      <span>${fmt(flow.runs || 0)} exécution(s)</span>
                    </div>
                  </div>
                  <button class="switch ${flow.enabled ? 'on' : ''}" data-action="toggle-flow" data-id="${esc(bot.id)}" data-flow="${esc(flow.id)}" aria-label="Activer ${esc(flow.name)}"></button>
                  <a class="btn btn-sm btn-ghost" href="#/bots/${esc(bot.id)}/flows/${esc(flow.id)}">${icon('edit')} Ouvrir</a>
                  <button class="mini-btn danger" data-action="delete-flow" data-id="${esc(bot.id)}" data-flow="${esc(flow.id)}" title="Supprimer">${icon('trash')}</button>
                </div>`;
              })
              .join('')}</div>`
          : `<div class="empty" style="padding:38px 20px">
              <div class="ic">${icon('flow')}</div>
              <h3>Aucun flux sur ${esc(serverName)}</h3>
              <p>Un flux part d’un déclencheur puis enchaîne des blocs reliés entre eux.</p>
              <div class="form-row">
                <button class="btn btn-primary" data-action="new-simple-flow" data-id="${esc(bot.id)}">${icon('spark')} Créer un flux simple</button>
                <button class="btn btn-ghost" data-action="new-flow" data-id="${esc(bot.id)}">Créer un premier flux</button>
              </div>
            </div>`
      }
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* éditeur                                                             */
/* ------------------------------------------------------------------ */

const flowSyncGuard = { at: 0, running: false };

async function flowSyncNow({ silent = false } = {}) {
  const botId = flowEditor.botId;
  if (!botId || flowSyncGuard.running) return null;
  const bot = state.ws?.bots?.find((entry) => entry.id === botId);
  if (!bot?.hasToken) {
    if (!silent) toast('Ajoute le token Discord du bot pour synchroniser les salons.', 'error');
    return null;
  }
  flowSyncGuard.running = true;
  flowSyncGuard.at = Date.now();
  try {
    const guildId = flowEditor.flow?.serverId || flowEditor.flow?.guildId || '';
    const result = await api(`/api/bots/${botId}/discord/sync`, {
      method: 'POST',
      body: JSON.stringify(guildId ? { guildId } : {}),
    });
    await refresh();
    if (!silent) {
      toast(`${result.channels || 0} salon(s) et ${result.roles || 0} rôle(s) synchronisés depuis ${result.guildName || 'Discord'}.`, 'success');
    }
    return result;
  } catch (error) {
    if (!silent) toast(error.message, 'error');
    return null;
  } finally {
    flowSyncGuard.running = false;
  }
}

// Types réels lus dans le cache du bot connecté : la synchro REST peut dater.
const flowLiveTypes = { botId: '', at: 0, byId: new Map(), byName: new Map() };

async function flowLoadLiveChannels() {
  const botId = flowEditor.botId;
  if (!botId) return;
  if (flowLiveTypes.botId === botId && Date.now() - flowLiveTypes.at < 60000) return;
  flowLiveTypes.botId = botId;
  flowLiveTypes.at = Date.now();
  try {
    const result = await api(`/api/bots/${botId}/discord/live-channels`);
    const channels = Array.isArray(result?.channels) ? result.channels : [];
    if (!channels.length) return;
    const byId = new Map();
    const byName = new Map();
    for (const channel of channels) {
      byId.set(String(channel.id), channel.type);
      byName.set(`${String(channel.name).toLowerCase()}|${String(channel.category || '').toLowerCase()}`, channel.type);
      byName.set(String(channel.name).toLowerCase(), channel.type);
    }
    flowLiveTypes.byId = byId;
    flowLiveTypes.byName = byName;
    render();
  } catch {
    /* bot hors ligne : on garde les types enregistrés */
  }
}

function flowLiveType(channel) {
  const id = String(channel?.id || '');
  if (id && flowLiveTypes.byId.has(id)) return flowLiveTypes.byId.get(id);
  const key = `${String(channel?.name || '').toLowerCase()}|${String(channel?.category || '').toLowerCase()}`;
  if (flowLiveTypes.byName.has(key)) return flowLiveTypes.byName.get(key);
  return flowLiveTypes.byName.get(String(channel?.name || '').toLowerCase()) || '';
}

// Les salons changent côté Discord : on rafraîchit tout seul en ouvrant l'éditeur.
function flowAutoSync() {
  const bot = state.ws?.bots?.find((entry) => entry.id === flowEditor.botId);
  if (!bot?.hasToken || flowSyncGuard.running) return;
  if (Date.now() - flowSyncGuard.at < 60000) return;
  const syncedAt = Date.parse(bot.discord?.syncedAt || '') || 0;
  if (Date.now() - syncedAt < 60000) return;
  flowSyncNow({ silent: true });
}

function flowSpreadTightBlocks() {
  const blocks = flowEditor.flow?.blocks || [];
  const tight = blocks.some((a) =>
    blocks.some((b) => b !== a && Math.abs((a.y || 0) - (b.y || 0)) < 120 && Math.abs((a.x || 0) - (b.x || 0)) < 352),
  );
  if (tight) flowLayout();
}

function flowEnsureLoaded(botId, flowId) {
  if (flowEditor.flow?.id === flowId && flowEditor.botId === botId) return true;
  const bot = state.ws.bots.find((entry) => entry.id === botId);
  const flow = bot?.flows?.find((entry) => entry.id === flowId);
  if (!flow) return false;
  flowEditor.botId = botId;
  flowEditor.flow = flowClone(flow);
  for (const block of flowEditor.flow.blocks || []) {
    if (block.type === 'timer' && ['start', 'stop'].includes(block.action)) block.type = 'chrono';
  }
  flowEditor.dirty = false;
  flowEditor.view = null;
  flowEditor.editBlockId = null;
  flowEditor.messageEditorBlockId = null;
  flowEditor.sideOpen = typeof window === 'undefined' ? true : window.innerWidth > 1100;
  flowEditor.ai = null;
  flowSpreadTightBlocks();
  return true;
}

function flowCanvasStyle() {
  const value = appearanceSettings().canvasStyle;
  return ['dots', 'grid', 'aurora', 'plain'].includes(value) ? value : 'dots';
}


function viewFlowEditor(botId, flowId) {
  const bot = state.ws.bots.find((entry) => entry.id === botId);
  if (!bot) return emptyState('Bot introuvable', 'Ce bot a peut-être été supprimé.', 'Retour aux bots', 'go-bots');
  if (!flowEnsureLoaded(botId, flowId)) {
    return `<div class="empty">
      <div class="ic">${icon('flow')}</div>
      <h3>Flux introuvable</h3>
      <p>Ce flux a peut-être été supprimé.</p>
      <a class="btn btn-primary" href="#/bots/${esc(botId)}">Retour au bot</a>
    </div>`;
  }

  flowLoadLiveChannels();
  const flow = flowEditor.flow;
  const trigger = FLOW_TRIGGERS[flow.trigger?.type] || FLOW_TRIGGERS.slash;
  const view = flowEditor.view || { x: 40, y: 40, zoom: 1 };

  requestAnimationFrame(() => {
    initFlowCanvas();
    flowAutoSync();
  });

  return `<div class="flow-shell">
  <div class="flow-topbar">
  <div class="flow-head">
    <div class="fh-id">
      <span class="fl-ic lg">${icon(trigger.icon)}</span>
      <div class="fh-text">
        <input class="flow-name" id="flowName" value="${esc(flow.name)}" aria-label="Nom du flux" data-flow-name />
        <p>${esc(bot.name)} · ${flow.blocks.length} bloc(s)${flowEditor.dirty ? ' · <span class="fh-dirty">modifications non enregistrées</span>' : ''}</p>
      </div>
    </div>
    <div class="fh-actions">
      <button class="btn btn-ghost btn-sm${flowAiState().open ? ' is-on' : ''}" data-action="flow-ai-toggle">${icon('spark')} Assistant IA</button>
      <button class="btn btn-ghost btn-sm" data-action="flow-simple-wizard">${icon('spark')} Mode simple</button>
      <button class="btn btn-primary btn-sm" data-action="flow-save">${icon('save')} Enregistrer et quitter</button>
    </div>
  </div>
  </div>
  <div class="flow-body${flowAiState().open ? ' has-ai' : ''}">
  <div class="flow-layout${flowEditor.sideOpen ? ' side-open' : ''}" id="flowLayout">
    <section class="flow-canvas2d">
      <div class="canvas-toolbar">
        <button class="tool-btn" data-action="flow-toggle-side" title="Afficher ou masquer la palette, le déclencheur et les variables">${icon('layers')} Blocs</button>
        <div class="zoom-group">
          <button class="mini-btn" data-action="flow-zoom" data-dir="-1" title="Zoom arrière">−</button>
          <span class="zoom-label" id="flowZoomLabel">${Math.round(view.zoom * 100)} %</span>
          <button class="mini-btn" data-action="flow-zoom" data-dir="1" title="Zoom avant">+</button>
        </div>
        <button class="tool-btn" data-action="flow-fit" title="Recentrer">${icon('grid')} Recentrer</button>
        <button class="tool-btn" data-action="flow-auto" title="Ranger les blocs">${icon('flow')} Ranger</button>
      </div>
      <div class="canvas-viewport" id="flowViewport" data-canvas="${esc(flowCanvasStyle())}">
        <div class="canvas-world" id="flowWorld" style="transform: translate(${view.x}px, ${view.y}px) scale(${view.zoom})">
          <svg class="canvas-edges" id="flowEdges" aria-hidden="true"></svg>
          ${flow.blocks.map((block) => renderNode(block, flow)).join('')}
        </div>
        ${
          flow.blocks.length
            ? ''
            : `<div class="canvas-hint canvas-hint-empty">
                <div class="che-ic">${icon('flow')}</div>
                <h3>Votre flux est vide</h3>
                <p>Le déclencheur (commande, arrivée, réaction…) se règle dans « Palette &amp; réglages ». Ajoutez ensuite un bloc, reliez-le, puis testez.</p>
                <div class="che-actions">
                  <button class="btn btn-primary btn-sm" data-action="flow-ai-open">${icon('spark')} Décrire mon flux à l’IA</button>
                  <button class="btn btn-ghost btn-sm" data-action="flow-simple-wizard">Créer sans canvas</button>
                  <button class="btn btn-ghost btn-sm" data-action="flow-quick-start">${icon('play')} Voir un exemple</button>
                  <button class="btn btn-ghost btn-sm" data-action="flow-add-menu">${icon('plus')} Ajouter un bloc</button>
                  <button class="btn btn-ghost btn-sm" data-action="flow-toggle-side">${icon('gear')} Déclencheur</button>
                </div>
                <span class="che-steps">1. Déclencheur · 2. Blocs · 3. Connexions · 4. Test</span>
              </div>`
        }
      </div>
    </section>
    <aside class="flow-side" id="flowSide">
      <button class="btn btn-ghost btn-sm flow-drawer-close" data-action="flow-toggle-side">${icon('x')} Fermer</button>
      <details class="flow-guide" open>
        <summary>${icon('spark')} Guide rapide</summary>
        <ol>
          <li>Règle le déclencheur : commande, arrivée, réaction…</li>
          <li>Ajoute un bloc depuis la palette ci-dessous.</li>
          <li>Clique sur un bloc pour le modifier.</li>
          <li>Relie les points de sortie pour enchaîner les blocs.</li>
          <li>Enregistre, puis active le flux.</li>
        </ol>
      </details>
      ${renderPalette()}
      ${renderTriggerCard(flow)}
      ${renderVariablesCard(flow)}
    </aside>
  </div>
  ${flowAiPanel()}
  </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* assistant IA du flux (discussion + application des blocs)           */
/* ------------------------------------------------------------------ */

function flowAiState() {
  if (!flowEditor.ai) {
    flowEditor.ai = { open: false, busy: false, messages: [], plan: null, questions: [], undo: null };
  }
  return flowEditor.ai;
}

const FLOW_AI_TRIGGER_LABELS = {
  slash: 'Commande',
  keyword: 'Mot-clé',
  join: 'Arrivée',
  leave: 'Départ',
  reaction: 'Réaction',
  button: 'Bouton',
  schedule: 'Planification',
  dm: 'MP reçu',
  booster: 'Boost',
  botJoin: 'Arrivée d’un bot',
  automation: 'Automatisation',
  ping: 'Ping',
};

function flowAiTriggerText(trigger) {
  const data = trigger || {};
  const label = FLOW_AI_TRIGGER_LABELS[data.type] || data.type || '—';
  if (data.type === 'slash') return `${label} /${data.command || ''}`.trim();
  if (data.type === 'ping') {
    const who = data.pingTarget === 'all'
      ? 'tous les rôles'
      : data.pingTarget === 'everyone'
        ? '@everyone'
        : data.pingTarget === 'here'
          ? '@here'
          : data.role
            ? `le rôle ${data.role}`
            : 'un rôle au choix';
    return `${label} /${data.command || 'ping'} · ${who}`;
  }
  if (data.type === 'keyword') return `${label} « ${data.keyword || ''} »`;
  if (data.type === 'schedule') return `${label} ${data.cron || ''}`;
  if (data.type === 'reaction') return `${label} ${data.emoji || ''}`;
  return label;
}

function flowAiBubble(message) {
  return `<div class="fai-msg${message.role === 'user' ? ' me' : ''}">${richText(message.text)}</div>`;
}

function flowAiStepLine(step) {
  const meta = FLOW_BLOCKS[step.block] || { label: step.block, icon: 'flow' };
  const detail = step.text || step.title || step.question || step.prize || step.role || step.message || step.target || '';
  return `<li>${icon(meta.icon)}<span><b>${esc(meta.label)}</b>${detail ? `<small>${esc(String(detail).slice(0, 90))}</small>` : ''}</span></li>`;
}

function flowAiPlanCard(plan) {
  const steps = Array.isArray(plan.steps) ? plan.steps : [];
  return `<div class="fai-plan">
    <div class="fai-plan-head"><b>${esc(plan.name || 'Flux assisté')}</b><span class="pill violet">${esc(flowAiTriggerText(plan.trigger))}</span></div>
    <ol class="fai-steps">${steps.map(flowAiStepLine).join('')}</ol>
    <div class="fai-plan-actions">
      <button class="btn btn-primary btn-sm" data-action="flow-ai-apply">${icon('check')} Appliquer au flux</button>
      <button class="btn btn-ghost btn-sm" data-action="flow-ai-ignore">Ignorer</button>
    </div>
    <p class="fai-note">Rien n’est enregistré avant « Appliquer ». Ensuite tu modifies chaque bloc comme d’habitude.</p>
  </div>`;
}

function flowAiPanel() {
  const ai = flowAiState();
  if (!ai.open) return '';
  const messages = ai.messages.map(flowAiBubble).join('');
  return `<aside class="flow-ai-drawer" id="flowAiDrawer">
    <div class="fai-head">
      <span class="fai-ic">${icon('spark')}</span>
      <div class="fai-title"><b>Assistant du flux</b><small>Décris ce que tu veux, je prépare les blocs.</small></div>
      <button class="mini-btn" data-action="flow-ai-toggle" title="Fermer">${icon('x')}</button>
    </div>
    <div class="fai-log" id="flowAiLog">
      ${messages || '<p class="fai-empty">Exemples : « quand un membre arrive, dis bienvenue dans #bienvenue et donne le rôle Membre » · « /regles envoie un embed avec les règles » · « tous les jours 18h, un rappel dans #annonces » · « /ping mentionne tous les rôles puis annonce Maintenance à 20h dans #annonces » · « envoie trois messages en déroulé : Règle 1, Règle 2, Règle 3 ».</p>'}
      ${ai.busy ? '<div class="fai-typing">L’assistant réfléchit…</div>' : ''}
    </div>
    ${ai.plan ? flowAiPlanCard(ai.plan) : ''}
    ${ai.undo ? `<button class="btn btn-ghost btn-sm fai-undo" data-action="flow-ai-undo">${icon('arrowLeft')} Annuler la dernière application</button>` : ''}
    <div class="fai-composer">
      <textarea class="textarea" id="flowAiInput" rows="4" placeholder="Écris ce que le flux doit faire… (Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne)"${ai.busy ? ' disabled' : ''}></textarea>
      <button class="btn btn-primary btn-sm" data-action="flow-ai-send"${ai.busy ? ' disabled' : ''}>${ai.busy ? '…' : 'Envoyer'}</button>
    </div>
  </aside>`;
}

function flowAiScroll() {
  requestAnimationFrame(() => {
    const log = document.getElementById('flowAiLog');
    if (log) log.scrollTop = log.scrollHeight;
    const input = document.getElementById('flowAiInput');
    if (input) input.focus();
  });
}

function flowAiBlockFromStep(step) {
  const type = FLOW_BLOCKS[step.block] ? step.block : 'message';
  const block = flowNewBlock(type, 0, 0);
  const assign = (key, value) => {
    if (value === undefined || value === null || value === '' || !(key in block)) return;
    block[key] = value;
  };
  ['text', 'channel', 'title', 'description', 'color', 'footer', 'author', 'image', 'thumbnail', 'role', 'minutes', 'seconds', 'emoji', 'question', 'prize', 'message', 'value', 'name', 'url'].forEach((key) => assign(key, step[key]));
  if (step.action && 'action' in block) block.action = step.action;
  if (Array.isArray(step.options) && step.options.length && (type === 'poll' || type === 'select')) {
    block.options = step.options.join('\n');
  }
  if (Array.isArray(step.buttons) && step.buttons.length) {
    block.buttons = step.buttons.slice(0, 5).map((button) => ({
      id: flowUid(),
      label: String(button.label || 'Bouton').slice(0, 60),
      value: String(button.value || ''),
      style: 'primary',
      emoji: '',
      disabled: false,
      url: '',
      target: '',
      next: null,
    }));
  }
  if (type === 'condition') {
    block.rules = [{ id: flowUid(), left: step.value || '{{user.roles}}', op: step.operator || 'contains', right: step.target || step.role || '' }];
  }
  if (type === 'ai') {
    if (step.text) block.prompt = step.text;
    if (step.replyWhen) block.replyWhen = step.replyWhen;
    if (step.insultRule) block.insultRule = step.insultRule;
    if (step.keywords) block.keywords = step.keywords;
  }
  return block;
}

function flowAiApplyPlan() {
  const ai = flowAiState();
  const plan = ai.plan;
  const flow = flowEditor.flow;
  if (!plan || !flow) return;
  ai.undo = {
    flow: flowClone({ name: flow.name, trigger: flow.trigger, blocks: flow.blocks, start: flow.start }),
  };
  const planSteps = Array.isArray(plan.steps) ? plan.steps : [];
  const blocks = planSteps.map(flowAiBlockFromStep);
  if (!blocks.length) {
    ai.undo = null;
    toast('Le plan ne contient aucun bloc utilisable.', 'error');
    return;
  }
  // Les blocs visés par une branche « sinon » ne sont pas dans la chaîne principale.
  const elseTargets = new Set(planSteps.map((step) => step?.else).filter((index) => Number.isInteger(index)));
  blocks.forEach((block, index) => {
    block.x = 120 + (index % 2) * 340;
    block.y = 120 + index * 200;
    const nextIndex = index + 1;
    const next = nextIndex < blocks.length && !elseTargets.has(nextIndex) ? blocks[nextIndex] : null;
    if (block.type === 'condition') {
      const step = planSteps[index] || {};
      block.thenId = Number.isInteger(step.then) && blocks[step.then] ? blocks[step.then].id : next ? next.id : null;
      block.elseId = Number.isInteger(step.else) && blocks[step.else] ? blocks[step.else].id : null;
    } else {
      block.next = next ? next.id : null;
    }
    (block.buttons || []).forEach((button) => {
      button.next = next ? next.id : null;
    });
  });
  flow.blocks = blocks;
  flow.start = blocks[0].id;
  flow.trigger = plan.trigger || flow.trigger;
  if (plan.name) flow.name = plan.name;
  flowEditor.dirty = true;
  ai.plan = null;
  ai.questions = [];
  ai.messages.push({ role: 'assistant', text: `Flux appliqué : ${blocks.length} bloc(s). Tu peux tout modifier, puis enregistrer.` });
  flowSave({ silent: true }).then(() => {
    render();
    flowAiScroll();
    toast('Flux mis à jour par l’assistant.', 'success');
  });
}

function flowAiUndo() {
  const ai = flowAiState();
  const snapshot = ai.undo?.flow;
  const flow = flowEditor.flow;
  if (!snapshot || !flow) return;
  flow.name = snapshot.name;
  flow.trigger = snapshot.trigger;
  flow.blocks = snapshot.blocks;
  flow.start = snapshot.start;
  ai.undo = null;
  flowEditor.dirty = true;
  flowSave({ silent: true }).then(() => {
    render();
    flowAiScroll();
    toast('Application annulée.');
  });
}

async function flowAiSend() {
  const ai = flowAiState();
  if (ai.busy) return;
  const input = document.getElementById('flowAiInput');
  const text = String(input?.value || '').trim();
  if (!text) {
    input?.focus();
    return;
  }
  const history = ai.messages.map((message) => ({ role: message.role, text: message.text }));
  ai.messages.push({ role: 'user', text });
  ai.busy = true;
  ai.plan = null;
  ai.questions = [];
  render();
  flowAiScroll();
  try {
    const flow = flowEditor.flow;
    const result = await api('/api/ai/flow', {
      method: 'POST',
      body: JSON.stringify({
        botId: flowEditor.botId,
        flowId: flow?.id,
        prompt: text,
        history,
      }),
    });
    ai.messages.push({ role: 'assistant', text: result.reply || 'Voilà ce que je propose.' });
    ai.questions = Array.isArray(result.questions) ? result.questions : [];
    ai.plan = result.plan || null;
  } catch (error) {
    ai.messages.push({ role: 'assistant', text: error.message || 'Impossible de préparer le flux.' });
  } finally {
    ai.busy = false;
    render();
    flowAiScroll();
  }
}

onAction('flow-ai-toggle', () => {
  const ai = flowAiState();
  ai.open = !ai.open;
  render();
  if (ai.open) flowAiScroll();
});
onAction('flow-ai-open', () => {
  const ai = flowAiState();
  ai.open = true;
  render();
  flowAiScroll();
});
onAction('flow-ai-send', () => flowAiSend());
onAction('flow-ai-apply', () => flowAiApplyPlan());
onAction('flow-ai-ignore', () => {
  const ai = flowAiState();
  ai.plan = null;
  render();
  flowAiScroll();
});
onAction('flow-ai-undo', () => flowAiUndo());

document.addEventListener('keydown', (event) => {
  if (event.target?.id !== 'flowAiInput') return;
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    flowAiSend();
  }
});

function renderTriggerCard(flow) {
  const trigger = flow.trigger || {};
  const type = trigger.type || 'slash';
  const discord = flowDiscord();
  const channelOptions = flowChannelSuggestions();
  let fields = '';

  if (type === 'slash') {
    fields = `<div class="field"><label>Commande</label>
      <div class="input-prefix"><span>/</span><input class="input" data-trigger="command" value="${esc(trigger.command || '')}" placeholder="mon-flux"></div></div>`;
  } else if (type === 'keyword') {
    fields = `<div class="field"><label>Mot-clé</label>
        <input class="input" data-trigger="keyword" value="${esc(trigger.keyword || '')}" placeholder="bonjour"></div>
      <div class="field"><label>Correspondance</label>
        <select class="select" data-trigger="match">
          <option value="contains" ${trigger.match === 'contains' ? 'selected' : ''}>Contient</option>
          <option value="startsWith" ${trigger.match === 'startsWith' ? 'selected' : ''}>Commence par</option>
          <option value="exact" ${trigger.match === 'exact' ? 'selected' : ''}>Exactement</option>
        </select></div>`;
  } else if (type === 'reaction') {
    fields = `<div class="field"><label>Emoji</label><input class="input" data-trigger="emoji" value="${esc(trigger.emoji || '')}" placeholder="🎉"></div>`;
  } else if (type === 'schedule') {
    fields = `<div class="field"><label>Fréquence</label><input class="input" data-trigger="schedule" value="${esc(trigger.schedule || '')}" placeholder="lundi 09:00"></div>`;
  } else if (type === 'botJoin') {
    fields = `<div class="field"><label>Nom du bot (optionnel)</label>
      <input class="input" data-trigger="botName" value="${esc(trigger.botName || '')}" placeholder="Tous les bots"></div>
      <p class="hint">Laissez vide pour réagir à l’arrivée de n’importe quel bot.</p>`;
  } else if (type === 'automation') {
    const options = [
      ['welcome', "Message d'accueil"],
      ['autorole', 'Rôle automatique'],
      ['levels', 'Niveaux et XP'],
      ['ticketPanel', 'Panneau de tickets'],
      ['moderation', 'Modération automatique'],
      ['antiSpam', 'Anti-spam'],
      ['autoMod', 'Auto-modération'],
      ['antiRaid', 'Anti-raid'],
      ['botGuard', 'Bouclier anti-bots'],
      ['repair', 'Réparation salons / rôles'],
      ['logs', 'Journaux de modération'],
      ['reminders', 'Rappels de formation'],
    ];
    fields = `<div class="field"><label>Automatisation déclencheuse</label>
      <select class="select" data-trigger="automationType">
        <option value="">Toutes les automatisations</option>
        ${options.map(([value, label]) => `<option value="${value}" ${trigger.automationType === value ? 'selected' : ''}>${label}</option>`).join('')}
      </select></div>
      <p class="hint">Le flux démarre quand cette automatisation est déclenchée (ou manuellement avec le bouton « Déclencher »).</p>`;
  } else if (type === 'ping') {
    const roles = flowDiscord().roles.map((role) => role.name).filter(Boolean);
    fields = `<div class="field"><label>Commande</label>
        <div class="input-prefix"><span>/</span><input class="input" data-trigger="command" value="${esc(trigger.command || 'ping')}" placeholder="ping"></div></div>
      <div class="field"><label>Qui mentionner</label>
        <select class="select" data-trigger="pingTarget">
          <option value="role" ${trigger.pingTarget !== 'all' && trigger.pingTarget !== 'everyone' && trigger.pingTarget !== 'here' ? 'selected' : ''}>Un rôle précis</option>
          <option value="all" ${trigger.pingTarget === 'all' ? 'selected' : ''}>Tous les rôles</option>
          <option value="everyone" ${trigger.pingTarget === 'everyone' ? 'selected' : ''}>@everyone</option>
          <option value="here" ${trigger.pingTarget === 'here' ? 'selected' : ''}>@here</option>
        </select></div>
      ${
        trigger.pingTarget === 'all' || trigger.pingTarget === 'everyone' || trigger.pingTarget === 'here'
          ? ''
          : `<div class="field"><label>Rôle</label>
        <input class="input" data-trigger="role" list="flowRoleSuggestions" value="${esc(trigger.role || '')}" placeholder="Membre">
        <datalist id="flowRoleSuggestions">${roles.map((name) => `<option value="${esc(name)}"></option>`).join('')}</datalist></div>`
      }
      <p class="hint">Sur Discord, <code>/${esc(trigger.command || 'ping')}</code> accepte deux options : <b>role</b> (choisir un rôle) et <b>tous</b> (tous les rôles). Le texte <code>{{ping}}</code> dans un message est remplacé par la mention.</p>`;
  }

  if (['slash', 'keyword', 'join', 'leave', 'reaction', 'button', 'booster', 'ping'].includes(type)) {
    fields += `<div class="form-row">
      <div class="field"><label>Salon (optionnel)</label>
        <input class="input" data-trigger="channel" list="flowChannelSuggestions" value="${esc(trigger.channel || '')}" placeholder="#général">
      </div>
      <div class="field"><label>Catégorie (optionnel)</label>
        <input class="input" data-trigger="category" list="flowCategorySuggestions" value="${esc(trigger.category || '')}" placeholder="Accueil">
      </div>
    </div>
    <datalist id="flowChannelSuggestions">${channelOptions.map((item) => `<option value="${esc(item)}"></option>`).join('')}</datalist>
    <datalist id="flowCategorySuggestions">${discord.categories.map((item) => `<option value="${esc(item)}"></option>`).join('')}</datalist>
    <p class="hint">Choisissez un salon ou une catégorie dans la liste, ou saisissez le vôtre.</p>
    ${channelOptions.length ? '' : `<p class="hint">Aucun salon connu pour l’instant : ajoute un bloc « Salon » ou clique sur Synchroniser.
      <button type="button" class="btn btn-ghost btn-sm" data-action="flow-sync" data-id="${esc(flowEditor.botId || '')}">${icon('arrow')} Synchroniser</button></p>`}`;
  }

  return `<div class="panel flow-panel">
    <div class="panel-head"><h3>${icon('zap')} Déclencheur</h3></div>
    <div class="panel-body">
      <div class="field"><label>Quand le flux démarre</label>
        <select class="select" data-trigger="type">
          ${Object.entries(FLOW_TRIGGERS)
            .map(([key, value]) => `<option value="${key}" ${type === key ? 'selected' : ''}>${value.label}</option>`)
            .join('')}
        </select>
      </div>
      ${fields}
      <p class="hint">Variables : <code>{{user.name}}</code>, <code>{{user.mention}}</code>, <code>{{user.roles}}</code>, <code>{{server.name}}</code>, <code>{{message}}</code>, <code>{{ping}}</code>.</p>
    </div>
  </div>`;
}

function renderVariablesCard(flow) {
  return `<div class="panel flow-panel">
    <div class="panel-head"><h3>${icon('variable')} Variables</h3>
      <div class="ph-actions"><button class="mini-btn" data-action="flow-add-var" title="Ajouter une variable">${icon('plus')}</button></div>
    </div>
    <div class="panel-body">
      ${
        flow.variables.length
          ? flow.variables
              .map(
                (variable, index) => `<div class="var-row">
                  <input class="input var-name" data-var="${index}" data-var-field="name" value="${esc(variable.name)}" placeholder="nom" />
                  <span class="var-eq">=</span>
                  <input class="input" data-var="${index}" data-var-field="value" value="${esc(variable.value)}" placeholder="valeur" />
                  <button class="mini-btn danger" data-action="flow-del-var" data-index="${index}" title="Supprimer">${icon('x')}</button>
                </div>`,
              )
              .join('')
          : '<p class="hint">Aucune variable. Utilisez <code>{{ma-variable}}</code> dans vos textes.</p>'
      }
    </div>
  </div>`;
}

function renderPalette() {
  return `<div class="panel flow-panel">
    <div class="panel-head"><h3>${icon('layers')} Blocs</h3><span class="pal-count">${Object.keys(FLOW_BLOCKS).length}</span></div>
    <div class="panel-body palette">
      ${FLOW_GROUPS.map(
        ([key, label]) => `<span class="pal-label">${label}</span>
          <div class="pal-grid">
            ${Object.entries(FLOW_BLOCKS)
              .filter(([, meta]) => meta.group === key)
              .map(
                ([type, meta]) => `<button class="pal-item" data-action="flow-add-node" data-type="${type}" title="${meta.hint}">
                  <span class="blk-ic tone-${meta.tone}">${icon(meta.icon)}</span>
                  <span class="pal-text"><b>${meta.label}</b><small>${meta.hint}</small></span>
                  <span class="pal-add">${icon('plus')}</span>
                </button>`,
              )
              .join('')}
          </div>`,
      ).join('')}
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* nœuds du canvas                                                     */
/* ------------------------------------------------------------------ */

function flowText(value, fallback = '—', max = 92) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function flowOptions(value) {
  return String(value || '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

const MAX_MODAL_FIELDS = 35;

const MODAL_FIELD_TYPES = {
  short: { label: 'Champ court', shortLabel: 'court', hint: 'Une ligne de texte' },
  paragraph: { label: 'Paragraphe', shortLabel: 'paragraphe', hint: 'Plusieurs lignes de texte' },
  select: { label: 'Liste déroulante', shortLabel: 'liste', hint: 'Un choix parmi les options' },
  checkbox: { label: 'Case à cocher', shortLabel: 'case', hint: 'Oui / non' },
  multi: { label: 'Cases multiples', shortLabel: 'multi', hint: 'Plusieurs choix possibles' },
  role: { label: 'Choisir un rôle', shortLabel: 'rôle', hint: 'Sélection d’un rôle du serveur' },
  channel: { label: 'Choisir un salon', shortLabel: 'salon', hint: 'Sélection d’un salon du serveur' },
  user: { label: 'Choisir une personne', shortLabel: 'membre', hint: 'Sélection d’un membre du serveur' },
  audience: { label: 'Choisir un groupe (🌍 / rôle)', shortLabel: 'groupe', hint: 'Tout le monde ou un rôle du serveur' },
  info: { label: 'Informations', shortLabel: 'info', hint: 'Texte affiché dans le formulaire, sans saisie obligatoire' },
};

function modalFieldType(type) {
  return MODAL_FIELD_TYPES[type] ? type : 'short';
}

function formVarSlug(title) {
  return String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'formulaire';
}

function formVarKey(label, index) {
  return String(label || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || `champ_${index + 1}`;
}

function modalFieldDefaultOptions(type) {
  if (type === 'checkbox') return 'Oui\nNon';
  if (type === 'select' || type === 'multi') return 'Option 1\nOption 2';
  return '';
}

function modalFieldOptionList(value) {
  return String(value || '')
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 25);
}

function normalizeModalFields(block) {
  const raw = block?.fields;
  let list = Array.isArray(raw) ? raw : [];
  if (!Array.isArray(raw)) {
    list = String(raw || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, MAX_MODAL_FIELDS)
      .map((line) => {
        const [rawLabel, rawStyle, rawRequired, rawPlaceholder] = line.split('|').map((part) => part.trim());
        const style = String(rawStyle || '').toLowerCase();
        const type = /para|long/.test(style)
          ? 'paragraph'
          : /multi/.test(style)
            ? 'multi'
            : /select|liste|dropdown/.test(style)
              ? 'select'
              : /check|case/.test(style)
                ? 'checkbox'
                : /info|information/.test(style)
                  ? 'info'
                  : 'short';
        return {
          label: rawLabel,
          type,
          required: !/optionnel|optional|non|false/.test(String(rawRequired || '')),
          placeholder: rawPlaceholder || '',
          options: '',
          value: '',
        };
      });
  }
  if (!list.length) list = [{ label: 'Champ', type: 'short', required: true }];
  return list.slice(0, MAX_MODAL_FIELDS).map((entry, index) => {
    const type = modalFieldType(entry?.type);
    const options = Array.isArray(entry?.options)
      ? entry.options.join('\n')
      : String(entry?.options || '');
    return {
      id: entry?.id || flowUid(),
      label: String(entry?.label || `Champ ${index + 1}`).slice(0, 100),
      type,
      required: type === 'info' ? false : entry?.required !== false,
      placeholder: String(entry?.placeholder || '').slice(0, 100),
      options: options || modalFieldDefaultOptions(type),
      value: String(entry?.value || '').slice(0, 1000),
      includeEveryone: type === 'audience' ? entry?.includeEveryone !== false : false,
    };
  });
}

function flowSummaryRows(rows) {
  return rows.filter(([, value]) => value !== undefined && value !== null && value !== '');
}

function renderBlockSummary(block) {
  return flowBlockRows(block)
    .slice(0, 2)
    .map(([label, value]) => `<span class="node-chip"><span>${esc(label)}</span><b>${esc(flowText(value, '—', 52))}</b></span>`)
    .join('');
}

function flowBlockRows(block) {
  const variants = Array.isArray(block.variants) ? block.variants : [];
  const rules = Array.isArray(block.rules) ? block.rules : [];
  switch (block.type) {
    case 'message':
      return flowSummaryRows([
        ['Salon', block.channel || 'Salon du déclencheur'],
        ['Message', block.text],
        ['Mode', block.dm ? 'message privé' : block.ephemeral ? 'éphémère' : 'normal'],
        ['Boutons', `${Array.isArray(block.buttons) ? block.buttons.length : 0}`],
        ['Options', [block.reply ? 'réponse' : '', block.tts ? 'vocal' : '', block.silent ? 'silencieux' : '', block.suppressEmbeds ? 'sans embeds' : '', block.deleteAfter ? `supprimé après ${block.deleteAfter} s` : ''].filter(Boolean).join(' · ') || 'standard'],
      ]);
    case 'embed':
      return flowSummaryRows([['Titre', block.title || 'Sans titre'], ['Description', block.description], ['Auteur', block.author], ['Champs', `${(block.fields || []).length}`], ['Mode', block.dm ? 'message privé' : block.ephemeral ? 'éphémère' : 'normal'], ['Couleur', block.color]]);
    case 'dm': {
      const target = String(block.target || '');
      const label = !target
        ? 'membre déclencheur'
        : /^(everyone|@everyone|all|tous|tout le monde|tlm)$/i.test(target)
          ? 'tout le monde'
          : target.replace(/^role\s*:\s*/i, 'rôle : @');
      return flowSummaryRows([
        ['Message privé', block.text],
        ['Destinataire', label],
        ['Embed', block.embed ? 'oui' : 'non'],
        ['Boutons', `${blockButtons(block).length}`],
        ['Menu', block.selectOptions ? `${String(block.selectOptions).split(/\r?\n/).filter(Boolean).length} option(s)` : 'non'],
        ...(block.selectOptions ? [['Sortie du menu', block.selectNext ? 'configurée' : 'aucune']] : []),
      ]);
    }
    case 'button': {
      const buttons = blockButtons(block);
      return flowSummaryRows([
        ['Boutons', `${buttons.length}`],
        ['Libellés', buttons.map((button) => button.label || 'Sans libellé').join(' · ')],
        ['Sorties', `${buttons.filter((button) => button.next).length}/${buttons.length}`],
        ['Action', buttons.some((button) => button.url) ? 'lien' : 'interaction'],
      ]);
    }
    case 'checklist':
      return flowSummaryRows([
        ['Panneau', block.panel === 'check' ? 'cocher les inscrits' : 'inscription'],
        ['Liste', block.list || 'principale'],
        ['Série', String(block.group || 1)],
        ...(block.panel === 'check'
          ? [['Boutons', `${checklistButtons(block).length} (1 bouton = 1 sortie)`]]
          : []),
        ['Page', block.title || 'Inscription'],
        ['Salon', block.channel || 'salon du déclencheur'],
        ['Après le bloc', '{{url}} = lien de la page'],
      ]);
    case 'react':
      return flowSummaryRows([['Emoji', block.emoji || '👍']]);
    case 'random':
      return flowSummaryRows([
        ['Variantes', `${variants.length} texte(s)`],
        ['Sorties', `${variants.filter((variant) => variant.next).length}/${variants.length}`],
        ['Aperçu', variants[0]?.text],
        ['Salon', block.channel || 'Salon du déclencheur'],
        ['Mode', block.dm ? 'message privé' : block.ephemeral ? 'éphémère' : block.embed ? 'embed' : 'message'],
      ]);
    case 'role':
      return flowSummaryRows([
        ['Action', block.action === 'remove' ? 'retirer' : 'ajouter'],
        ['Rôle', block.role],
        ['Membre', block.target || 'auteur du flux'],
        ['Durée', block.duration > 0 ? `${block.duration} ${block.durationUnit || 'minutes'}` : 'permanent'],
      ]);
    case 'channel':
      return flowSummaryRows([['Salon', `#${block.name || 'nouveau-salon'}`], ['Type', block.kind || 'text'], ['Catégorie', block.category]]);
    case 'pin':
      return flowSummaryRows([['Action', block.unpin ? 'désépingler' : 'épingler']]);
    case 'delete': {
      const source = (flowEditor.flow?.blocks || []).find((entry) => entry.id === block.targetBlock);
      if (block.targetBlock) {
        return flowSummaryRows([['Bloc', source ? (FLOW_BLOCKS[source.type]?.label || source.type) : 'introuvable']]);
      }
      if (block.post) return flowSummaryRows([['Action', 'supprime le post entier'], ...(block.channel ? [['Salon', block.channel]] : [])]);
      return flowSummaryRows([['Messages', `${block.count || 1}`], ...(block.channel ? [['Salon', block.channel]] : [])]);
    }
    case 'setvar':
      return flowSummaryRows([['Variable', block.name], ['Valeur', block.value]]);
    case 'counter': {
      const ops = { add: 'ajouter', sub: 'retirer', mul: 'multiplier par', set: 'définir à', read: 'lire' };
      return flowSummaryRows([
        ['Variable', block.name],
        ['Opération', block.op === 'read' ? 'lire le total' : `${ops[block.op] || ops.add} ${block.value || 1}`],
        ...(block.target ? [['Personne', block.target]] : []),
      ]);
    }
    case 'condition':
      return flowSummaryRows([['Mode', block.mode === 'any' ? 'au moins une règle' : 'toutes les règles'], ['Règles', `${rules.length}`]]);
    case 'wait':
      return flowSummaryRows([['Attente', `${block.seconds || 3} s`]]);
    case 'timer':
      return flowSummaryRows([
        ['Type', 'compte à rebours'],
        ['Durée', `${block.duration || 5} ${block.unit || 'minutes'}`],
        ['Salon', block.channel || 'salon du déclencheur'],
        ['Mode', block.dm ? 'message privé' : block.ephemeral ? 'éphémère' : 'normal'],
      ]);
    case 'chrono':
      return flowSummaryRows([
        ['Action', block.action === 'stop' ? 'arrêter' : block.action === 'service' ? 'service actuel' : 'démarrer'],
        ...(block.action === 'service' ? [] : [['Variable', block.variable || 'chrono_start']]),
        ['Salon', block.channel || 'salon du déclencheur'],
        ['Mode', block.dm ? 'message privé' : block.ephemeral ? 'éphémère' : 'normal'],
      ]);
    case 'serviceStart':
      return flowSummaryRows([['Action', 'démarrer le service'], ['Salon', block.channel || 'salon du déclencheur'], ['Mode', block.dm ? 'message privé' : block.ephemeral ? 'éphémère' : 'normal']]);
    case 'serviceStop':
      return flowSummaryRows([['Action', 'arrêter le service'], ['Salon', block.channel || 'salon du déclencheur'], ['Mode', block.dm ? 'message privé' : block.ephemeral ? 'éphémère' : 'normal']]);
    case 'servicePenalty':
      return flowSummaryRows([['Action', 'ajouter une pénalité'], ['Saisie', 'membre + durée dans un formulaire']]);
    case 'serviceLeaderboard':
      return flowSummaryRows([['Action', 'classement du service'], ['Top', `${block.top || 10}`], ['Période', 'semaine / mois configuré']]);
    case 'serviceOnline':
      return flowSummaryRows([
        ['Action', 'chrono en ligne'],
        ['Actualisation', Number(block.interval) === 30 ? '30 secondes' : '60 secondes'],
        ['Lignes max', `${block.maxEntries || 25}`],
        ['Salon', block.channel || 'salon du déclencheur'],
      ]);
    case 'serviceConfig':
      return flowSummaryRows([
        ['Période', block.period === 'month' ? '1 mois' : '1 semaine'],
        ['Reset', `${['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][(block.resetDay || 1) - 1]} à ${block.resetHour || 0} h`],
        ['Fuseau', block.timezone || 'Europe/Paris'],
      ]);
    case 'serviceRemove':
      return flowSummaryRows([
        ['Action', block.mode === 'clear' ? 'retirer du service' : 'arrêter le service'],
        ['Cible', block.target || '{{user.mention}}'],
        ['Salon', block.channel || 'salon du déclencheur'],
      ]);
    case 'serviceReset':
      return flowSummaryRows([['Action', 'réinitialiser les compteurs'], ['Salon', block.channel || 'salon du déclencheur']]);
    case 'cooldown':
      return flowSummaryRows([['Anti-spam', `${block.seconds || 10} s`], ['Par', block.scope === 'channel' ? 'salon' : 'membre']]);
    case 'typing':
      return flowSummaryRows([['Saisie', `${block.seconds || 2} s`]]);
    case 'webhook':
      return flowSummaryRows([['Méthode', block.method || 'POST'], ['URL', block.url]]);
    case 'log':
      return flowSummaryRows([['Journal', block.text]]);
    case 'reply':
      return flowSummaryRows([['Salon', block.channel || 'Salon du déclencheur'], ['Réponse', block.text], ['Mention', block.ping ? 'oui' : 'non']]);
    case 'edit':
      return flowSummaryRows([['Message', block.messageRef || 'dernier'], ['Nouveau texte', block.text]]);
    case 'thread':
      return flowSummaryRows([['Fil', block.name], ['Archivage', block.archive === '10080' ? '7 jours' : block.archive === '4320' ? '3 jours' : block.archive === '1440' ? '24 h' : '1 h']]);
    case 'forum':
      return flowSummaryRows([['Titre', block.title], ['Étiquettes', block.tags]]);
    case 'forumAction':
      return flowSummaryRows([['Action', block.action === 'close' ? 'fermer le post' : 'envoyer un message'], ['Post', block.post || 'post actuel']]);
    case 'forumDelete':
      return flowSummaryRows([['Post', block.post || 'post actuel'], ['Message', block.message || 'dernier']]);
    case 'ai':
      return flowSummaryRows([
        ['Mode', block.provider === 'local' ? 'réponses intégrées' : block.provider === 'openai' ? 'OpenAI (clé serveur)' : 'automatique sans clé'],
        ['Modèle', block.model || 'gpt-4o-mini'],
        ['Invite', block.prompt],
        ['Variable', block.variable],
      ]);
    case 'image':
      return flowSummaryRows([['Image', block.url], ['Alt', block.alt]]);
    case 'music':
      return flowSummaryRows([['Action', block.action === 'stop' ? 'arrêter' : 'jouer'], ['Mode', block.mode === 'personal' ? 'privé' : 'vocal'], ['Source', block.url]]);
    case 'poll':
      return flowSummaryRows([['Question', block.question], ['Options', `${flowOptions(block.options).length} bouton(s)`], ['Durée', `${block.duration || 24} h`], ['Votes', block.multiple ? 'plusieurs choix' : 'un choix']]);
    case 'signup': {
      const options = signupFilledLines(block, 'options').slice(0, 25);
      const variants = signupFilledLines(block, 'variants');
      return flowSummaryRows([
        ['Titre', block.title],
        ...(block.channel ? [['Salon d’envoi', block.channel]] : []),
        ['Options / variantes', `${options.length} · ${variants.length}`],
        ['Sorties', [block.next && 'continuer', block.closeNext && 'fin', (block.answerNext || block.noteNext) && 'réponse', block.postNext && 'post créé'].filter(Boolean).join(' + ') || 'aucune'],
        ...(block.forumChannel ? [['Post forum', `${block.forumChannel}${block.forumTitle ? ` · ${block.forumTitle}` : ''}`]] : []),
      ]);
    }
    case 'select': {
      const state = selectOptionState(block);
      const active = state.labels.filter((_, index) => !state.disabled[index]).length;
      const disabled = state.labels.length - active;
      return flowSummaryRows([
        ['Placeholder', block.placeholder],
        ['Options / sorties', `${active} active(s)${disabled ? ` · ${disabled} désactivée(s)` : ''} · ${active || 1} sortie(s)`],
        ['Choix', `${block.min || 1}–${block.max || 1}`],
      ]);
    }
    case 'pages':
      return flowSummaryRows([
        ['Pages', `${(block.pages || []).length}`],
        ['Navigation', block.useSelect ? 'boutons + menu' : 'boutons'],
        ['Délai', `${block.timeout || 180} s`],
      ]);
    case 'hierarchy': {
      const pages = Array.isArray(block.pages) && block.pages.length ? block.pages : (block.roles || []).map(() => ({}));
      return flowSummaryRows([
        ['Rôles', `${(block.roles || []).length}`],
        ['Pages', `${pages.length} · rôles multiples`],
        ['Actualisation', `toutes les ${block.refreshMinutes || 30} min`],
      ]);
    }
    case 'modal': {
      const fields = normalizeModalFields(block);
      return flowSummaryRows([
        ['Titre', block.title],
        ['Champs', `${fields.length} · ${fields.map((field) => MODAL_FIELD_TYPES[field.type].shortLabel).join(' / ')}`],
      ]);
    }
    case 'giveaway':
      return flowSummaryRows([['Lot', block.prize], ['Durée', `${block.duration || 24} h`], ['Gagnants', `${block.winners || 1}`]]);
    case 'event':
      return flowSummaryRows([
        ['Variante', block.variant || 'tirage'],
        ['Titre', block.title],
        ['Salon', block.channel],
        ['Quand', block.variant === 'tirage' ? `${block.duration || 24} h` : block.date],
        ['Gagnants', block.variant === 'tirage' ? `${block.winners || 1}` : ''],
        ['Mention', block.pingRole],
      ]);
    case 'await':
      return flowSummaryRows([['Interaction', block.kind || 'button'], ['Délai', `${block.timeout || 60} s`]]);
    case 'automationRun':
      return flowSummaryRows([['Automatisation', block.automationType || 'autoMod'], ['Journal', block.notify === false ? 'non' : 'oui']]);
    case 'accountCheck':
      return flowSummaryRows([
        ['Âge minimum', `${block.minAgeDays ?? 7} j`],
        ['Bots', block.blockBots ? 'bloqués' : 'autorisés'],
        ['Avatar', block.requireAvatar ? 'requis' : 'facultatif'],
      ]);
    case 'moderation':
      return flowSummaryRows([
        ['Action', block.action || 'warn'],
        ['Cible', block.target || 'membre déclencheur'],
        ['Raison', block.reason],
        ['Durée', ['timeout', 'ban', 'softban'].includes(block.action) ? `${block.duration || 10} ${block.durationUnit || 'minutes'}` : ''],
        ['Journal', block.logChannel],
      ]);
    case 'timeout':
      return flowSummaryRows([['Durée', `${block.duration || 10} min`], ['Raison', block.reason]]);
    case 'kick':
      return flowSummaryRows([['Raison', block.reason]]);
    case 'ban':
      return flowSummaryRows([['Raison', block.reason], ['Messages supprimés', `${block.deleteDays || 0} j`]]);
    case 'nickname':
      return flowSummaryRows([['Nouveau pseudo', block.nickname]]);
    case 'move':
      return flowSummaryRows([
        ['Salon vocal', block.channel],
        ['Membre', block.member || 'membre qui a déclenché'],
      ]);
    case 'invite':
      return flowSummaryRows([
        ['Action', block.action === 'view' ? 'voir le lien' : 'créer une invitation'],
        block.action === 'view' ? ['Lien', block.invite] : ['Salon', block.channel],
        block.action === 'view' ? null : ['Utilisations', `${block.maxUses || '∞'}`],
        block.action === 'view' ? null : ['Expiration', `${block.maxAge || 24} h`],
        ['Livraison', block.delivery === 'dm' ? 'message privé' : block.delivery === 'none' ? 'aucune' : 'salon'],
      ].filter(Boolean));
    case 'note':
      return flowSummaryRows([['Titre', block.title || 'Note'], ['Texte', block.text]]);
    case 'ticket': {
      const buttons = ensureFlowButtons(block);
      return flowSummaryRows([
        ['Action', block.action || 'open'],
        ['Raison', block.reason],
        ...((block.action || 'open') === 'open'
          ? [
              ['Catégorie', block.category],
              ['Rôles autorisés', flowRoleList(Array.isArray(block.staffRoles) && block.staffRoles.length ? block.staffRoles : block.staffRole).join(', ') || 'aucun'],
              ['Rôles non autorisés', flowRoleList(block.deniedRoles).join(', ') || 'aucun'],
              ['Logs', block.logChannel],
              ['Tickets max', `${block.maxOpen || 1} par membre`],
              ['Boutons / sorties', buttons.length ? `${buttons.length} bouton(s) · ${buttons.length + 1} sortie(s) (base + boutons)` : 'aucun bouton · 1 sortie de base'],
              ['Fermeture', `${block.closeMode || 'delete'}${Number(block.closeDelay) ? ` · ${block.closeDelay} s` : ''}`],
              ['Options', [block.pingStaff !== false ? 'ping staff' : '', block.transcript ? 'transcript' : '', block.claimButton !== false ? 'réclamer' : '', block.closeButton !== false ? 'fermer' : ''].filter(Boolean).join(' · ') || 'standard'],
            ]
          : []),
      ]);
    }
    case 'level':
      return flowSummaryRows([['XP', `${block.amount || 10}`], ['Variable', block.variable]]);
    case 'randomNumber': {
      const mode = block.mode || 'number';
      const modeLabels = {
        number: 'Nombre entier',
        decimal: 'Nombre décimal',
        letter: 'Lettres / caractères',
        list: 'Élément de liste',
        dice: 'Dés',
        coin: 'Pile ou face',
      };
      const source =
        mode === 'number' || mode === 'decimal'
          ? `${block.min ?? 1}–${block.max ?? 100}${mode === 'decimal' ? ` (${block.decimals ?? 2} déc.)` : ''}`
          : mode === 'letter'
            ? `${block.letters || 1} caractère(s) · ${block.charset || 'letters'}`
            : mode === 'list'
              ? `${String(block.items || '').split('\n').filter(Boolean).length} élément(s)${block.unique ? ' · sans doublon' : ''}`
              : mode === 'dice'
                ? `${block.dice || 1} dé(s) à ${block.faces || 6} faces`
                : `${block.coinA || 'Pile'} / ${block.coinB || 'Face'}`;
      return flowSummaryRows([
        ['Mode', modeLabels[mode] || mode],
        ['Tirage', source],
        ['Variable', block.variable],
        ['Historique', block.historyVariable],
        ['Message', block.announce ? 'oui' : ''],
      ]);
    }
    case 'string':
      return flowSummaryRows([['Opération', block.operation || 'upper'], ['Variable', block.variable], ['Source', block.source]]);
    case 'json':
      return flowSummaryRows([['Chemin', block.path], ['Variable', block.variable]]);
    case 'date':
      return flowSummaryRows([['Format', block.format], ['Variable', block.variable]]);
    case 'stop':
      return flowSummaryRows([['Raison', block.reason || 'fin du flux']]);
    case 'database':
      return flowSummaryRows([
        ['Action', block.action === 'get' ? 'lire' : block.action === 'delete' ? 'effacer' : 'stocker'],
        ['Clé', block.key],
        ['Valeur', block.action === 'delete' ? '' : block.value],
      ]);
    case 'leaderboard':
      return flowSummaryRows([
        ['Variante', block.variant === 'text' ? 'texte (A → Z)' : 'nombres (plus grand d’abord)'],
        ['Clé', block.key ? `${block.key}*` : 'toutes'],
        ['Personnes', `${block.limit || 10}`],
        ['Salon', block.channel],
      ]);
    case 'captcha':
      return flowSummaryRows([['Type', block.kind || 'button'], ['Délai', `${block.timeout || 120} s`]]);
    default:
      return [];
  }
}

function flowVariableGroups(block) {
  const flow = flowEditor.flow;
  if (!flow) return [];
  const groups = [];
  const seen = new Set();
  const add = (label, items) => {
    const unique = items.filter((item) => {
      if (!item.token || seen.has(item.token)) return false;
      seen.add(item.token);
      return true;
    });
    if (unique.length) groups.push({ label, items: unique });
  };

  add('Membre', [
    { label: 'Nom affiché', token: '{{user.name}}' },
    { label: 'Mention', token: '{{user.mention}}' },
    { label: 'Identifiant', token: '{{user.id}}' },
    { label: 'Rôles', token: '{{user.roles}}' },
  ]);
  add('Déclencheur', [
    { label: 'Mention (qui a cliqué)', token: '{{pers.declancher}}' },
    { label: 'Nom', token: '{{pers.name}}' },
    { label: 'Identifiant', token: '{{pers.id}}' },
    { label: 'Rôles', token: '{{pers.roles}}' },
  ]);
  add('Contexte', [
    { label: 'Serveur', token: '{{server.name}}' },
    { label: 'Salon', token: '{{channel}}' },
    { label: 'Message reçu', token: '{{message}}' },
    { label: 'Bot', token: '{{bot.name}}' },
  ]);

  const forms = [];
  for (const entry of flow.blocks || []) {
    if (entry.type !== 'modal' || entry.id === block?.id) continue;
    const slug = formVarSlug(entry.title);
    normalizeModalFields(entry).forEach((field, index) => {
      if (field.type === 'info') return;
      const key = formVarKey(field.label, index);
      const baseLabel = `${entry.title || 'Formulaire'} · ${field.label || `Champ ${index + 1}`}`;
      const hint = MODAL_FIELD_TYPES[field.type]?.label || field.type;
      const extras = field.type === 'role' || field.type === 'user' || field.type === 'channel' || field.type === 'audience'
        ? [['identifiant', '_id'], ['nom', '_name'], ['mention', '_mention']]
        : [];
      forms.push({ label: baseLabel, token: `{{form.${slug}.${key}}}`, hint });
      for (const [suffixLabel, suffix] of extras) {
        forms.push({ label: `${baseLabel} · ${suffixLabel}`, token: `{{form.${slug}.${key}${suffix}}}` });
      }
      forms.push({ label: `${baseLabel} · raccourci`, token: `{{form.${key}}}`, hint: 'même valeur, si le flux n’a qu’un formulaire' });
    });
  }
  add('Formulaires', forms);

  const hasButton = (flow.blocks || []).some((entry) => entry.type === 'button' || (entry.type === 'await' && entry.kind === 'button'));
  if (hasButton) {
    add('Boutons', [
      { label: 'Bouton cliqué', token: '{{button}}' },
      { label: 'Libellé du bouton', token: '{{button_label}}' },
      { label: 'Valeur du bouton', token: '{{button_value}}' },
      { label: 'Numéro du bouton', token: '{{button_index}}' },
      { label: 'Membre qui a cliqué', token: '{{clicker}}' },
      { label: 'Identifiant du cliqueur', token: '{{clicker_id}}' },
      { label: 'Mention du cliqueur', token: '{{clicker_mention}}' },
    ]);
  }
  if ((flow.blocks || []).some((entry) => entry.type === 'select')) {
    add('Menus', [
      { label: 'Choix du menu', token: '{{select}}' },
      { label: 'Tous les choix', token: '{{selection}}' },
    ]);
  }
  const awaits = (flow.blocks || []).filter((entry) => entry.type === 'await');
  const awaitItems = [];
  if (awaits.some((entry) => entry.kind === 'message')) {
    awaitItems.push({ label: 'Message reçu en attente', token: '{{response}}' });
  }
  if (awaits.some((entry) => entry.kind === 'reaction')) {
    awaitItems.push({ label: 'Réaction reçue', token: '{{reaction}}' });
  }
  add('Attentes', awaitItems);

  const chronoItems = [];
  if ((flow.blocks || []).some((entry) => entry.type === 'timer')) {
    chronoItems.push(
      { label: 'Fin relative', token: '{{time}}' },
      { label: 'Fin absolue', token: '{{timestamp}}' },
      { label: 'Durée formatée', token: '{{duration}}' },
    );
  }
  if ((flow.blocks || []).some((entry) => entry.type === 'chrono' && entry.action === 'stop')) {
    chronoItems.push({ label: 'Temps écoulé', token: '{{elapsed}}' });
  }
  if ((flow.blocks || []).some((entry) => entry.type === 'chrono' && entry.action === 'service')) {
    chronoItems.push(
      { label: 'Chrono du service actuel', token: '{{chrono}}' },
      { label: 'Temps écoulé du service', token: '{{elapsed}}' },
    );
  }
  add('Chrono', chronoItems);
  const serviceItems = [];
  const serviceTypes = new Set(['serviceStart', 'serviceStop', 'servicePenalty', 'serviceLeaderboard', 'serviceConfig', 'serviceReset']);
  if ((flow.blocks || []).some((entry) => serviceTypes.has(entry.type))) {
    serviceItems.push(
      { label: 'Membre du service', token: '{{member}}' },
      { label: 'Nom du membre', token: '{{member_name}}' },
      { label: 'Temps de service', token: '{{service}}' },
      { label: 'Pénalité totale', token: '{{penalty}}' },
      { label: 'Total service − pénalité', token: '{{total}}' },
      { label: 'Pénalité ajoutée', token: '{{penalty_added}}' },
      { label: 'Durée du service', token: '{{duration}}' },
      { label: 'En service depuis', token: '{{since}}' },
      { label: 'Chrono du service actuel', token: '{{chrono}}' },
      { label: 'Période', token: '{{period}}' },
      { label: 'Remise à zéro', token: '{{reset}}' },
    );
  }
  add('Service', serviceItems);
  const accountChecks = (flow.blocks || []).filter((entry) => entry.type === 'accountCheck');
  if (accountChecks.length) {
    add('Vérification du compte', [
      { label: 'Compte valide (oui/non)', token: `{{${accountChecks[0].variable || 'account_ok'}}}` },
      { label: 'Raisons du refus', token: '{{account_reasons}}' },
    ]);
  }

  const variables = [];
  for (const variable of flow.variables || []) {
    if (variable.name) variables.push({ label: `Variable · ${variable.name}`, token: `{{${variable.name}}}` });
  }
  const variableTypes = new Set(['setvar', 'counter', 'level', 'randomNumber', 'string', 'json', 'date', 'database', 'ai', 'chrono', 'accountCheck']);
  for (const entry of flow.blocks || []) {
    if (!variableTypes.has(entry.type)) continue;
    if (entry.type === 'timer') continue;
    if (entry.type === 'chrono' && entry.action === 'start') continue;
    const name = entry.name || entry.variable;
    if (!name) continue;
    variables.push({ label: `${FLOW_BLOCKS[entry.type]?.label || entry.type} · ${name}`, token: `{{${name}}}` });
    if (entry.type === 'counter') {
      variables.push({ label: `Calcul · total avant`, token: `{{${name}_avant}}` });
      variables.push({ label: `Calcul · nom du membre`, token: `{{${name}_membre}}` });
      variables.push({ label: `Calcul · identifiant`, token: `{{${name}_id}}` });
    }
  }
  add('Variables du flux', variables);

  const signups = (flow.blocks || []).filter((entry) => entry.type === 'signup');
  if (signups.length) {
    add('Réponse d’inscription', [
      { label: 'Variantes choisies', token: '{{variante}}', hint: 'une par ligne' },
      { label: 'Options répondues', token: '{{option}}', hint: 'une par ligne' },
      { label: 'Dernière variante', token: '{{derniere_variante}}', hint: 'ex. ✅ Oui' },
      { label: 'Dernière option', token: '{{derniere_option}}', hint: 'ex. Samedi 20h' },
      { label: 'Texte libre', token: '{{texte_libre}}' },
      { label: 'Toutes les réponses', token: '{{reponses}}' },
      { label: 'Première réponse', token: '{{reponse}}' },
      { label: 'Pseudo du membre', token: '{{membre}}' },
      { label: 'Identifiant du membre', token: '{{membre_id}}', hint: 'pour un rôle ou un MP' },
      { label: 'Mention du membre', token: '{{mention}}' },
    ]);
  }

  const dmBlocks = (flow.blocks || []).filter(
    (entry) => entry.type === 'dm' && (String(entry.selectOptions || '').trim() || (entry.buttons || []).length),
  );
  if (dmBlocks.length) {
    add('Choix en message privé', [
      { label: 'Option choisie', token: '{{choix}}', hint: 'ex. Samedi' },
      { label: 'Variante choisie', token: '{{variante}}', hint: 'ex. Samedi' },
      { label: 'Option choisie (bis)', token: '{{option}}' },
      { label: 'Réponse', token: '{{reponse}}' },
      { label: 'Tous les choix', token: '{{selection}}' },
      { label: 'Libellé du bouton', token: '{{button_label}}' },
      { label: 'Valeur du bouton', token: '{{button_value}}' },
    ]);
  }

  return groups;
}

function renderFlowVariables(block) {
  const groups = flowVariableGroups(block);
  if (!groups.length) return '';
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return `<details class="be-vars" open>
    <summary>${icon('variable')} Variables des blocs <span>${total}</span></summary>
    <p>Reprends une info d’un autre bloc. Clique dans un champ, puis sur une variable pour l’insérer.</p>
    <div class="be-vars-body">
      ${groups.map((group) => `<div class="be-var-group">
        <b>${esc(group.label)}</b>
        <div class="be-var-chips">
          ${group.items.map((item) => `<button type="button" class="be-var-chip" data-action="flow-insert-var" data-token="${esc(item.token)}" title="${esc(item.token)}${item.hint ? ` · ${esc(item.hint)}` : ''}">
            <span>${esc(item.label)}</span>
            <code>${esc(item.token)}</code>
          </button>`).join('')}
        </div>
      </div>`).join('')}
    </div>
  </details>`;
}

function closeFlowVarPicker() {
  if (flowVarPicker) flowVarPicker.remove();
  flowVarPicker = null;
  flowVarTarget = null;
}

function mentionNorm(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function closeRoleMention() {
  if (roleMentionPop) roleMentionPop.remove();
  roleMentionPop = null;
  roleMentionTarget = null;
  roleMentionStart = -1;
  roleMentionItems = [];
  roleMentionIndex = 0;
}

function roleMentionMatch(field) {
  if (!field || !field.isConnected) return null;
  if (!field.matches('.block-editor input.input, .block-editor textarea.textarea')) return null;
  if (field.selectionStart == null || field.selectionStart !== field.selectionEnd) return null;
  if (['number', 'color', 'range', 'file', 'checkbox', 'radio', 'hidden'].includes(field.type)) return null;
  if (field.dataset.field === 'variable' || field.dataset.varField === 'name') return null;
  if (['label', 'placeholder', 'options'].includes(field.dataset.formKey)) return null;
  const before = field.value.slice(0, field.selectionStart);
  const match = before.match(/(?:^|[\s(,.;:!?])@([^\n@]{0,60})$/);
  if (!match) return null;
  return { start: field.selectionStart - match[1].length - 1, query: match[1] };
}

function positionRoleMention() {
  if (!roleMentionPop || !roleMentionTarget) return;
  const rect = roleMentionTarget.getBoundingClientRect();
  const width = Math.min(320, window.innerWidth - 24);
  roleMentionPop.style.width = `${width}px`;
  roleMentionPop.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`;
  const estimated = Math.min(320, window.innerHeight - 24);
  roleMentionPop.style.top = `${rect.bottom + 6 + estimated > window.innerHeight ? Math.max(12, rect.top - estimated - 6) : rect.bottom + 6}px`;
}

function updateRoleMention(field) {
  const match = roleMentionMatch(field);
  if (!match) {
    closeRoleMention();
    return;
  }
  const seen = new Set();
  const query = mentionNorm(match.query.trim());
  const roles = flowDiscord().roles
    .filter((role) => role && role.name)
    .filter((role) => {
      const key = mentionNorm(role.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .filter((role) => !query || mentionNorm(role.name).includes(query))
    .slice(0, 12);
  if (!roles.length) {
    closeRoleMention();
    return;
  }
  roleMentionTarget = field;
  roleMentionStart = match.start;
  roleMentionItems = roles;
  roleMentionIndex = 0;
  if (!roleMentionPop) {
    roleMentionPop = document.createElement('div');
    roleMentionPop.className = 'mention-pop';
    roleMentionPop.dataset.roleMention = '1';
    document.body.appendChild(roleMentionPop);
  }
  roleMentionPop.innerHTML = `<div class="mention-pop-head">${icon('users')} Rôles du serveur <span>${roles.length}</span></div>
    <div class="mention-pop-list">
      ${roles.map((role, index) => `<button type="button" class="mention-item ${index === 0 ? 'active' : ''}" data-action="flow-role-mention-pick" data-index="${index}">
        <span class="mention-dot" style="background:${esc(role.color || '#7c5cff')}"></span>
        <span class="mention-name">${esc(role.name)}</span>
        <span class="mention-at">@</span>
      </button>`).join('')}
    </div>
    <div class="mention-pop-foot">↑↓ pour choisir · Entrée pour insérer</div>`;
  positionRoleMention();
}

function moveRoleMention(delta) {
  if (!roleMentionPop || !roleMentionItems.length) return;
  roleMentionIndex = (roleMentionIndex + delta + roleMentionItems.length) % roleMentionItems.length;
  const items = roleMentionPop.querySelectorAll('.mention-item');
  items.forEach((item, index) => item.classList.toggle('active', index === roleMentionIndex));
  items[roleMentionIndex]?.scrollIntoView({ block: 'nearest' });
}

function pickRoleMention(index) {
  const role = roleMentionItems[index];
  const field = roleMentionTarget;
  if (!role || !field || roleMentionStart < 0) return;
  const caret = field.selectionStart ?? field.value.length;
  const token = /^\d{17,20}$/.test(String(role.id || '')) ? `<@&${role.id}>` : `@${role.name}`;
  const value = `${field.value.slice(0, roleMentionStart)}${token} ${field.value.slice(caret)}`;
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.focus();
  const position = roleMentionStart + token.length + 1;
  field.setSelectionRange(position, position);
  closeRoleMention();
}

function decorateFlowVarFields() {
  const root = document.querySelector('#modalRoot .block-editor');
  if (!root) return;
  const controls = root.querySelectorAll('.be-fields input.input, .be-fields textarea.textarea');
  controls.forEach((control) => {
    if (control.dataset.varDecorated) return;
    if (['number', 'color', 'range', 'file', 'checkbox', 'radio', 'hidden', 'button'].includes(control.type)) return;
    if (control.dataset.varField === 'name' || control.dataset.field === 'variable') return;
    if (['label', 'placeholder', 'options'].includes(control.dataset.formKey)) return;
    if (control.closest('.be-vars') || control.dataset.varIgnore === 'true') return;
    const parent = control.parentElement;
    if (!parent) return;
    control.dataset.varDecorated = '1';
    const id = `flowVarField${++flowFieldVarSeq}`;
    control.dataset.varFieldId = id;
    parent.classList.add('has-field-var');
    control.style.paddingRight = '30px';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'field-var-btn';
    button.dataset.action = 'flow-field-vars';
    button.dataset.target = id;
    button.title = 'Insérer une variable';
    button.setAttribute('aria-label', 'Insérer une variable');
    button.innerHTML = icon('variable');
    parent.appendChild(button);
    const place = () => {
      if (!control.isConnected) return;
      button.style.left = `${control.offsetLeft + control.offsetWidth - 27}px`;
      button.style.top = `${control.offsetTop + (control.tagName === 'TEXTAREA' ? 8 : control.offsetHeight / 2)}px`;
      button.style.transform = control.tagName === 'TEXTAREA' ? 'none' : 'translateY(-50%)';
    };
    place();
    requestAnimationFrame(place);
  });
}

function openFlowVarPicker(button) {
  closeRoleMention();
  closeFlowVarPicker();
  const block = flowNode(flowEditor.editBlockId);
  const groups = flowVariableGroups(block);
  if (!groups.length) {
    toast('Aucune variable disponible dans ce flux.', 'error');
    return;
  }
  const target = document.querySelector(`[data-var-field-id="${button.dataset.target}"]`);
  if (!target) return;
  flowVarTarget = target;
  const pop = document.createElement('div');
  pop.className = 'field-var-pop';
  pop.dataset.varPop = '1';
  pop.innerHTML = `<div class="field-var-pop-head"><b>${icon('variable')} Insérer une variable</b><button type="button" class="mini-btn" data-action="flow-field-vars-close" title="Fermer">${icon('x')}</button></div>
    <div class="field-var-pop-body">
      ${groups.map((group) => `<div class="be-var-group">
        <b>${esc(group.label)}</b>
        <div class="be-var-chips">
          ${group.items.map((item) => `<button type="button" class="be-var-chip" data-action="flow-field-var-pick" data-token="${esc(item.token)}" title="${esc(item.token)}${item.hint ? ` · ${esc(item.hint)}` : ''}">
            <span>${esc(item.label)}</span>
            <code>${esc(item.token)}</code>
          </button>`).join('')}
        </div>
      </div>`).join('')}
    </div>`;
  document.body.appendChild(pop);
  flowVarPicker = pop;
  const width = Math.min(380, window.innerWidth - 24);
  const rect = button.getBoundingClientRect();
  pop.style.width = `${width}px`;
  pop.style.left = `${Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))}px`;
  const estimated = Math.min(430, window.innerHeight - 24);
  pop.style.top = `${rect.bottom + 8 + estimated > window.innerHeight ? Math.max(12, rect.top - estimated - 8) : rect.bottom + 8}px`;
}

function insertFlowToken(field, token) {
  if (!field || !field.isConnected) return;
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  if (typeof field.setRangeText === 'function') field.setRangeText(token, start, end, 'end');
  else field.value = `${field.value.slice(0, start)}${token}${field.value.slice(end)}`;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.focus();
  toast('Variable insérée.', 'success');
}

function openBlockEditor(blockId, { autoFocus = true } = {}) {
  const block = flowNode(blockId);
  if (!block) return;
  closeRoleMention();
  closeFlowVarPicker();
  const meta = FLOW_BLOCKS[block.type] || FLOW_BLOCKS.message;
  flowEditor.editBlockId = blockId;
  flowEditor.messageEditorBlockId = null;
  openModal({
    title: `Modifier · ${meta.label}`,
    subtitle: 'Enregistre et ferme avec le bouton en haut à droite.',
    fullscreen: true,
    hideFooter: true,
    autoFocus,
    body: `<div class="block-editor" data-edit-block="${block.id}">
      <div class="be-topbar">
        <div class="be-name">
          <label>Nom du bloc</label>
          <input data-node="${block.id}" data-field="customName" value="${esc(block.customName || '')}" placeholder="${esc(meta.label)}">
        </div>
        <div class="be-topbar-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="flow-node-edit-close">Annuler</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="flow-node-edit-done">${icon('check')} Enregistrer et fermer</button>
        </div>
      </div>
      <div class="be-layout no-preview">
        <div class="be-fields">${renderFlowVariables(block)}${renderNodeFields(block)}</div>
      </div>
    </div>`,
  });
  requestAnimationFrame(decorateFlowVarFields);
  const root = document.getElementById('modalRoot');
  const close = () => {
    if (flowEditor.editBlockId !== blockId) return;
    closeRoleMention();
    closeFlowVarPicker();
    flowEditor.editBlockId = null;
    flowEditor.messageEditorBlockId = null;
    render();
  };
  root.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', close));
  const backdrop = root.querySelector('.modal-backdrop');
  backdrop?.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) close();
  });
}

function openMessageEditor(blockId, { autoFocus = true } = {}) {
  const block = flowNode(blockId);
  if (!block) return;
  closeRoleMention();
  closeFlowVarPicker();
  flowEditor.messageEditorBlockId = blockId;
  openModal({
    title: `Message · ${block.customName || 'Message'}`,
    subtitle: 'Personnalise le texte, les variantes et les boutons. Les réglages du bloc restent dans sa configuration.',
    fullscreen: true,
    hideFooter: true,
    autoFocus,
    body: `<div class="block-editor message-editor" data-edit-block="${block.id}">
      <div class="be-topbar">
        <div class="be-name">
          <label>Contenu envoyé</label>
          <b>${esc(messageSummary(block))}</b>
        </div>
        <div class="be-topbar-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="flow-message-editor-close">Fermer</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="flow-message-editor-done">${icon('check')} Terminé</button>
        </div>
      </div>
      <div class="be-fields">${renderFlowVariables(block)}${renderMessageContent(block)}</div>
    </div>`,
  });
  requestAnimationFrame(decorateFlowVarFields);
  const root = document.getElementById('modalRoot');
  const close = () => {
    if (flowEditor.messageEditorBlockId === blockId) closeMessageEditor();
  };
  root.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', close));
  const backdrop = root.querySelector('.modal-backdrop');
  backdrop?.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) close();
  });
}

function closeMessageEditor({ notify = false } = {}) {
  const blockId = flowEditor.messageEditorBlockId;
  if (!blockId) {
    closeModal();
    return;
  }
  flowEditor.messageEditorBlockId = null;
  closeRoleMention();
  closeFlowVarPicker();
  closeModal();
  openBlockEditor(blockId, { autoFocus: false });
  if (notify) toast('Message mis à jour.', 'success');
}

function refreshBlockEditor(blockId) {
  if (flowEditor.messageEditorBlockId === blockId) {
    openMessageEditor(blockId, { autoFocus: false });
    return;
  }
  const body = document.querySelector('#modalRoot .modal-body');
  const backdrop = document.querySelector('#modalRoot .modal-backdrop');
  const scrollTop = body?.scrollTop || 0;
  const backdropTop = backdrop?.scrollTop || 0;
  const active = document.activeElement;
  const focused = active?.closest('#modalRoot') ? {
    action: active.dataset.action,
    formIndex: active.dataset.formIndex,
    formKey: active.dataset.formKey,
    embedIndex: active.dataset.embedIndex,
    embedKey: active.dataset.embedKey,
    field: active.dataset.field,
    button: active.dataset.button,
    buttonField: active.dataset.buttonField,
    rule: active.dataset.rule,
    ruleField: active.dataset.ruleField,
    variant: active.dataset.variant,
    variantField: active.dataset.variantField,
  } : null;
  const focusSelector = focused
    ? Object.entries(focused)
        .filter(([, value]) => value !== undefined && value !== '')
        .map(([key, value]) => `[data-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}="${String(value).replace(/"/g, '\\"')}"]`)
        .join('')
    : '';
  openBlockEditor(blockId, { autoFocus: false });
  const restoreScroll = () => {
    const nextBody = document.querySelector('#modalRoot .modal-body');
    const nextBackdrop = document.querySelector('#modalRoot .modal-backdrop');
    if (nextBody) nextBody.scrollTop = scrollTop;
    if (nextBackdrop) nextBackdrop.scrollTop = backdropTop;
  };
  restoreScroll();
  requestAnimationFrame(() => {
    const nextFocus = focusSelector ? document.querySelector(`#modalRoot ${focusSelector}`) : null;
    nextFocus?.focus({ preventScroll: true });
    restoreScroll();
  });
}

function renderNode(block, flow) {
  const meta = FLOW_BLOCKS[block.type] || FLOW_BLOCKS.message;
  const isStart = flow.start === block.id;
  const pairs = flowOutputPairs(block);
  const summary = renderBlockSummary(block);
  const outputClass = `node-outs${pairs.length > 1 ? ' multi' : ''}${block.type === 'condition' ? ' two' : ''}`;
  const outputs = `<div class="${outputClass}">
        ${pairs.map((pair) => `<button class="port out ${pair.branch === 'then' ? 'then' : pair.branch === 'else' ? 'else' : ''}" data-node="${block.id}" data-branch="${esc(pair.branch)}" title="${pair.label ? `${esc(pair.label)} — ` : ''}Glissez vers un bloc"><i></i>${pair.label ? `<span>${esc(pair.label)}</span>` : ''}</button>`).join('')}
      </div>`;

  return `<div class="node tone-${meta.tone}${isStart ? ' is-start' : ''}" data-node="${block.id}" data-type="${block.type}" style="left:${block.x}px;top:${block.y}px">
    <span class="port in" title="Entrée"></span>
    <div class="node-head" data-drag="${block.id}">
      <span class="node-grip" aria-hidden="true"></span>
      <span class="node-ic">${icon(meta.icon)}</span>
      <div class="node-heading">
        <div class="node-title-row">
          <span class="node-title">${esc(block.customName || meta.label)}</span>
          ${isStart ? '<span class="node-badge">départ</span>' : ''}
          ${['ticket', 'select'].includes(block.type) && pairs.length > 1 ? `<span class="node-badge">${pairs.length} sorties</span>` : ''}
        </div>
        <p class="node-desc">${esc(meta.hint)}</p>
      </div>
      <span class="node-tools">
        <button class="mini-btn node-edit-tool" data-action="flow-node-edit" data-id="${block.id}" title="Modifier le bloc">${icon('edit')}</button>
        <button class="mini-btn" data-action="flow-node-start" data-id="${block.id}" title="Définir comme départ">${icon('play')}</button>
        <button class="mini-btn" data-action="flow-node-dup" data-id="${block.id}" title="Dupliquer">${icon('duplicate')}</button>
        <button class="mini-btn danger" data-action="flow-node-del" data-id="${block.id}" title="Supprimer">${icon('trash')}</button>
      </span>
    </div>
    ${summary ? `<div class="node-body"><div class="node-meta">${summary}</div></div>` : ''}
    ${outputs}
    <button type="button" class="node-add-next" data-action="flow-add-after" data-id="${block.id}" title="Ajouter un bloc après">${icon('plus')}</button>
  </div>`;
}

function nodeField(label, inner, extra = '') {
  return `<label class="fld ${extra}"><span>${label}</span>${inner}</label>`;
}

const CHANNEL_FIELD_TYPES = [
  ['text', 'Salon texte'],
  ['announcement', 'Annonces'],
  ['forum', 'Forum'],
  ['voice', 'Vocal'],
  ['category', 'Catégorie'],
  ['stage', 'Conférence'],
];

const CHANNEL_FIELD_DEFAULT_TYPES = ['text', 'announcement', 'forum'];

function channelFieldTypes(field) {
  const active = String(field?.options || '')
    .split(/[\n,]/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return new Set(active.length ? active : CHANNEL_FIELD_DEFAULT_TYPES);
}

function renderModalField(block, field, index) {
  const bind = (key) => `data-node="${block.id}" data-form-index="${index}" data-form-key="${key}"`;
  const choice = field.type === 'select' || field.type === 'multi';
  const isInfo = field.type === 'info';
  const isAudience = field.type === 'audience';
  const isChannel = field.type === 'channel';
  const everyoneOn = field.includeEveryone !== false;
  const note = field.type === 'checkbox'
    ? 'Case oui/non · pas de choix à saisir'
    : field.type === 'select'
      ? 'Une seule option pourra être choisie'
      : field.type === 'multi'
        ? 'Plusieurs options pourront être cochées'
        : MODAL_FIELD_TYPES[field.type].hint;
  return `<div class="form-field-card${field.required ? ' is-required' : ''}">
    <div class="form-field-top">
      <span class="form-field-index">${index + 1}</span>
      <input class="input form-field-label" ${bind('label')} value="${esc(field.label)}" placeholder="Libellé du champ" maxlength="100">
      <select class="select form-field-type" ${bind('type')}>
        ${Object.entries(MODAL_FIELD_TYPES).map(([key, meta]) => `<option value="${key}" ${field.type === key ? 'selected' : ''}>${meta.label}</option>`).join('')}
      </select>
      <button type="button" class="switch ${field.required ? 'on' : ''}" data-action="flow-form-required" data-id="${block.id}" data-index="${index}" title="Champ obligatoire" aria-label="Champ obligatoire"></button>
      <span class="form-field-req-text">${field.required ? 'requis' : 'optionnel'}</span>
      <button type="button" class="mini-btn danger" data-action="flow-del-form-field" data-id="${block.id}" data-index="${index}" title="Supprimer ce champ">${icon('x')}</button>
    </div>
    <div class="form-field-options${choice || isAudience ? ' has-choice' : ''}">
      ${isInfo
        ? `<label class="form-field-choice"><span>Texte d’information <small>affiché dans le formulaire</small></span><textarea class="textarea" rows="2" ${bind('value')} placeholder="Ex : Ce formulaire sert à rejoindre le serveur.">${esc(field.value || '')}</textarea></label>`
        : `<input class="input" ${bind('placeholder')} value="${esc(field.placeholder)}" placeholder="Aide (optionnel)" maxlength="100">
      ${choice
        ? `<label class="form-field-choice"><span>Choix / variantes <small>une par ligne</small></span><textarea class="textarea" rows="2" ${bind('options')} placeholder="Option 1\nOption 2">${esc(field.options)}</textarea></label>`
        : isChannel
          ? `<div class="channel-editor">
              <span class="form-field-note">Types de salons proposés</span>
              <div class="channel-chips">
                ${CHANNEL_FIELD_TYPES.map(([key, label]) => {
                  const on = channelFieldTypes(field).has(key);
                  return `<button type="button" class="channel-chip${on ? ' on' : ''}" data-action="flow-form-channel-type" data-id="${block.id}" data-index="${index}" data-type="${key}">${label}</button>`;
                }).join('')}
              </div>
            </div>`
          : isAudience
          ? `<div class="audience-editor">
              <button type="button" class="audience-toggle${everyoneOn ? ' on' : ''}" data-action="flow-form-everyone" data-id="${block.id}" data-index="${index}">
                <span class="audience-emoji">🌍</span>
                <span class="audience-text"><b>Tout le monde</b><small>${everyoneOn ? 'proposé dans le menu' : 'masqué du menu'}</small></span>
                <span class="switch ${everyoneOn ? 'on' : ''}"></span>
              </button>
              <p class="form-field-note">Les rôles du serveur sont ajoutés automatiquement, du plus haut au plus bas (25 choix max).</p>
            </div>`
          : `<span class="form-field-note">${note}</span>`}`}
    </div>
    <p class="form-field-note">Variable : <code>{{form.${esc(formVarSlug(block.title))}.${esc(formVarKey(field.label, index))}}}</code></p>
  </div>`;
}

function renderModalFields(block) {
  const fields = normalizeModalFields(block);
  return `<div class="form-field-editor">
    <div class="form-field-editor-head"><b>Champs du formulaire</b><span>${fields.length}/${MAX_MODAL_FIELDS} · ${fields.length > 5 ? `${Math.ceil(fields.length / 5)} pages de 5 champs (enchaînées automatiquement)` : 'type et choix par champ'}</span></div>
    ${fields.map((field, index) => renderModalField(block, field, index)).join('')}
    <button type="button" class="link-btn" data-action="flow-add-form-field" data-id="${block.id}" ${fields.length >= MAX_MODAL_FIELDS ? 'disabled' : ''}>${icon('plus')} Ajouter un champ</button>
  </div>`;
}

function renderEmbedFields(block) {
  const fields = Array.isArray(block.fields) ? block.fields : [];
  const bindField = (index, key) => `data-node="${block.id}" data-embed-index="${index}" data-embed-key="${key}"`;
  return `<div class="embed-fields-editor">
    <div class="button-editor-head"><b>Champs de l’embed (${fields.length}/5)</b><span>Nom · valeur · en ligne</span></div>
    ${fields.map((field, index) => `<div class="embed-field-row">
      <input class="input" ${bindField(index, 'name')} value="${esc(field.name || '')}" placeholder="Nom du champ">
      <input class="input" ${bindField(index, 'value')} value="${esc(field.value || '')}" placeholder="Valeur">
      <button class="switch ${field.inline ? 'on' : ''}" data-action="flow-embed-field-toggle" data-id="${block.id}" data-index="${index}" title="Afficher en ligne"></button>
      <button class="mini-btn danger" data-action="flow-del-embed-field" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
    </div>`).join('')}
    <button class="link-btn" data-action="flow-add-embed-field" data-id="${block.id}">${icon('plus')} Ajouter un champ</button>
  </div>`;
}

function selectOptionState(block) {
  const labels = flowOptions(block.options);
  const pick = (value, fallback) =>
    labels.map((_, index) => (Array.isArray(value) && value[index] !== undefined ? value[index] : fallback));
  return {
    labels,
    targets: pick(block.optionTargets, null),
    disabled: pick(block.optionDisabled, false).map(Boolean),
    descriptions: pick(block.optionDescriptions, ''),
    emojis: pick(block.optionEmojis, ''),
  };
}

function writeSelectOptionState(block, state) {
  block.options = state.labels.join('\n');
  block.optionTargets = state.targets;
  block.optionDisabled = state.disabled;
  block.optionDescriptions = state.descriptions;
  block.optionEmojis = state.emojis;
}

const CHECKLIST_STYLES = [
  ['success', '✅ vert (valide)'],
  ['danger', '❌ rouge (refuse)'],
  ['primary', 'violet'],
  ['secondary', 'gris'],
];

function checklistButtons(block) {
  if (!Array.isArray(block.buttons) || !block.buttons.length) {
    block.buttons = [
      { id: 'ok', label: 'Valider', style: 'success', emoji: '✅', text: '', linkLabel: '', linkUrl: '', next: null },
      { id: 'no', label: 'Refuser', style: 'danger', emoji: '❌', text: '', linkLabel: '', linkUrl: '', next: null },
    ];
  }
  return block.buttons;
}

function renderChecklistButtons(block) {
  const buttons = checklistButtons(block);
  const bind = (index, field) => `data-node="${block.id}" data-button="${index}" data-button-field="${field}"`;
  return `<div class="button-editor-head">
      <b>${buttons.length} bouton(s) · 1 bouton = 1 sortie</b>
      <span>Chaque bouton envoie son MP puis reprend le flux par sa sortie</span>
    </div>
    <div class="button-editor">
      ${buttons.map((button, index) => `<div class="checklist-button">
        <div class="button-editor-row">
          <span class="variant-badge">${index + 1}</span>
          <input class="input select-option-emoji" ${bind(index, 'emoji')} value="${esc(button.emoji || '')}" placeholder="🙂" maxlength="60" title="Emoji (optionnel)">
          <input class="input" ${bind(index, 'label')} value="${esc(button.label || '')}" placeholder="Libellé du bouton" maxlength="40">
          <select class="select" ${bind(index, 'style')}>
            ${CHECKLIST_STYLES.map(([value, label]) => `<option value="${value}" ${(button.style || 'secondary') === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
          ${flowTargetSelect(bind(index, 'next'), block.id, button.next || null)}
          <button class="mini-btn danger" data-action="flow-del-checklist-button" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
        </div>
        <div class="button-editor-row">
          <input class="input" ${bind(index, 'text')} value="${esc(button.text || '')}" placeholder="MP envoyé au clic · {{name}} = prénom" maxlength="900">
          <input class="input checklist-link-label" ${bind(index, 'linkLabel')} value="${esc(button.linkLabel || '')}" placeholder="Texte du bouton du MP" maxlength="80">
          <input class="input" ${bind(index, 'linkUrl')} value="${esc(button.linkUrl || '')}" placeholder="Lien du bouton du MP (https://…)" maxlength="400">
        </div>
      </div>`).join('')}
    </div>
    <button class="link-btn" data-action="flow-add-checklist-button" data-id="${block.id}" ${buttons.length >= 6 ? 'disabled' : ''}>${icon('plus')} Ajouter un bouton</button>`;
}

function renderSelectOptions(block) {
  const state = selectOptionState(block);
  const activeCount = state.labels.filter((_, index) => !state.disabled[index]).length;
  const bind = (index, field) => `data-node="${block.id}" data-option="${index}" data-option-field="${field}"`;
  return `<div class="button-editor-head">
      <b>${state.labels.length} option(s) · ${activeCount} active(s)</b>
      <span>Désactive une option pour la retirer du menu Discord sans la supprimer</span>
    </div>
    <div class="button-editor">
      ${state.labels.map((label, index) => `<div class="button-editor-row select-option-row${state.disabled[index] ? ' is-disabled' : ''}">
        <span class="variant-badge">${index + 1}</span>
        <input class="input select-option-emoji" ${bind(index, 'emoji')} value="${esc(state.emojis[index] || '')}" placeholder="🙂" maxlength="60" title="Emoji (optionnel)">
        <input class="input" ${bind(index, 'label')} value="${esc(label)}" placeholder="Libellé de l’option" maxlength="100">
        <input class="input select-option-desc" ${bind(index, 'description')} value="${esc(state.descriptions[index] || '')}" placeholder="Description (optionnel)" maxlength="100">
        <button class="switch ${state.disabled[index] ? '' : 'on'}" data-action="flow-toggle-option" data-id="${block.id}" data-index="${index}" title="${state.disabled[index] ? 'Option désactivée : cliquer pour l’activer' : 'Option active : cliquer pour la désactiver'}"></button>
        ${flowTargetSelect(bind(index, 'next'), block.id, state.targets[index] || null)}
        <button class="mini-btn danger" data-action="flow-del-option" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
      </div>`).join('')}
    </div>
    <button class="link-btn" data-action="flow-add-option" data-id="${block.id}" ${state.labels.length >= 25 ? 'disabled' : ''}>${icon('plus')} Ajouter une option</button>
    <p class="hint">Chaque option a sa propre sortie. Une option désactivée reste enregistrée mais n’apparaît plus dans le menu Discord. Si une sortie est vide, le flux continue avec la sortie de secours du bloc. Si plusieurs choix sont autorisés, la première option choisie décide de la sortie. Après le choix, la suite du flux connaît <code>{{select}}</code> (l’option choisie), <code>{{selection}}</code> (tous les choix) et <code>{{pers.declancher}}</code> (la personne qui a cliqué) — pratique pour un MP ou un ping.</p>`;
}

function signupRawLines(block, field = 'options') {
  const lines = String(block?.[field] ?? '').split(/\r?\n/);
  return lines.length ? lines : [''];
}

function signupFilledLines(block, field = 'options') {
  return signupRawLines(block, field).map((line) => line.trim()).filter(Boolean);
}

function signupListTarget(el) {
  if (el.dataset.signupOptions !== undefined) return { field: 'options', index: Number(el.dataset.signupOptions) };
  if (el.dataset.signupVariants !== undefined) return { field: 'variants', index: Number(el.dataset.signupVariants) };
  return null;
}

const SIGNUP_LISTS = {
  options: {
    title: 'Options',
    note: 'Chaque option reçoit son propre menu déroulant',
    placeholder: 'Ex : Samedi 20h',
    max: 25,
  },
  variants: {
    title: 'Variantes des menus',
    note: 'Choix proposés dans chaque menu déroulant',
    placeholder: 'Ex : ✅ Oui',
    max: 25,
  },
};

function signupDeleteButton(block, field, index) {
  return `<button type="button" class="mini-btn danger" data-action="flow-del-signup-${field}" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>`;
}

function signupRowHtml(block, field, line, index, synthetic = false) {
  return `<div class="button-editor-row">
        <span class="variant-badge">${index + 1}</span>
        <input class="input" data-node="${block.id}" data-signup-${field}="${index}" value="${esc(line)}" placeholder="${synthetic ? 'Nouvelle entrée…' : SIGNUP_LISTS[field].placeholder}" maxlength="100">
        ${synthetic ? '<span class="mini-btn" aria-hidden="true">＋</span>' : signupDeleteButton(block, field, index)}
      </div>`;
}

function signupListBody(block, field) {
  const config = SIGNUP_LISTS[field];
  const lines = signupRawLines(block, field);
  const filled = lines.filter((line) => line.trim()).length;
  const rows = lines.map((line, index) => signupRowHtml(block, field, line, index));
  // La case vide du bas reste affichée : c'est là qu'on écrit une nouvelle entrée.
  if (!lines.length || lines[lines.length - 1].trim()) rows.push(signupRowHtml(block, field, '', lines.length, true));
  return `<div class="button-editor-head">
      <b>${config.title} · ${filled}/${config.max}</b>
      <span>${config.note}</span>
    </div>
    <div class="button-editor">${rows.join('')}</div>
    <button type="button" class="link-btn" data-action="flow-add-signup-${field}" data-id="${block.id}" ${filled >= config.max ? 'disabled' : ''}>${icon('plus')} Ajouter</button>`;
}

function renderSignupList(block, field) {
  return `<div class="signup-list" data-signup-list="${field}" data-node="${block.id}">${signupListBody(block, field)}</div>`;
}

// Ajoute la case vide suivante dès qu'une entrée est créée, sans re-rendre la liste (le curseur reste en place).
function growSignupRow(input, block, field, index) {
  const row = input.closest('.button-editor-row');
  if (!row) return;
  const plus = row.querySelector('span.mini-btn');
  if (plus) plus.outerHTML = signupDeleteButton(block, field, index);
  row.insertAdjacentHTML('afterend', signupRowHtml(block, field, '', index + 1, true));
}

function refreshSignupCount(block, field) {
  const wrap = document.querySelector(`[data-signup-list="${field}"][data-node="${block.id}"]`);
  if (!wrap) return;
  const config = SIGNUP_LISTS[field];
  const filled = signupFilledLines(block, field).length;
  const head = wrap.querySelector('.button-editor-head b');
  if (head) head.textContent = `${config.title} · ${filled}/${config.max}`;
  const add = wrap.querySelector(`[data-action="flow-add-signup-${field}"]`);
  if (add) add.disabled = filled >= config.max;
}

function renderSignupOptions(block) {
  return `${renderSignupList(block, 'options')}
    <div class="fld-row">
      ${nodeField('Tout dans un seul message (5 options, sans boutons sur ce message)', `<button class="switch ${block.compact ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="compact"></button>`, 'shrink')}
    </div>
    ${block.compact ? '<p class="hint">Les boutons ✍️ Écrire, 📋 Info et 🔒 Fin des résultats restent dans le post du membre. Sans post forum, garde cette option désactivée.</p>' : ''}
    <p class="hint">25 options maximum. Discord n’accepte que 5 rangées par message : le bot envoie 4 menus par message et crée automatiquement les messages suivants (le premier garde le ping, les résultats et les boutons). Tape dans la case vide pour ajouter une option.</p>`;
}

function renderSignupVariants(block) {
  return `${renderSignupList(block, 'variants')}
    <p class="hint">Ces variantes remplissent tous les menus (9 propositions par défaut). Une variante qui commence par ✍️ — par exemple <b>✍️ Autre (texte libre)</b> — publie dans le salon le texte que le membre écrit avec le bouton ✍️ Écrire. 25 variantes maximum.</p>`;
}

function renderPages(block) {
  const pages = Array.isArray(block.pages) ? block.pages : [];
  const bind = (index, field) => `data-node="${block.id}" data-page="${index}" data-page-field="${field}"`;
  return `<div class="button-editor-head">
      <b>${pages.length} page(s)</b>
      <span>Chaque page devient un embed ; les boutons de navigation sont automatiques</span>
    </div>
    <div class="button-editor">
      ${pages.map((page, index) => `<div class="button-editor-row page-editor-row">
        <span class="variant-badge">${index + 1}</span>
        <div class="page-editor-fields">
          <input class="input" ${bind(index, 'title')} value="${esc(page.title || '')}" placeholder="Titre de la page" maxlength="120">
          <textarea class="textarea" rows="2" ${bind(index, 'description')} placeholder="Texte de la page">${esc(page.description || '')}</textarea>
          <input class="input" ${bind(index, 'image')} value="${esc(page.image || '')}" placeholder="Image (URL, facultatif)" maxlength="500">
        </div>
        <div class="page-editor-actions">
          <button class="mini-btn" data-action="flow-move-page" data-id="${block.id}" data-index="${index}" data-dir="-1" ${index === 0 ? 'disabled' : ''} title="Monter">${icon('up')}</button>
          <button class="mini-btn" data-action="flow-move-page" data-id="${block.id}" data-index="${index}" data-dir="1" ${index === pages.length - 1 ? 'disabled' : ''} title="Descendre">${icon('down')}</button>
          <button class="mini-btn danger" data-action="flow-del-page" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
        </div>
      </div>`).join('')}
    </div>
    <button class="link-btn" data-action="flow-add-page" data-id="${block.id}" ${pages.length >= 20 ? 'disabled' : ''}>${icon('plus')} Ajouter une page</button>`;
}

function hierarchyPages(block) {
  if (!Array.isArray(block.pages) || !block.pages.length) {
    block.pages = (Array.isArray(block.roles) ? block.roles : []).map((role) => ({ title: '', roles: [String(role)] }));
  }
  block.pages = block.pages.map((page) => {
    const roles = [];
    for (const entry of Array.isArray(page?.roles) ? page.roles : []) {
      const name = String(entry || '').trim().replace(/^@/, '');
      if (name && !roles.some((role) => role.toLowerCase() === name.toLowerCase())) roles.push(name);
    }
    return { title: String(page?.title || ''), roles };
  });
  if (!block.pages.length) block.pages = [{ title: '', roles: [] }];
  block.roles = [...new Set(block.pages.flatMap((page) => page.roles))];
  return block.pages;
}

function renderHierarchy(block) {
  const pages = hierarchyPages(block);
  const known = flowDiscord().roles.map((entry) => entry.name);
  return `<div class="button-editor-head">
      <b>${pages.length} page(s) · ${block.roles.length} rôle(s)</b>
      <span>Un rôle par ligne · l'ordre de haut en bas est celui du message</span>
    </div>
    <div class="button-editor">
      ${pages.map((page, index) => {
        const available = known.filter((name) => !page.roles.some((role) => role.toLowerCase() === name.toLowerCase()));
        return `<div class="button-editor-row page-editor-row">
        <span class="variant-badge">${index + 1}</span>
        <div class="page-editor-fields">
          <input class="input" data-node="${block.id}" data-hpage-title="${index}" value="${esc(page.title || '')}" placeholder="Titre de la page (facultatif)">
          <div class="hier-roles">
            ${page.roles.map((role, roleIndex) => `<div class="hier-role-row"><span class="hier-role-rank">${roleIndex + 1}</span><span class="hier-role-name">${esc(role)}</span><span class="hier-role-actions"><button type="button" class="hier-role-btn" data-action="flow-move-hierarchy-page-role" data-id="${block.id}" data-page="${index}" data-role-index="${roleIndex}" data-dir="-1" ${roleIndex === 0 ? 'disabled' : ''} title="Monter ${esc(role)}" aria-label="Monter ${esc(role)}">${icon('up')}</button><button type="button" class="hier-role-btn" data-action="flow-move-hierarchy-page-role" data-id="${block.id}" data-page="${index}" data-role-index="${roleIndex}" data-dir="1" ${roleIndex === page.roles.length - 1 ? 'disabled' : ''} title="Descendre ${esc(role)}" aria-label="Descendre ${esc(role)}">${icon('down')}</button><button type="button" class="hier-role-btn danger" data-action="flow-del-hierarchy-page-role" data-id="${block.id}" data-page="${index}" data-role="${esc(role)}" title="Retirer ${esc(role)}" aria-label="Retirer ${esc(role)}">${icon('x')}</button></span></div>`).join('')}
            ${page.roles.length ? '' : '<span class="hint">Aucun rôle : cette page ne sera pas publiée.</span>'}
          </div>
          <select class="select" data-node="${block.id}" data-hpage-add="${index}" ${available.length ? '' : 'disabled'}>
            <option value="">${available.length ? 'Ajouter un rôle…' : 'Tous les rôles sont déjà utilisés'}</option>
            ${available.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}
          </select>
        </div>
        <div class="page-editor-actions">
          <button class="mini-btn" data-action="flow-move-hierarchy-page" data-id="${block.id}" data-index="${index}" data-dir="-1" ${index === 0 ? 'disabled' : ''} title="Monter">${icon('up')}</button>
          <button class="mini-btn" data-action="flow-move-hierarchy-page" data-id="${block.id}" data-index="${index}" data-dir="1" ${index === pages.length - 1 ? 'disabled' : ''} title="Descendre">${icon('down')}</button>
          <button class="mini-btn danger" data-action="flow-del-hierarchy-page" data-id="${block.id}" data-index="${index}" title="Supprimer la page">${icon('x')}</button>
        </div>
      </div>`;
      }).join('')}
    </div>
    <button class="link-btn" data-action="flow-add-hierarchy-page" data-id="${block.id}" ${pages.length >= 50 ? 'disabled' : ''}>${icon('plus')} Ajouter une page</button>`;
}

function renderTicketButtons(block) {
  const buttons = ensureFlowButtons(block);
  const outputs = buttons.length + 1;
  const bindButton = (index, field) => `data-node="${block.id}" data-button="${index}" data-button-field="${field}"`;
  return `<div class="button-editor-head">
      <b>${buttons.length} bouton(s) · ${outputs} sortie(s)</b>
      <span>${buttons.length ? '1 sortie de base + 1 sortie par bouton' : 'Une seule sortie de base'}</span>
    </div>
    <div class="button-editor ticket-buttons">
      ${buttons.map((button, index) => `<div class="button-editor-row ticket-btn-row">
        <span class="variant-badge">B${index + 1}</span>
        <input class="input" ${bindButton(index, 'label')} value="${esc(button.label || '')}" placeholder="Libellé">
        <input class="input ticket-btn-emoji" ${bindButton(index, 'emoji')} value="${esc(button.emoji || '')}" placeholder="🙋">
        <select class="select" ${bindButton(index, 'style')}>
          <option value="primary" ${button.style === 'primary' ? 'selected' : ''}>Primaire</option>
          <option value="secondary" ${button.style === 'secondary' ? 'selected' : ''}>Secondaire</option>
          <option value="success" ${button.style === 'success' ? 'selected' : ''}>Succès</option>
          <option value="danger" ${button.style === 'danger' ? 'selected' : ''}>Danger</option>
        </select>
        ${flowTargetSelect(bindButton(index, 'next'), block.id, button.next)}
        <button class="mini-btn danger" data-action="flow-del-button" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
      </div>`).join('')}
    </div>
    <button class="link-btn" data-action="flow-add-button" data-id="${block.id}" ${buttons.length >= 5 ? 'disabled' : ''}>${icon('plus')} Ajouter un bouton / une sortie</button>
    <p class="hint">La sortie de base « après ouverture » reste toujours présente. Chaque bouton ajouté crée une sortie en plus, à relier à la suite du flux. Les boutons Réclamer et Fermer restent toujours disponibles.</p>`;
}

function renderMessageButtons(block) {
  const buttons = Array.isArray(block.buttons) ? block.buttons : [];
  const bindButton = (index, field) => `data-node="${block.id}" data-button="${index}" data-button-field="${field}"`;
  return `<div class="message-buttons-editor">
    <div class="button-editor-head">
      <b>Boutons du message (${buttons.length}/5)</b>
      <span>Le message et ses boutons partent ensemble, comme sur BotGhost</span>
    </div>
    ${buttons.map((button, index) => `<div class="button-editor-row">
      <div class="be-row-head">
        <span class="variant-badge">B${index + 1}</span>
        <b>Bouton ${index + 1}</b>
        <button class="mini-btn danger" data-action="flow-del-button" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
      </div>
      <div class="fld-row">
        ${nodeField('Libellé', `<input class="input" ${bindButton(index, 'label')} value="${esc(button.label || '')}" placeholder="Cliquez ici">`, 'grow')}
        ${nodeField('Emoji', `<input class="input" ${bindButton(index, 'emoji')} value="${esc(button.emoji || '')}" placeholder="✅">`, 'shrink')}
        ${nodeField('Style', `<select class="select" ${bindButton(index, 'style')}>
          <option value="primary" ${button.style === 'primary' ? 'selected' : ''}>Primaire</option>
          <option value="secondary" ${button.style === 'secondary' ? 'selected' : ''}>Secondaire</option>
          <option value="success" ${button.style === 'success' ? 'selected' : ''}>Succès</option>
          <option value="danger" ${button.style === 'danger' ? 'selected' : ''}>Danger</option>
          <option value="link" ${button.style === 'link' ? 'selected' : ''}>Lien</option>
        </select>`, 'shrink')}
      </div>
      <div class="fld-row">
        ${nodeField('URL (bouton lien)', `<input class="input" ${bindButton(index, 'url')} value="${esc(button.url || '')}" placeholder="https://… (vide pour un bouton interactif)">`, 'grow')}
        ${nodeField('Valeur', `<input class="input" ${bindButton(index, 'value')} value="${esc(button.value || '')}" placeholder="option_1">`, 'grow')}
      </div>
      <div class="fld-row">
        ${nodeField('Flux déclenché', `<input class="input" ${bindButton(index, 'target')} value="${esc(button.target || '')}" placeholder="nom du flux (optionnel)">`, 'grow')}
        ${nodeField('Sortie du bouton', flowTargetSelect(bindButton(index, 'next'), block.id, button.next), 'grow')}
      </div>
    </div>`).join('')}
    <button class="link-btn" data-action="flow-add-button" data-id="${block.id}" ${buttons.length >= 5 ? 'disabled' : ''}>${icon('plus')} Ajouter un bouton</button>
    <p class="hint">Un bouton sans URL attend un clic et reprend le flux à sa sortie. Un bouton avec URL ouvre simplement le lien.</p>
  </div>`;
}

function messageSummary(block) {
  const variants = Array.isArray(block.variants) ? block.variants : [];
  const buttons = Array.isArray(block.buttons) ? block.buttons : [];
  const text = block.variantMode
    ? `${variants.length} variante(s) aléatoire(s)`
    : flowText(block.text, 'Aucun texte', 90);
  return `${text}${buttons.length ? ` · ${buttons.length} bouton(s)` : ''}`;
}

function renderMessageContent(block) {
  const bind = (name) => `data-node="${block.id}" data-field="${name}"`;
  const variants = Array.isArray(block.variants) ? block.variants : (block.variants = []);
  const total = variants.reduce((sum, variant) => sum + (Number(variant.weight) || 1), 0);
  return `${block.variantMode
    ? `<p class="hint">Le texte est tiré au hasard parmi les variantes ci-dessous. Le poids règle la probabilité.</p>
      <div class="variant-editor-head">
        <b>${variants.length} variante(s)</b>
        <span>Total ${total} points</span>
      </div>
      <div class="variants">${variants
        .map((variant, index) => {
          const percent = total ? Math.round(((Number(variant.weight) || 1) / total) * 100) : 0;
          return `<div class="variant-row">
            <span class="variant-badge">V${index + 1}</span>
            <div class="variant-main">
              <textarea class="textarea" rows="2" data-node="${block.id}" data-variant="${index}" data-variant-field="text" placeholder="Texte de la variante">${esc(variant.text)}</textarea>
              <div class="variant-meta">
                <label>Poids <input class="input weight" type="number" min="1" max="100" data-node="${block.id}" data-variant="${index}" data-variant-field="weight" value="${variant.weight}"></label>
                <span class="variant-percent">${percent} %</span>
              </div>
            </div>
            <button class="mini-btn danger" data-action="flow-del-variant" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
          </div>`;
        })
        .join('')}</div>
      <div class="variant-actions">
        <button class="link-btn" data-action="flow-add-variant" data-id="${block.id}">${icon('plus')} Ajouter une variante</button>
        <button class="link-btn" data-action="flow-variant-bank" data-id="${block.id}">${icon('shuffle')} Banque (48)</button>
        <button class="link-btn" data-action="flow-balance-variants" data-id="${block.id}">${icon('chart')} Répartir équitablement</button>
      </div>`
    : nodeField('Message', `<textarea class="textarea" rows="9" ${bind('text')} placeholder="Bienvenue {{user.mention}} !">${esc(block.text)}</textarea>`)}
    ${renderMessageButtons(block)}`;
}

function renderNodeFields(block) {
  return renderNodeFieldsDirect(block);
}

function renderNodeFieldsDirect(block) {
  const bind = (name) => `data-node="${block.id}" data-field="${name}"`;

  switch (block.type) {
    case 'message': {
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
          ${nodeField('Variantes aléatoires', `<button class="switch ${block.variantMode ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="variantMode"></button>`, 'shrink')}
          ${nodeField('Supprimer après', `<input class="input" type="number" min="0" max="300" ${bind('deleteAfter')} value="${Number(block.deleteAfter) || 0}" placeholder="0">`, 'shrink')}
        </div>
        <p class="hint">Éphémère = seul le membre qui déclenche voit le message, dans le salon où il lance la commande : le salon choisi est ignoré. Cela fonctionne avec un déclencheur slash, bouton ou formulaire ; avec un mot-clé ou une arrivée, le message part en public. Message privé = envoi en DM. Laisse les deux désactivés pour un message public.</p>
        ${
          !String(block.text || '').trim() && !(block.buttons || []).length
            ? '<p class="hint" style="color:var(--danger)">Ce message est vide : il ne sera pas envoyé. Ajoute un texte ou un bouton.</p>'
            : ''
        }
        ${
          String(block.channel || '').trim() === '@post'
            ? '<p class="hint">🧵 Ce message part dans le <b>post du membre</b> ; le post est créé automatiquement s’il n’existe pas encore.</p>'
            : ''
        }
        ${
          (block.buttons || []).some((button) => !button.url && (button.next || button.target))
            ? '<p class="hint">⏸️ Ce message a des boutons : le flux <b>s’arrête ici</b> et attend un clic. Chaque bouton continue avec <b>sa cible</b> ; un bouton sans cible reprend la sortie du bloc.</p>'
            : ''
        }
        <div class="be-content-card">
          <div class="be-content-main">
            <span class="be-content-kicker">Contenu envoyé</span>
            <b>${esc(messageSummary(block))}</b>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-action="flow-open-message-editor" data-id="${block.id}">${icon('edit')} Modifier le message</button>
        </div>
        <div class="fld-row">
          ${nodeField('Répondre au message', `<button class="switch ${block.reply ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="reply"></button>`, 'shrink')}
          ${nodeField('Vocal', `<button class="switch ${block.tts ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="tts"></button>`, 'shrink')}
          ${nodeField('Silencieux', `<button class="switch ${block.silent ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="silent"></button>`, 'shrink')}
          ${nodeField('Masquer les embeds', `<button class="switch ${block.suppressEmbeds ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="suppressEmbeds"></button>`, 'shrink')}
        </div>`;
    }
    case 'embed':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
          ${nodeField('Silencieux', `<button class="switch ${block.silent ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="silent"></button>`, 'shrink')}
          ${nodeField('Supprimer après', `<input class="input" type="number" min="0" max="300" ${bind('deleteAfter')} value="${Number(block.deleteAfter) || 0}">`, 'shrink')}
        </div>
        <div class="fld-row">
          ${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}">`, 'grow')}
          ${nodeField('Lien du titre', `<input class="input" ${bind('url')} value="${esc(block.url || '')}" placeholder="https://…">`, 'grow')}
          ${nodeField('Couleur', `<input class="input color-mini" type="color" ${bind('color')} value="${esc(block.color || '#7c5cff')}">`, 'shrink')}
        </div>
        ${nodeField('Description', `<textarea class="textarea" rows="5" ${bind('description')}>${esc(block.description || '')}</textarea>`)}
        <div class="fld-row">
          ${nodeField('Auteur', `<input class="input" ${bind('author')} value="${esc(block.author || '')}" placeholder="KyllBot Studio">`, 'grow')}
          ${nodeField('Icône auteur', `<input class="input" ${bind('authorIcon')} value="${esc(block.authorIcon || '')}" placeholder="https://…">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Image', `<input class="input" ${bind('image')} value="${esc(block.image || '')}" placeholder="https://…">`, 'grow')}
          ${nodeField('Miniature', `<input class="input" ${bind('thumbnail')} value="${esc(block.thumbnail || '')}" placeholder="https://…">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Pied de page', `<input class="input" ${bind('footer')} value="${esc(block.footer || '')}">`, 'grow')}
          ${nodeField('Icône du pied', `<input class="input" ${bind('footerIcon')} value="${esc(block.footerIcon || '')}" placeholder="https://…">`, 'grow')}
          ${nodeField('Horodatage', `<button class="switch ${block.timestamp ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="timestamp"></button>`, 'shrink')}
        </div>
        ${renderEmbedFields(block)}`;
    case 'dm': {
      const dmTarget = String(block.target || '').trim();
      const dmMode = ['trigger', 'everyone', 'role', 'member'].includes(block.dmMode)
        ? block.dmMode
        : !dmTarget
          ? 'trigger'
          : /^(everyone|@everyone|all|tous|tout le monde|tlm)$/i.test(dmTarget)
            ? 'everyone'
            : /^(role\s*:|<@&)/i.test(dmTarget)
              ? 'role'
              : 'member';
      const chip = (value, emoji, label) => `<button type="button" class="dm-target-chip${dmMode === value ? ' on' : ''}" data-action="flow-dm-target" data-id="${block.id}" data-mode="${value}"><span class="dm-chip-emoji">${emoji}</span>${esc(label)}</button>`;
      const dmRoles = flowDiscord().roles || [];
      const roleOptions = dmRoles
        .map((role) => {
          const value = `role:${role.name}`;
          return `<option value="${esc(value)}" ${dmTarget === value ? 'selected' : ''}>@${esc(role.name)}</option>`;
        })
        .join('');
      return `<div class="dm-target-picker">
          ${chip('trigger', '👤', 'La personne qui a fait la commande')}
          ${chip('everyone', '🌍', 'Tout le monde')}
          ${chip('role', '🏷️', 'Tout le monde qui a un rôle')}
          ${chip('member', '🙋', 'Un membre précis')}
        </div>
        ${dmMode === 'role'
          ? `<div class="fld-row">${nodeField('Rôle', `<select class="select" ${bind('target')}><option value="">Choisir un rôle…</option>${roleOptions}</select>`, 'grow')}</div>
             <p class="hint">${dmRoles.length ? `Tous les rôles du serveur sont listés (${dmRoles.length}).` : 'Aucun rôle synchronisé : lance « Synchroniser » en haut de l’éditeur.'}</p>`
          : ''}
        ${dmMode === 'member'
          ? `<div class="fld-row">${nodeField('Membre', `<input class="input" ${bind('target')} value="${esc(dmTarget)}" placeholder="Nom, ID ou @mention">`, 'grow')}</div>`
          : ''}
        ${dmMode === 'everyone' ? '<p class="hint">Le message part en privé à tous les membres du serveur (hors bots).</p>' : ''}
        ${dmMode === 'trigger' ? '<p class="hint">Le message part en privé à la personne qui a déclenché le flux.</p>' : ''}
        <div class="fld-row">
          ${nodeField('Envoyer en embed', `<button class="switch ${block.embed ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="embed"></button>`, 'shrink')}
          ${nodeField('La suite en message privé', `<button class="switch ${block.keepPrivate !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="keepPrivate"></button>`, 'shrink')}
        </div>
        <p class="hint">Activé : les blocs suivants (bouton, menu, message) répondent en privé à la personne. Désactivé : ils utilisent le salon choisi dans chaque bloc.</p>
        ${block.embed ? `<div class="fld-row">
          ${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Message privé">`, 'grow')}
          ${nodeField('Couleur', `<input class="input color-mini" type="color" ${bind('color')} value="${esc(block.color || '#7c5cff')}">`, 'shrink')}
        </div>
        ${nodeField('Description', `<textarea class="textarea" rows="3" ${bind('description')} placeholder="Salut {{user.name}} !">${esc(block.description || '')}</textarea>`)}` : nodeField('Message privé', `<textarea class="textarea" rows="3" ${bind('text')} placeholder="Salut {{user.name}} !">${esc(block.text)}</textarea>`)}
        <div class="fld-row">
          ${nodeField('Menu déroulant (une option par ligne)', `<textarea class="textarea" rows="3" ${bind('selectOptions')} placeholder="Samedi 20h\nDimanche 18h">${esc(block.selectOptions || '')}</textarea>`, 'grow')}
          ${nodeField('Texte du menu', `<input class="input" ${bind('selectPlaceholder')} value="${esc(block.selectPlaceholder || '')}" placeholder="Choisis une option…">`, 'shrink')}
        </div>
        <div class="fld-row">
          ${nodeField('Cocher plusieurs options', `<button class="switch ${block.selectSingle ? '' : 'on'}" data-action="flow-dm-multi" data-id="${block.id}"></button>`, 'shrink')}
          ${nodeField('Choix minimum', `<input class="input" type="number" min="1" max="25" ${bind('selectMin')} value="${block.selectMin || 1}">`, 'shrink')}
          ${nodeField('Choix maximum', `<input class="input" type="number" min="1" max="25" ${bind('selectMax')} value="${block.selectSingle ? 1 : Math.max(block.selectMin || 1, Number(block.selectMax) > 1 ? Number(block.selectMax) : 25)}">`, 'shrink')}
          ${nodeField('Sortie du menu déroulant (après le choix)', flowTargetSelect(bind('selectNext'), block.id, block.selectNext), 'grow')}
        </div>
        ${(() => {
          const total = String(block.selectOptions || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean).length;
          const low = Math.min(Math.max(Number(block.selectMin) || 1, 1), Math.max(total, 1));
          const high = block.selectSingle
            ? low
            : Math.min(Math.max(low, Number(block.selectMax) > 1 ? Number(block.selectMax) : 25), Math.max(total, 1));
          return `<p class="hint">Aperçu du menu : <b>${total} option(s)</b> · autorise <b>${low} à ${high} choix</b>${high > 1 ? ' (cases à cocher)' : ' (une seule case)'}.</p>`;
        })()}
        <div class="fld-row">
          <button class="btn btn-ghost btn-sm" type="button" data-action="flow-check-menu" data-id="${block.id}">🔍 Vérifier le menu enregistré</button>
          <span class="hint" data-menu-check="${block.id}"></span>
        </div>
        <p class="hint"><b>Cocher plusieurs options</b> est activé par défaut : la personne peut cocher plusieurs lignes du menu (limité par « Choix maximum »). Chaque choix arrive sur sa propre ligne dans <code>{{choix}}</code>, <code>{{variante}}</code>, <code>{{option}}</code> et <code>{{reponse}}</code>. Désactive l’interrupteur pour revenir à un seul choix.</p>
        <p class="hint">Le flux s’arrête après l’envoi du MP et reprend sur ce bloc quand la personne choisit une option. Son choix est dans <code>{{choix}}</code>, <code>{{variante}}</code>, <code>{{option}}</code> et <code>{{reponse}}</code> (même valeur).</p>
        <div class="button-editor-head">
          <b>${blockButtons(block).length} bouton(s)</b>
          <span>Maximum 5 · 1 sortie par bouton</span>
        </div>
        <div class="button-editor">
          ${blockButtons(block).map((button, index) => `<div class="button-editor-row">
            <div class="be-row-head">
              <span class="variant-badge">B${index + 1}</span>
              <b>Bouton ${index + 1}</b>
              <button class="mini-btn danger" data-action="flow-del-button" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
            </div>
            <div class="fld-row button-main-fields">
              ${nodeField('Libellé', `<input class="input" data-node="${block.id}" data-button="${index}" data-button-field="label" value="${esc(button.label || '')}" placeholder="Cliquez ici">`, 'grow button-field-wide')}
              ${nodeField('Valeur', `<input class="input" data-node="${block.id}" data-button="${index}" data-button-field="value" value="${esc(button.value || '')}" placeholder="option_1">`, 'grow button-field-wide')}
            </div>
            <div class="fld-row">
              ${nodeField('Style', `<select class="select" data-node="${block.id}" data-button="${index}" data-button-field="style">
                <option value="primary" ${button.style === 'primary' ? 'selected' : ''}>Primaire</option>
                <option value="secondary" ${button.style === 'secondary' ? 'selected' : ''}>Secondaire</option>
                <option value="success" ${button.style === 'success' ? 'selected' : ''}>Succès</option>
                <option value="danger" ${button.style === 'danger' ? 'selected' : ''}>Danger</option>
                <option value="link" ${button.style === 'link' ? 'selected' : ''}>Lien</option>
              </select>`, 'shrink')}
              ${nodeField('Emoji', `<input class="input" data-node="${block.id}" data-button="${index}" data-button-field="emoji" value="${esc(button.emoji || '')}" placeholder="✅">`, 'shrink')}
              ${nodeField('URL', `<input class="input" data-node="${block.id}" data-button="${index}" data-button-field="url" value="${esc(button.url || '')}" placeholder="https://…">`, 'grow')}
            </div>
            ${nodeField('Flux déclenché', `<input class="input" data-node="${block.id}" data-button="${index}" data-button-field="target" value="${esc(button.target || '')}" placeholder="nom du flux (optionnel)">`)}
            ${nodeField('Sortie du bouton', flowTargetSelect(`data-node="${block.id}" data-button="${index}" data-button-field="next"`, block.id, button.next))}
          </div>`).join('')}
        </div>
        <button class="link-btn" data-action="flow-add-button" data-id="${block.id}">${icon('plus')} Ajouter un bouton</button>
        <p class="hint">Les boutons et le menu arrivent dans le message privé. Le flux reprend quand la personne clique ou choisit une option : <code>{{choix}}</code>, <code>{{variante}}</code>, <code>{{option}}</code>, <code>{{reponse}}</code> contiennent son choix. « Tout le monde » ou un rôle = chaque membre reçoit son propre MP.</p>`;
    }
    case 'button': {
      const buttons = blockButtons(block);
      const buttonBind = (index, field) => `data-node="${block.id}" data-button="${index}" data-button-field="${field}"`;
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        <div class="button-editor-head">
          <b>${buttons.length} bouton(s)</b>
          <span>Maximum 5 par ligne · 1 sortie par bouton</span>
        </div>
        <div class="button-editor">
          ${buttons.map((button, index) => `<div class="button-editor-row">
            <div class="be-row-head">
              <span class="variant-badge">B${index + 1}</span>
              <b>Bouton ${index + 1}</b>
              <button class="mini-btn danger" data-action="flow-del-button" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
            </div>
            <div class="fld-row button-main-fields">
              ${nodeField('Libellé', `<input class="input" ${buttonBind(index, 'label')} value="${esc(button.label || '')}" placeholder="Cliquez ici">`, 'grow button-field-wide')}
              ${nodeField('Valeur', `<input class="input" ${buttonBind(index, 'value')} value="${esc(button.value || '')}" placeholder="option_1">`, 'grow button-field-wide')}
            </div>
            <div class="fld-row">
              ${nodeField('Style', `<select class="select" ${buttonBind(index, 'style')}>
                <option value="primary" ${button.style === 'primary' ? 'selected' : ''}>Primaire</option>
                <option value="secondary" ${button.style === 'secondary' ? 'selected' : ''}>Secondaire</option>
                <option value="success" ${button.style === 'success' ? 'selected' : ''}>Succès</option>
                <option value="danger" ${button.style === 'danger' ? 'selected' : ''}>Danger</option>
                <option value="link" ${button.style === 'link' ? 'selected' : ''}>Lien</option>
              </select>`, 'shrink')}
              ${nodeField('Emoji', `<input class="input" ${buttonBind(index, 'emoji')} value="${esc(button.emoji || '')}" placeholder="✅">`, 'shrink')}
              ${nodeField('Désactivé', `<button class="switch ${button.disabled ? 'on' : ''}" data-action="flow-button-toggle" data-id="${block.id}" data-index="${index}" data-field="disabled"></button>`, 'shrink')}
              ${nodeField('URL', `<input class="input" ${buttonBind(index, 'url')} value="${esc(button.url || '')}" placeholder="https://…">`, 'grow')}
            </div>
            ${nodeField('Flux déclenché', `<input class="input" ${buttonBind(index, 'target')} value="${esc(button.target || '')}" placeholder="nom du flux (optionnel)">`)}
            ${nodeField('Sortie du bouton', flowTargetSelect(buttonBind(index, 'next'), block.id, button.next))}
          </div>`).join('')}
        </div>
        <p class="hint">Le flux s’arrête après l’envoi et reprend quand un bouton est cliqué. « Flux déclenché » permet de lancer un autre flux.</p>
        <button class="link-btn" data-action="flow-add-button" data-id="${block.id}">${icon('plus')} Ajouter un bouton</button>`;
    }
    case 'checklist': {
      const isCheck = block.panel === 'check';
      const checkFields = isCheck
        ? renderChecklistButtons(block)
        : `<p class="hint">Ce panneau inscrit la personne qui déclenche le bloc. Les boutons et les messages privés se règlent dans le bloc « Cocher les inscrits » de la même liste.</p>`;
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Panneau', `<select class="select" ${bind('panel')}>
            <option value="register" ${!isCheck ? 'selected' : ''}>Inscription (la personne s’inscrit)</option>
            <option value="check" ${isCheck ? 'selected' : ''}>Cocher les inscrits (✅/❌)</option>
          </select>`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Liste', `<input class="input" ${bind('list')} value="${esc(block.list || '')}" placeholder="principale">`, 'grow')}
          ${nodeField('Bouton', `<input class="input" ${bind('buttonLabel')} value="${esc(block.buttonLabel || '')}" placeholder="Ouvrir la page">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Numéro (série)', `<input class="input" type="number" min="1" max="99" ${bind('group')} value="${esc(block.group || 1)}">`, 'grow')}
          <span class="hint">1 = la page des gens qui s’inscrivent à 1 · 2 = ceux qui s’inscrivent à 2</span>
        </div>
        ${nodeField('Titre de la page', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="${isCheck ? 'Validation' : 'Inscription'}">`)}
        ${nodeField('Introduction de la page', `<textarea class="textarea" rows="2" ${bind('intro')} placeholder="${isCheck ? 'Clique sur ✅ ou ❌ pour chaque personne.' : 'Clique sur le bouton pour confirmer ton inscription.'}">${esc(block.intro || '')}</textarea>`)}
        ${nodeField('Message Discord (facultatif)', `<textarea class="textarea" rows="2" ${bind('message')} placeholder="${isCheck ? 'Valide les inscrits du tournoi : {{url}}' : 'Inscris-toi au tournoi : {{url}}'}">${esc(block.message || '')}</textarea>`)}
        ${checkFields}
        <p class="hint">Après ce bloc, <code>{{url}}</code> contient le lien de la page et <code>{{inscrits}}</code> le nombre d’inscrits.</p>`;
    }
    case 'react':
      return nodeField('Emoji', `<input class="input" ${bind('emoji')} value="${esc(block.emoji || '')}" placeholder="👍">`, 'shrink');
    case 'random':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
          ${nodeField('Supprimer après', `<input class="input" type="number" min="0" max="300" ${bind('deleteAfter')} value="${Number(block.deleteAfter) || 0}">`, 'shrink')}
          ${nodeField('Silencieux', `<button class="switch ${block.silent ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="silent"></button>`, 'shrink')}
          ${nodeField('Répondre', `<button class="switch ${block.reply ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="reply"></button>`, 'shrink')}
          ${nodeField('Vocal', `<button class="switch ${block.tts ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="tts"></button>`, 'shrink')}
          ${nodeField('Masquer les embeds', `<button class="switch ${block.suppressEmbeds ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="suppressEmbeds"></button>`, 'shrink')}
        </div>
        <div class="fld-row">
          ${nodeField('Réponse en embed', `<button class="switch ${block.embed ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="embed"></button>`, 'grow')}
          ${nodeField('Couleur', `<input class="input color-mini" type="color" ${bind('color')} value="${esc(block.color || '#7c5cff')}">`, 'shrink')}
        </div>
        ${block.embed ? `${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Titre de l’embed">`)}
        ${nodeField('Description', `<textarea class="textarea" rows="2" ${bind('description')} placeholder="Laissez vide pour utiliser le texte de la variante.">${esc(block.description || '')}</textarea>`)}
        <div class="fld-row">
          ${nodeField('Auteur', `<input class="input" ${bind('author')} value="${esc(block.author || '')}" placeholder="KyllBot Studio">`, 'grow')}
          ${nodeField('Icône auteur', `<input class="input" ${bind('authorIcon')} value="${esc(block.authorIcon || '')}" placeholder="https://…">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Image', `<input class="input" ${bind('image')} value="${esc(block.image || '')}" placeholder="https://…">`, 'grow')}
          ${nodeField('Miniature', `<input class="input" ${bind('thumbnail')} value="${esc(block.thumbnail || '')}" placeholder="https://…">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Pied de page', `<input class="input" ${bind('footer')} value="${esc(block.footer || '')}" placeholder="KyllBot Studio">`, 'grow')}
          ${nodeField('Icône du pied', `<input class="input" ${bind('footerIcon')} value="${esc(block.footerIcon || '')}" placeholder="https://…">`, 'grow')}
          ${nodeField('Horodatage', `<button class="switch ${block.timestamp ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="timestamp"></button>`, 'shrink')}
        </div>
        ${renderEmbedFields(block)}` : ''}
        <p class="hint">Chaque variante utilise le salon, l’embed et les options ci-dessus. Le poids règle la probabilité de tirage.</p>
        <div class="variant-editor-head">
          <b>${block.variants.length} variante(s)</b>
          <span>Total ${block.variants.reduce((sum, variant) => sum + (Number(variant.weight) || 1), 0)} points</span>
        </div>
        <div class="variants">${block.variants
        .map((variant, index) => {
          const total = block.variants.reduce((sum, item) => sum + (Number(item.weight) || 1), 0);
          const percent = Math.round(((Number(variant.weight) || 1) / total) * 100);
          return `<div class="variant-row">
            <span class="variant-badge">V${index + 1}</span>
            <div class="variant-main">
              <textarea class="textarea" rows="2" data-node="${block.id}" data-variant="${index}" data-variant-field="text" placeholder="Texte de la variante">${esc(variant.text)}</textarea>
              <div class="variant-meta">
                <label>Poids <input class="input weight" type="number" min="1" max="100" data-node="${block.id}" data-variant="${index}" data-variant-field="weight" value="${variant.weight}"></label>
                <label class="variant-target">Sortie ${flowTargetSelect(`data-node="${block.id}" data-variant="${index}" data-variant-field="next"`, block.id, variant.next)}</label>
                <span class="variant-percent">${percent} %</span>
              </div>
            </div>
            <button class="mini-btn danger" data-action="flow-del-variant" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
          </div>`;
        })
        .join('')}
        <div class="variant-actions">
          <button class="link-btn" data-action="flow-add-variant" data-id="${block.id}">${icon('plus')} Ajouter une variante</button>
          <button class="link-btn" data-action="flow-variant-bank" data-id="${block.id}">${icon('shuffle')} Banque (48)</button>
          <button class="link-btn" data-action="flow-balance-variants" data-id="${block.id}">${icon('chart')} Répartir équitablement</button>
        </div>
      </div>`;
    case 'reply':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
          ${nodeField('Mentionner', `<button class="switch ${block.ping ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ping"></button>`, 'shrink')}
        </div>
        ${nodeField('Réponse', `<textarea class="textarea" rows="3" ${bind('text')} placeholder="Merci {{user.name}} !">${esc(block.text)}</textarea>`)}
        <div class="fld-row">
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
          ${nodeField('Supprimer après', `<input class="input" type="number" min="0" max="300" ${bind('deleteAfter')} value="${Number(block.deleteAfter) || 0}">`, 'shrink')}
        </div>`;
    case 'edit':
      return `<div class="fld-row">
          ${nodeField('Message', `<input class="input" ${bind('messageRef')} value="${esc(block.messageRef || '')}" placeholder="dernier">`, 'grow')}
          ${nodeField('Embed', `<button class="switch ${block.embed ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="embed"></button>`, 'shrink')}
        </div>
        ${nodeField('Nouveau texte', `<textarea class="textarea" rows="3" ${bind('text')} placeholder="Texte mis à jour">${esc(block.text)}</textarea>`)}
        ${block.embed ? `${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}">`)}
        ${nodeField('Description', `<textarea class="textarea" rows="2" ${bind('description')}>${esc(block.description || '')}</textarea>`)}
        ${nodeField('Couleur', `<input class="input color-mini" type="color" ${bind('color')} value="${esc(block.color || '#7c5cff')}">`, 'shrink')}` : ''}`;
    case 'thread':
      return `<div class="fld-row">
          ${nodeField('Nom du fil', `<input class="input" ${bind('name')} value="${esc(block.name || '')}" placeholder="discussion">`, 'grow')}
          ${nodeField('Archivage', `<select class="select" ${bind('archive')}>
            <option value="60" ${block.archive === '60' ? 'selected' : ''}>1 heure</option>
            <option value="1440" ${block.archive === '1440' ? 'selected' : ''}>24 heures</option>
            <option value="4320" ${block.archive === '4320' ? 'selected' : ''}>3 jours</option>
            <option value="10080" ${block.archive === '10080' ? 'selected' : ''}>7 jours</option>
          </select>`, 'shrink')}
        </div>
        ${nodeField('Fil privé', `<button class="switch ${block.private ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="private"></button>`, 'shrink')}`;
    case 'forum':
      return `<div class="fld-row">
          ${nodeField('Salon forum', flowChannelSelect(bind('channel'), block.channel, { types: ['forum'], emptyLabel: 'Choisir un forum…' }), 'grow')}
        </div>
        ${nodeField('Titre du post', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Nouveau post">`)}
        ${nodeField('Contenu', `<textarea class="textarea" rows="5" ${bind('content')} placeholder="Décrivez votre sujet…">${esc(block.content || '')}</textarea>`)}
        ${nodeField('Étiquettes', `<input class="input" ${bind('tags')} value="${esc(block.tags || '')}" placeholder="aide, discussion">`)}`;
    case 'forumAction': {
      const action = block.action === 'close' ? 'close' : 'message';
      return `<div class="fld-row">
          ${nodeField('Action', `<select class="select" ${bind('action')}>
            <option value="message" ${action === 'message' ? 'selected' : ''}>Envoyer un message</option>
            <option value="close" ${action === 'close' ? 'selected' : ''}>Fermer le post</option>
          </select>`, 'grow')}
          ${nodeField('Salon forum', flowChannelSelect(bind('channel'), block.channel, { types: ['forum', 'text'], emptyLabel: 'Post actuel' }), 'grow')}
        </div>
        ${nodeField('Post (nom ou ID)', `<input class="input" ${bind('post')} value="${esc(block.post || '')}" placeholder="Vide = post actuel">`)}
        ${nodeField(action === 'close' ? 'Message de fermeture' : 'Message', `<textarea class="textarea" rows="3" ${bind('content')} placeholder="${action === 'close' ? 'Ce post est fermé.' : 'Votre message…'}">${esc(block.content || '')}</textarea>`)}
        ${action === 'close' ? nodeField('Raison', `<input class="input" ${bind('reason')} value="${esc(block.reason || '')}" placeholder="Post fermé par le staff.">`) : ''}
        <p class="hint">Laisse « Post » vide pour utiliser le post de forum en cours. Sinon, indique son nom ou son identifiant.</p>`;
    }
    case 'forumDelete':
      return `<div class="fld-row">
          ${nodeField('Salon forum', flowChannelSelect(bind('channel'), block.channel, { types: ['forum', 'text'], emptyLabel: 'Post actuel' }), 'grow')}
        </div>
        ${nodeField('Post (nom ou ID)', `<input class="input" ${bind('post')} value="${esc(block.post || '')}" placeholder="Vide = post actuel">`)}
        ${nodeField('Message à supprimer', `<input class="input" ${bind('message')} value="${esc(block.message || 'last')}" placeholder="last, ID ou début du texte">`)}
        <p class="hint">« last » supprime le dernier message du post. Tu peux aussi mettre l’ID du message ou un morceau de son texte.</p>`;
    case 'ai': {
      const provider = ['auto', 'openai', 'local'].includes(block.provider) ? block.provider : 'auto';
      const replyWhen = ['auto', 'mention', 'keyword', 'always'].includes(block.replyWhen) ? block.replyWhen : 'auto';
      return `<div class="fld-row">
          ${nodeField('Mode IA', `<select class="select" ${bind('provider')}>
            <option value="auto" ${provider === 'auto' ? 'selected' : ''}>Automatique — sans clé</option>
            <option value="openai" ${provider === 'openai' ? 'selected' : ''}>OpenAI — clé serveur</option>
            <option value="local" ${provider === 'local' ? 'selected' : ''}>Local — réponses intégrées</option>
          </select>`, 'grow')}
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Modèle (mode OpenAI)', `<select class="select" ${bind('model')}>
            <option value="gpt-4o-mini" ${block.model !== 'gpt-4o' ? 'selected' : ''}>GPT-4o mini</option>
            <option value="gpt-4o" ${block.model === 'gpt-4o' ? 'selected' : ''}>GPT-4o</option>
          </select>`, 'grow')}
          ${nodeField('Variable', `<input class="input" ${bind('variable')} value="${esc(block.variable || '')}" placeholder="ia">`, 'shrink')}
        </div>
        ${nodeField('Invite / prompt', `<textarea class="textarea" rows="5" ${bind('prompt')} placeholder="{{message}}">${esc(block.prompt)}</textarea>`)}
        <div class="fld-row">
          ${nodeField('Quand répondre ?', `<select class="select" ${bind('replyWhen')}>
            <option value="auto" ${replyWhen === 'auto' ? 'selected' : ''}>Automatique — quand le flux se déclenche</option>
            <option value="mention" ${replyWhen === 'mention' ? 'selected' : ''}>Seulement si on me mentionne ou me répond</option>
            <option value="keyword" ${replyWhen === 'keyword' ? 'selected' : ''}>Seulement avec mes mots-clés</option>
            <option value="always" ${replyWhen === 'always' ? 'selected' : ''}>À chaque déclenchement</option>
          </select>`, 'grow')}
          ${nodeField('Insultes', `<select class="select" ${bind('insultRule')}>
            <option value="ignore" ${block.insultRule !== 'calm' && block.insultRule !== 'answer' ? 'selected' : ''}>Ignorer (ne pas répondre)</option>
            <option value="calm" ${block.insultRule === 'calm' ? 'selected' : ''}>Répondre calmement</option>
            <option value="answer" ${block.insultRule === 'answer' ? 'selected' : ''}>Répondre normalement</option>
          </select>`, 'grow')}
        </div>
        ${replyWhen === 'keyword' ? nodeField('Mots-clés (séparés par des virgules)', `<input class="input" ${bind('keywords')} value="${esc(block.keywords || '')}" placeholder="aide, question, kyll">`) : ''}
        <div class="fld-row">
          ${nodeField('Tokens max', `<input class="input" type="number" min="50" max="4000" ${bind('maxTokens')} value="${block.maxTokens || 300}">`, 'shrink')}
        </div>
        <p class="hint">« Quand répondre » évite les réponses à tout : en mode « Seulement si on me mentionne », le bloc ne répond que quand un membre écrit @monbot ou répond à son message. Les insultes sont ignorées par défaut, donc le bot ne se défend pas. Le mode automatique répond à toutes les questions avec une IA gratuite, puis bascule sur Wikipédia et les réponses intégrées si le réseau est indisponible. Les questions courantes reçoivent une réponse immédiate et le bot garde le contexte des derniers messages du salon. Le mode OpenAI utilise la clé du serveur pour des réponses encore plus précises.</p>`;
    }
    case 'image':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        ${nodeField('URL de l’image ou du GIF', `<input class="input" ${bind('url')} value="${esc(block.url || '')}" placeholder="https://…">`)}
        ${nodeField('Texte alternatif', `<input class="input" ${bind('alt')} value="${esc(block.alt || '')}" placeholder="Description de l’image">`)}`;
    case 'music': {
      const action = block.action === 'stop' ? 'stop' : 'play';
      return `<div class="fld-row">
          ${nodeField('Action', `<select class="select" ${bind('action')}>
            <option value="play" ${action === 'play' ? 'selected' : ''}>Jouer un son</option>
            <option value="stop" ${action === 'stop' ? 'selected' : ''}>Arrêter et quitter</option>
          </select>`, 'grow')}
          ${nodeField('Mode', `<select class="select" ${bind('mode')}>
            <option value="voice" ${block.mode !== 'personal' ? 'selected' : ''}>Salon vocal</option>
            <option value="personal" ${block.mode === 'personal' ? 'selected' : ''}>Privé (moi seul)</option>
          </select>`, 'grow')}
        </div>
        ${action === 'play' ? nodeField('URL audio directe', `<input class="input" ${bind('url')} value="${esc(block.url || '')}" placeholder="https://…/musique.mp3">`) : ''}
        ${action === 'play' ? nodeField('Titre affiché', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Ma musique">`) : ''}
        ${block.mode !== 'personal' ? nodeField('Salon vocal', flowChannelSelect(bind('channel'), block.channel, { types: ['voice'], emptyLabel: 'Vocal du membre' }), 'grow') : ''}
        ${action === 'play' ? `<div class="fld-row">
          ${nodeField('Volume (%)', `<input class="input" type="number" min="0" max="200" ${bind('volume')} value="${block.volume ?? 80}">`, 'shrink')}
          ${nodeField('Boucle', `<button class="switch ${block.loop ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="loop"></button>`, 'shrink')}
        </div>` : ''}
        <p class="hint">Mode vocal : le bot rejoint le salon et joue pour tout le monde. Mode privé : envoie le lien en éphémère ou en message privé, donc seule la personne qui a lancé le flux l’entend.</p>`;
    }
    case 'poll':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        ${nodeField('Question', `<input class="input" ${bind('question')} value="${esc(block.question || '')}" placeholder="Votre avis ?">`)}
        ${nodeField('Options (une par ligne)', `<textarea class="textarea" rows="3" ${bind('options')} placeholder="Oui\nNon">${esc(block.options || '')}</textarea>`)}
        <div class="fld-row">
          ${nodeField('Durée (heures)', `<input class="input" type="number" min="1" max="168" ${bind('duration')} value="${block.duration || 24}">`, 'shrink')}
          ${nodeField('Choix multiple', `<button class="switch ${block.multiple ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="multiple"></button>`, 'shrink')}
        </div>`;
    case 'signup':
      return `<div class="fld-row">
          ${nodeField('Salon d’envoi (où le message d’inscription est publié)', flowChannelSelect(bind('channel'), block.channel, { types: ['text', 'announcement'], emptyLabel: 'Salon du déclencheur' }), 'grow')}
        </div>
        ${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Inscription à l’événement">`)}
        ${nodeField('Description', `<textarea class="textarea" rows="2" ${bind('description')} placeholder="Explique ce que les membres doivent cocher.">${esc(block.description || '')}</textarea>`)}
        ${nodeField('Ping (rôles ou personnes, séparés par des virgules)', `<input class="input" ${bind('ping')} value="${esc(block.ping || '')}" placeholder="@Membres, @Kyll, <@&123456789012345678>">`)}
        ${nodeField('Informations (affichées par le bouton 📋)', `<textarea class="textarea" rows="3" ${bind('info')} placeholder="Horaires, lieu, règles, ce que tu veux afficher dans le bouton Info…">${esc(block.info || '')}</textarea>`)}
        ${renderSignupOptions(block)}
        ${renderSignupVariants(block)}
        <div class="fld-row">
          ${nodeField('Sortie « continuer »', flowTargetSelect(bind('next'), block.id, block.next), 'grow')}
          ${nodeField('Sortie « fin des résultats »', flowTargetSelect(bind('closeNext'), block.id, block.closeNext), 'grow')}
        </div>
        ${nodeField('Sortie « quand un membre répond »', flowTargetSelect(bind('answerNext'), block.id, block.answerNext || block.noteNext))}
        ${nodeField('Sortie « quand le post est créé »', flowTargetSelect(bind('postNext'), block.id, block.postNext))}
        <p class="hint">La sortie <b>quand le post est créé</b> part <b>une seule fois</b>, juste après la création du post du membre : les blocs s’exécutent <b>dans ce post</b>. Elle ne se rejoue pas aux réponses suivantes.</p>
        <p class="hint">Sorties : <b>continuer</b> part tout de suite après l’envoi ; <b>fin des résultats</b> part seulement au clic du staff sur 🔒 ; <b>quand un membre répond</b> et <b>quand le post est créé</b> attendent, et leurs blocs partent <b>dans le post du membre</b>.</p>
        ${(() => {
          const label = (id) => {
            if (!id) return '—';
            const target = (flowEditor.flow?.blocks || []).find((entry) => entry.id === id);
            if (!target) return 'bloc supprimé';
            return `${FLOW_BLOCKS[target.type]?.label || target.type}${target.title ? ` « ${target.title} »` : ''}`;
          };
          const same = (a, b) => Boolean(a) && a === b;
          const warn = same(block.next, block.closeNext)
            ? '<p class="hint" style="color:var(--warning)">⚠️ « continuer » et « fin des résultats » pointent le même bloc : les résultats partiront tout de suite.</p>'
            : same(block.answerNext || block.noteNext, block.closeNext)
              ? '<p class="hint" style="color:var(--warning)">⚠️ « quand un membre répond » et « fin des résultats » pointent le même bloc : les résultats partiront dès la première réponse.</p>'
              : '';
          return `<p class="hint">Vers : continuer → ${esc(label(block.next))} · fin → ${esc(label(block.closeNext))} · réponse → ${esc(label(block.answerNext || block.noteNext))} · post créé → ${esc(label(block.postNext))}</p>${warn}`;
        })()}
        ${nodeField('Salon forum (un post par membre)', `${flowChannelSelect(bind('forumChannel'), block.forumChannel, { types: ['forum'], useId: true, emptyLabel: 'Aucun post forum' })}<button type="button" class="btn btn-ghost btn-sm" data-action="flow-test-forum" data-id="${block.id}">🧪 Tester le post</button>`)}
        ${nodeField('Titre du post forum', `<input class="input" data-node="${block.id}" data-field="forumTitle" value="${esc(block.forumTitle || '')}" placeholder="{{membre}} · {{titre}}" maxlength="100">`)}
        <p class="hint">Message envoyé : le ping et le texte principal, puis un menu déroulant par option, puis les boutons <b>📋 Info</b> (affiche le texte « Informations » + les variantes et leurs résultats, en lecture seule), <b>✍️ Écrire</b> (texte libre sauvegardé) et <b>🔒 Fin des résultats</b> (réservé au staff : ferme les menus et emprunte la sortie « fin des résultats »). La durée « Ouvert il y a … » se met à jour toute seule, et chaque personne a son encadré dans les résultats.</p>
        ${
          String(block.forumChannel || '').trim()
            ? ''
            : '<p class="hint" style="color:var(--danger)">Aucun salon forum choisi : <b>aucun post ne sera créé</b> et les messages des sorties « réponse » / « post créé » partiront dans le salon.</p>'
        }
        ${
          String(block.channel || '').trim() === '@post'
            ? '<p class="hint">🧵 Les menus de l’inscription sont publiés <b>dans le post du membre</b> : le post est créé d’abord, puis les menus arrivent dedans (le Salon forum est obligatoire).</p>'
            : ''
        }
        <p class="hint">Le bouton <b>🧪 Tester le post</b> crée un post d’essai puis le supprime : le message affiché dit exactement ce que Discord répond (salon introuvable, permission manquante, mauvais salon…).</p>
        <p class="hint">Renseigne un <b>salon forum</b> pour que le bot crée automatiquement un post par membre : il y écrit toutes ses réponses et le texte libre, et y ajoute les boutons ✍️ Écrire et 📋 Info. Le post est mis à jour à chaque nouvelle réponse.</p>
        <p class="hint">Discord limite un message à <b>5 rangées</b> : la 1ʳᵉ page affiche <b>4 options + les boutons</b>, les pages suivantes <b>5 options</b> et arrivent en réponse au premier message. Jusqu’à 4 options = un seul message.</p>
        <p class="hint">Deux salons bien distincts : <b>Salon d’envoi</b> = salons texte seulement, <b>Salon forum</b> = forums seulement. Les blocs reliés à l’inscription (messages, boutons, embeds…) écrivent dans <b>le post forum du membre</b> s’il existe, sinon dans le <b>salon d’envoi</b>.</p>
        <p class="hint">Le <b>titre du post</b> accepte <b>{{membre}}</b>, <b>{{titre}}</b> (nom de l’inscription), <b>{{option}}</b>, <b>{{variante}}</b> et <b>{{texte_libre}}</b>. Laisse vide pour « {{membre}} · {{titre}} ». Discord limite le titre à 100 caractères.</p>
        <p class="hint">À chaque réponse d’un membre, la sortie <b>quand un membre répond</b> démarre les blocs suivants avec <b>{{variante}}</b> (le choix, ex. ✅ Oui), <b>{{option}}</b> (ex. Samedi 20h), <b>{{texte_libre}}</b>, <b>{{note}}</b>, <b>{{membre}}</b>, <b>{{reponses}}</b> et <b>{{reponse}}</b>. Relie-la à un bloc <b>Condition</b> du type « {{variante}} contient oui » pour déclencher ce que tu veux.</p>`;
    case 'select':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        ${nodeField('Placeholder', `<input class="input" ${bind('placeholder')} value="${esc(block.placeholder || '')}" placeholder="Choisissez…">`)}
        ${renderSelectOptions(block)}
        <div class="fld-row">
          ${nodeField('Min', `<input class="input" type="number" min="1" max="25" ${bind('min')} value="${block.min || 1}">`, 'shrink')}
          ${nodeField('Max', `<input class="input" type="number" min="1" max="25" ${bind('max')} value="${block.max || 1}">`, 'shrink')}
        </div>
        <p class="hint">Le flux attend le choix puis reprend avec <b>{{select}}</b> et <b>{{selection}}</b>.</p>`;
    case 'pages':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
          ${nodeField('Délai (s)', `<input class="input" type="number" min="10" max="3600" ${bind('timeout')} value="${block.timeout || 180}">`, 'shrink')}
        </div>
        ${renderPages(block)}
        <div class="fld-row">
          ${nodeField('Couleur', `<input class="input color-mini" type="color" ${bind('color')} value="${esc(block.color || '#7c5cff')}">`, 'shrink')}
          ${nodeField('Pied de page', `<input class="input" ${bind('footer')} value="${esc(block.footer || '')}" placeholder="Facultatif">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Bouton précédent', `<input class="input" ${bind('prevLabel')} value="${esc(block.prevLabel || '◀ Précédent')}">`, 'grow')}
          ${nodeField('Bouton suivant', `<input class="input" ${bind('nextLabel')} value="${esc(block.nextLabel || 'Suivant ▶')}">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Menu de pages', `<button class="switch ${block.useSelect ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="useSelect"></button>`, 'shrink')}
          ${nodeField('Indicateur Page x/y', `<button class="switch ${block.showIndicator !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="showIndicator"></button>`, 'shrink')}
        </div>
        ${block.useSelect ? nodeField('Texte du menu', `<input class="input" ${bind('selectPlaceholder')} value="${esc(block.selectPlaceholder || '')}" placeholder="Aller à la page…">`) : ''}
        <p class="hint">Les boutons Précédent / Suivant sont générés automatiquement et se désactivent aux extrémités. Le menu de pages permet d’aller directement à une page (25 pages maximum avec le menu). Le flux continue normalement après l’envoi : la navigation reste disponible pendant le délai choisi, puis les boutons disparaissent.</p>`;
    case 'hierarchy':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
          ${nodeField('Actualisation (min)', `<input class="input" type="number" min="5" max="1440" ${bind('refreshMinutes')} value="${block.refreshMinutes || 30}">`, 'shrink')}
        </div>
        ${nodeField('Titre de l’embed', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Hiérarchie du serveur">`)}
        ${renderHierarchy(block)}
        <div class="fld-row">
          ${nodeField('Couleur', `<input class="input color-mini" type="color" ${bind('color')} value="${esc(block.color || '#7c5cff')}">`, 'shrink')}
          ${nodeField('Pied de page', `<input class="input" ${bind('footer')} value="${esc(block.footer || '')}" placeholder="Facultatif">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Nombre de membres', `<button class="switch ${block.showCount !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="showCount"></button>`, 'shrink')}
          ${nodeField('Retirer un membre', `<button class="switch ${block.allowRemove !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="allowRemove"></button>`, 'shrink')}
        </div>
        <p class="hint">Chaque page peut regrouper plusieurs rôles : les membres sont listés rôle par rôle, et si une page est trop longue elle continue sur la suivante. Le tableau se met à jour tout seul (30 min par défaut) et le bouton « Actualiser » le rafraîchit tout de suite. Le menu « Retirer un ou plusieurs membres… » sert à choisir la personne, puis les rôles à lui retirer : il faut la permission « Gérer les rôles », et le rôle du bot doit être au-dessus des rôles visés.</p>`;
    case 'modal':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        ${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Formulaire">`)}
        ${renderModalFields(block)}
        ${nodeField('Bouton', `<input class="input" ${bind('submitLabel')} value="${esc(block.submitLabel || '')}" placeholder="Envoyer">`)}
        <p class="hint">Jusqu’à ${MAX_MODAL_FIELDS} champs. Discord affiche 5 champs par fenêtre : le formulaire passe automatiquement à la suite avec un bouton « Continuer ». Les titres peuvent aller jusqu’à 100 caractères ; Discord en affiche 45 en titre et le reste en description. Après validation, le flux continue avec <b>{{nom_du_champ}}</b> et <b>{{form.nom_du_champ}}</b>.</p>`;
    case 'giveaway':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        ${nodeField('Lot à gagner', `<input class="input" ${bind('prize')} value="${esc(block.prize || '')}" placeholder="Un mois de Nitro">`)}
        <div class="fld-row">
          ${nodeField('Durée (heures)', `<input class="input" type="number" min="1" max="720" ${bind('duration')} value="${block.duration || 24}">`, 'shrink')}
          ${nodeField('Gagnants', `<input class="input" type="number" min="1" max="50" ${bind('winners')} value="${block.winners || 1}">`, 'shrink')}
          ${nodeField('Emoji', `<input class="input" ${bind('emoji')} value="${esc(block.emoji || '🎉')}" placeholder="🎉">`, 'shrink')}
        </div>`;
    case 'event': {
      const variant = block.variant || 'tirage';
      const variantField = `<select class="select" ${bind('variant')}>
            <option value="tirage" ${variant === 'tirage' ? 'selected' : ''}>Tirage au sort</option>
            <option value="annonce" ${variant === 'annonce' ? 'selected' : ''}>Annonce</option>
            <option value="rendez-vous" ${variant === 'rendez-vous' ? 'selected' : ''}>Rendez-vous</option>
          </select>`;
      const common = `<div class="fld-row">
          ${nodeField('Variante', variantField, 'shrink')}
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        ${nodeField(variant === 'tirage' ? 'Lot à gagner' : 'Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="${variant === 'tirage' ? 'Un mois de Nitro' : 'Soirée jeux'}">`)}
        ${nodeField('Description', `<textarea class="textarea" rows="4" ${bind('description')} placeholder="On se retrouve sur le serveur…">${esc(block.description || '')}</textarea>`)}`;
      const tirage = `<div class="fld-row">
          ${nodeField('Durée (heures)', `<input class="input" type="number" min="1" max="720" ${bind('duration')} value="${block.duration || 24}">`, 'shrink')}
          ${nodeField('Gagnants', `<input class="input" type="number" min="1" max="50" ${bind('winners')} value="${block.winners || 1}">`, 'shrink')}
          ${nodeField('Emoji', `<input class="input" ${bind('emoji')} value="${esc(block.emoji || '🎉')}" placeholder="🎉">`, 'shrink')}
        </div>`;
      const planning = `<div class="fld-row">
          ${nodeField('Date et heure', `<input class="input" type="datetime-local" ${bind('date')} value="${esc(block.date || '')}">`, 'grow')}
          ${nodeField('Mentionner un rôle', flowRoleSelect(bind('pingRole'), block.pingRole), 'grow')}
        </div>`;
      const style = `<div class="fld-row">
          ${nodeField('Couleur', `<input class="input" type="color" ${bind('color')} value="${esc(block.color || '#7c5cff')}">`, 'shrink')}
          ${nodeField('Image (URL)', `<input class="input" ${bind('image')} value="${esc(block.image || '')}" placeholder="https://…">`, 'grow')}
          ${nodeField('Pied de page', `<input class="input" ${bind('footer')} value="${esc(block.footer || '')}" placeholder="KyllBot Studio">`, 'grow')}
        </div>`;
      return `${common}
        ${variant === 'tirage' ? tirage : planning}
        ${style}
        <p class="hint">${variant === 'tirage'
          ? 'Le bot poste un message avec l’emoji de participation et tire les gagnants à la fin du délai.'
          : 'Le bot poste un embed avec le titre, la description et la date au format Discord (jour, heure et « dans … »).'}</p>`;
    }
    case 'await':
      return `<div class="fld-row">
          ${nodeField('Interaction', `<select class="select" ${bind('kind')}>
            <option value="button" ${block.kind === 'button' ? 'selected' : ''}>Bouton</option>
            <option value="reaction" ${block.kind === 'reaction' ? 'selected' : ''}>Réaction</option>
            <option value="message" ${block.kind === 'message' ? 'selected' : ''}>Message</option>
          </select>`, 'grow')}
          ${nodeField('Délai (s)', `<input class="input" type="number" min="5" max="3600" ${bind('timeout')} value="${block.timeout || 60}">`, 'shrink')}
        </div>`;
    case 'role':
      return `<div class="fld-row">
          ${nodeField('Action', `<select class="select" ${bind('action')}>
            <option value="add" ${block.action === 'add' ? 'selected' : ''}>Ajouter</option>
            <option value="remove" ${block.action === 'remove' ? 'selected' : ''}>Retirer</option>
          </select>`, 'shrink')}
          ${nodeField('Rôle', flowRoleInput(bind('role'), block.role), 'grow')}
        </div>
        ${nodeField('Membre ciblé', `<input class="input" ${bind('target')} value="${esc(block.target || '')}" placeholder="@pseudo, identifiant ou {{membre_id}} — vide = la personne du flux">`)}
        <div class="fld-row">
          ${nodeField('Durée', `<div class="form-row">
            <input class="input" type="number" min="0" max="525600" ${bind('duration')} value="${block.duration || 0}">
            <select class="select" ${bind('durationUnit')}>
              <option value="minutes" ${(block.durationUnit || 'minutes') === 'minutes' ? 'selected' : ''}>Minutes</option>
              <option value="hours" ${block.durationUnit === 'hours' ? 'selected' : ''}>Heures</option>
              <option value="days" ${block.durationUnit === 'days' ? 'selected' : ''}>Jours</option>
            </select>
          </div>`, 'grow')}
          ${nodeField('Raison', `<input class="input" ${bind('reason')} value="${esc(block.reason || '')}" placeholder="Rôle temporaire">`, 'grow')}
        </div>
        <p class="hint">Durée <b>0</b> = rôle permanent. Une durée positive retire automatiquement le rôle à la fin.</p>
        <p class="hint">Le champ <b>Rôle</b> accepte une variable : <code>{{choix_role}}</code> (rôle choisi dans un formulaire ou un menu), <code>{{choix_role_id}}</code>, <code>{{choix_role_name}}</code>. Plusieurs rôles séparés par une virgule fonctionnent aussi.</p>
        <p class="hint"><b>Membre ciblé</b> : laisse vide pour le membre qui a déclenché le flux, ou mets une mention (<code>@pseudo</code>), un identifiant, un pseudo, ou une variable comme <code>{{membre_id}}</code> / <code>{{mention}}</code> (réponse d’inscription), ou la variable d’un formulaire qui contient une mention ou un identifiant.</p>`;
    case 'channel':
      return `<div class="fld-row">
          ${nodeField('Nom', `<input class="input" ${bind('name')} value="${esc(block.name || '')}" placeholder="nouveau-salon">`, 'grow')}
          ${nodeField('Type', `<select class="select" ${bind('kind')}>
            <option value="text" ${block.kind === 'text' ? 'selected' : ''}>Textuel</option>
            <option value="voice" ${block.kind === 'voice' ? 'selected' : ''}>Vocal</option>
            <option value="forum" ${block.kind === 'forum' ? 'selected' : ''}>Forum</option>
          </select>`, 'shrink')}
        </div>
        <div class="fld-row">
          ${nodeField('Catégorie', flowCategorySelect(bind('category'), block.category), 'grow')}
          ${nodeField('NSFW', `<button class="switch ${block.nsfw ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="nsfw"></button>`, 'shrink')}
          ${nodeField('Mode lent (s)', `<input class="input" type="number" min="0" max="21600" ${bind('slowmode')} value="${block.slowmode || 0}">`, 'shrink')}
        </div>
        ${nodeField('Sujet', `<input class="input" ${bind('topic')} value="${esc(block.topic || '')}" placeholder="Sujet du salon">`)}
        ${block.kind === 'forum'
          ? `<p class="hint">Un <b>forum (posts)</b> ne contient pas de messages directs : chaque message crée un <b>post</b>. C’est le salon à choisir dans le champ <b>Salon forum</b> du bloc <b>Inscription</b> pour qu’un post soit créé par membre.</p>`
          : ''}`;
    default:
      return renderNodeFieldsB(block);
  }
}

function renderNodeFieldsB(block) {
  const bind = (name) => `data-node="${block.id}" data-field="${name}"`;

  switch (block.type) {
    case 'pin':
      return `${nodeField('Action', `<select class="select" ${bind('unpin')}>
          <option value="false" ${!block.unpin ? 'selected' : ''}>Épingler</option>
          <option value="true" ${block.unpin ? 'selected' : ''}>Désépingler</option>
        </select>`)}`;
    case 'delete':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Nombre de messages', `<input class="input" type="number" min="1" max="100" ${bind('count')} value="${block.count || 1}">`, 'shrink')}
        </div>
        ${nodeField('Message envoyé par le bloc', flowTargetSelect(bind('targetBlock'), block.id, block.targetBlock, 'Dernier message du flux'))}
        <div class="fld-row">
          ${nodeField('Supprimer le post entier (thread)', `<button class="switch ${block.post ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="post"></button>`, 'shrink')}
        </div>
        ${block.post ? '<p class="hint">Le post du membre (ou le post du salon choisi) est <b>supprimé en entier</b>. Le salon et le nombre de messages sont ignorés.</p>' : ''}
        <p class="hint">Choisis un bloc : le bot supprime <b>le message que ce bloc a envoyé</b> pendant le flux (le salon et le nombre de messages sont alors ignorés). Laisse vide pour supprimer les derniers messages du salon.</p>`;
    case 'setvar':
      return `<div class="fld-row">
          ${nodeField('Variable', `<input class="input" ${bind('name')} value="${esc(block.name || '')}" placeholder="score">`, 'shrink')}
          ${nodeField('Valeur', `<input class="input" ${bind('value')} value="${esc(block.value || '')}" placeholder="3">`, 'grow')}
        </div>`;
    case 'counter':
      return `<div class="fld-row">
          ${nodeField('Variable', `<input class="input" ${bind('name')} value="${esc(block.name || '')}" placeholder="score">`, 'grow')}
          ${nodeField('Opération', `<select class="select" ${bind('op')}>
            <option value="add" ${block.op !== 'sub' && block.op !== 'mul' && block.op !== 'set' && block.op !== 'read' ? 'selected' : ''}>Ajouter (+)</option>
            <option value="sub" ${block.op === 'sub' ? 'selected' : ''}>Retirer (−)</option>
            <option value="mul" ${block.op === 'mul' ? 'selected' : ''}>Multiplier (×)</option>
            <option value="set" ${block.op === 'set' ? 'selected' : ''}>Définir (=)</option>
            <option value="read" ${block.op === 'read' ? 'selected' : ''}>Lire le total</option>
          </select>`, 'grow')}
          ${nodeField('Valeur', `<input class="input" ${bind('value')} value="${esc(block.value || '')}" placeholder="1">`, 'shrink')}
        </div>
        <div class="fld-row">
          ${nodeField('Personne ciblée (optionnel)', `<input class="input" ${bind('target')} value="${esc(block.target || '')}" placeholder="@membre, ID ou {{user.mention}}">`, 'grow')}
        </div>
        <p class="hint">Le calcul <b>repart du total déjà enregistré</b> : 1 puis « Ajouter 1 » donne 2, puis 3… <code>{{${esc(block.name || 'score')}}}</code> donne le <b>nouveau total</b> (pas le +1), <code>{{${esc(block.name || 'score')}_avant}}</code> le total d'avant. Avec une personne ciblée, chaque membre a son propre total et il est gardé en mémoire ; <code>{{${esc(block.name || 'score')}_membre}}</code> donne son nom, <code>{{${esc(block.name || 'score')}_id}}</code> son identifiant. Sans personne, le total reste dans le flux (remis à zéro au prochain déclenchement).</p>`;
    case 'wait':
      return nodeField('Durée (secondes)', `<input class="input" type="number" min="1" max="30" ${bind('seconds')} value="${block.seconds || 3}">`, 'shrink');
    case 'timer':
      return `<div class="fld-row">
          ${nodeField('Durée', `<input class="input" type="number" min="1" max="86400" ${bind('duration')} value="${block.duration || 5}">`, 'shrink')}
          ${nodeField('Unité', `<select class="select" ${bind('unit')}>
            <option value="seconds" ${block.unit === 'seconds' ? 'selected' : ''}>Secondes</option>
            <option value="minutes" ${block.unit === 'minutes' ? 'selected' : ''}>Minutes</option>
            <option value="hours" ${block.unit === 'hours' ? 'selected' : ''}>Heures</option>
          </select>`, 'grow')}
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
        </div>
        ${nodeField('Message de départ', `<textarea class="textarea" rows="2" ${bind('startText')} placeholder="⏳ Fin {{time}}">${esc(block.startText || '')}</textarea>`)}
        ${nodeField('Message de fin', `<textarea class="textarea" rows="2" ${bind('endText')} placeholder="⏰ Temps écoulé !">${esc(block.endText || '')}</textarea>`)}
        ${nodeField('Attendre la fin avant de continuer', `<button class="switch ${block.wait ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="wait"></button>`, 'shrink')}
        <p class="hint">Envoie un message de départ, puis le message de fin après le délai. Utilise <code>{{time}}</code>, <code>{{timestamp}}</code> et <code>{{duration}}</code>.</p>`;
    case 'chrono': {
      const action = block.action === 'stop' ? 'stop' : block.action === 'service' ? 'service' : 'start';
      return `<div class="fld-row">
          ${nodeField('Action', `<select class="select" ${bind('action')}>
            <option value="start" ${action === 'start' ? 'selected' : ''}>Démarrer le chronomètre</option>
            <option value="stop" ${action === 'stop' ? 'selected' : ''}>Arrêter le chronomètre</option>
            <option value="service" ${action === 'service' ? 'selected' : ''}>Chrono du service actuel</option>
          </select>`, 'grow')}
          ${action === 'service'
            ? ''
            : nodeField('Variable du chrono', `<input class="input" ${bind('variable')} value="${esc(block.variable || 'chrono_start')}" placeholder="chrono_start">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
        </div>
        ${action === 'start'
          ? `${nodeField('Message de départ', `<textarea class="textarea" rows="2" ${bind('startText')} placeholder="⏱️ Chronomètre démarré.">${esc(block.startText || '')}</textarea>`)}
             <p class="hint">Enregistre l’heure de départ. Le bloc « Arrêter le chronomètre » avec la même variable calcule le temps écoulé, même dans un autre déclenchement.</p>`
          : action === 'service'
            ? `${nodeField('Message si le membre est en service', `<textarea class="textarea" rows="2" ${bind('serviceText')} placeholder="⏱️ {{member}} est en service depuis {{elapsed}}.">${esc(block.serviceText || '')}</textarea>`)}
               ${nodeField('Message si aucun service', `<textarea class="textarea" rows="2" ${bind('emptyServiceText')} placeholder="⚠️ Aucun service en cours pour {{member}}.">${esc(block.emptyServiceText || '')}</textarea>`)}
               <p class="hint">Affiche le chrono du service en cours pour ce membre, sans l’arrêter. Variables : <code>{{elapsed}}</code>, <code>{{chrono}}</code>, <code>{{member}}</code>, <code>{{service}}</code>, <code>{{penalty}}</code>, <code>{{total}}</code>.</p>`
            : `${nodeField('Message de fin', `<textarea class="textarea" rows="2" ${bind('stopText')} placeholder="⏱️ Temps écoulé : {{elapsed}}">${esc(block.stopText || '')}</textarea>`)}
               <p class="hint">Utilise <code>{{elapsed}}</code> pour afficher le temps écoulé. Le chrono doit avoir été démarré avec la même variable.</p>`}`;
    }
    case 'serviceStart':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
        </div>
        ${nodeField('Message de démarrage', `<textarea class="textarea" rows="2" ${bind('startText')} placeholder="▶️ Service démarré pour {{member}}.">${esc(block.startText || '')}</textarea>`)}
        ${nodeField('Message si déjà en cours', `<textarea class="textarea" rows="2" ${bind('alreadyText')} placeholder="⚠️ Service déjà en cours depuis {{since}}.">${esc(block.alreadyText || '')}</textarea>`)}
        <p class="hint">Le service est suivi par membre. Variables : <code>{{member}}</code>, <code>{{chrono}}</code>, <code>{{service}}</code>, <code>{{penalty}}</code>, <code>{{total}}</code>, <code>{{period}}</code>.</p>`;
    case 'serviceStop':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
        </div>
        ${nodeField('Message de fin', `<textarea class="textarea" rows="2" ${bind('stopText')} placeholder="⏹️ Service terminé : {{duration}} ajoutées.">${esc(block.stopText || '')}</textarea>`)}
        ${nodeField('Message si aucun service', `<textarea class="textarea" rows="2" ${bind('emptyText')} placeholder="⚠️ Aucun service en cours pour {{member}}.">${esc(block.emptyText || '')}</textarea>`)}
        <p class="hint">Ajoute le temps écoulé au total du membre. Variables : <code>{{duration}}</code>, <code>{{chrono}}</code>, <code>{{service}}</code>, <code>{{penalty}}</code>, <code>{{total}}</code>.</p>`;
    case 'serviceRemove':
      return `<div class="fld-row">
          ${nodeField('Cible', `<input class="input" ${bind('target')} value="${esc(block.target || '')}" placeholder="@membre, ID ou {{user.mention}}">`, 'grow')}
          ${nodeField('Option', `<select class="select" ${bind('mode')}>
            <option value="stop" ${block.mode !== 'clear' ? 'selected' : ''}>Arrêter son service en cours</option>
            <option value="clear" ${block.mode === 'clear' ? 'selected' : ''}>Le retirer complètement du service</option>
          </select>`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
        </div>
        ${nodeField('Message de confirmation', `<textarea class="textarea" rows="2" ${bind('text')} placeholder="⏹️ Service de {{member}} arrêté : {{duration}} ajoutées.">${esc(block.text || '')}</textarea>`)}
        ${nodeField('Si la personne n’est pas en service', `<textarea class="textarea" rows="2" ${bind('emptyText')} placeholder="⚠️ {{member}} n’est pas en service.">${esc(block.emptyText || '')}</textarea>`)}
        ${nodeField('Si le membre est introuvable', `<textarea class="textarea" rows="2" ${bind('notFoundText')} placeholder="⚠️ Membre introuvable : {{cible}}.">${esc(block.notFoundText || '')}</textarea>`)}
        <p class="hint">La cible accepte un ID, une mention, un pseudo ou une variable (<code>{{user.mention}}</code> = la personne qui déclenche). « Arrêter » garde le temps déjà pointé ; « retirer » efface la personne du service et du classement.</p>`;
    case 'servicePenalty':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Titre du formulaire', `<input class="input" ${bind('title')} value="${esc(block.title || 'Pénalité de service')}" placeholder="Pénalité de service">`, 'grow')}
        </div>
        ${nodeField('Message de confirmation', `<textarea class="textarea" rows="3" ${bind('penaltyText')} placeholder="✅ Pénalité de {{penalty_added}} ajoutée à {{member}}.">${esc(block.penaltyText || '')}</textarea>`)}
        <p class="hint">À l’exécution, le bot ouvre un formulaire avec le membre et la durée. Durées acceptées : <code>30</code>, <code>30 min</code>, <code>1 h 30</code>, <code>90 min</code>, <code>2 jours</code>.</p>`;
    case 'serviceLeaderboard':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Nombre de membres', `<input class="input" type="number" min="1" max="25" ${bind('top')} value="${block.top || 10}">`, 'shrink')}
        </div>
        ${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || 'Classement du service')}" placeholder="Classement du service">`)}
        ${nodeField('Réponse éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
        <p class="hint">Affiche le nom, le temps de service, la pénalité et le total. Le classement est trié par total décroissant.</p>`;
    case 'serviceOnline':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Actualisation', `<select class="select" ${bind('interval')}>
            <option value="30" ${Number(block.interval) === 30 ? 'selected' : ''}>Toutes les 30 secondes</option>
            <option value="60" ${Number(block.interval) !== 30 ? 'selected' : ''}>Toutes les minutes</option>
          </select>`, 'grow')}
          ${nodeField('Lignes max', `<input class="input" type="number" min="1" max="50" ${bind('maxEntries')} value="${block.maxEntries || 25}">`, 'shrink')}
        </div>
        ${nodeField('Titre de l’encadré', `<input class="input" ${bind('title')} value="${esc(block.title || '🟢 Chrono en ligne')}" placeholder="🟢 Chrono en ligne">`)}
        ${nodeField('Message si personne n’est en service', `<textarea class="textarea" rows="2" ${bind('emptyText')} placeholder="Personne n’est en service pour le moment.">${esc(block.emptyText || '')}</textarea>`)}
        <p class="hint">Encadré foncé avec une ligne par personne en service : nom + temps en ligne. Le même message est actualisé sans être renvoyé. L’intervalle met à jour l’affichage, il ne remet pas le temps de service à zéro.</p>`;
    case 'serviceConfig':
      return `<div class="fld-row">
          ${nodeField('Période', `<select class="select" ${bind('period')}>
            <option value="week" ${block.period !== 'month' ? 'selected' : ''}>1 semaine</option>
            <option value="month" ${block.period === 'month' ? 'selected' : ''}>1 mois</option>
          </select>`, 'grow')}
          ${nodeField('Jour de remise à zéro', `<select class="select" ${bind('resetDay')}>
            ${['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map((day, index) => `<option value="${index + 1}" ${(block.resetDay || 1) === index + 1 ? 'selected' : ''}>${day}</option>`).join('')}
          </select>`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Heure de remise à zéro', `<input class="input" type="number" min="0" max="23" ${bind('resetHour')} value="${block.resetHour || 0}">`, 'shrink')}
          ${nodeField('Fuseau horaire', `<input class="input" ${bind('timezone')} value="${esc(block.timezone || 'Europe/Paris')}" placeholder="Europe/Paris">`, 'grow')}
        </div>
        <div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
        </div>
        ${nodeField('Message de confirmation', `<textarea class="textarea" rows="2" ${bind('message')} placeholder="✅ Période du service : {{period}}.">${esc(block.message || '')}</textarea>`)}
        <p class="hint">Par défaut : une semaine, remise à zéro le lundi à 00:00 (Europe/Paris). Modifier la période réinitialise les compteurs.</p>`;
    case 'serviceReset':
      return `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
          ${nodeField('Éphémère', `<button class="switch ${block.ephemeral ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="ephemeral"></button>`, 'shrink')}
          ${nodeField('Message privé', `<button class="switch ${block.dm ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="dm"></button>`, 'shrink')}
        </div>
        ${nodeField('Message', `<textarea class="textarea" rows="2" ${bind('message')} placeholder="🧹 Les compteurs du service ont été réinitialisés.">${esc(block.message || '')}</textarea>`)}
        <p class="hint">Remet à zéro les temps de service et les pénalités de la période en cours.</p>`;
    case 'cooldown':
      return `<div class="fld-row">
          ${nodeField('Durée (s)', `<input class="input" type="number" min="1" max="3600" ${bind('seconds')} value="${block.seconds || 10}">`, 'shrink')}
          ${nodeField('Par', `<select class="select" ${bind('scope')}>
            <option value="member" ${block.scope === 'member' ? 'selected' : ''}>Membre</option>
            <option value="channel" ${block.scope === 'channel' ? 'selected' : ''}>Salon</option>
          </select>`, 'grow')}
        </div>`;
    case 'typing':
      return nodeField('Durée (secondes)', `<input class="input" type="number" min="1" max="15" ${bind('seconds')} value="${block.seconds || 2}">`, 'shrink');
    case 'webhook':
      return `<div class="fld-row">
          ${nodeField('Méthode', `<select class="select" ${bind('method')}>
            <option value="POST" ${block.method === 'POST' ? 'selected' : ''}>POST</option>
            <option value="GET" ${block.method === 'GET' ? 'selected' : ''}>GET</option>
            <option value="PATCH" ${block.method === 'PATCH' ? 'selected' : ''}>PATCH</option>
          </select>`, 'shrink')}
          ${nodeField('URL', `<input class="input" ${bind('url')} value="${esc(block.url || '')}" placeholder="https://…">`, 'grow')}
        </div>
        ${nodeField('Corps JSON', `<textarea class="textarea" rows="2" ${bind('body')} placeholder='{"membre":"{{user.name}}"}'>${esc(block.body)}</textarea>`)}`;
    case 'log':
      return nodeField('Note de journal', `<input class="input" ${bind('text')} value="${esc(block.text || '')}" placeholder="Ticket créé par {{user.name}}">`);
    case 'note':
      return `<div class="fld-row">
          ${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Note">`, 'grow')}
        </div>
        ${nodeField('Texte', `<textarea class="textarea" rows="4" ${bind('text')} placeholder="Écris ici une note pour l’équipe…">${esc(block.text || '')}</textarea>`)}
        <p class="hint">Cette note est enregistrée avec le flux mais n’envoie rien sur Discord.</p>`;
    case 'automationRun':
      return `<div class="fld-row">
          ${nodeField('Automatisation à déclencher', `<select class="select" ${bind('automationType')}>
            ${[
              ['welcome', "Message d'accueil"], ['autorole', 'Rôle automatique'], ['levels', 'Niveaux et XP'],
              ['ticketPanel', 'Panneau de tickets'], ['moderation', 'Modération automatique'], ['antiSpam', 'Anti-spam'],
              ['autoMod', 'Auto-modération'], ['antiRaid', 'Anti-raid'], ['botGuard', 'Bouclier anti-bots'],
              ['logs', 'Journaux de modération'], ['reminders', 'Rappels de formation'], ['repair', 'Réparation salons / rôles'],
            ].map(([value, label]) => `<option value="${value}" ${block.automationType === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>`, 'grow')}
          ${nodeField('Journal', `<button class="switch ${block.notify !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="notify"></button>`, 'shrink')}
        </div>
        <p class="hint">Le flux déclenche les réactions liées à cette automatisation sur le serveur courant.</p>`;
    case 'accountCheck':
      return `<div class="fld-row">
          ${nodeField('Âge minimum (jours)', `<input class="input" type="number" min="0" max="365" ${bind('minAgeDays')} value="${block.minAgeDays ?? 7}">`, 'shrink')}
          ${nodeField('Bloquer les bots', `<button class="switch ${block.blockBots ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="blockBots"></button>`, 'shrink')}
          ${nodeField('Exiger un avatar', `<button class="switch ${block.requireAvatar ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="requireAvatar"></button>`, 'shrink')}
        </div>
        <div class="fld-row">
          ${nodeField('Si le compte est suspect', `<select class="select" ${bind('failAction')}>
            <option value="stop" ${block.failAction !== 'continue' ? 'selected' : ''}>Arrêter le flux</option>
            <option value="continue" ${block.failAction === 'continue' ? 'selected' : ''}>Continuer quand même</option>
          </select>`, 'grow')}
          ${nodeField('Variable résultat', `<input class="input" ${bind('variable')} value="${esc(block.variable || 'account_ok')}" placeholder="account_ok">`, 'shrink')}
        </div>
        ${nodeField('Message d’échec', `<textarea class="textarea" rows="2" ${bind('failMessage')} placeholder="🚫 Ton compte est trop récent…">${esc(block.failMessage || '')}</textarea>`)}
        ${nodeField('Salon du message', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}
        <p class="hint">Vérifie l’âge du compte, l’avatar et les comptes bots. Le résultat est aussi disponible dans <code>{{account_ok}}</code> et <code>{{account_reasons}}</code>.</p>`;
    case 'moderation': {
      void loadFlowMembers();
      const action = block.action || 'warn';
      const needsDuration = ['timeout', 'ban', 'softban'].includes(action);
      const needsDeleteDays = ['ban', 'softban'].includes(action);
      const needsAmount = action === 'purge';
      const needsSeconds = action === 'slowmode';
      const needsRole = ['roleAdd', 'roleRemove'].includes(action);
      const needsNickname = action === 'nickname';
      const needsChannel = ['purge', 'slowmode', 'lock', 'unlock', 'voiceMove', 'log'].includes(action);
      const needsNotify = ['warn', 'timeout', 'kick', 'ban', 'softban'].includes(action);
      return `<div class="fld-row">
          ${nodeField('Action', `<select class="select" ${bind('action')}>
            ${[
              ['warn', 'Avertir'], ['timeout', 'Exclure temporairement'], ['untimeout', 'Désexclure (retirer le timeout)'], ['kick', 'Expulser'], ['ban', 'Bannir'],
              ['softban', 'Softban (ban + unban)'], ['unban', 'Débannir'], ['purge', 'Purger des messages'],
              ['slowmode', 'Ralentir le salon'], ['lock', 'Verrouiller le salon'], ['unlock', 'Déverrouiller le salon'],
              ['roleAdd', 'Ajouter un rôle'], ['roleRemove', 'Retirer un rôle'], ['nickname', 'Changer le pseudo'],
              ['voiceMute', 'Mute vocal'], ['voiceUnmute', 'Unmute vocal'], ['voiceDeafen', 'Mute casque'],
              ['voiceUndeafen', 'Unmute casque'], ['voiceMove', 'Déplacer en vocal'], ['dm', 'Message privé'],
              ['log', 'Journal de modération'],
            ].map(([value, label]) => `<option value="${value}" ${action === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>`, 'grow')}
        </div>
        ${flowMemberPicker(bind, block, 'target', 'Cible')}
        <div class="fld-row">
          <button type="button" class="btn btn-ghost btn-sm" data-action="flow-trigger-block" data-id="${block.id}">▶ Déclencher maintenant</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="flow-load-members" data-id="${block.id}">🔄 Recharger les membres</button>
        </div>
        <div class="fld-row">
          ${nodeField('Raison', `<input class="input" ${bind('reason')} value="${esc(block.reason || '')}" placeholder="Règles du serveur">`, 'grow')}
          ${needsDuration ? nodeField('Durée', `<input class="input" type="number" min="1" max="10080" ${bind('duration')} value="${block.duration || 10}">`, 'shrink') : ''}
          ${needsDuration ? nodeField('Unité', `<select class="select" ${bind('durationUnit')}>
            <option value="minutes" ${block.durationUnit !== 'hours' && block.durationUnit !== 'days' ? 'selected' : ''}>Minutes</option>
            <option value="hours" ${block.durationUnit === 'hours' ? 'selected' : ''}>Heures</option>
            <option value="days" ${block.durationUnit === 'days' ? 'selected' : ''}>Jours</option>
          </select>`, 'shrink') : ''}
          ${needsDeleteDays ? nodeField('Supprimer messages (j)', `<input class="input" type="number" min="0" max="7" ${bind('deleteDays')} value="${block.deleteDays || 0}">`, 'shrink') : ''}
          ${needsAmount ? nodeField('Nombre', `<input class="input" type="number" min="1" max="100" ${bind('amount')} value="${block.amount || 10}">`, 'shrink') : ''}
          ${needsSeconds ? nodeField('Secondes', `<input class="input" type="number" min="0" max="21600" ${bind('seconds')} value="${block.seconds || 10}">`, 'shrink') : ''}
          ${needsNickname ? nodeField('Nouveau pseudo', `<input class="input" ${bind('nickname')} value="${esc(block.nickname || '')}" placeholder="Nouveau pseudo">`, 'grow') : ''}
        </div>
        ${needsRole ? `<div class="fld-row">${nodeField('Rôle', `<input class="input" ${bind('role')} value="${esc(block.role || '')}" placeholder="Nom ou ID du rôle">`, 'grow')}</div>` : ''}
        ${needsChannel ? `<div class="fld-row">${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { emptyLabel: 'Salon du déclencheur' }), 'grow')}</div>` : ''}
        <div class="fld-row">
          ${nodeField('Prévenir en privé', `<button class="switch ${block.notify !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="notify"></button>`, 'shrink')}
          ${nodeField('Journal', `<input class="input" ${bind('logChannel')} value="${esc(block.logChannel || '')}" placeholder="Salon de logs (optionnel)">`, 'grow')}
        </div>
        ${needsNotify ? nodeField('Message privé de notification', `<textarea class="textarea" rows="2" ${bind('notifyMessage')} placeholder="Tu as reçu une sanction : {{reason}}">${esc(block.notifyMessage || '')}</textarea>`) : ''}
        ${action === 'log' ? nodeField('Détail du journal', `<input class="input" ${bind('evidence')} value="${esc(block.evidence || '')}" placeholder="Contexte ou preuve">`) : ''}
        <p class="hint">La cible accepte un ID, une mention ou un pseudo. Le bot doit avoir les permissions nécessaires et être au-dessus du membre dans la hiérarchie.</p>`;
    }
    case 'timeout':
      return `<div class="fld-row">
          ${nodeField('Durée (minutes)', `<input class="input" type="number" min="1" max="10080" ${bind('duration')} value="${block.duration || 10}">`, 'shrink')}
          ${nodeField('Raison', `<input class="input" ${bind('reason')} value="${esc(block.reason || '')}" placeholder="Comportement contraire aux règles">`, 'grow')}
        </div>`;
    case 'kick':
      return nodeField('Raison', `<input class="input" ${bind('reason')} value="${esc(block.reason || '')}" placeholder="Règles non respectées">`);
    case 'ban':
      return `<div class="fld-row">
          ${nodeField('Raison', `<input class="input" ${bind('reason')} value="${esc(block.reason || '')}" placeholder="Règles non respectées">`, 'grow')}
          ${nodeField('Supprimer les messages (jours)', `<input class="input" type="number" min="0" max="7" ${bind('deleteDays')} value="${block.deleteDays || 0}">`, 'shrink')}
        </div>`;
    case 'nickname':
      return nodeField('Nouveau pseudo', `<input class="input" ${bind('nickname')} value="${esc(block.nickname || '')}" placeholder="{{user.name}}">`);
    case 'move':
      return `<div class="fld-row">
          ${nodeField('Salon vocal', flowChannelInput(bind('channel'), block.channel, 'Vocal, ID ou {{choix_salon}}'), 'grow')}
          ${nodeField('Membre à déplacer', flowMemberInput(bind('member'), block.member, 'Vide = membre qui a déclenché'), 'grow')}
        </div>
        <p class="hint">Salon et membre acceptent une variable (<code>{{form.…}}</code>, <code>{{pers.id}}</code>), une mention ou un ID.</p>`;
    case 'invite': {
      const action = block.action === 'view' ? 'view' : 'create';
      return `<div class="fld-row">
          ${nodeField('Action', `<select class="select" ${bind('action')}>
            <option value="create" ${action === 'create' ? 'selected' : ''}>Créer une invitation</option>
            <option value="view" ${action === 'view' ? 'selected' : ''}>Voir le lien</option>
          </select>`, 'grow')}
          ${nodeField('Livraison', `<select class="select" ${bind('delivery')}>
            <option value="channel" ${block.delivery !== 'dm' && block.delivery !== 'none' ? 'selected' : ''}>Dans le salon</option>
            <option value="dm" ${block.delivery === 'dm' ? 'selected' : ''}>Message privé</option>
            <option value="none" ${block.delivery === 'none' ? 'selected' : ''}>Ne pas envoyer</option>
          </select>`, 'grow')}
        </div>
        ${action === 'view'
          ? nodeField('Lien ou code d’invitation', `<input class="input" ${bind('invite')} value="${esc(block.invite || '')}" placeholder="https://discord.gg/… ou code">`)
          : `<div class="fld-row">
              ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel, { types: ['text'], emptyLabel: 'Choisir un salon…' }), 'grow')}
              ${nodeField('Utilisations max', `<input class="input" type="number" min="0" max="100" ${bind('maxUses')} value="${block.maxUses || 0}">`, 'shrink')}
              ${nodeField('Expiration (heures)', `<input class="input" type="number" min="0" max="720" ${bind('maxAge')} value="${block.maxAge || 24}">`, 'shrink')}
              ${nodeField('Membre temporaire', `<button class="switch ${block.temporary ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="temporary"></button>`, 'shrink')}
            </div>`}
        ${block.delivery !== 'none' ? nodeField('Message envoyé', `<textarea class="textarea" rows="2" ${bind('message')} placeholder="Invitation : {{invite}}">${esc(block.message || '')}</textarea>`) : ''}
        ${nodeField('Variable du lien', `<input class="input" ${bind('variable')} value="${esc(block.variable || '')}" placeholder="invite">`, 'shrink')}
        <p class="hint">« Voir le lien » réutilise une invitation existante. « Message privé » envoie le lien uniquement à la personne concernée.</p>`;
    }
    case 'ticket': {
      const isOpen = !block.action || block.action === 'open';
      const closeMode = block.closeMode || 'delete';
      return `<div class="fld-row">
          ${nodeField('Action', `<select class="select" ${bind('action')}>
            <option value="open" ${block.action === 'open' ? 'selected' : ''}>Ouvrir un ticket</option>
            <option value="claim" ${block.action === 'claim' ? 'selected' : ''}>Réclamer le ticket</option>
            <option value="close" ${block.action === 'close' ? 'selected' : ''}>Fermer le ticket</option>
          </select>`, 'shrink')}
          ${nodeField('Raison / sujet', `<input class="input" ${bind('reason')} value="${esc(block.reason || '')}" placeholder="Demande de support">`, 'grow')}
        </div>
        ${isOpen
          ? `${renderTicketButtons(block)}
        ${nodeField('Catégorie du ticket', flowCategorySelect(bind('category'), block.category))}
        ${flowRoleMultiPicker(block, 'staffRoles', 'Rôles autorisés (staff)', 'Ces rôles voient tous les tickets, peuvent les réclamer et les fermer. Coche-en autant que nécessaire.')}
        ${flowRoleMultiPicker(block, 'deniedRoles', 'Rôles non autorisés', 'Ces rôles ne peuvent ni ouvrir ni gérer un ticket. Coche-en autant que nécessaire.')}
        <div class="fld-row">
          ${nodeField('Salon des logs', flowChannelSelect(bind('logChannel'), block.logChannel, { emptyLabel: 'Aucun journal' }), 'grow')}
        </div>
        ${nodeField('Message d’accueil', `<textarea class="textarea" rows="3" ${bind('welcomeMessage')} placeholder="Ton ticket est ouvert, le staff arrive.">${esc(block.welcomeMessage || '')}</textarea>`)}
        <div class="fld-row">
          ${nodeField('Préfixe du salon', `<input class="input" ${bind('namePrefix')} value="${esc(block.namePrefix || 'ticket')}" placeholder="ticket" maxlength="20">`, 'grow')}
          ${nodeField('Tickets max par membre', `<input class="input" type="number" min="1" max="10" ${bind('maxOpen')} value="${block.maxOpen || 1}">`, 'shrink')}
        </div>
        ${nodeField('Modèle du sujet', `<input class="input" ${bind('topicTemplate')} value="${esc(block.topicTemplate || 'Ticket de {user} — {reason}')}" placeholder="Ticket de {user} — {reason}">`)}
        <p class="hint">Variables du sujet : <code>{user}</code>, <code>{reason}</code>, <code>{id}</code>.</p>
        <div class="fld-row">
          ${nodeField('Fermeture', `<select class="select" ${bind('closeMode')}>
            <option value="delete" ${closeMode === 'delete' ? 'selected' : ''}>Supprimer le salon</option>
            <option value="archive" ${closeMode === 'archive' ? 'selected' : ''}>Archiver le salon</option>
            <option value="keep" ${closeMode === 'keep' ? 'selected' : ''}>Garder le salon</option>
          </select>`, 'grow')}
          ${nodeField('Délai (secondes)', `<input class="input" type="number" min="0" max="300" ${bind('closeDelay')} value="${Number(block.closeDelay) || 0}">`, 'shrink')}
        </div>
        ${closeMode === 'archive' ? nodeField('Catégorie d’archive', flowCategorySelect(bind('archiveCategory'), block.archiveCategory, 'Aucune catégorie')) : ''}
        <div class="fld-row">
          ${nodeField('Prévenir le staff', `<button class="switch ${block.pingStaff !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="pingStaff"></button>`, 'shrink')}
          ${nodeField('Transcript dans les logs', `<button class="switch ${block.transcript ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="transcript"></button>`, 'shrink')}
          ${nodeField('Bouton Réclamer', `<button class="switch ${block.claimButton !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="claimButton"></button>`, 'shrink')}
          ${nodeField('Bouton Fermer', `<button class="switch ${block.closeButton !== false ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="closeButton"></button>`, 'shrink')}
        </div>
        <p class="hint">Le salon est privé : le membre, le bot et tous les rôles autorisés peuvent le voir. Les rôles non autorisés ne peuvent ni ouvrir ni gérer un ticket. Le salon de logs reçoit les ouvertures, fermetures et transcripts.</p>`
          : '<p class="hint">Cette action agit sur le ticket du salon actuel. La fermeture utilise le mode et le délai configurés à l’ouverture du ticket. Les boutons personnalisés et leurs sorties sont disponibles avec l’action « Ouvrir un ticket ».</p>'}`;
    }
    case 'level':
      return `<div class="fld-row">
          ${nodeField('XP', `<input class="input" type="number" min="-10000" max="10000" ${bind('amount')} value="${block.amount || 10}">`, 'shrink')}
          ${nodeField('Variable', `<input class="input" ${bind('variable')} value="${esc(block.variable || '')}" placeholder="xp">`, 'grow')}
        </div>`;
    case 'randomNumber': {
      const mode = block.mode || 'number';
      const switchOn = (field) => `<button class="switch ${block[field] ? 'on' : ''}" data-action="flow-node-toggle" data-id="${block.id}" data-field="${field}"></button>`;
      const modeField = `<select class="select" ${bind('mode')}>
            <option value="number" ${mode === 'number' ? 'selected' : ''}>Nombre entier</option>
            <option value="decimal" ${mode === 'decimal' ? 'selected' : ''}>Nombre décimal</option>
            <option value="letter" ${mode === 'letter' ? 'selected' : ''}>Lettres / caractères</option>
            <option value="list" ${mode === 'list' ? 'selected' : ''}>Élément d’une liste</option>
            <option value="dice" ${mode === 'dice' ? 'selected' : ''}>Dés</option>
            <option value="coin" ${mode === 'coin' ? 'selected' : ''}>Pile ou face</option>
          </select>`;
      const rangeFields =
        mode === 'number' || mode === 'decimal'
          ? `<div class="fld-row">
          ${nodeField('Minimum', `<input class="input" type="number" ${bind('min')} value="${block.min ?? 1}">`, 'shrink')}
          ${nodeField('Maximum', `<input class="input" type="number" ${bind('max')} value="${block.max ?? 100}">`, 'shrink')}
          ${mode === 'decimal' ? nodeField('Décimales', `<input class="input" type="number" min="0" max="6" ${bind('decimals')} value="${block.decimals ?? 2}">`, 'shrink') : ''}
        </div>`
          : '';
      const letterFields =
        mode === 'letter'
          ? `<div class="fld-row">
          ${nodeField('Caractères', `<select class="select" ${bind('charset')}>
            <option value="letters" ${(block.charset || 'letters') === 'letters' ? 'selected' : ''}>A → Z</option>
            <option value="digits" ${block.charset === 'digits' ? 'selected' : ''}>0 → 9</option>
            <option value="alnum" ${block.charset === 'alnum' ? 'selected' : ''}>Lettres + chiffres</option>
            <option value="hex" ${block.charset === 'hex' ? 'selected' : ''}>Hexadécimal (0-9 A-F)</option>
            <option value="symbols" ${block.charset === 'symbols' ? 'selected' : ''}>Symboles</option>
            <option value="custom" ${block.charset === 'custom' ? 'selected' : ''}>Personnalisé…</option>
          </select>`, 'grow')}
          ${nodeField('Longueur', `<input class="input" type="number" min="1" max="12" ${bind('letters')} value="${block.letters || 1}">`, 'shrink')}
          ${nodeField('Casse', `<select class="select" ${bind('letterCase')}>
            <option value="upper" ${block.letterCase !== 'lower' ? 'selected' : ''}>MAJUSCULES</option>
            <option value="lower" ${block.letterCase === 'lower' ? 'selected' : ''}>minuscules</option>
          </select>`, 'shrink')}
        </div>
        ${block.charset === 'custom' ? nodeField('Caractères autorisés', `<input class="input" ${bind('customChars')} value="${esc(block.customChars || '')}" placeholder="ABC123">`) : ''}`
          : '';
      const listFields =
        mode === 'list'
          ? `${nodeField('Éléments (un par ligne)', `<textarea class="textarea" rows="7" ${bind('items')} placeholder="Minecraft&#10;Valorant&#10;Rocket League">${esc(block.items || '')}</textarea>`)}
        ${nodeField('Sans doublon', `${switchOn('unique')} <span class="hint" style="display:inline">Ne retire jamais deux fois le même élément</span>`)}`
          : '';
      const diceFields =
        mode === 'dice'
          ? `<div class="fld-row">
          ${nodeField('Nombre de dés', `<input class="input" type="number" min="1" max="10" ${bind('dice')} value="${block.dice || 1}">`, 'shrink')}
          ${nodeField('Faces par dé', `<input class="input" type="number" min="2" max="100" ${bind('faces')} value="${block.faces || 6}">`, 'shrink')}
        </div>`
          : '';
      const coinFields =
        mode === 'coin'
          ? `<div class="fld-row">
          ${nodeField('Côté 1', `<input class="input" ${bind('coinA')} value="${esc(block.coinA || 'Pile')}">`, 'grow')}
          ${nodeField('Côté 2', `<input class="input" ${bind('coinB')} value="${esc(block.coinB || 'Face')}">`, 'grow')}
        </div>`
          : '';
      return `<div class="fld-row">
          ${nodeField('Mode', modeField, 'grow')}
          ${nodeField('Variable', `<input class="input" ${bind('variable')} value="${esc(block.variable || '')}" placeholder="nombre">`, 'shrink')}
        </div>
        ${rangeFields}${letterFields}${listFields}${diceFields}${coinFields}
        <div class="fld-row">
          ${nodeField('Nombre de tirages', `<input class="input" type="number" min="1" max="20" ${bind('count')} value="${block.count || 1}">`, 'shrink')}
          ${nodeField('Historique (variable)', `<input class="input" ${bind('historyVariable')} value="${esc(block.historyVariable || '')}" placeholder="historique">`, 'grow')}
        </div>
        ${nodeField('Envoyer un message', `${switchOn('announce')} <span class="hint" style="display:inline">Affiche le résultat dans un salon</span>`)}
        ${
          block.announce
            ? `<div class="fld-row">
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        ${nodeField('Texte', `<textarea class="textarea" rows="3" ${bind('announceText')} placeholder="🎲 {variable} : **{values}**">${esc(block.announceText || '')}</textarea>`)}`
            : ''
        }
        <p class="hint">Résultat dans <b>{{${esc(block.variable || 'nombre')}}}</b>. Variables du message : <b>{value}</b> (1er tirage), <b>{values}</b> (tous), <b>{count}</b>, <b>{variable}</b>, <b>{history}</b> (avec la variable d’historique).</p>`;
    }
    case 'string':
      return `<div class="fld-row">
          ${nodeField('Opération', `<select class="select" ${bind('operation')}>
            <option value="upper" ${block.operation === 'upper' ? 'selected' : ''}>Majuscules</option>
            <option value="lower" ${block.operation === 'lower' ? 'selected' : ''}>Minuscules</option>
            <option value="trim" ${block.operation === 'trim' ? 'selected' : ''}>Supprimer les espaces</option>
            <option value="reverse" ${block.operation === 'reverse' ? 'selected' : ''}>Inverser</option>
            <option value="length" ${block.operation === 'length' ? 'selected' : ''}>Longueur</option>
            <option value="replace" ${block.operation === 'replace' ? 'selected' : ''}>Remplacer</option>
          </select>`, 'grow')}
          ${nodeField('Variable', `<input class="input" ${bind('variable')} value="${esc(block.variable || '')}" placeholder="texte">`, 'shrink')}
        </div>
        ${nodeField('Texte source', `<input class="input" ${bind('source')} value="${esc(block.source || '')}" placeholder="{{message}}">`)}
        ${block.operation === 'replace' ? `<div class="fld-row">
          ${nodeField('Rechercher', `<input class="input" ${bind('search')} value="${esc(block.search || '')}">`, 'grow')}
          ${nodeField('Remplacer par', `<input class="input" ${bind('replace')} value="${esc(block.replace || '')}">`, 'grow')}
        </div>` : ''}`;
    case 'json':
      return `${nodeField('JSON source', `<textarea class="textarea" rows="2" ${bind('source')} placeholder='{"data":{"value":"ok"}}'>${esc(block.source || '')}</textarea>`)}
        <div class="fld-row">
          ${nodeField('Chemin', `<input class="input" ${bind('path')} value="${esc(block.path || '')}" placeholder="data.value">`, 'grow')}
          ${nodeField('Variable', `<input class="input" ${bind('variable')} value="${esc(block.variable || '')}" placeholder="valeur">`, 'shrink')}
        </div>`;
    case 'date':
      return `<div class="fld-row">
          ${nodeField('Format', `<input class="input" ${bind('format')} value="${esc(block.format || '')}" placeholder="dd/MM/yyyy HH:mm">`, 'grow')}
          ${nodeField('Variable', `<input class="input" ${bind('variable')} value="${esc(block.variable || '')}" placeholder="date">`, 'shrink')}
        </div>`;
    case 'stop':
      return nodeField('Raison', `<input class="input" ${bind('reason')} value="${esc(block.reason || '')}" placeholder="Flux terminé">`);
    case 'database':
      return `<div class="fld-row">
          ${nodeField('Action', `<select class="select" ${bind('action')}>
            <option value="set" ${block.action === 'set' ? 'selected' : ''}>Stocker</option>
            <option value="get" ${block.action === 'get' ? 'selected' : ''}>Lire</option>
            <option value="delete" ${block.action === 'delete' ? 'selected' : ''}>Effacer</option>
          </select>`, 'shrink')}
          ${nodeField('Clé', `<input class="input" ${bind('key')} value="${esc(block.key || '')}" placeholder="score-{{user.id}}">`, 'grow')}
        </div>
        ${
          block.action === 'delete'
            ? ''
            : `<div class="fld-row">
          ${nodeField('Valeur', `<input class="input" ${bind('value')} value="${esc(block.value || '')}" placeholder="Valeur à stocker">`, 'grow')}
          ${nodeField('Variable', `<input class="input" ${bind('variable')} value="${esc(block.variable || '')}" placeholder="valeur">`, 'shrink')}
        </div>`
        }
        <p class="hint">${block.action === 'delete'
          ? 'Efface la case indiquée. Mets <b>*</b> dans la clé pour tout effacer d’un coup (ex. <b>score-*</b> remet tous les scores à zéro).'
          : 'Une case <b>par membre</b> : mets <b>{{user.id}}</b> dans la clé (ex. <b>score-{{user.id}}</b>) et chacun garde sa propre valeur. Sans cela, la valeur est commune à tout le serveur. La valeur peut aussi contenir des variables, ex. <b>{{score}}</b>.'}</p>
        <button type="button" class="link-btn" data-action="flow-db-key-member" data-id="${block.id}">${icon('users')} Clé par membre (score-{{user.id}})</button>`;
    case 'leaderboard':
      return `<div class="fld-row">
          ${nodeField('Variante', `<select class="select" ${bind('variant')}>
            <option value="number" ${block.variant !== 'text' ? 'selected' : ''}>Nombres (du plus grand au plus petit)</option>
            <option value="text" ${block.variant === 'text' ? 'selected' : ''}>Texte (A → Z)</option>
          </select>`, 'grow')}
          ${nodeField('Personnes', `<input class="input" type="number" min="1" max="25" ${bind('limit')} value="${block.limit || 10}">`, 'shrink')}
        </div>
        <div class="fld-row">
          ${nodeField('Clé (préfixe)', `<input class="input" ${bind('key')} value="${esc(block.key || '')}" placeholder="score-">`, 'grow')}
          ${nodeField('Salon', flowChannelSelect(bind('channel'), block.channel), 'grow')}
        </div>
        ${nodeField('Titre', `<input class="input" ${bind('title')} value="${esc(block.title || '')}" placeholder="Classement">`)}
        <div class="fld-row">
          ${nodeField('Couleur', `<input class="input" type="color" ${bind('color')} value="${esc(block.color || '#7c5cff')}">`, 'shrink')}
          ${nodeField('Si personne', `<input class="input" ${bind('emptyText')} value="${esc(block.emptyText || '')}" placeholder="Aucune valeur enregistrée.">`, 'grow')}
        </div>
        <p class="hint">Le bloc lit toutes les cases qui commencent par la clé (ex. <b>score-</b> → <b>score-123456</b>) et affiche les <b>N</b> meilleures avec le nom du membre. Les noms sont lus sur le serveur Discord.</p>`;
    case 'captcha':
      return `<div class="fld-row">
          ${nodeField('Type', `<select class="select" ${bind('kind')}>
            <option value="button" ${block.kind === 'button' ? 'selected' : ''}>Bouton</option>
            <option value="modal" ${block.kind === 'modal' ? 'selected' : ''}>Formulaire</option>
          </select>`, 'grow')}
          ${nodeField('Délai (s)', `<input class="input" type="number" min="10" max="3600" ${bind('timeout')} value="${block.timeout || 120}">`, 'shrink')}
        </div>
        ${nodeField('Rôle après vérification', flowRoleInput(bind('role'), block.role, 'Vérifié ou {{choix_role}}'), 'grow')}
        <p class="hint">Ce champ accepte aussi une variable : <code>{{choix_role}}</code>.</p>`;
    case 'condition':
      return renderConditionFields(block);
    default:
      return '';
  }
}

function renderConditionFields(block) {
  return `<div class="cond-top">
      <span>Vrai si</span>
      <select class="select slim" data-node="${block.id}" data-field="mode">
        <option value="all" ${block.mode === 'all' ? 'selected' : ''}>toutes les règles</option>
        <option value="any" ${block.mode === 'any' ? 'selected' : ''}>au moins une règle</option>
      </select>
    </div>
    <div class="rules">
      ${block.rules
        .map(
          (rule, index) => `<div class="rule-row">
            <input class="input" data-node="${block.id}" data-rule="${index}" data-rule-field="left" value="${esc(rule.left)}" placeholder="{{user.roles}}">
            <select class="select slim" data-node="${block.id}" data-rule="${index}" data-rule-field="op">
              ${Object.entries(FLOW_OPERATORS)
                .map(([key, label]) => `<option value="${key}" ${rule.op === key ? 'selected' : ''}>${label}</option>`)
                .join('')}
            </select>
            <input class="input" data-node="${block.id}" data-rule="${index}" data-rule-field="right" value="${esc(rule.right)}" placeholder="Membre">
            <button class="mini-btn danger" data-action="flow-del-rule" data-id="${block.id}" data-index="${index}" title="Supprimer">${icon('x')}</button>
          </div>`,
        )
        .join('')}
      <button class="link-btn" data-action="flow-add-rule" data-id="${block.id}">${icon('plus')} Règle</button>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* canvas : vue, zoom, liens                                           */
/* ------------------------------------------------------------------ */

function flowViewState() {
  if (!flowEditor.view) flowEditor.view = { x: 40, y: 40, zoom: 1 };
  return flowEditor.view;
}

function applyFlowView() {
  const world = document.getElementById('flowWorld');
  const label = document.getElementById('flowZoomLabel');
  const view = flowViewState();
  if (world) world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
  if (label) label.textContent = `${Math.round(view.zoom * 100)} %`;
}

function fitFlowView() {
  const viewport = document.getElementById('flowViewport');
  const blocks = flowEditor.flow?.blocks || [];
  if (!viewport) return;
  if (!blocks.length) {
    flowEditor.view = { x: 40, y: 40, zoom: 1 };
    applyFlowView();
    return;
  }
  const minX = Math.min(...blocks.map((block) => block.x));
  const minY = Math.min(...blocks.map((block) => block.y));
  const maxX = Math.max(...blocks.map((block) => block.x)) + 370;
  const maxY = Math.max(...blocks.map((block) => block.y)) + 340;
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const zoom = Math.min(1, Math.max(0.18, Math.min((viewport.clientWidth - 60) / width, (viewport.clientHeight - 60) / height)));
  flowEditor.view = {
    zoom,
    x: (viewport.clientWidth - width * zoom) / 2 - minX * zoom,
    y: (viewport.clientHeight - height * zoom) / 2 - minY * zoom,
  };
  applyFlowView();
}

function focusFlowView(zoom = 0.9) {
  const viewport = document.getElementById('flowViewport');
  const blocks = flowEditor.flow?.blocks || [];
  if (!viewport) return;
  if (!blocks.length) {
    flowEditor.view = { x: 40, y: 40, zoom: 1 };
    applyFlowView();
    return;
  }
  const start = blocks.find((block) => block.id === flowEditor.flow.start) || blocks[0];
  const width = 350;
  const height = 170;
  flowEditor.view = {
    zoom,
    x: viewport.clientWidth / 2 - (start.x + width / 2) * zoom,
    y: viewport.clientHeight / 2 - (start.y + height / 2) * zoom,
  };
  applyFlowView();
}

function drawFlowEdges() {
  const svg = document.getElementById('flowEdges');
  const world = document.getElementById('flowWorld');
  const viewport = document.getElementById('flowViewport');
  if (!svg || !world || !flowEditor.flow) return;

  const blocks = flowEditor.flow.blocks;
  const view = flowViewState();
  const worldRect = world.getBoundingClientRect();
  const box = (el) => {
    const rect = el.getBoundingClientRect();
    return {
      x: (rect.left - worldRect.left) / view.zoom,
      y: (rect.top - worldRect.top) / view.zoom,
      w: rect.width / view.zoom,
      h: rect.height / view.zoom,
    };
  };

  const maxX = blocks.reduce((max, block) => Math.max(max, block.x), 0) + 560;
  const maxY = blocks.reduce((max, block) => Math.max(max, block.y), 0) + 420;
  world.style.width = `${Math.max(maxX, viewport?.clientWidth || 0)}px`;
  world.style.height = `${Math.max(maxY, viewport?.clientHeight || 0)}px`;
  svg.setAttribute('width', String(Math.max(maxX, viewport?.clientWidth || 0)));
  svg.setAttribute('height', String(Math.max(maxY, viewport?.clientHeight || 0)));

  const paths = [];
  for (const block of blocks) {
    const node = world.querySelector(`.node[data-node="${block.id}"]`);
    if (!node) continue;
    const pairs = flowOutputPairs(block);

    for (const { branch, target: targetId, tone } of pairs) {
      if (!targetId) continue;
      const port = node.querySelector(`.port.out[data-branch="${branch}"]`);
      const target = world.querySelector(`.node[data-node="${targetId}"] .port.in`);
      if (!port || !target) continue;
      const a = box(port);
      const b = box(target);
      const x1 = a.x + a.w;
      const y1 = a.y + a.h / 2;
      const x2 = b.x;
      const y2 = b.y + b.h / 2;
      const dx = Math.max(50, Math.abs(x2 - x1) * 0.45);
      paths.push(
        `<path class="edge ${tone}" d="M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}" />`,
      );
    }
  }
  svg.innerHTML = paths.join('');
}

function canvasPoint(clientX, clientY) {
  const world = document.getElementById('flowWorld');
  const view = flowViewState();
  const rect = world.getBoundingClientRect();
  return { x: (clientX - rect.left) / view.zoom, y: (clientY - rect.top) / view.zoom };
}

/* ------------------------------------------------------------------ */
/* canvas : interactions                                               */
/* ------------------------------------------------------------------ */

function onCanvasResize() {
  drawFlowEdges();
}

function initFlowCanvas() {
  const viewport = document.getElementById('flowViewport');
  const world = document.getElementById('flowWorld');
  if (!viewport || !world) return;

  if (!flowEditor.view) fitFlowView();
  applyFlowView();
  drawFlowEdges();

  viewport.addEventListener('pointerdown', onCanvasDown);
  viewport.addEventListener('wheel', onCanvasWheel, { passive: false });
  window.removeEventListener('resize', onCanvasResize);
  window.addEventListener('resize', onCanvasResize);
}

function onCanvasDown(event) {
  const target = event.target;
  if (target.closest('.mini-btn, .switch, .link-btn, input, textarea, select')) return;

  const port = target.closest('.port.out');
  if (port) {
    event.preventDefault();
    startFlowConnect(event, port);
    return;
  }

  const nodeEl = target.closest('.node');
  if (nodeEl) {
    const head = target.closest('.node-head');
    if (head) {
      event.preventDefault();
      startNodeDrag(event, nodeEl);
    }
    return;
  }

  startCanvasPan(event);
}

function startNodeDrag(event, nodeEl) {
  const block = flowNode(nodeEl.dataset.node);
  if (!block) return;
  const zoom = flowViewState().zoom;
  const origin = { x: block.x, y: block.y };
  const start = { x: event.clientX, y: event.clientY };
  nodeEl.classList.add('dragging');
  nodeEl.style.zIndex = '30';

  const move = (moveEvent) => {
    block.x = Math.round(origin.x + (moveEvent.clientX - start.x) / zoom);
    block.y = Math.round(origin.y + (moveEvent.clientY - start.y) / zoom);
    nodeEl.style.left = `${block.x}px`;
    nodeEl.style.top = `${block.y}px`;
    drawFlowEdges();
  };
  const up = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    nodeEl.classList.remove('dragging');
    nodeEl.style.zIndex = '';
    flowEditor.dirty = true;
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
}

function startCanvasPan(event) {
  const viewport = document.getElementById('flowViewport');
  const view = flowViewState();
  const origin = { x: view.x, y: view.y };
  const start = { x: event.clientX, y: event.clientY };
  viewport.classList.add('panning');

  const move = (moveEvent) => {
    view.x = origin.x + (moveEvent.clientX - start.x);
    view.y = origin.y + (moveEvent.clientY - start.y);
    applyFlowView();
    drawFlowEdges();
  };
  const up = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    viewport.classList.remove('panning');
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
}

function startFlowConnect(event, port) {
  const svg = document.getElementById('flowEdges');
  const world = document.getElementById('flowWorld');
  const sourceId = port.dataset.node;
  const branch = port.dataset.branch;
  const source = flowNode(sourceId);
  if (!svg || !world || !source) return;

  const portRect = port.getBoundingClientRect();
  const worldRect = world.getBoundingClientRect();
  const zoom = flowViewState().zoom;
  const startX = (portRect.left - worldRect.left) / zoom + portRect.width / zoom;
  const startY = (portRect.top - worldRect.top) / zoom + portRect.height / (2 * zoom);

  const temp = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  temp.setAttribute('class', 'edge temp');
  svg.appendChild(temp);
  port.classList.add('active');
  let hovered = null;
  let moved = false;

  const move = (moveEvent) => {
    if (Math.abs(moveEvent.clientX - event.clientX) + Math.abs(moveEvent.clientY - event.clientY) > 4) moved = true;
    const point = canvasPoint(moveEvent.clientX, moveEvent.clientY);
    const dx = Math.max(50, Math.abs(point.x - startX) * 0.45);
    temp.setAttribute('d', `M${startX},${startY} C${startX + dx},${startY} ${point.x - dx},${point.y} ${point.x},${point.y}`);

    const el = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
    const nodeEl = el?.closest('.node');
    if (nodeEl !== hovered) {
      hovered?.classList.remove('connect-target');
      hovered = nodeEl;
      if (hovered && hovered.dataset.node !== sourceId) hovered.classList.add('connect-target');
    }
  };

  const up = (upEvent) => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    port.classList.remove('active');
    hovered?.classList.remove('connect-target');
    temp.remove();

    const el = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
    const targetEl = el?.closest('.node');
    const targetId = targetEl?.dataset.node;
    const valid = targetId && targetId !== sourceId && flowNode(targetId);

    if (valid) {
      setFlowLink(source, branch, targetId);
    } else if (!moved) {
      setFlowLink(source, branch, null);
    } else {
      setFlowLink(source, branch, null);
    }
    flowEditor.dirty = true;
    drawFlowEdges();
  };

  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
}

function setFlowLink(block, branch, targetId) {
  if (branch === 'then') block.thenId = targetId;
  else if (branch === 'else') block.elseId = targetId;
  else if (branch === 'closeNext') block.closeNext = targetId;
  else if (branch === 'answerNext' || branch === 'noteNext') block.answerNext = targetId;
  else if (branch === 'postNext') block.postNext = targetId;
  else if (branch.startsWith('button:')) {
    const button = ensureBlockButtons(block).find((entry) => entry.id === branch.slice(7));
    if (button) button.next = targetId;
  } else if (branch.startsWith('variant:')) {
    const variant = block.variants?.find((entry) => entry.id === branch.slice(8));
    if (variant) variant.next = targetId;
  } else if (branch.startsWith('option:')) {
    const index = Number(branch.slice(7));
    if (!Array.isArray(block.optionTargets)) block.optionTargets = [];
    block.optionTargets[index] = targetId;
  } else block.next = targetId;
}

function onCanvasWheel(event) {
  event.preventDefault();
  const viewport = document.getElementById('flowViewport');
  const view = flowViewState();
  const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
  const next = Math.min(1.8, Math.max(0.18, view.zoom * factor));
  const rect = viewport.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  view.x = px - ((px - view.x) / view.zoom) * next;
  view.y = py - ((py - view.y) / view.zoom) * next;
  view.zoom = next;
  applyFlowView();
  drawFlowEdges();
}

/* ------------------------------------------------------------------ */
/* actions                                                             */
/* ------------------------------------------------------------------ */

async function flowSave({ exit = false, silent = false } = {}) {
  const flow = flowEditor.flow;
  try {
    const { flow: saved } = await api(`/api/bots/${flowEditor.botId}/flows/${flow.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: flow.name,
        enabled: flow.enabled,
        trigger: flow.trigger,
        variables: flow.variables,
        blocks: flow.blocks,
        start: flow.start,
      }),
    });
    const bot = state.ws.bots.find((entry) => entry.id === flowEditor.botId);
    const index = bot.flows.findIndex((entry) => entry.id === saved.id);
    if (index >= 0) bot.flows[index] = saved;
    flowEditor.flow = flowClone(saved);
    flowEditor.dirty = false;
    if (silent) return saved;
    toast('Flux enregistré.');
    if (exit) {
      location.hash = `#/bots/${flowEditor.botId}`;
      return;
    }
    render();
  } catch (error) {
    toast(error.message, 'error');
  }
}

onAction('flow-save', () => flowSave({ exit: true }));

onAction('flow-load-members', async (el) => {
  flowEditor.members = [];
  flowEditor.membersBotId = null;
  el.disabled = true;
  await loadFlowMembers();
  if (flowEditor.members.length) toast(`${flowEditor.members.length} membre(s) chargés depuis Discord.`, 'success');
  else toast(flowEditor.membersError || 'Liste des membres indisponible : le bot doit être en ligne.', 'error');
});

onAction('flow-trigger-block', async (el) => {
  const botId = flowEditor.botId;
  const flow = flowEditor.flow;
  if (!botId || !flow?.id) return;
  const block = (flow.blocks || []).find((entry) => entry.id === el.dataset.id);
  if (!block) return;
  const member = String(block.target || '').trim();
  if (!member) {
    toast('Choisis d’abord une personne dans « Cible ».', 'error');
    return;
  }
  el.disabled = true;
  try {
    if (flowEditor.dirty) await flowSave({ silent: true });
    const result = await api(`/api/bots/${botId}/flows/${flow.id}/blocks/${block.id}/run`, {
      method: 'POST',
      body: JSON.stringify({ memberId: member }),
    });
    toast(
      result?.ok
        ? `Bloc déclenché sur ${member}${result.sent ? ' — message envoyé.' : '.'}`
        : `⛔ ${result?.reason || 'Déclenchement impossible.'}`,
      result?.ok ? 'success' : 'error',
    );
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    el.disabled = false;
  }
});

onAction('flow-check-menu', async (el) => {
  const botId = flowEditor.botId;
  const flowId = flowEditor.flow?.id;
  const out = document.querySelector(`[data-menu-check="${el.dataset.id}"]`);
  if (!botId || !flowId || !out) return;
  el.disabled = true;
  out.textContent = 'Vérification…';
  try {
    if (flowEditor.dirty) await flowSave({ silent: true });
    const result = await api(`/api/bots/${botId}/flows/${flowId}/blocks/${el.dataset.id}/check-menu`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    const options = result.options || [];
    out.textContent = `${options.length} option(s) enregistrée(s) · ${result.min} à ${result.max} choix${result.single ? ' (un seul)' : ''} → ${options.join(' | ') || 'aucune option'}`;
  } catch (error) {
    out.textContent = `⚠️ ${error.message}`;
  } finally {
    el.disabled = false;
  }
});

onAction('flow-test-forum', async (el) => {
  const botId = flowEditor.botId;
  const flowId = flowEditor.flow?.id;
  if (!botId || !flowId) return;
  el.disabled = true;
  try {
    const result = await api(`/api/bots/${botId}/discord/test-forum-post`, {
      method: 'POST',
      body: JSON.stringify({ flowId, blockId: el.dataset.id }),
    });
    const info = result?.signups || null;
    const verdict = result?.ok
      ? (result.deleted
        ? `✅ Post forum OK dans #${result.channel} (essai supprimé aussitôt).`
        : `✅ Post forum OK dans #${result.channel} — l’essai n’a pas pu être supprimé (il manque « Gérer les posts »).`)
      : `⛔ ${result?.error || 'Test impossible.'}${Array.isArray(result?.forums) && result.forums.length ? ` Forums vus par le bot : ${result.forums.join(', ')}.` : ' Aucun forum visible par le bot.'}`;
    if (!info) {
      toast(verdict, result?.ok ? 'success' : 'error');
      return;
    }
    const lines = [
      verdict,
      '',
      `Bot : ${info.connected ? `connecté (${info.tag || 'sans pseudo'})` : `hors ligne (${info.status})`}`,
      `Salon forum du bloc : ${info.forumChannel ? `#${info.forumChannel}` : 'aucun'}`,
      `Bloc retrouvé dans le flux : ${info.blockFound ? 'oui' : 'non'}`,
      `Inscriptions en mémoire : ${info.total} · posts créés : ${info.posts}`,
      `Dernière erreur : ${info.lastError || 'aucune'}`,
      '',
      'Dernières inscriptions :',
      ...(info.last?.length
        ? info.last.map((entry) => `• message ${entry.messageId || '?'} · bloc ${entry.blockId || '?'} · forum ${entry.forumChannel || '—'} · ${entry.answers} réponse(s) · ${entry.posts} post(s)${entry.closed ? ' · fermée' : ''}${entry.error ? ` · erreur : ${entry.error}` : ''}`)
        : ['• aucune']),
      '',
      'Journal :',
      ...(info.logs?.length ? info.logs.map((line) => `• ${line}`) : ['• rien sur les posts']),
    ];
    openModal({
      title: 'Diagnostic du post forum',
      subtitle: 'Copie ce texte si tu as besoin d’aide.',
      hideFooter: true,
      body: `<textarea class="input" rows="14" readonly style="width:100%;font-family:monospace">${esc(lines.join('\n'))}</textarea>`,
    });
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    el.disabled = false;
  }
});

onAction('flow-sync', async (el) => {
  if (el.dataset.id) flowEditor.botId = el.dataset.id;
  el.disabled = true;
  flowSyncGuard.at = 0;
  try {
    await flowSyncNow();
  } finally {
    el.disabled = false;
  }
});

onAction('flow-add-node', (el) => {
  const fromPicker = Boolean(el.closest('#modalRoot'));
  const afterId = fromPicker ? flowEditor.addAfterId || null : null;
  const previous = afterId ? flowNode(afterId) : null;
  const viewport = document.getElementById('flowViewport');
  const view = flowViewState();
  const centerX = viewport ? (viewport.clientWidth / 2 - view.x) / view.zoom - 160 : 120;
  const centerY = viewport ? (viewport.clientHeight / 2 - view.y) / view.zoom - 80 : 120;
  const jitter = (flowEditor.flow.blocks.length % 6) * 26;
  const block = flowNewBlock(
    el.dataset.type,
    previous ? previous.x + 24 : Math.round(centerX + jitter),
    previous ? previous.y + 160 : Math.round(centerY + jitter),
  );
  flowEditor.flow.blocks.push(block);
  if (previous) previous.next = block.id;
  if (!flowEditor.flow.start) flowEditor.flow.start = block.id;
  flowEditor.addAfterId = null;
  flowEditor.dirty = true;
  render();
  if (fromPicker) closeModal();
  toast(`${FLOW_BLOCKS[block.type].label} ajouté${previous ? ' après le bloc' : ''}.`, 'info');
});

function openSimpleFlowWizard() {
  const flow = flowEditor.flow;
  if (!flow) return;
  const discord = flowDiscord();
  const channels = flowChannelSuggestions(['text', 'forum', 'announcement', 'stage']);
  const form = openModal({
    title: 'Créer un flux simple',
    subtitle: 'Trois choix, un message : pas besoin de comprendre le canvas 2D.',
    submitLabel: 'Créer et enregistrer',
    body: `
      <div class="field"><label for="simpleTrigger">Quand le flux doit-il se lancer ?</label>
        <select class="select" id="simpleTrigger" name="simpleTrigger">
          <option value="slash">Quand quelqu’un tape une commande</option>
          <option value="keyword">Quand un message contient un mot-clé</option>
          <option value="join">Quand un membre arrive sur le serveur</option>
        </select>
      </div>
      <div class="field" data-simple-slash><label for="simpleCommand">Nom de la commande</label>
        <div class="input-prefix"><span>/</span><input class="input" id="simpleCommand" name="simpleCommand" value="aide" placeholder="aide"></div>
      </div>
      <div class="field" data-simple-keyword hidden><label for="simpleKeyword">Mot-clé à détecter</label>
        <input class="input" id="simpleKeyword" name="simpleKeyword" value="bonjour" placeholder="bonjour">
      </div>
      <div class="field"><label for="simpleChannel">Salon où répondre</label>
        <select class="select" id="simpleChannel" name="simpleChannel">
          <option value="">Le salon du déclencheur</option>
          ${channels.map((channel) => `<option value="${esc(channel)}">${esc(channel)}</option>`).join('')}
        </select>
        <div class="hint">Pour une arrivée, choisis par exemple #bienvenue.</div>
      </div>
      <div class="field"><label for="simpleMessage">Message envoyé</label>
        <textarea class="textarea" id="simpleMessage" name="simpleMessage" rows="5">Bienvenue {{user.mention}} sur **{{server.name}}** !</textarea>
        <div class="hint">Variables utiles : {{user.name}}, {{user.mention}}, {{server.name}}.</div>
      </div>
      <p class="hint">Ce mode crée un seul bloc Message. Tu pourras ensuite ajouter des conditions, des rôles ou des boutons dans le canvas.</p>
      ${flow.blocks.length ? '<p class="hint" style="color:#fde68a">Attention : ce mode remplace les blocs actuels de ce flux par un seul message.</p>' : ''}
    `,
    onSubmit: async (formData) => {
      const type = String(formData.get('simpleTrigger') || 'slash');
      const message = String(formData.get('simpleMessage') || '').trim();
      const channel = String(formData.get('simpleChannel') || '').trim();
      if (!message) throw new Error('Écris un message à envoyer.');
      const block = flowNewBlock('message', 180, 160);
      block.text = message;
      block.channel = channel;
      flow.blocks = [block];
      flow.start = block.id;
      if (type === 'slash') {
        const command = String(formData.get('simpleCommand') || 'aide')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'aide';
        flow.trigger = { type: 'slash', command };
        if (!flow.name || flow.name === 'Nouveau flux') flow.name = `Réponse /${command}`;
      } else if (type === 'keyword') {
        const keyword = String(formData.get('simpleKeyword') || 'bonjour').trim() || 'bonjour';
        flow.trigger = { type: 'keyword', keyword, match: 'contains' };
        if (!flow.name || flow.name === 'Nouveau flux') flow.name = `Réponse à « ${keyword} »`;
      } else {
        flow.trigger = { type: 'join' };
        if (!flow.name || flow.name === 'Nouveau flux') flow.name = 'Bienvenue';
      }
      flowEditor.dirty = true;
      await flowSave();
    },
  });
  const trigger = form.querySelector('#simpleTrigger');
  const slashField = form.querySelector('[data-simple-slash]');
  const keywordField = form.querySelector('[data-simple-keyword]');
  const sync = () => {
    if (slashField) slashField.hidden = trigger.value !== 'slash';
    if (keywordField) keywordField.hidden = trigger.value !== 'keyword';
  };
  trigger?.addEventListener('change', sync);
  sync();
}

onAction('flow-simple-wizard', openSimpleFlowWizard);

onAction('flow-quick-start', () => {
  const flow = flowEditor.flow;
  if (!flow || flow.blocks.length) return;
  const block = flowNewBlock('message', 140, 160);
  block.text = 'Bienvenue {{user.name}} sur {{server.name}} !';
  block.channel = flow.trigger?.channel || '';
  flow.blocks.push(block);
  flow.start = block.id;
  flowEditor.dirty = true;
  render();
  toast('Exemple ajouté. Clique sur le bloc pour le personnaliser, puis Enregistrer.', 'success');
});

function openBlockPicker(afterId = null) {
  flowEditor.addAfterId = afterId || null;
  openModal({
    title: afterId ? 'Ajouter après ce bloc' : 'Ajouter un bloc',
    subtitle: afterId ? 'Le nouveau bloc sera relié automatiquement à la suite.' : 'Le bloc apparaît au centre du canvas, puis vous le reliez.',
    hideFooter: true,
    body: `<div class="block-pick">
      ${FLOW_GROUPS.map(
        ([key, label]) => `<div class="bp-group"><span class="bp-label">${label}</span>
          <div class="bp-grid">${Object.entries(FLOW_BLOCKS)
            .filter(([, meta]) => meta.group === key)
            .map(
              ([type, meta]) => `<button type="button" class="bp-item" data-action="flow-add-node" data-type="${type}">
                <span class="blk-ic tone-${meta.tone}">${icon(meta.icon)}</span>
                <b>${meta.label}</b>
              </button>`,
            )
            .join('')}</div>
        </div>`,
      ).join('')}
    </div>`,
  });
}

onAction('flow-add-menu', () => openBlockPicker());
onAction('flow-add-after', (el) => openBlockPicker(el.dataset.id));

onAction('flow-node-del', (el) => {
  const id = el.dataset.id;
  const flow = flowEditor.flow;
  flow.blocks = flow.blocks.filter((block) => block.id !== id);
  for (const block of flow.blocks) {
    if (block.next === id) block.next = null;
    if (block.thenId === id) block.thenId = null;
    if (block.elseId === id) block.elseId = null;
    for (const button of block.buttons || []) if (button.next === id) button.next = null;
    for (const variant of block.variants || []) if (variant.next === id) variant.next = null;
    for (const [index, target] of (block.optionTargets || []).entries()) if (target === id) block.optionTargets[index] = null;
  }
  if (flow.start === id) flow.start = flow.blocks[0]?.id || null;
  flowEditor.dirty = true;
  render();
});

onAction('flow-node-dup', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  flowEditor.flow.blocks.push(flowCloneBlock(block));
  flowEditor.dirty = true;
  render();
});

onAction('flow-node-start', (el) => {
  flowEditor.flow.start = el.dataset.id;
  flowEditor.dirty = true;
  render();
  toast('Point de départ mis à jour.', 'info');
});

onAction('flow-node-edit', (el) => openBlockEditor(el.dataset.id));

onAction('flow-open-message-editor', (el) => openMessageEditor(el.dataset.id));
onAction('flow-message-editor-close', () => closeMessageEditor());
onAction('flow-message-editor-done', () => closeMessageEditor({ notify: true }));

onAction('flow-insert-var', (el) => {
  const token = el.dataset.token || '';
  const usable = (field) => field && field.isConnected && !field.disabled && (field.tagName === 'TEXTAREA' || ['text', 'search', 'url', 'email', 'tel'].includes(field.type));
  const field = usable(flowLastField)
    ? flowLastField
    : [...document.querySelectorAll('.block-editor textarea, .block-editor input.input')].find(usable);
  if (!field) {
    toast('Clique d’abord dans un champ texte, puis choisis une variable.', 'error');
    return;
  }
  insertFlowToken(field, token);
});

onAction('flow-field-vars', (el) => openFlowVarPicker(el));

onAction('flow-field-var-pick', (el) => {
  const token = el.dataset.token || '';
  insertFlowToken(flowVarTarget, token);
  closeFlowVarPicker();
});

onAction('flow-role-mention-pick', (el) => pickRoleMention(Number(el.dataset.index)));

onAction('flow-field-vars-close', () => closeFlowVarPicker());

onAction('flow-role-multi-add', (el) => {
  const block = flowNode(el.dataset.node);
  const picker = el.closest('[data-flow-role-picker]');
  const input = picker?.querySelector('[data-flow-role-custom]');
  const value = String(input?.value || '').trim().replace(/^@/, '');
  if (!block || !value) return;
  const key = el.dataset.roleField;
  const list = flowRoleList(block[key] ?? (key === 'staffRoles' ? block.staffRole : ''));
  if (!list.some((entry) => entry.toLowerCase() === value.toLowerCase())) list.push(value);
  setFlowRoles(block, key, list);
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-node-edit-close', () => {
  closeRoleMention();
  closeFlowVarPicker();
  flowEditor.editBlockId = null;
  flowEditor.messageEditorBlockId = null;
  closeModal();
  render();
});

onAction('flow-node-edit-done', () => {
  closeRoleMention();
  closeFlowVarPicker();
  flowEditor.editBlockId = null;
  flowEditor.messageEditorBlockId = null;
  closeModal();
  render();
  toast('Bloc mis à jour.', 'success');
});

const FLOW_TRUE_DEFAULTS = new Set(['showIndicator', 'showCount', 'allowRemove']);

onAction('flow-node-toggle', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  const field = el.dataset.field;
  const current = block[field] === undefined ? FLOW_TRUE_DEFAULTS.has(field) : Boolean(block[field]);
  block[field] = !current;
  if (el.dataset.field === 'variantMode' && block.variantMode && !Array.isArray(block.variants)) {
    block.variants = [];
  }
  if (el.dataset.field === 'variantMode' && block.variantMode && !block.variants.length) {
    block.variants.push({ id: flowUid(), text: block.text || 'Première variante', weight: 1, next: null });
    block.variants.push({ id: flowUid(), text: 'Deuxième variante', weight: 1, next: null });
  }
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-dm-multi', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  block.selectSingle = !block.selectSingle;
  if (block.selectSingle) block.selectMax = 1;
  else block.selectMax = 25;
  block.selectMin = 1;
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-db-key-member', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  const key = String(block.key || '').trim();
  if (!key.includes('{{')) block.key = `${key || 'valeur'}-{{user.id}}`;
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-add-rule', (el) => {
  const block = flowNode(el.dataset.id);
  block.rules.push({ id: flowUid(), left: '{{message}}', op: 'contains', right: '' });
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-del-rule', (el) => {
  const block = flowNode(el.dataset.id);
  block.rules.splice(Number(el.dataset.index), 1);
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-add-var', () => {
  flowEditor.flow.variables.push({ id: flowUid(), name: '', value: '' });
  flowEditor.dirty = true;
  render();
});

onAction('flow-del-var', (el) => {
  flowEditor.flow.variables.splice(Number(el.dataset.index), 1);
  flowEditor.dirty = true;
  render();
});

onAction('flow-zoom', (el) => {
  const view = flowViewState();
  const viewport = document.getElementById('flowViewport');
  const factor = Number(el.dataset.dir) > 0 ? 1.15 : 1 / 1.15;
  const next = Math.min(1.8, Math.max(0.18, view.zoom * factor));
  const cx = viewport ? viewport.clientWidth / 2 : 0;
  const cy = viewport ? viewport.clientHeight / 2 : 0;
  view.x = cx - ((cx - view.x) / view.zoom) * next;
  view.y = cy - ((cy - view.y) / view.zoom) * next;
  view.zoom = next;
  applyFlowView();
  drawFlowEdges();
});

onAction('flow-fit', () => {
  fitFlowView();
  drawFlowEdges();
});

onAction('flow-auto', () => {
  flowLayout();
  render();
  requestAnimationFrame(() => {
    fitFlowView();
    drawFlowEdges();
  });
  flowEditor.dirty = true;
  toast('Blocs rangés.', 'info');
});

onAction('flow-add-embed-field', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  if (!Array.isArray(block.fields)) block.fields = [];
  if (block.fields.length >= 5) return toast('5 champs maximum par embed.', 'error');
  block.fields.push({ id: flowUid(), name: `Champ ${block.fields.length + 1}`, value: '', inline: true });
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-del-embed-field', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || !Array.isArray(block.fields)) return;
  block.fields.splice(Number(el.dataset.index), 1);
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-embed-field-toggle', (el) => {
  const block = flowNode(el.dataset.id);
  const field = block?.fields?.[Number(el.dataset.index)];
  if (!field) return;
  field.inline = !field.inline;
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-add-form-field', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  const fields = normalizeModalFields(block);
  if (fields.length >= MAX_MODAL_FIELDS) return toast(`${MAX_MODAL_FIELDS} champs maximum par formulaire.`, 'error');
  fields.push({ id: flowUid(), label: `Champ ${fields.length + 1}`, type: 'short', required: false, placeholder: '', options: '', value: '' });
  block.fields = fields;
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-del-form-field', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  const fields = normalizeModalFields(block);
  if (fields.length <= 1) return toast('Gardez au moins un champ.', 'error');
  fields.splice(Number(el.dataset.index), 1);
  block.fields = fields;
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-dm-target', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'dm') return;
  const mode = el.dataset.mode;
  block.dmMode = mode;
  if (mode === 'everyone') block.target = 'everyone';
  else if (mode === 'role') block.target = `role:${flowDiscord().roles?.[0]?.name || ''}`;
  else block.target = '';
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-form-everyone', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  const fields = normalizeModalFields(block);
  const field = fields[Number(el.dataset.index)];
  if (!field) return;
  field.includeEveryone = field.includeEveryone === false;
  block.fields = fields;
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-form-channel-type', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  const fields = normalizeModalFields(block);
  const field = fields[Number(el.dataset.index)];
  if (!field) return;
  const active = channelFieldTypes(field);
  const key = String(el.dataset.type || '');
  if (active.has(key)) active.delete(key);
  else active.add(key);
  field.options = CHANNEL_FIELD_TYPES.map(([value]) => value)
    .filter((value) => active.has(value))
    .join('\n');
  block.fields = fields;
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-form-required', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  const fields = normalizeModalFields(block);
  const field = fields[Number(el.dataset.index)];
  if (!field) return;
  field.required = !field.required;
  block.fields = fields;
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

onAction('flow-toggle-option', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'select') return;
  const state = selectOptionState(block);
  const index = Number(el.dataset.index);
  if (index < 0 || index >= state.labels.length) return;
  state.disabled[index] = !state.disabled[index];
  writeSelectOptionState(block, state);
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-del-option', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'select') return;
  const state = selectOptionState(block);
  const index = Number(el.dataset.index);
  if (index < 0 || index >= state.labels.length) return;
  state.labels.splice(index, 1);
  state.targets.splice(index, 1);
  state.disabled.splice(index, 1);
  state.descriptions.splice(index, 1);
  state.emojis.splice(index, 1);
  writeSelectOptionState(block, state);
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-add-option', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'select') return;
  const state = selectOptionState(block);
  if (state.labels.length >= 25) return toast('25 options maximum par menu.', 'error');
  state.labels.push(`Option ${state.labels.length + 1}`);
  state.targets.push(null);
  state.disabled.push(false);
  state.descriptions.push('');
  state.emojis.push('');
  writeSelectOptionState(block, state);
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

const SIGNUP_LIST_FIELDS = { option: 'options', variant: 'variants' };

for (const [key, field] of Object.entries(SIGNUP_LIST_FIELDS)) {
  onAction(`flow-add-signup-${field}`, (el) => {
    const block = flowNode(el.dataset.id);
    if (!block || block.type !== 'signup') return;
    const config = SIGNUP_LISTS[field];
    if (signupFilledLines(block, field).length >= config.max) return toast(`${config.max} entrées maximum.`, 'error');
    const wrap = document.querySelector(`[data-signup-list="${field}"][data-node="${block.id}"]`);
    const inputs = [...(wrap?.querySelectorAll(`[data-signup-${field}]`) || [])];
    const last = inputs[inputs.length - 1];
    if (!last) return;
    if (last.value.trim()) {
      last.closest('.button-editor-row')?.insertAdjacentHTML(
        'afterend',
        signupRowHtml(block, field, '', inputs.length, true),
      );
    }
    const next = [...(wrap?.querySelectorAll(`[data-signup-${field}]`) || [])];
    const empty = next[next.length - 1];
    empty?.focus();
    empty?.scrollIntoView?.({ block: 'nearest' });
  });

  onAction(`flow-del-signup-${field}`, (el) => {
    const block = flowNode(el.dataset.id);
    if (!block || block.type !== 'signup') return;
    const lines = signupRawLines(block, field);
    const index = Number(el.dataset.index);
    if (index < 0 || index >= lines.length) return;
    lines.splice(index, 1);
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    block[field] = lines.join('\n');
    flowEditor.dirty = true;
    if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
      refreshBlockEditor(block.id);
      return;
    }
    render();
  });
}

onAction('flow-add-checklist-button', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'checklist') return;
  const buttons = checklistButtons(block);
  if (buttons.length >= 6) return toast('6 boutons maximum par page.', 'error');
  buttons.push({
    id: `b${Date.now().toString(36)}${buttons.length}`,
    label: `Bouton ${buttons.length + 1}`,
    style: 'secondary',
    emoji: '',
    text: '',
    linkLabel: '',
    linkUrl: '',
    next: null,
  });
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-del-checklist-button', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'checklist') return;
  const buttons = checklistButtons(block);
  const index = Number(el.dataset.index);
  if (index < 0 || index >= buttons.length) return;
  if (buttons.length <= 1) return toast('Garde au moins un bouton.', 'error');
  buttons.splice(index, 1);
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

function refreshPagesEditor(block) {
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
}

onAction('flow-add-page', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'pages') return;
  if (!Array.isArray(block.pages)) block.pages = [];
  if (block.pages.length >= 20) return toast('20 pages maximum par bloc.', 'error');
  block.pages.push({ id: flowUid(), title: `Page ${block.pages.length + 1}`, description: '', image: '' });
  refreshPagesEditor(block);
});

onAction('flow-del-page', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'pages' || !Array.isArray(block.pages)) return;
  const index = Number(el.dataset.index);
  if (index < 0 || index >= block.pages.length) return;
  if (block.pages.length <= 1) return toast('Garde au moins une page.', 'error');
  block.pages.splice(index, 1);
  refreshPagesEditor(block);
});

onAction('flow-move-page', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'pages' || !Array.isArray(block.pages)) return;
  const index = Number(el.dataset.index);
  const target = index + (Number(el.dataset.dir) || 0);
  if (index < 0 || index >= block.pages.length || target < 0 || target >= block.pages.length) return;
  [block.pages[index], block.pages[target]] = [block.pages[target], block.pages[index]];
  refreshPagesEditor(block);
});

function refreshHierarchyEditor(block) {
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
}

onAction('flow-add-hierarchy-page', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'hierarchy') return;
  const pages = hierarchyPages(block);
  if (pages.length >= 50) return toast('50 pages maximum par bloc.', 'error');
  pages.push({ title: '', roles: [] });
  refreshHierarchyEditor(block);
});

onAction('flow-del-hierarchy-page', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'hierarchy') return;
  const pages = hierarchyPages(block);
  const index = Number(el.dataset.index);
  if (index < 0 || index >= pages.length) return;
  pages.splice(index, 1);
  hierarchyPages(block);
  refreshHierarchyEditor(block);
});

onAction('flow-move-hierarchy-page', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'hierarchy') return;
  const pages = hierarchyPages(block);
  const index = Number(el.dataset.index);
  const target = index + (Number(el.dataset.dir) || 0);
  if (index < 0 || index >= pages.length || target < 0 || target >= pages.length) return;
  [pages[index], pages[target]] = [pages[target], pages[index]];
  hierarchyPages(block);
  refreshHierarchyEditor(block);
});

onAction('flow-del-hierarchy-page-role', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'hierarchy') return;
  const page = hierarchyPages(block)[Number(el.dataset.page)];
  if (!page) return;
  const name = String(el.dataset.role || '').toLowerCase();
  page.roles = page.roles.filter((role) => role.toLowerCase() !== name);
  hierarchyPages(block);
  refreshHierarchyEditor(block);
});

onAction('flow-move-hierarchy-page-role', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block || block.type !== 'hierarchy') return;
  const page = hierarchyPages(block)[Number(el.dataset.page)];
  if (!page) return;
  const index = Number(el.dataset.roleIndex);
  const target = index + (Number(el.dataset.dir) || 0);
  if (index < 0 || index >= page.roles.length || target < 0 || target >= page.roles.length) return;
  [page.roles[index], page.roles[target]] = [page.roles[target], page.roles[index]];
  hierarchyPages(block);
  refreshHierarchyEditor(block);
});

onAction('flow-add-button', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  if (block.type === 'ticket' || block.type === 'message') {
    if (!Array.isArray(block.buttons)) block.buttons = [];
  } else if (!Array.isArray(block.buttons) || !block.buttons.length) {
    block.buttons = blockButtons(block);
  }
  if (block.buttons.length >= 5) return toast('5 boutons maximum par bloc.', 'error');
  block.buttons.push({ id: flowUid(), label: `Bouton ${block.buttons.length + 1}`, style: 'primary', emoji: '', disabled: false, url: '', target: '', next: null });
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-del-button', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  if (block.type === 'ticket' || block.type === 'message') {
    if (!Array.isArray(block.buttons) || !block.buttons.length) return;
  } else {
    if (!Array.isArray(block.buttons) || !block.buttons.length) block.buttons = blockButtons(block);
    if (block.buttons.length <= 1) return toast('Gardez au moins un bouton.', 'error');
  }
  block.buttons.splice(Number(el.dataset.index), 1);
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-button-toggle', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  if (!Array.isArray(block.buttons) || !block.buttons.length) block.buttons = blockButtons(block);
  const button = block.buttons[Number(el.dataset.index)];
  if (!button) return;
  button[el.dataset.field] = !button[el.dataset.field];
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-add-variant', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  if (!Array.isArray(block.variants)) block.variants = [];
  block.variants.push({ id: flowUid(), text: '', weight: 1, next: null });
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-del-variant', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  if (!Array.isArray(block.variants)) block.variants = [];
  if (block.variants.length <= 1) return toast('Gardez au moins une variante.', 'error');
  block.variants.splice(Number(el.dataset.index), 1);
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-balance-variants', (el) => {
  const block = flowNode(el.dataset.id);
  if (!block) return;
  if (!Array.isArray(block.variants)) block.variants = [];
  block.variants.forEach((variant) => (variant.weight = 1));
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id && document.getElementById('modalForm')) {
    refreshBlockEditor(block.id);
    return;
  }
  render();
});

onAction('flow-variant-bank', (el) => {
  const blockId = el.dataset.id;
  openModal({
    title: 'Banque de variantes',
    subtitle: '48 textes prêts à l’emploi, cliquez pour les ajouter.',
    hideFooter: true,
    wide: true,
    body: `<div class="variant-bank">
      ${VARIANT_BANK.map(
        (group, groupIndex) => `<div class="vb-theme">
          <div class="vb-head">
            <b>${group.theme}</b>
            <button class="link-btn" data-action="flow-bank-theme" data-id="${blockId}" data-group="${groupIndex}">Tout ajouter</button>
          </div>
          <div class="vb-items">
            ${group.items
              .map(
                (item, index) => `<button class="vb-item" data-action="flow-bank-add" data-id="${blockId}" data-group="${groupIndex}" data-index="${index}">${esc(item)}</button>`,
              )
              .join('')}
          </div>
        </div>`,
      ).join('')}
    </div>`,
  });
});

onAction('flow-bank-add', (el) => {
  const block = flowNode(el.dataset.id);
  const group = VARIANT_BANK[Number(el.dataset.group)];
  const text = group?.items[Number(el.dataset.index)];
  if (!block || !text) return;
  if (!Array.isArray(block.variants)) block.variants = [];
  block.variants.push({ id: flowUid(), text, weight: 1, next: null });
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id) {
    openBlockEditor(block.id);
  } else {
    closeModal();
    render();
  }
  toast('Variante ajoutée.', 'info');
});

onAction('flow-bank-theme', (el) => {
  const block = flowNode(el.dataset.id);
  const group = VARIANT_BANK[Number(el.dataset.group)];
  if (!block || !group) return;
  if (!Array.isArray(block.variants)) block.variants = [];
  const added = group.items;
  for (const text of added) block.variants.push({ id: flowUid(), text, weight: 1, next: null });
  flowEditor.dirty = true;
  if (flowEditor.editBlockId === block.id) {
    openBlockEditor(block.id);
  } else {
    closeModal();
    render();
  }
  toast(`${added.length} variante(s) ajoutée(s).`, 'info');
});

onAction('new-simple-flow', async (el) => {
  const botId = el.dataset.id;
  const bot = state.ws.bots.find((entry) => entry.id === botId);
  if (!bot) return;
  const server = activeBotServer(bot);
  try {
    const { flow } = await api(`/api/bots/${botId}/flows`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Nouveau flux', template: '', serverId: server?.id || '' }),
    });
    bot.flows = [...(bot.flows || []), flow];
    window.location.hash = `#/bots/${botId}/flows/${flow.id}`;
    setTimeout(() => {
      if (flowEnsureLoaded(botId, flow.id)) openSimpleFlowWizard();
    }, 250);
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('new-flow', (el) => {
  const botId = el.dataset.id;
  const bot = state.ws.bots.find((entry) => entry.id === botId);
  const server = activeBotServer(bot);
  const serverName = server?.guildName || server?.name || 'Aucun serveur pour l’instant';
  openModal({
    title: 'Nouveau flux',
    subtitle: 'Partez d’un modèle ou d’une page blanche.',
    submitLabel: 'Créer le flux',
    body: `<div class="field"><label>Serveur du flux</label><input class="input" value="${esc(serverName)}" disabled><div class="hint">${server ? 'Le flux sera créé uniquement sur ce serveur.' : 'Tu peux créer le flux maintenant : il sera activé dès que tu connecteras un serveur Discord au bot.'}</div></div>
      <div class="field"><label for="nfName">Nom du flux</label><input class="input" id="nfName" name="name" value="Nouveau flux" required></div>
      <div class="field"><label>Modèle</label>
        <div class="template-pick">
          <label class="tp-item">
            <input type="radio" name="template" value="__simple" checked>
            <span><b>✨ Flux simple (recommandé)</b><em>Trois choix + un message, sans canvas 2D.</em></span>
          </label>
          ${FLOW_TEMPLATES.map(
            (template) => `<label class="tp-item">
              <input type="radio" name="template" value="${template.value}">
              <span><b>${template.label}</b><em>${template.hint}</em></span>
            </label>`,
          ).join('')}
        </div>
        <div class="hint">Le mode simple est sélectionné par défaut : tu réponds à trois questions et le flux est prêt. Choisis un autre modèle seulement si tu veux un exemple complet sur le canvas.</div>
      </div>`,
    onSubmit: async (formData) => {
      const template = String(formData.get('template') || '');
      const simple = template === '__simple';
      const { flow } = await api(`/api/bots/${botId}/flows`, {
        method: 'POST',
        body: JSON.stringify({
          name: String(formData.get('name') || '').trim(),
          template: simple ? '' : template,
          serverId: server?.id || '',
        }),
      });
      const bot = state.ws.bots.find((entry) => entry.id === botId);
      bot.flows = [...(bot.flows || []), flow];
      closeModal();
      window.location.hash = `#/bots/${botId}/flows/${flow.id}`;
      if (simple) {
        setTimeout(() => {
          if (flowEnsureLoaded(botId, flow.id)) openSimpleFlowWizard();
        }, 250);
      }
    },
  });
});

onAction('toggle-flow', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const flow = bot.flows.find((entry) => entry.id === el.dataset.flow);
  try {
    const { flow: saved } = await api(`/api/bots/${bot.id}/flows/${flow.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled: !flow.enabled }),
    });
    Object.assign(flow, saved);
    render();
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('delete-flow', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const flow = bot.flows.find((entry) => entry.id === el.dataset.flow);
  openModal({
    title: 'Supprimer ce flux ?',
    subtitle: `« ${flow.name} » sera définitivement supprimé.`,
    submitLabel: 'Supprimer',
    danger: true,
    body: '<p style="font-size:13px;color:var(--muted)">Cette action est immédiate et ne peut pas être annulée.</p>',
    onSubmit: async () => {
      await api(`/api/bots/${bot.id}/flows/${flow.id}`, { method: 'DELETE' });
      bot.flows = bot.flows.filter((entry) => entry.id !== flow.id);
      closeModal();
      toast('Flux supprimé.');
      render();
    },
  });
});

/* ------------------------------------------------------------------ */
/* saisie directe (sans re-render)                                     */
/* ------------------------------------------------------------------ */

document.addEventListener('dblclick', (event) => {
  const head = event.target.closest('.node-head[data-drag]');
  if (head) openBlockEditor(head.dataset.drag);
});

document.addEventListener('change', (event) => {
  const el = event.target.closest?.('[data-flow-member-pick]');
  if (!el) return;
  const block = (flowEditor.flow?.blocks || []).find((entry) => entry.id === el.dataset.node);
  if (!block) return;
  block[el.dataset.field] = el.value;
  flowEditor.dirty = true;
  refreshBlockEditor(block.id);
});

document.addEventListener('focusin', (event) => {
  const field = event.target;
  if (!field.closest('.block-editor') || !field.matches('input, textarea')) return;
  if (['number', 'color', 'range', 'file', 'button', 'checkbox', 'radio', 'hidden'].includes(field.type)) return;
  flowLastField = field;
});

document.addEventListener('pointerdown', (event) => {
  if (roleMentionPop && !event.target.closest('.mention-pop')) closeRoleMention();
  if (!flowVarPicker) return;
  if (event.target.closest('.field-var-pop') || event.target.closest('[data-action="flow-field-vars"]')) return;
  closeFlowVarPicker();
});

window.addEventListener('resize', () => closeRoleMention());
document.addEventListener('scroll', (event) => {
  if (event.target.closest?.('.mention-pop')) return;
  positionRoleMention();
}, true);

document.addEventListener('keydown', (event) => {
  if (event.target.matches?.('[data-flow-role-custom]') && event.key === 'Enter') {
    event.preventDefault();
    event.target.closest('[data-flow-role-picker]')?.querySelector('[data-action="flow-role-multi-add"]')?.click();
    return;
  }
  if (roleMentionPop && event.target === roleMentionTarget) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveRoleMention(event.key === 'ArrowDown' ? 1 : -1);
      return;
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      pickRoleMention(roleMentionIndex);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeRoleMention();
      return;
    }
  }
  if (event.key === 'Escape' && flowVarPicker) closeFlowVarPicker();
  if (event.key === 'Escape' && flowEditor.messageEditorBlockId) closeMessageEditor();
});

document.addEventListener('input', (event) => {
  const el = event.target;
  if (!el.matches('[data-flow-name], [data-trigger], [data-var], [data-node]')) return;

  if (el.matches('[data-flow-name]')) {
    flowEditor.flow.name = el.value;
    flowEditor.dirty = true;
    return;
  }
  if (el.matches('[data-trigger]')) {
    flowEditor.flow.trigger[el.dataset.trigger] = el.value;
    flowEditor.dirty = true;
    return;
  }
  if (el.matches('[data-var]')) {
    const variable = flowEditor.flow.variables[Number(el.dataset.var)];
    if (variable) variable[el.dataset.varField] = el.value;
    flowEditor.dirty = true;
    return;
  }
  if (el.matches('[data-flow-role-custom]')) return;

  const block = flowNode(el.dataset.node);
  if (!block) return;
  if (el.dataset.formIndex !== undefined) {
    const fields = normalizeModalFields(block);
    const field = fields[Number(el.dataset.formIndex)];
    if (field) field[el.dataset.formKey] = el.value;
    block.fields = fields;
  } else if (el.dataset.embedIndex !== undefined) {
    if (!Array.isArray(block.fields)) block.fields = [];
    const field = block.fields[Number(el.dataset.embedIndex)];
    if (field) field[el.dataset.embedKey] = el.value;
  } else if (el.dataset.button !== undefined) {
    if (!Array.isArray(block.buttons) || !block.buttons.length) block.buttons = blockButtons(block);
    const button = block.buttons[Number(el.dataset.button)];
    if (button) button[el.dataset.buttonField] = el.value;
  } else if (el.dataset.rule !== undefined) {
    block.rules[Number(el.dataset.rule)][el.dataset.ruleField] = el.value;
  } else if (el.dataset.variant !== undefined) {
    const variant = block.variants[Number(el.dataset.variant)];
    if (variant) {
      variant[el.dataset.variantField] =
        el.dataset.variantField === 'weight' ? Math.min(100, Math.max(1, Number(el.value) || 1)) : el.value;
    }
  } else if (el.dataset.page !== undefined) {
    if (!Array.isArray(block.pages)) block.pages = [];
    const page = block.pages[Number(el.dataset.page)];
    if (page) page[el.dataset.pageField] = el.value;
  } else if (el.dataset.hpageTitle !== undefined) {
    const page = hierarchyPages(block)[Number(el.dataset.hpageTitle)];
    if (page) page.title = el.value;
  } else if (signupListTarget(el)) {
    const { field, index } = signupListTarget(el);
    const lines = signupRawLines(block, field);
    if (index < lines.length) {
      lines[index] = el.value;
    } else {
      lines.push(el.value);
      growSignupRow(el, block, field, index);
    }
    block[field] = lines.join('\n');
    refreshSignupCount(block, field);
  } else if (el.dataset.field) {
    block[el.dataset.field] =
      el.dataset.field === 'seconds' || el.dataset.field === 'count' ? Number(el.value) || 1 : el.value;
  }
  flowEditor.dirty = true;
  if (el.dataset.buttonField === 'next' || el.dataset.variantField === 'next' || el.dataset.optionField === 'next') requestAnimationFrame(drawFlowEdges);
  updateRoleMention(el);
});

document.addEventListener('change', (event) => {
  const el = event.target;
  if (!el.matches('[data-node], [data-trigger="type"], [data-trigger="pingTarget"]')) return;

  if (el.matches('[data-trigger="type"]')) {
    const previous = flowEditor.flow.trigger || {};
    flowEditor.flow.trigger = {
      type: el.value,
      command: el.value === 'ping' ? 'ping' : previous.command || 'mon-flux',
      keyword: previous.keyword || '',
      match: previous.match || 'contains',
      channel: '',
      category: previous.category || '',
      schedule: '',
      emoji: '',
      botName: previous.botName || '',
      automationType: previous.automationType || '',
      pingTarget: previous.pingTarget || 'role',
      role: previous.role || '',
    };
    flowEditor.dirty = true;
    render();
    return;
  }

  if (el.matches('[data-trigger="pingTarget"]')) {
    flowEditor.flow.trigger.pingTarget = el.value;
    flowEditor.dirty = true;
    render();
    return;
  }

  const block = flowNode(el.dataset.node);
  if (!block) return;
  if (el.dataset.flowRoleToggle !== undefined) {
    const key = el.dataset.roleField;
    const list = flowRoleList(block[key] ?? (key === 'staffRoles' ? block.staffRole : ''));
    const value = String(el.value || '').trim();
    const next = el.checked
      ? [...list, value].filter(Boolean)
      : list.filter((entry) => entry.toLowerCase() !== value.toLowerCase());
    setFlowRoles(block, key, next);
    flowEditor.dirty = true;
    return;
  }
  if (el.dataset.formIndex !== undefined) {
    const fields = normalizeModalFields(block);
    const field = fields[Number(el.dataset.formIndex)];
    if (field) {
      field[el.dataset.formKey] = el.value;
      if (el.dataset.formKey === 'type') {
        field.type = modalFieldType(el.value);
        if (['select', 'multi'].includes(field.type) && !field.options) field.options = modalFieldDefaultOptions(field.type);
      }
    }
    block.fields = fields;
    flowEditor.dirty = true;
    if (el.dataset.formKey === 'type') {
      refreshBlockEditor(block.id);
      return;
    }
  } else if (el.dataset.embedIndex !== undefined) {
    if (!Array.isArray(block.fields)) block.fields = [];
    const field = block.fields[Number(el.dataset.embedIndex)];
    if (field) field[el.dataset.embedKey] = el.value;
  } else if (el.dataset.button !== undefined) {
    if (!Array.isArray(block.buttons) || !block.buttons.length) block.buttons = blockButtons(block);
    const button = block.buttons[Number(el.dataset.button)];
    if (button) button[el.dataset.buttonField] = el.value;
  } else if (el.dataset.rule !== undefined) block.rules[Number(el.dataset.rule)][el.dataset.ruleField] = el.value;
  else if (el.dataset.page !== undefined) {
    if (!Array.isArray(block.pages)) block.pages = [];
    const page = block.pages[Number(el.dataset.page)];
    if (page) page[el.dataset.pageField] = el.value;
  }
  else if (el.dataset.hpageAdd !== undefined) {
    const page = hierarchyPages(block)[Number(el.dataset.hpageAdd)];
    const name = String(el.value || '').trim();
    if (!page || !name) return;
    if (block.roles.length >= 200) return toast('200 rôles maximum par bloc.', 'error');
    if (page.roles.some((role) => role.toLowerCase() === name.toLowerCase())) return toast('Ce rôle est déjà sur cette page.', 'error');
    page.roles.push(name);
    hierarchyPages(block);
    refreshHierarchyEditor(block);
    return;
  }
  else if (signupListTarget(el)) {
    const { field, index } = signupListTarget(el);
    const lines = signupRawLines(block, field);
    if (index < lines.length) {
      lines[index] = el.value;
    } else {
      lines.push(el.value);
      growSignupRow(el, block, field, index);
    }
    block[field] = lines.join('\n');
    refreshSignupCount(block, field);
  }
  else if (el.dataset.option !== undefined) {
    const index = Number(el.dataset.option);
    const field = el.dataset.optionField || 'next';
    const state = selectOptionState(block);
    if (field === 'label') state.labels[index] = el.value.trim() || `Option ${index + 1}`;
    else if (field === 'description') state.descriptions[index] = el.value;
    else if (field === 'emoji') state.emojis[index] = el.value.trim();
    else state.targets[index] = el.value || null;
    writeSelectOptionState(block, state);
  }
  else if (el.dataset.field === 'unpin') block.unpin = el.value === 'true';
  else if (el.dataset.field === 'seconds' || el.dataset.field === 'count') block[el.dataset.field] = Number(el.value) || 1;
  else if (el.dataset.field) block[el.dataset.field] = el.value;
  flowEditor.dirty = true;
  if (block.type === 'select' && el.dataset.field === 'options') {
    refreshBlockEditor(block.id);
    return;
  }
  if (['action', 'mode', 'delivery', 'closeMode', 'variant', 'charset', 'panel'].includes(el.dataset.field)) {
    refreshBlockEditor(block.id);
    return;
  }
  if (el.dataset.buttonField === 'next' || el.dataset.variantField === 'next' || el.dataset.optionField === 'next') requestAnimationFrame(drawFlowEdges);
});

onAction('flow-toggle-side', () => {
  flowEditor.sideOpen = !flowEditor.sideOpen;
  render();
});


