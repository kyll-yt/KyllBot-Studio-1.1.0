'use strict';

const BUILDER_DRAFTS = new Map();
const BUILDER_PREVIEW_TIMERS = new Map();
const BUILDER_STORAGE_PREFIX = 'kyllbot.builder.v2.';
let BUILDER_PREVIEW_SEQ = 0;
const BOT_AI_LOGS = new Map();
const BUILDER_EXAMPLES = [
  { label: '🎮 Gaming', prompt: 'Un serveur gaming pour ma communauté Minecraft avec des salons build, redstone et serveurs, des rôles Admin, Modérateur et Joueur, et des vocaux pour jouer ensemble.' },
  { label: '📚 Études', prompt: 'Un serveur d’études pour le lycée avec des salons cours, devoirs, révisions et ressources, des rôles Professeur et Étudiant, et une salle d’étude vocale.' },
  { label: '🎨 Créatif', prompt: 'Un serveur créatif pour partager mes dessins et mes montages, avec une galerie, des défis, des critiques bienveillantes et des rôles Artiste et Créateur.' },
  { label: '💼 Business', prompt: 'Une boutique en ligne de créations avec des salons boutique, commandes, partenariats et avis clients, des rôles Client, Partenaire et Équipe.' },
  { label: '🌙 Chill', prompt: 'Un serveur détente pour mes amis avec des salons lounge, musique, films et bonne humeur, des rôles Habitué et Nocturne, et un vocal chill.' },
  { label: '🚀 Mini', prompt: 'Un petit serveur simple pour débuter avec un salon général, un salon règles et un vocal, des rôles Membre et Modérateur, sans structure compliquée.' },
  { label: '🏢 Pro', prompt: 'Un serveur professionnel complet pour mon entreprise avec des salons annonces, produits, support et partenariats, des rôles Direction, Commercial et Client, sans vocaux.' },
  { label: '🧙 RP', prompt: 'Un serveur roleplay médiéval avec des salons lore, personnages, quêtes et annonces, des rôles Maître du jeu, Joueur et Marchand, et des vocaux pour les scènes.' },
];

const BUILDER_OPTION_GROUPS = [
  {
    title: 'Structure du serveur',
    hint: 'Les fondations visibles par tous.',
    options: [
      ['roles', 'Rôles', 'Fondateur, admin, modérateur, support, invité, annonces…'],
      ['categories', 'Catégories', 'Accueil, quartier général, ressources, staff, support…'],
      ['textChannels', 'Salons texte', 'Discussions, aide, annonces, ressources et suivi.'],
      ['voiceChannels', 'Salons vocaux', 'Sessions, chill, musique, stream et détente.'],
      ['permissions', 'Permissions', 'Rôles et salons configurés automatiquement.'],
    ],
  },
  {
    title: 'Contenu & automatisations',
    hint: 'Tout ce qui fait vivre le serveur.',
    options: [
      ['commands', 'Commandes prêtes', 'Seulement les commandes utiles, sans surcharger le bot.'],
      ['flows', 'Flux automatiques', 'Bienvenue, vérification, tickets, anti-raid et service.'],
      ['automations', 'Automatisations', 'Niveaux, logs, anti-spam, anti-bots et réparation.'],
      ['panels', 'Panneaux interactifs', 'Créés puis envoyés automatiquement dans les bons salons.'],
    ],
  },
  {
    title: 'Identité du serveur',
    hint: 'Le nom et la personnalité de ton Discord.',
    options: [
      ['renameGuild', 'Renommer le serveur', 'Applique le nom et le style choisis au serveur Discord.'],
    ],
  },
];

const BUILDER_OPTION_KEYS = BUILDER_OPTION_GROUPS.flatMap((group) => group.options.map(([key]) => key));

const BUILDER_STYLE_CHOICES = [
  { value: 'classic', label: 'Classique', hint: 'Emoji + séparateur ・' },
  { value: 'minimal', label: 'Minimal', hint: 'Sans emoji, très propre' },
  { value: 'fun', label: 'Fun', hint: 'Emoji + touche ✦' },
  { value: 'pro', label: 'Pro', hint: 'Sobre, sans emoji' },
];
function normalizeBuilderStyles(input) {
  const source = input && typeof input === 'object' ? input : {};
  const allowed = new Set(['classic', 'minimal', 'fun', 'pro']);
  const pick = (value) => (allowed.has(String(value || '')) ? String(value) : 'classic');
  return {
    roles: pick(source.roles),
    categories: pick(source.categories),
    channels: pick(source.channels),
    serverName: pick(source.serverName),
  };
}

function defaultBuilderOptions() {
  return {
    roles: true,
    categories: true,
    textChannels: true,
    voiceChannels: true,
    permissions: true,
    commands: true,
    flows: true,
    automations: true,
    panels: true,
    renameGuild: true,
  };
}

function defaultBuilderStyles() {
  return { roles: 'classic', categories: 'classic', channels: 'classic', serverName: 'classic' };
}

function randomBuilderSeed() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {
    // Le navigateur peut bloquer crypto dans certains contextes.
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Le constructeur automatique ne conserve rien : ni prompt, ni aperçu, ni
// salon. Tout reste en mémoire le temps de la page, et les éventuelles traces
// des versions précédentes sont effacées à l'ouverture.
function loadBuilderStored(botId) {
  clearBuilderStored(botId);
  return {};
}

function saveBuilderStored() {
  /* aucun stockage pour le constructeur automatique */
}

function clearBuilderStored(botId) {
  try {
    localStorage.removeItem(`${BUILDER_STORAGE_PREFIX}${botId}`);
  } catch {
    // Rien à faire si le stockage local est indisponible.
  }
}

function builderDraft(botId) {
  let draft = BUILDER_DRAFTS.get(botId);
  if (!draft) {
    const stored = loadBuilderStored(botId);
    draft = {
      prompt: String(stored.prompt || ''),
      guildId: String(stored.guildId || ''),
      options: { ...defaultBuilderOptions(), ...(stored.options || {}) },
      styles: normalizeBuilderStyles(stored.styles || {}),
      styleSeed: String(stored.styleSeed || '') || randomBuilderSeed(),
      serverName: String(stored.serverName || ''),
      serverNameAuto: stored.serverNameAuto !== false,
      plan: null,
      previewing: false,
      previewError: '',
      previewSignature: '',
      result: null,
      syncError: null,
      content: null,
      contentError: null,
      commandSyncError: null,
      deleteStep: null,
      deleteName: '',
      deleteError: '',
      deleteResult: null,
      chat: [],
      chatBusy: false,
    };
    BUILDER_DRAFTS.set(botId, draft);
  }
  return draft;
}

/* ------------------------------------------------------------------ */
/* vue : tableau de bord                                               */
/* ------------------------------------------------------------------ */

function viewDashboard() {
  const { stats, ws, user } = state;
  const hour = new Date().getHours();
  const greeting = hour < 6 ? 'Bonne nuit' : hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';

  const activity = ws.activity
    .slice(0, 5)
    .map(
      (item) => `<div class="activity-item">
        <span class="a-ic">${icon(activityIcon(item.type))}</span>
        <div>${esc(item.message)}<time>${esc(timeAgo(item.at))}</time></div>
      </div>`,
    )
    .join('');

  const courseRows = ws.courses.length
    ? ws.courses
        .slice(0, 4)
        .map((course) => {
          const learners = ws.learners.filter((l) => l.courseId === course.id);
          const avg = learners.length ? Math.round(learners.reduce((sum, l) => sum + l.progress, 0) / learners.length) : 0;
          return `<a class="activity-item" href="#/courses/${course.id}" style="text-decoration:none">
            <span class="a-ic" style="background:rgba(34,211,238,.12);color:var(--cyan)">${icon('book')}</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;gap:10px">
                <span style="color:var(--text);font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(course.title)}</span>
                <span style="font-size:11px;color:var(--muted-2)">${avg}%</span>
              </div>
              <div class="progress" style="margin-top:7px;min-width:0"><i style="width:${avg}%"></i></div>
            </div>
          </a>`;
        })
        .join('')
    : '<div class="activity-item">Aucune formation pour le moment.</div>';

  return `<div class="page-head">
      <div>
        <h1>${greeting}, ${esc(preferredName(user.name))}</h1>
        <p class="sub">Voici l'activité de votre studio — ${ws.bots.length} bot(s), ${ws.courses.length} formation(s) et ${ws.learners.length} apprenant(s).</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-ghost" data-action="new-course">${icon('plus')} Nouvelle formation</button>
        <button class="btn btn-primary" data-action="new-bot">${icon('plus')} Nouveau bot</button>
      </div>
    </div>

    <div class="grid-stats">
      ${statCard('Bots actifs', `${stats.botsOnline}/${stats.bots}`, `${stats.commands} commandes configurées`, 'bot')}
      ${statCard('Commandes exécutées', fmt(stats.executions), `${fmt(stats.executions7d)} sur les 7 derniers jours`, 'zap')}
      ${statCard('Formations publiées', `${stats.published}/${stats.courses}`, `${stats.lessons} leçons au total`, 'book')}
      ${statCard('Apprenants', fmt(stats.learners), `${stats.avgProgress} % de progression moyenne`, 'users')}
    </div>

    <p class="stats-note">${icon('check')} Chiffres calculés en temps réel à partir de tes vrais bots, formations et apprenants. Aucun profil de démonstration n’est compté.</p>

    ${dailyRewardCard()}

    <div class="dash-grid">
      <div class="panel">
        <div class="panel-head">
          <h3>Activité des 14 derniers jours</h3>
          <div class="ph-actions">
            <div class="legend"><span><i></i>Commandes</span><span><i class="alt"></i>Apprenants actifs</span></div>
          </div>
        </div>
        <div class="panel-body">${areaChart(stats.series)}</div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>Répartition par bot</h3></div>
        <div class="panel-body">${perBotBars(stats.perBot)}</div>
      </div>
    </div>

    <div class="quick-grid">
      <button class="quick-action" data-action="new-bot"><span class="qa-ic">${icon('bot')}</span> Créer un bot</button>
      <button class="quick-action" data-action="new-course"><span class="qa-ic">${icon('book')}</span> Créer une formation</button>
      <button class="quick-action" data-action="new-learner"><span class="qa-ic">${icon('users')}</span> Inscrire un apprenant</button>
      <a class="quick-action" href="#/templates"><span class="qa-ic">${icon('template')}</span> Parcourir les modèles</a>
    </div>

    <div class="dash-grid equal">
      <div class="panel">
        <div class="panel-head"><h3>Activité récente</h3><a class="link-btn" href="#/stats" style="margin-left:auto">Tout voir</a></div>
        <div class="panel-body tight">${activity || '<div class="activity-item">Aucune activité.</div>'}</div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>Progression des formations</h3><a class="link-btn" href="#/courses" style="margin-left:auto">Toutes</a></div>
        <div class="panel-body tight">${courseRows}</div>
      </div>
    </div>`;
}

function dailyRewardCard() {
  const reward = state.billing?.dailyReward;
  if (!reward) return '';
  const credits = state.ws.credits || 0;
  const activeDay = Math.min(reward.claimedToday ? reward.streak : reward.nextStreak, 7);
  const schedule = reward.schedule || [];
  return `<div class="panel reward-panel">
    <div class="reward-main">
      <span class="rw-ic">${icon('spark')}</span>
      <div>
        <div class="reward-kicker">Récompense quotidienne</div>
        <h3>Solde : ${fmt(credits)} crédit${credits > 1 ? 's' : ''}</h3>
        <p>${
          reward.claimedToday
            ? `Déjà récupérée aujourd’hui · série de ${reward.streak} jour(s)`
            : `Récupérez ${reward.amount} crédits aujourd’hui · série de ${reward.nextStreak} jour(s)`
        }${reward.bonus ? ` · bonus plan ${reward.plan} +${reward.bonus}` : ''}</p>
      </div>
      <div class="reward-days">
        ${schedule
          .map(
            (entry) => `<span class="reward-day ${entry.day <= activeDay ? 'done' : ''} ${entry.day === activeDay ? 'today' : ''}">
              <small>J${entry.day}</small><b>${entry.amount}</b>
            </span>`,
          )
          .join('')}
      </div>
    </div>
    <div class="reward-actions">
      <button class="btn btn-primary" data-action="claim-reward" ${reward.claimedToday ? 'disabled' : ''}>
        ${reward.claimedToday ? 'Revenez demain' : `Réclamer +${reward.amount}`}
      </button>
      <a class="btn btn-ghost" href="#/billing">Boutique</a>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* vue : liste des bots                                                */
/* ------------------------------------------------------------------ */

function viewBots() {
  const query = state.search.toLowerCase();
  const bots = state.ws.bots.filter(
    (bot) => !query || `${bot.name} ${bot.description} ${bot.tags.join(' ')}`.toLowerCase().includes(query),
  );

  const cards = bots
    .map((bot) => {
      const activeAutomations = bot.automations.filter((a) => a.enabled).length;
      const runtime = bot.runtime || {};
      const online = runtime.status === 'online';
      const connecting = runtime.status === 'starting';
      const statusClass = online ? 'online' : connecting || runtime.status === 'error' ? 'draft' : bot.status === 'draft' ? 'draft' : 'offline';
      const statusLabel = online ? 'Connecté' : connecting ? 'Connexion…' : runtime.status === 'error' ? 'Erreur' : bot.status === 'draft' ? 'Brouillon' : 'Hors ligne';
      return `<article class="bot-card">
        <div class="bot-top">
          <span class="bot-avatar" style="background:linear-gradient(140deg,${esc(bot.color)},${esc(bot.color)}99)">${esc(initials(bot.name))}</span>
          <div class="bot-title">
            <h3>${esc(bot.name)}</h3>
            <span class="status"><i class="status-dot ${statusClass}"></i>${statusLabel}</span>
          </div>
          <button class="mini-btn" data-action="toggle-bot-status" data-id="${esc(bot.id)}" title="Changer le statut">
            ${icon(online ? 'clock' : 'play')}
          </button>
        </div>
        <p class="bot-desc">${esc(bot.description || 'Aucune description pour ce bot.')}</p>
        <div class="tag-row">${bot.tags.map((tag) => `<span class="tag">${esc(tag)}</span>`).join('')}</div>
        <div class="bot-meta">
          <span><b>${bot.commands.length}</b> commandes</span>
          <span><b>${activeAutomations}</b> automatisations</span>
          <span>préfixe <b>${esc(bot.prefix)}</b></span>
        </div>
        <div class="bot-actions">
          <a class="btn btn-ghost btn-sm" href="#/bots/${esc(bot.id)}">Ouvrir</a>
          <button class="mini-btn danger" data-action="delete-bot" data-id="${esc(bot.id)}" title="Supprimer" style="width:34px;height:34px">${icon('trash')}</button>
        </div>
      </article>`;
    })
    .join('');

  const trash = state.ws.deletedBots || [];
  const trashPanel = trash.length
    ? `<div class="panel" style="margin-top:18px">
        <div class="panel-head">
          <div><h3>Corbeille</h3><p class="sub">Un bot supprimé reste récupérable pendant 30 jours.</p></div>
        </div>
        <div class="panel-body" style="display:flex;flex-direction:column;gap:8px">
          ${trash
            .map(
              (bot) => `<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid var(--line);border-radius:10px">
                <span class="bot-avatar" style="width:32px;height:32px;font-size:11px;background:linear-gradient(140deg,${esc(bot.color || '#7c5cff')},${esc(bot.color || '#7c5cff')}99)">${esc(initials(bot.name))}</span>
                <div style="flex:1;min-width:0">
                  <b>${esc(bot.name)}</b>
                  <div style="font-size:12px;color:var(--muted)">Supprimé le ${esc(new Date(bot.deletedAt).toLocaleDateString('fr-FR'))}</div>
                </div>
                <button class="btn btn-ghost btn-sm" data-action="restore-bot" data-id="${esc(bot.id)}">Restaurer</button>
              </div>`,
            )
            .join('')}
        </div>
      </div>`
    : '';

  return `<div class="page-head">
      <div>
        <h1>Mes bots</h1>
        <p class="sub">Commandes, automatisations et réglages de vos bots Discord.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="new-bot">${icon('plus')} Nouveau bot</button>
      </div>
    </div>
    ${
      bots.length
        ? `<div class="bot-grid">${cards}</div>`
        : emptyState('Aucun bot pour l’instant', 'Créez votre premier bot ou partez d’un modèle prêt à l’emploi.', 'Créer un bot', 'new-bot')
    }
    ${trashPanel}`;
}

/* ------------------------------------------------------------------ */
/* vue : détail d'un bot                                               */
/* ------------------------------------------------------------------ */

const AUTOMATION_DESCRIPTIONS = {
  welcome: 'Envoie un message personnalisé à chaque nouveau membre.',
  autorole: 'Attribue automatiquement un ou plusieurs rôles à l’arrivée.',
  levels: 'Gagne de l’XP en discutant et débloque des rôles.',
  ticketPanel: 'Panneau de tickets avec bouton, plusieurs rôles autorisés et non autorisés, logs et limite par membre.',
  moderation: 'Filtre les messages et applique les sanctions.',
  antiSpam: 'Détecte et bloque les messages répétitifs.',
  autoMod: 'Filtre les contenus indésirables, avec rôles exemptés et blocage des MP au bot.',
  logs: 'Journalise les actions de modération.',
  reminders: 'Envoie des rappels de cours aux apprenants.',
  antiRaid: 'Détecte les vagues d’arrivées, sanctionne les comptes suspects et verrouille le serveur.',
  botGuard: 'Analyse les comptes suspects, les self-bots et les comportements automatisés, puis isole ou sanctionne.',
  repair: 'Restaure automatiquement les salons, rôles et messages du bot après une suppression massive.',
  autoResponder: 'Répond automatiquement quand un message contient un mot-clé choisi.',
  joinDm: 'Envoie un message privé de bienvenue à chaque nouveau membre.',
  tempVoice: 'Crée un salon vocal temporaire quand quelqu’un rejoint le salon d’attente, puis le supprime quand il se vide.',
  reactionRoles: 'Panneau de rôles : un clic sur un bouton ajoute ou retire le rôle.',
};

const AUTOMATION_TYPES = [
  { type: 'welcome', label: "Message d'accueil" },
  { type: 'autorole', label: 'Rôle automatique' },
  { type: 'levels', label: 'Niveaux et XP' },
  { type: 'ticketPanel', label: 'Panneau de tickets' },
  { type: 'moderation', label: 'Modération automatique' },
  { type: 'antiSpam', label: 'Anti-spam' },
  { type: 'autoMod', label: 'Auto-modération' },
  { type: 'antiRaid', label: 'Anti-raid' },
  { type: 'botGuard', label: 'Bouclier anti-bots' },
  { type: 'repair', label: 'Réparation salons / rôles' },
  { type: 'logs', label: 'Journaux de modération' },
  { type: 'reminders', label: 'Rappels programmés' },
  { type: 'autoResponder', label: 'Réponses automatiques' },
  { type: 'joinDm', label: 'Message privé de bienvenue' },
  { type: 'tempVoice', label: 'Salons vocaux temporaires' },
  { type: 'reactionRoles', label: 'Rôles par boutons' },
];

const AUTOMATION_FIELDS = {
  welcome: [
    { key: 'channel', label: 'Salon d’accueil', placeholder: '#bienvenue', list: 'channelSuggestions' },
    { key: 'category', label: 'Catégorie', placeholder: 'Accueil', list: 'categorySuggestions' },
    { key: 'message', label: 'Message de bienvenue', type: 'textarea', placeholder: 'Bienvenue {user} !' },
    {
      key: 'avatar',
      label: 'Photo de profil du membre',
      type: 'select',
      default: 'none',
      options: [
        ['none', 'Ne pas afficher'],
        ['thumb', 'Petite, à droite de la carte'],
        ['image', 'Grande, sous le message'],
      ],
      hint: 'Avec une photo, le message part dans une carte. Variables : {user}, {server}, {avatar}.',
    },
  ],
  autorole: [
    { key: 'roles', label: 'Rôles attribués', type: 'roles', placeholder: 'Membre', list: 'roleSuggestions' },
    { key: 'category', label: 'Catégorie', placeholder: 'Arrivées', list: 'categorySuggestions' },
  ],
  levels: [
    { key: 'channel', label: 'Salon des niveaux', placeholder: '#niveaux', list: 'channelSuggestions' },
    { key: 'xpPerMessage', label: 'XP par message', type: 'number', min: 1, max: 100, default: 5 },
    { key: 'announce', label: 'Annoncer les montées de niveau', type: 'boolean', default: true },
    {
      key: 'cooldownSeconds',
      label: 'Délai entre deux gains d’XP (secondes)',
      type: 'number',
      min: 0,
      max: 600,
      default: 60,
      hint: 'Évite de donner de l’XP à chaque message envoyé en rafale.',
    },
  ],
  ticketPanel: [
    { key: 'channel', label: 'Salon du panneau', placeholder: '#support', list: 'channelSuggestions' },
    { key: 'category', label: 'Catégorie des tickets', placeholder: 'Support', list: 'categorySuggestions' },
    {
      key: 'staffRoles',
      label: 'Rôles autorisés (staff)',
      type: 'roles',
      hint: 'Ces rôles voient tous les tickets, peuvent les réclamer et les fermer. Tu peux en cocher plusieurs.',
    },
    {
      key: 'deniedRoles',
      label: 'Rôles non autorisés',
      type: 'roles',
      hint: 'Ces rôles ne peuvent pas ouvrir ni gérer un ticket. Tu peux en cocher plusieurs.',
    },
    {
      key: 'logChannel',
      label: 'Salon des logs tickets',
      placeholder: '#logs',
      list: 'channelSuggestions',
      hint: 'Reçoit une ligne à chaque ouverture et fermeture de ticket.',
    },
    { key: 'panelTitle', label: 'Titre du panneau', placeholder: '🎫 Support' },
    { key: 'panelMessage', label: 'Message du panneau', type: 'textarea', placeholder: 'Clique sur le bouton pour ouvrir un ticket privé.' },
    { key: 'buttonLabel', label: 'Texte du bouton', placeholder: 'Ouvrir un ticket' },
    { key: 'reason', label: 'Raison du ticket', placeholder: 'Demande de support' },
    { key: 'welcomeMessage', label: 'Message dans le ticket', type: 'textarea', placeholder: 'Ton ticket est ouvert, le staff arrive.' },
    {
      key: 'namePrefix',
      label: 'Préfixe des salons',
      placeholder: 'ticket',
      hint: 'Les salons seront nommés par exemple ticket-lea.',
    },
    {
      key: 'maxOpen',
      label: 'Tickets ouverts max par membre',
      type: 'number',
      min: 1,
      max: 10,
      default: 1,
      hint: 'Au-delà, le membre reçoit le lien de son ticket déjà ouvert.',
    },
  ],
  moderation: [
    { key: 'channel', label: 'Salon de journalisation', placeholder: '#logs', list: 'channelSuggestions' },
    { key: 'category', label: 'Catégorie', placeholder: 'Modération', list: 'categorySuggestions' },
    { key: 'antiSpam', label: 'Bloquer automatiquement le spam', type: 'boolean' },
  ],
  antiSpam: [
    { key: 'channel', label: 'Salon surveillé', placeholder: '#général', list: 'channelSuggestions' },
    { key: 'threshold', label: 'Messages avant sanction', type: 'number', min: 2, max: 20 },
  ],
  autoMod: [
    { key: 'category', label: 'Catégorie', placeholder: 'Modération', list: 'categorySuggestions' },
    { key: 'blockLinks', label: 'Bloquer les liens', type: 'boolean' },
    { key: 'blockInvites', label: 'Bloquer les invitations Discord', type: 'boolean' },
    { key: 'blockNitro', label: 'Bloquer les faux cadeaux Nitro / Steam', type: 'boolean' },
    { key: 'blockBadWords', label: 'Filtrer les mots interdits', type: 'boolean' },
    { key: 'badWords', label: 'Mots interdits (séparés par des virgules)', placeholder: 'insulte, scam, arnaque' },
    { key: 'blockCaps', label: 'Limiter les majuscules', type: 'boolean' },
    { key: 'capsThreshold', label: 'Pourcentage de majuscules', type: 'number', min: 50, max: 100, default: 75 },
    { key: 'blockMentions', label: 'Limiter les mentions', type: 'boolean' },
    { key: 'maxMentions', label: 'Mentions maximum', type: 'number', min: 2, max: 50, default: 5 },
    { key: 'blockRepeat', label: 'Bloquer les messages répétés', type: 'boolean' },
    { key: 'repeatWindow', label: 'Fenêtre anti-répétition (secondes)', type: 'number', min: 5, max: 300, default: 15 },
    { key: 'blockZalgo', label: 'Bloquer le texte zalgo', type: 'boolean' },
    { key: 'blockEmojiSpam', label: 'Bloquer les rafales d’emojis', type: 'boolean' },
    {
      key: 'action',
      label: 'Sanction automatique',
      type: 'select',
      default: 'delete',
      options: [
        ['delete', 'Supprimer le message'],
        ['timeout', 'Supprimer + exclure 10 minutes'],
        ['kick', 'Supprimer + expulser'],
        ['ban', 'Supprimer + bannir'],
      ],
    },
    { key: 'timeoutMinutes', label: 'Durée d’exclusion (minutes)', type: 'number', min: 1, max: 10080, default: 10 },
    { key: 'warnMessage', label: 'Message d’avertissement', placeholder: 'Ce message ne respecte pas les règles.' },
    {
      key: 'exemptRoles',
      label: 'Rôles exemptés d’AutoMod',
      type: 'roles',
      hint: 'Ces rôles ne seront jamais filtrés ni sanctionnés par AutoMod (staff, modérateurs, VIP…).',
    },
    {
      key: 'blockDm',
      label: 'Bloquer les MP envoyés au bot',
      type: 'boolean',
      hint: 'Le bot ignore les MP et répond une fois avec le message ci-dessous. Les flux déclenchés par MP ne fonctionnent plus.',
    },
    { key: 'dmReply', label: 'Réponse aux MP bloqués', placeholder: 'Les MP sont désactivés. Utilise le serveur ou ouvre un ticket.' },
    { key: 'logChannel', label: 'Salon des alertes', placeholder: '#logs', list: 'channelSuggestions' },
  ],
  botGuard: [
    { key: 'minAccountAgeDays', label: 'Âge minimum du compte (jours)', type: 'number', min: 0, max: 365, default: 3 },
    { key: 'requireAvatar', label: 'Exiger une photo de profil', type: 'boolean' },
    { key: 'suspiciousNames', label: 'Détecter les pseudos suspects', type: 'boolean' },
    { key: 'blockBotAccounts', label: 'Bloquer les bots non autorisés', type: 'boolean' },
    { key: 'scoreThreshold', label: 'Seuil de risque (2 à 10)', type: 'number', min: 2, max: 10, default: 5 },
    {
      key: 'action',
      label: 'Action sur un compte suspect',
      type: 'select',
      default: 'timeout',
      options: [
        ['timeout', 'Exclure temporairement'],
        ['quarantine', 'Mettre en quarantaine'],
        ['kick', 'Expulser'],
        ['ban', 'Bannir'],
        ['alert', 'Alerter le staff seulement'],
      ],
    },
    { key: 'timeoutMinutes', label: 'Durée d’exclusion (minutes)', type: 'number', min: 1, max: 10080, default: 60 },
    { key: 'quarantineRole', label: 'Rôle de quarantaine', placeholder: 'Quarantaine', list: 'roleSuggestions' },
    { key: 'logChannel', label: 'Salon des alertes', placeholder: '#logs', list: 'channelSuggestions' },
    { key: 'scanMessages', label: 'Analyser aussi les messages', type: 'boolean', default: true },
  ],
  antiRaid: [
    { key: 'joinThreshold', label: 'Arrivées avant déclenchement', type: 'number', min: 2, max: 100, default: 10 },
    { key: 'joinWindow', label: 'Fenêtre de détection (secondes)', type: 'number', min: 5, max: 300, default: 10 },
    { key: 'minAccountAgeDays', label: 'Âge minimum du compte (jours, 0 = tous)', type: 'number', min: 0, max: 365, default: 7 },
    {
      key: 'action',
      label: 'Sanction',
      type: 'select',
      default: 'kick',
      options: [
        ['kick', 'Expulser'],
        ['ban', 'Bannir'],
        ['timeout', 'Exclure 10 minutes'],
      ],
    },
    { key: 'lockdown', label: 'Renforcer la vérification du serveur', type: 'boolean', default: true },
    { key: 'logChannel', label: 'Salon des alertes', placeholder: '#logs', list: 'channelSuggestions' },
  ],
  repair: [
    { key: 'channelDeleteThreshold', label: 'Salons supprimés avant réparation', type: 'number', min: 1, max: 50, default: 3 },
    { key: 'roleDeleteThreshold', label: 'Rôles supprimés avant réparation', type: 'number', min: 1, max: 50, default: 2 },
    { key: 'windowSeconds', label: 'Fenêtre de détection (secondes)', type: 'number', min: 10, max: 300, default: 60 },
    { key: 'restoreMessages', label: 'Restaurer les derniers messages du bot', type: 'boolean', default: true },
    { key: 'repairChannels', label: 'Restaurer les salons', type: 'boolean', default: true },
    { key: 'repairRoles', label: 'Restaurer les rôles', type: 'boolean', default: true },
    { key: 'logChannel', label: 'Salon des alertes', placeholder: '#logs', list: 'channelSuggestions' },
  ],
  logs: [{ key: 'channel', label: 'Salon des logs', placeholder: '#logs', list: 'channelSuggestions' }],
  reminders: [
    { key: 'channel', label: 'Salon des rappels', placeholder: '#annonces', list: 'channelSuggestions' },
    {
      key: 'cron',
      label: 'Fréquence',
      placeholder: 'lundi 09:00',
      hint: 'Écris par exemple « tous les jours 18:00 » ou « vendredi 17:00 ». Le rappel part à l’heure dite.',
    },
    {
      key: 'message',
      label: 'Message du rappel (optionnel)',
      type: 'textarea',
      placeholder: 'Rappel : pense à ton parcours de formation.',
      hint: 'Si tu laisses vide, seul le flux lié à l’automatisation se déclenche.',
    },
  ],
  autoResponder: [
    { key: 'channel', label: 'Salon surveillé (optionnel)', placeholder: 'Tous les salons', list: 'channelSuggestions' },
    {
      key: 'triggers',
      label: 'Réponses (un mot-clé par ligne)',
      type: 'textarea',
      placeholder: 'bonjour=Salut ! Comment puis-je aider ?\naide=Tape /aide pour voir les commandes.',
      hint: 'Format : mot-clé=réponse. Le mot-clé est cherché dans le message, sans tenir compte des majuscules.',
    },
    { key: 'cooldownSeconds', label: 'Délai minimum par membre (secondes)', type: 'number', min: 0, max: 3600, default: 30 },
  ],
  joinDm: [
    {
      key: 'message',
      label: 'Message privé envoyé à l’arrivée',
      type: 'textarea',
      placeholder: 'Bienvenue sur {server} ! Pense à lire les règles, et à bientôt dans les salons.',
      hint: 'Variables : {user}, {server}, {avatar}. Le bot doit pouvoir envoyer des MP (option « Autoriser les messages privés » activée sur le serveur).',
    },
    {
      key: 'avatar',
      label: 'Photo de profil du membre',
      type: 'select',
      default: 'none',
      options: [
        ['none', 'Ne pas afficher'],
        ['thumb', 'Petite, à droite de la carte'],
        ['image', 'Grande, sous le message'],
      ],
      hint: 'Le MP part dans une carte avec la photo du membre.',
    },
  ],
  tempVoice: [
    {
      key: 'hubChannel',
      label: 'Salon vocal d’attente',
      placeholder: '#crée-ton-vocal',
      list: 'channelSuggestions',
      hint: 'Rejoindre ce salon crée un vocal personnel et y déplace le membre.',
    },
    { key: 'nameTemplate', label: 'Nom du salon créé', placeholder: '🔊 {user}' },
    { key: 'userLimit', label: 'Limite de places (0 = illimitée)', type: 'number', min: 0, max: 99, default: 0 },
    { key: 'deleteWhenEmpty', label: 'Supprimer quand le salon se vide', type: 'boolean', default: true },
  ],
  reactionRoles: [
    { key: 'channel', label: 'Salon du panneau', placeholder: '#rôles', list: 'channelSuggestions' },
    { key: 'title', label: 'Titre du panneau', placeholder: '🎭 Choisis tes rôles' },
    { key: 'message', label: 'Message du panneau', type: 'textarea', placeholder: 'Clique sur un bouton pour recevoir le rôle.' },
    { key: 'roles', label: 'Rôles proposés (5 maximum)', type: 'roles', hint: 'Un bouton par rôle, dans cet ordre.' },
    {
      key: 'maxRoles',
      label: 'Rôles maximum par membre',
      type: 'number',
      min: 1,
      max: 5,
      default: 1,
      hint: 'Avec 1, choisir un rôle retire automatiquement les autres rôles du panneau.',
    },
  ],
};

const AUTOMATION_PRESETS = [
  {
    id: 'welcome-express',
    type: 'welcome',
    label: 'Accueil express',
    description: 'Message de bienvenue chaleureux, avec mention et présentation.',
    icon: 'userPlus',
    tone: 'violet',
    config: {
      channel: '#bienvenue',
      message: 'Bienvenue {user} sur **{server}** ! Passe lire les règles puis présente-toi dans #présentations. 🎉',
    },
  },
  {
    id: 'autorole-membre',
    type: 'autorole',
    label: 'Rôle de membre',
    description: 'Donne automatiquement un ou plusieurs rôles à chaque arrivée.',
    icon: 'shield',
    tone: 'green',
    config: { roles: ['Membre'] },
  },
  {
    id: 'automod-complet',
    type: 'autoMod',
    label: 'AutoMod complet',
    description: 'Liens, invitations, faux Nitro, majuscules, mentions, spam et mots interdits.',
    icon: 'shield',
    tone: 'pink',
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
      exemptRoles: ['Modérateur', 'Administrateur'],
      blockDm: false,
      dmReply: 'Les messages privés sont désactivés pour ce bot. Utilise le serveur ou ouvre un ticket.',
      logChannel: '#logs',
    },
  },
  {
    id: 'antispam-express',
    type: 'antiSpam',
    label: 'Anti-spam express',
    description: 'Exclut 1 minute les membres qui envoient trop de messages d’un coup.',
    icon: 'zap',
    tone: 'amber',
    config: { threshold: 5, channel: '#général' },
  },
  {
    id: 'anti-raid',
    type: 'antiRaid',
    label: 'Anti-raid renforcé',
    description: 'Détecte les vagues d’arrivées et verrouille la vérification du serveur.',
    icon: 'shield',
    tone: 'pink',
    config: {
      joinThreshold: 8,
      joinWindow: 10,
      minAccountAgeDays: 7,
      action: 'kick',
      lockdown: true,
      logChannel: '#logs',
    },
  },
  {
    id: 'bot-shield',
    type: 'botGuard',
    label: 'Bouclier anti-bots',
    description: 'Score les comptes suspects : âge, avatar, pseudo, self-bots et messages automatisés.',
    icon: 'bot',
    tone: 'cyan',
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
  {
    id: 'tickets-support',
    type: 'ticketPanel',
    label: 'Panneau de tickets',
    description: 'Un panneau avec bouton, catégorie, plusieurs rôles staff, rôles non autorisés, logs et limite de tickets par membre.',
    icon: 'ticket',
    tone: 'violet',
    config: {
      channel: '#support',
      category: 'Support',
      staffRoles: ['Support'],
      deniedRoles: [],
      logChannel: '#logs',
      panelTitle: '🎫 Support',
      panelMessage: 'Besoin d’aide ? Clique sur le bouton pour ouvrir un ticket privé avec le staff.',
      buttonLabel: 'Ouvrir un ticket',
      reason: 'Demande de support',
      welcomeMessage: 'Ton ticket est ouvert. Décris ton problème, un membre du staff arrive.',
      namePrefix: 'ticket',
      maxOpen: 1,
    },
  },
  {
    id: 'logs-moderation',
    type: 'logs',
    label: 'Journal de modération',
    description: 'Centralise les suppressions, sanctions et alertes dans #logs.',
    icon: 'terminal',
    tone: 'grey',
    config: { channel: '#logs' },
  },
  {
    id: 'niveaux-xp',
    type: 'levels',
    label: 'Niveaux & XP',
    description: 'Donne de l’XP en discutant et annonce les montées de niveau.',
    icon: 'award',
    tone: 'green',
    config: { channel: '#niveaux', xpPerMessage: 15 },
  },
  {
    id: 'repair-express',
    type: 'repair',
    label: 'Réparation automatique',
    description: 'Restaure les salons, rôles et messages du bot après une suppression massive.',
    icon: 'gear',
    tone: 'amber',
    config: {
      channelDeleteThreshold: 3,
      roleDeleteThreshold: 2,
      windowSeconds: 60,
      restoreMessages: true,
      repairChannels: true,
      repairRoles: true,
      logChannel: '#logs',
    },
  },
  {
    id: 'welcome-sobre',
    type: 'welcome',
    label: 'Accueil sobre',
    description: 'Un message court et propre, sans emoji, pour les serveurs pro.',
    icon: 'userPlus',
    tone: 'cyan',
    config: {
      channel: '#bienvenue',
      message: 'Bienvenue {user} sur {server}. Prends connaissance des règles, puis présente-toi.',
    },
  },
  {
    id: 'welcome-pro',
    type: 'welcome',
    label: 'Accueil VIP',
    description: 'Accueil détaillé avec étapes d’arrivée et catégorie dédiée.',
    icon: 'userPlus',
    tone: 'violet',
    config: {
      channel: '#arrivées',
      category: 'Accueil',
      message: 'Salut {user} ! 👋\n1️⃣ Lis #règles\n2️⃣ Présente-toi dans #présentations\n3️⃣ Choisis tes rôles dans #rôles\nÀ très vite sur **{server}** !',
    },
  },
  {
    id: 'autorole-vip',
    type: 'autorole',
    label: 'Rôles par défaut',
    description: 'Attribue Membre et Notifications dès l’arrivée.',
    icon: 'shield',
    tone: 'green',
    config: { roles: ['Membre', 'Notifications'], category: 'Arrivées' },
  },
  {
    id: 'autorole-boost',
    type: 'autorole',
    label: 'Rôle booster',
    description: 'Récompense les boosters avec un rôle dédié.',
    icon: 'award',
    tone: 'amber',
    config: { roles: ['Booster'] },
  },
  {
    id: 'niveaux-express',
    type: 'levels',
    label: 'Niveaux express',
    description: 'XP rapide (25 par message) et annonce dans #niveaux.',
    icon: 'zap',
    tone: 'violet',
    config: { channel: '#niveaux', xpPerMessage: 25 },
  },
  {
    id: 'niveaux-calme',
    type: 'levels',
    label: 'Niveaux tranquilles',
    description: 'XP lent (8 par message) pour les serveurs bavards.',
    icon: 'clock',
    tone: 'cyan',
    config: { channel: '#niveaux', xpPerMessage: 8 },
  },
  {
    id: 'tickets-simple',
    type: 'ticketPanel',
    label: 'Tickets simple',
    description: 'Un seul ticket par membre, panneau discret dans #support.',
    icon: 'ticket',
    tone: 'violet',
    config: {
      channel: '#support',
      category: 'Support',
      panelTitle: '🎫 Besoin d’aide ?',
      panelMessage: 'Clique sur le bouton ci-dessous pour ouvrir un ticket privé avec le staff.',
      buttonLabel: 'Ouvrir un ticket',
      maxOpen: 1,
    },
  },
  {
    id: 'tickets-avance',
    type: 'ticketPanel',
    label: 'Tickets avancé',
    description: 'Staff et rôles interdits définis, logs et jusqu’à 3 tickets ouverts.',
    icon: 'ticket',
    tone: 'pink',
    config: {
      channel: '#support',
      category: 'Support',
      staffRoles: ['Staff', 'Modérateur'],
      deniedRoles: ['Muted'],
      logChannel: '#logs-tickets',
      panelTitle: '🎫 Support',
      panelMessage: 'Choisis le bouton ci-dessous, un salon privé sera créé pour toi.',
      buttonLabel: 'Contacter le staff',
      namePrefix: 'ticket',
      maxOpen: 3,
    },
  },
  {
    id: 'moderation-express',
    type: 'moderation',
    label: 'Modération express',
    description: 'Journalisation des sanctions et blocage du spam.',
    icon: 'shield',
    tone: 'pink',
    config: { channel: '#logs', category: 'Modération', antiSpam: true },
  },
  {
    id: 'moderation-discrete',
    type: 'moderation',
    label: 'Modération discrète',
    description: 'Journalise tout, sans bloquer automatiquement.',
    icon: 'alert',
    tone: 'cyan',
    config: { channel: '#logs-modération', antiSpam: false },
  },
  {
    id: 'antispam-strict',
    type: 'antiSpam',
    label: 'Anti-spam strict',
    description: 'Sanction dès 3 messages trop rapides.',
    icon: 'zap',
    tone: 'pink',
    config: { threshold: 3, channel: '#général' },
  },
  {
    id: 'antispam-souple',
    type: 'antiSpam',
    label: 'Anti-spam souple',
    description: 'Tolérant (8 messages), pour les serveurs actifs.',
    icon: 'zap',
    tone: 'green',
    config: { threshold: 8, channel: '#général' },
  },
  {
    id: 'automod-liens',
    type: 'autoMod',
    label: 'Anti-liens & pubs',
    description: 'Bloque liens, invitations et faux Nitro, sans toucher aux majuscules.',
    icon: 'shield',
    tone: 'amber',
    config: {
      blockLinks: true,
      blockInvites: true,
      blockNitro: true,
      blockCaps: false,
      blockMentions: true,
      maxMentions: 8,
      action: 'delete',
      warnMessage: 'Les liens et publicités sont interdits ici.',
      exemptRoles: ['Modérateur', 'Administrateur'],
      logChannel: '#logs',
    },
  },
  {
    id: 'automod-zen',
    type: 'autoMod',
    label: 'AutoMod zen',
    description: 'Filtre uniquement le zalgo, les emojis en rafale et les répétitions.',
    icon: 'shield',
    tone: 'cyan',
    config: {
      blockZalgo: true,
      blockEmojiSpam: true,
      blockRepeat: true,
      repeatWindow: 20,
      action: 'delete',
      warnMessage: 'Merci de garder un message lisible.',
      logChannel: '#logs',
    },
  },
  {
    id: 'antiraid-express',
    type: 'antiRaid',
    label: 'Anti-raid express',
    description: 'Verrouille le serveur après 5 arrivées en 10 secondes.',
    icon: 'shield',
    tone: 'pink',
    config: {
      joinThreshold: 5,
      joinWindow: 10,
      minAccountAgeDays: 3,
      action: 'kick',
      lockdown: true,
      logChannel: '#logs',
    },
  },
  {
    id: 'antiraid-doux',
    type: 'antiRaid',
    label: 'Anti-raid doux',
    description: 'Alerte seulement, sans expulser les nouveaux membres.',
    icon: 'alert',
    tone: 'cyan',
    config: {
      joinThreshold: 15,
      joinWindow: 30,
      minAccountAgeDays: 0,
      action: 'timeout',
      lockdown: false,
      logChannel: '#logs',
    },
  },
  {
    id: 'bot-shield-strict',
    type: 'botGuard',
    label: 'Bouclier anti-bots strict',
    description: 'Quarantaine des comptes suspects sans photo et trop récents.',
    icon: 'shield',
    tone: 'pink',
    config: {
      minAccountAgeDays: 7,
      requireAvatar: true,
      suspiciousNames: true,
      blockBotAccounts: true,
      scoreThreshold: 4,
      action: 'quarantine',
      quarantineRole: 'Quarantaine',
      scanMessages: true,
      logChannel: '#logs',
    },
  },
  {
    id: 'bot-shield-veille',
    type: 'botGuard',
    label: 'Bouclier en veille',
    description: 'Surveille et alerte le staff, sans sanction automatique.',
    icon: 'alert',
    tone: 'green',
    config: {
      minAccountAgeDays: 2,
      requireAvatar: false,
      suspiciousNames: true,
      blockBotAccounts: true,
      scoreThreshold: 7,
      action: 'alert',
      logChannel: '#logs',
    },
  },
  {
    id: 'repair-complet',
    type: 'repair',
    label: 'Réparation complète',
    description: 'Restaure salons, rôles et messages après une attaque.',
    icon: 'shield',
    tone: 'violet',
    config: {
      channelDeleteThreshold: 2,
      roleDeleteThreshold: 1,
      windowSeconds: 30,
      restoreMessages: true,
      repairChannels: true,
      repairRoles: true,
      logChannel: '#logs',
    },
  },
  {
    id: 'repair-salons',
    type: 'repair',
    label: 'Réparation des salons',
    description: 'Recrée uniquement les salons supprimés, sans toucher aux rôles.',
    icon: 'shield',
    tone: 'cyan',
    config: {
      channelDeleteThreshold: 3,
      windowSeconds: 60,
      restoreMessages: false,
      repairChannels: true,
      repairRoles: false,
      logChannel: '#logs',
    },
  },
  {
    id: 'logs-staff',
    type: 'logs',
    label: 'Logs staff',
    description: 'Toutes les actions de modération dans #logs-staff.',
    icon: 'alert',
    tone: 'violet',
    config: { channel: '#logs-staff' },
  },
  {
    id: 'logs-audit',
    type: 'logs',
    label: 'Journal d’audit',
    description: 'Historique complet dans #audit pour les admins.',
    icon: 'alert',
    tone: 'grey',
    config: { channel: '#audit' },
  },
  {
    id: 'rappels-quotidien',
    type: 'reminders',
    label: 'Rappel quotidien',
    description: 'Un rappel chaque jour à 18:00 dans #annonces.',
    icon: 'clock',
    tone: 'amber',
    config: { channel: '#annonces', cron: 'tous les jours 18:00' },
  },
  {
    id: 'rappels-defi',
    type: 'reminders',
    label: 'Défi de la semaine',
    description: 'Un rappel chaque vendredi à 17:00 dans #défis.',
    icon: 'spark',
    tone: 'violet',
    config: { channel: '#défis', cron: 'vendredi 17:00' },
  },
  {
    id: 'rappels-live',
    type: 'reminders',
    label: 'Annonce de live',
    description: 'Rappel tous les samedis à 20:00 dans #live.',
    icon: 'zap',
    tone: 'pink',
    config: { channel: '#live', cron: 'samedi 20:00', message: 'Le live commence dans 10 minutes, rejoins-nous !' },
  },
  {
    id: 'reponses-bonjour',
    type: 'autoResponder',
    label: 'Réponses automatiques',
    description: 'Répond « bonjour » et « aide » sans que tu sois là.',
    icon: 'message',
    tone: 'cyan',
    config: {
      triggers: 'bonjour=Salut ! Comment puis-je aider ?\naide=Tape /aide pour voir les commandes du bot.',
      cooldownSeconds: 30,
    },
  },
  {
    id: 'mp-bienvenue',
    type: 'joinDm',
    label: 'MP de bienvenue',
    description: 'Envoie un message privé chaleureux à chaque arrivée.',
    icon: 'mail',
    tone: 'violet',
    config: {
      message: 'Bienvenue sur {server} ! Pense à lire les règles, puis présente-toi dans le salon prévu. À bientôt !',
    },
  },
  {
    id: 'vocal-temporaire',
    type: 'tempVoice',
    label: 'Vocaux temporaires',
    description: 'Un salon vocal personnel, créé puis supprimé automatiquement.',
    icon: 'video',
    tone: 'green',
    config: { hubChannel: '#crée-ton-vocal', nameTemplate: '🔊 {user}', userLimit: 0, deleteWhenEmpty: true },
  },
  {
    id: 'roles-boutons',
    type: 'reactionRoles',
    label: 'Rôles par boutons',
    description: 'Panneau de rôles à un clic, avec limite par membre.',
    icon: 'cursor',
    tone: 'amber',
    config: {
      channel: '#rôles',
      title: '🎭 Choisis tes rôles',
      message: 'Clique sur un bouton pour recevoir le rôle. Un second clic le retire.',
      roles: ['Membre'],
      maxRoles: 1,
    },
  },
];


const AUTOMATION_WITHOUT_CHANNEL = new Set(['joinDm', 'tempVoice']);

function automationFields(type) {
  const fields = (
    AUTOMATION_FIELDS[type] || [
      { key: 'channel', label: 'Salon', placeholder: '#général', list: 'channelSuggestions' },
      { key: 'category', label: 'Catégorie', placeholder: 'Général', list: 'categorySuggestions' },
    ]
  ).map((field) => ({ ...field }));
  if (AUTOMATION_WITHOUT_CHANNEL.has(type)) return fields;
  if (!fields.some((field) => field.key === 'channel')) {
    fields.unshift({
      key: 'channel',
      label: 'Salon concerné',
      placeholder: '#général',
      list: 'channelSuggestions',
      hint: 'Choisis le salon où l’automatisation agit, écrit ou journalise ses actions.',
    });
  }
  if (!fields.some((field) => field.key === 'category')) {
    fields.push({
      key: 'category',
      label: 'Catégorie (optionnel)',
      placeholder: 'Général',
      list: 'categorySuggestions',
      hint: 'Range les salons créés ou les messages dans la bonne catégorie.',
    });
  }
  return fields;
}

function roleList(value) {
  const entries = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(entries.map((entry) => String(entry || '').trim().replace(/^@/, '')).filter(Boolean))];
}

function automationFlowCount(bot, automation) {
  return (bot.flows || []).filter(
    (flow) =>
      flow.enabled !== false &&
      flow.trigger?.type === 'automation' &&
      (!flow.trigger.automationType || flow.trigger.automationType === automation.type),
  ).length;
}

function automationSummary(automation) {
  const config = automation.config || {};
  const pills = [];
  if (config.channel) pills.push(`<span class="pill cyan">${esc(config.channel)}</span>`);
  if (config.category) pills.push(`<span class="pill violet">${esc(config.category)}</span>`);
  const details = Object.entries(config)
    .filter(([key]) => !['channel', 'category'].includes(key))
    .map(([key, value]) => `${esc(key)}: ${esc(Array.isArray(value) ? value.join(' · ') : typeof value === 'boolean' ? (value ? 'oui' : 'non') : value)}`);
  return `<div class="auto-config">
    ${pills.join('')}
    ${details.length ? `<span class="auto-detail">${details.join(' · ')}</span>` : ''}
    ${!pills.length && !details.length ? '<span class="auto-detail">Aucun salon configuré pour l’instant.</span>' : ''}
  </div>`;
}

function automationPresetGrid(bot) {
  return `<details class="preset-section">
    <summary class="preset-head">
      <span>${icon('spark')} Automatisations prêtes à l’emploi <span class="pill violet">${AUTOMATION_PRESETS.length}</span></span>
      <small>Un clic active une base solide, à ajuster ensuite.</small>
    </summary>
    <div class="preset-grid">
      ${AUTOMATION_PRESETS.map(
        (preset) => `<button type="button" class="preset-card" data-action="add-automation-preset" data-id="${esc(bot.id)}" data-preset="${esc(preset.id)}">
          <span class="preset-ic tone-${esc(preset.tone || 'violet')}">${icon(preset.icon || 'zap')}</span>
          <span class="preset-main"><b>${esc(preset.label)}</b><small>${esc(preset.description)}</small></span>
          <span class="preset-add">${icon('plus')}</span>
        </button>`,
      ).join('')}
    </div>
  </details>`;
}

function automationFieldControl(field, value, discord = {}) {
  value = value ?? field.default;
  const discordChannels = discordChannelBuckets(discord);
  const channelOptions = discordChannels.live
    .filter((channel) => channel.type !== 'voice')
    .map((channel) => `#${channel.name}`);
  const categoryOptions = [...new Set([
    ...(Array.isArray(discord.categories) ? discord.categories : []),
    ...discordChannels.live.map((channel) => channel.category),
  ].map((category) => String(category || '').trim()).filter(Boolean))];
  const liveRoles = (discord.roles || []).filter((role) => DISCORD_SNOWFLAKE.test(String(role?.id || '')));
  const roleOptions = [...new Set(['everyone', ...liveRoles.map((role) => role.name)])];
  const common = `name="${esc(field.key)}" id="auto-${esc(field.key)}"`;
  if (field.type === 'select') {
    return `<div class="field"><label for="auto-${esc(field.key)}">${esc(field.label)}</label>
      <select class="select" ${common}>
        ${(field.options || []).map(([optionValue, label]) => `<option value="${esc(optionValue)}" ${optionValue === String(value ?? '') ? 'selected' : ''}>${esc(label)}</option>`).join('')}
      </select></div>`;
  }
  if (field.type === 'boolean') {
    return `<label class="check-row"><input type="checkbox" ${common} ${value ? 'checked' : ''}> <span>${esc(field.label)}</span></label>${field.hint ? `<div class="hint">${esc(field.hint)}</div>` : ''}`;
  }
  if (field.type === 'textarea') {
    return `<div class="field"><label for="auto-${esc(field.key)}">${esc(field.label)}</label>
      <textarea class="textarea" ${common} placeholder="${esc(field.placeholder || '')}">${esc(value ?? field.default ?? '')}</textarea>${field.hint ? `<div class="hint">${esc(field.hint)}</div>` : ''}</div>`;
  }
  if (field.type === 'roles') {
    const selected = roleList(value);
    const options = [...new Set([...roleOptions, ...selected].map((role) => String(role || '').trim()).filter(Boolean))];
    return `<div class="field"><label>${esc(field.label)}</label>
      <div class="role-picker" data-role-picker="${esc(field.key)}">
        <div class="role-picker-list">
          ${options.map((role) => `<label class="check-row"><input type="checkbox" name="${esc(field.key)}" value="${esc(role)}" ${selected.includes(role) ? 'checked' : ''}> <span>${esc(role)}</span></label>`).join('')}
        </div>
        <div class="form-row">
          <input class="input" data-role-custom list="${esc(field.list || '')}" placeholder="Nom, ID ou @mention du rôle…">
          <button type="button" class="btn btn-ghost btn-sm" data-role-add>${icon('plus')} Ajouter</button>
        </div>
      </div>
      <div class="hint">${esc(field.hint || 'Coche plusieurs rôles ou ajoute-en un nouveau. Le bot les attribuera tous à l’arrivée.')}</div>
    </div>`;
  }
  if (field.list) {
    const options = field.list === 'channelSuggestions'
      ? channelOptions
      : field.list === 'roleSuggestions'
        ? roleOptions
        : categoryOptions;
    const empty = field.list !== 'roleSuggestions' && !options.length
      ? '<div class="hint">Aucun élément Discord synchronisé. Lance « Synchroniser » dans l’onglet Serveur du bot.</div>'
      : '';
    return `<div class="field"><label for="auto-${esc(field.key)}">${esc(field.label)}</label>
      <div class="form-row">
        <select class="select" data-fill-target="auto-${esc(field.key)}">
          <option value="">Choisir…</option>
          ${options.map((option) => `<option value="${esc(option)}" ${value === option ? 'selected' : ''}>${esc(option)}</option>`).join('')}
        </select>
        <input class="input" ${common} list="${field.list}" placeholder="${esc(field.placeholder || '')}" value="${esc(value ?? '')}">
      </div>
      ${empty}${field.hint ? `<div class="hint">${esc(field.hint)}</div>` : ''}
    </div>`;
  }
  return `<div class="field"><label for="auto-${esc(field.key)}">${esc(field.label)}</label>
    <input class="input" ${common} type="${field.type || 'text'}" ${field.min !== undefined ? `min="${field.min}"` : ''} ${field.max !== undefined ? `max="${field.max}"` : ''} placeholder="${esc(field.placeholder || '')}" value="${esc(value ?? field.default ?? '')}">${field.hint ? `<div class="hint">${esc(field.hint)}</div>` : ''}</div>`;
}

function bindAutomationPickers(form) {
  form.querySelectorAll('[data-fill-target]').forEach((select) => {
    select.addEventListener('change', () => {
      const input = form.querySelector(`#${select.dataset.fillTarget}`);
      if (input && select.value) {
        input.value = select.value;
        input.focus();
      }
    });
  });
  form.querySelectorAll('[data-role-picker]').forEach((picker) => {
    const input = picker.querySelector('[data-role-custom]');
    const list = picker.querySelector('.role-picker-list');
    const name = picker.dataset.rolePicker;
    const add = () => {
      const role = String(input?.value || '').trim().replace(/^@/, '');
      if (!role || !list) return;
      const existing = [...list.querySelectorAll('input[type="checkbox"]')].find(
        (checkbox) => checkbox.value.toLowerCase() === role.toLowerCase(),
      );
      if (existing) {
        existing.checked = true;
      } else {
        const label = document.createElement('label');
        label.className = 'check-row';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = name;
        checkbox.value = role;
        checkbox.checked = true;
        const text = document.createElement('span');
        text.textContent = role;
        label.append(checkbox, text);
        list.append(label);
      }
      input.value = '';
      input.focus();
    };
    picker.querySelector('[data-role-add]')?.addEventListener('click', add);
    input?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      add();
    });
  });
}

function automationIcon(type) {
  if (/anti|mod|logs/.test(type)) return 'shield';
  if (/ticket/.test(type)) return 'ticket';
  if (/level/.test(type)) return 'spark';
  if (/remind/.test(type)) return 'clock';
  if (type === 'joinDm') return 'mail';
  if (type === 'tempVoice') return 'video';
  if (type === 'reactionRoles') return 'cursor';
  if (type === 'autoResponder') return 'message';
  return 'zap';
}


function flowTriggerLabel(trigger = {}) {
  if (trigger.type === 'slash') return `/${trigger.command || 'commande'}`;
  if (trigger.type === 'keyword') return `mot-clé « ${trigger.keyword || '…'} »`;
  const labels = {
    join: 'arrivée d’un membre',
    leave: 'départ d’un membre',
    booster: 'boost du serveur',
    schedule: 'planification',
    reaction: 'réaction',
    button: 'bouton',
    dm: 'message privé',
    botJoin: 'arrivée d’un bot',
    automation: 'automatisation',
  };
  return labels[trigger.type] || 'déclencheur';
}

function builderOptionLabel(key) {
  for (const group of BUILDER_OPTION_GROUPS) {
    const found = group.options.find(([optionKey]) => optionKey === key);
    if (found) return found[1];
  }
  return key;
}

function builderEnabledCount(options) {
  return BUILDER_OPTION_KEYS.filter((key) => options[key] !== false).length;
}

function builderStyleLabel(styles, key) {
  if (styles && typeof styles === 'object') {
    const label = styles.labels?.[key];
    if (label) return label;
    const value = styles[key];
    return BUILDER_STYLE_CHOICES.find((choice) => choice.value === value)?.label || 'Classique';
  }
  return BUILDER_STYLE_CHOICES.find((choice) => choice.value === styles)?.label || 'Classique';
}

function builderOptionsSummary(options) {
  const enabled = BUILDER_OPTION_KEYS.filter((key) => options[key] !== false);
  const shown = enabled.slice(0, 6);
  return `${shown.map((key) => `<span>${esc(builderOptionLabel(key))}</span>`).join('')}${
    enabled.length > shown.length ? `<span class="more">+${enabled.length - shown.length}</span>` : ''
  }`;
}

function builderOptionsModalBody(options) {
  return `<p class="hint builder-modal-hint">Coche tout ce que KyllBot doit préparer. Tu peux tout modifier ensuite sur Discord.</p>
    ${BUILDER_OPTION_GROUPS.map(
      (group) => `<section class="builder-option-group">
        <div class="builder-option-group-head"><b>${esc(group.title)}</b><small>${esc(group.hint)}</small></div>
        <div class="builder-option-grid">
          ${group.options
            .map(
              ([key, label, hint]) => `<label class="builder-option-card">
                <input type="checkbox" name="${esc(key)}" ${options[key] !== false ? 'checked' : ''}>
                <span><b>${esc(label)}</b><small>${esc(hint)}</small></span>
              </label>`,
            )
            .join('')}
        </div>
      </section>`,
    ).join('')}`;
}

function builderAiText(value) {
  return esc(value || '')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br>');
}

function builderActionLines(draft) {
  const result = draft.result;
  if (!result) return [];
  const content = draft.content;
  const lines = [];
  if (result.guildRenamed) lines.push(`Serveur renommé en « ${result.guildRenamed.to} »`);
  lines.push(`${result.roles.created} rôle(s) créé(s) · ${result.roles.reused} réutilisé(s)`);
  lines.push(`${result.categories.created} catégorie(s) créée(s) · ${result.categories.reused} réutilisée(s)`);
  lines.push(`${result.channels.created} salon(s) créé(s) · ${result.channels.reused} réutilisé(s)`);
  if (content) {
    lines.push(`${content.commands.created} commande(s) ajoutée(s) au bot`);
    lines.push(`${content.flows.created} flux · ${content.automations.created} automatisation(s)`);
    if (content.panels?.created) lines.push(`${content.panels.created} panneau(x) prêt(s), ${content.panels.sent || 0} envoyé(s) dans Discord`);
  }
  for (const problem of (result.errors || []).slice(0, 3)) {
    lines.push(`⚠️ ${problem.name} : ${problem.message}`);
  }
  return lines;
}

function builderChatHistory(draft) {
  return (draft.chat || [])
    .filter((message) => message && message.text)
    .slice(-12)
    .map((message) => ({ role: message.role === 'ai' ? 'ai' : 'user', text: message.text }));
}

function builderChatSignature(draft) {
  return (draft.chat || [])
    .filter((message) => message.role === 'user')
    .map((message) => message.text)
    .join('|');
}

function builderPlanSummary(plan) {
  if (!plan) return null;
  return {
    theme: plan.theme?.label || '',
    themeKey: plan.theme?.key || '',
    explicitRoles: plan.intent?.explicitRoles || [],
    roles: (plan.roles || []).map((role) => role.name),
    channels: (plan.categories || []).flatMap((category) => (category.channels || []).map((channel) => channel.name)),
    stats: plan.stats || {},
  };
}

const BUILDER_CHAT_SUGGESTIONS = [
  ['Plus de salons', 'Ajoute plus de salons'],
  ['Moins de vocaux', 'Enlève des salons vocaux'],
  ['Plus de rôles', 'Ajoute plus de rôles'],
  ['Plus de commandes', 'Ajoute plus de commandes'],
];

function builderChatBubble(message) {
  const isUser = message.role === 'user';
  return `<div class="builder-chat-row ${isUser ? 'me' : 'ai'}">
    ${isUser ? '' : '<span class="builder-chat-mini">🤖</span>'}
    <div class="builder-chat-bubble">${builderAiText(message.text)}</div>
  </div>`;
}

function builderChatHtml(bot, plan, draft) {
  const messages = Array.isArray(draft.chat) ? draft.chat : [];
  const questions = Array.isArray(plan.questions) ? plan.questions : [];
  const suggestions = [
    ...questions.map((question) => [question.label, question.add]),
    ...BUILDER_CHAT_SUGGESTIONS,
  ]
    .filter(([label], index, list) => list.findIndex(([other]) => other === label) === index)
    .slice(0, 6);
  const announcement = plan.announcement
    ? `<div class="builder-chat-card">
        <small>📣 Message qui sera envoyé à tout le serveur</small>
        <div class="builder-ai-bubble">${builderAiText(plan.announcement)}</div>
      </div>`
    : '';
  const stats = plan.stats || {};
  return `<div class="builder-chat">
    <div class="builder-chat-head">
      <span class="builder-chat-avatar">🤖</span>
      <div>
        <b>${esc(plan.botName || 'KyllBot')} · on construit ton serveur ensemble</b>
        <small>Parle normalement : l’assistant change les rôles, les salons et les commandes, puis te répond.</small>
      </div>
      <span class="pill green">IA</span>
    </div>
    <div class="builder-chat-counters" aria-label="Compteurs du serveur">
      <span><b>${stats.roles || 0}</b> rôles</span>
      <span><b>${stats.categories || 0}</b> catégories</span>
      <span><b>${stats.channels || 0}</b> salons</span>
      <span><b>${stats.textChannels || 0}</b> texte</span>
      <span><b>${stats.voiceChannels || 0}</b> vocaux</span>
      <span><b>${stats.commands || 0}</b> commandes</span>
    </div>
    <div class="builder-chat-thread" data-builder-chat-thread>
      ${announcement}
      ${messages.map(builderChatBubble).join('')}
      ${
        draft.chatBusy
          ? `<div class="builder-chat-row ai"><span class="builder-chat-mini">🤖</span><div class="builder-chat-bubble typing"><i></i><i></i><i></i></div></div>`
          : ''
      }
    </div>
    <div class="builder-chat-chips">
      <small class="builder-chat-chips-label">Demandes rapides</small>
      ${suggestions
        .map(
          ([label, text]) => `<button type="button" class="builder-chat-chip" data-action="builder-chat-chip" data-id="${esc(bot.id)}" data-text="${esc(text)}">${esc(label)}</button>`,
        )
        .join('')}
    </div>
    <form class="builder-chat-form" data-form="builder-chat" data-bot="${esc(bot.id)}">
      <textarea class="textarea builder-chat-input" name="message" data-builder-chat-input rows="3" maxlength="400" placeholder="Ex : ajoute des vocaux, moins de salons, thème anime… (Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne)"></textarea>
      <button type="submit" class="btn btn-primary">Envoyer</button>
    </form>
  </div>`;
}

function builderResultHtml(result, syncError, content, contentError, commandSyncError) {
  if (!result && !syncError && !content && !contentError && !commandSyncError) return '';
  const problems = [...(result?.errors || [])];
  for (const failure of content?.panels?.failed || []) {
    problems.push({ type: 'panel', name: failure.name, message: failure.message });
  }
  if (syncError) problems.push({ type: 'sync', name: 'Synchronisation', message: syncError });
  if (contentError) problems.push({ type: 'content', name: 'Contenu du bot', message: contentError });
  if (commandSyncError) problems.push({ type: 'commands', name: 'Commandes Discord', message: commandSyncError });
  const warning = Boolean(result?.stopped || problems.length);
  const skippedContent = content
    ? (content.commands?.skipped || 0) + (content.flows?.skipped || 0) + (content.panels?.skipped || 0)
    : 0;
  const sentPanels = content?.panels?.sent || 0;
  const contentSummary = content
    ? `${content.commands.created} commande(s), ${content.flows.created} flux, ${content.automations.created} automatisation(s) et ${content.panels?.created || 0} panneau(x) ajoutés au bot${sentPanels ? `, dont ${sentPanels} envoyé(s) automatiquement dans Discord` : ''}.${skippedContent ? ` ${skippedContent} doublon(s) ignoré(s).` : ''}`
    : '';
  const summary = result
    ? `${result.roles.created} rôle(s) créé(s), ${result.categories.created} catégorie(s) et ${result.channels.created} salon(s). ${result.roles.reused + result.categories.reused + result.channels.reused} élément(s) existaient déjà. ${contentSummary}`
    : 'La construction est terminée, mais la synchronisation des données Discord a échoué.';
  const renameSummary = result?.guildRenamed
    ? `Serveur renommé de « ${result.guildRenamed.from} » vers « ${result.guildRenamed.to} ».`
    : '';
  return `<div class="builder-result ${warning ? 'warn' : 'ok'}">
    <span class="builder-result-ic">${icon(warning ? 'alert' : 'check')}</span>
    <div>
      <b>${warning ? 'Construit avec quelques avertissements' : 'Serveur construit avec succès'}</b>
      <p>${esc(summary)}</p>
      ${renameSummary ? `<p class="builder-result-ok">✓ ${esc(renameSummary)}</p>` : ''}
      ${result?.stopped ? `<p class="builder-result-error">${esc(result.stopped)}</p>` : ''}
      ${problems.slice(0, 6).map((problem) => `<p class="builder-result-error">${esc(problem.name)} : ${esc(problem.message)}</p>`).join('')}
    </div>
  </div>`;
}

function builderDeleteHtml(bot, draft, server) {
  if (!server || !bot.hasToken) return '';
  if (draft.deleteStep === 'confirm') {
    return `<div class="builder-delete-panel">
      <div class="builder-delete-ic">${icon('alert')}</div>
      <div>
        <b>Supprimer la construction de « ${esc(server.name)} » ?</b>
        <p>Les flux, automatisations et commandes générés sont retirés en premier, puis les salons, catégories et rôles. Le serveur, les membres et les messages restent intacts.</p>
        <div class="builder-delete-actions">
          <button class="btn btn-ghost btn-sm" data-action="builder-delete-cancel" data-id="${esc(bot.id)}">← Retour</button>
          <button class="btn btn-danger btn-sm" data-action="builder-delete-continue" data-id="${esc(bot.id)}">Continuer</button>
        </div>
      </div>
    </div>`;
  }
  if (draft.deleteStep === 'name') {
    return `<div class="builder-delete-panel danger">
      <div class="builder-delete-ic">${icon('alert')}</div>
      <div>
        <b>Dernière confirmation</b>
        <p>Tape exactement le nom du serveur <b>${esc(server.name)}</b> pour supprimer les éléments générés.</p>
        <input class="input" data-builder-delete-name data-server-name="${esc(server.name)}" value="${esc(draft.deleteName || '')}" placeholder="${esc(server.name)}" autocomplete="off" spellcheck="false">
        ${draft.deleteError ? `<p class="builder-delete-error">${esc(draft.deleteError)}</p>` : ''}
        <div class="builder-delete-actions">
          <button class="btn btn-ghost btn-sm" data-action="builder-delete-cancel" data-id="${esc(bot.id)}">← Retour</button>
          <button class="btn btn-danger btn-sm" data-action="builder-delete-now" data-id="${esc(bot.id)}" ${draft.deleteName && draft.deleteName.trim().toLowerCase() === server.name.trim().toLowerCase() ? '' : 'disabled'}>Supprimer définitivement</button>
        </div>
      </div>
    </div>`;
  }
  const deletion = draft.deleteResult;
  const result = deletion?.result;
  const content = deletion?.content;
  const summary = result
    ? `${result.channels.deleted} salon(s), ${result.categories.deleted} catégorie(s), ${result.roles.deleted} rôle(s), ${content?.commands?.deleted || 0} commande(s), ${content?.flows?.deleted || 0} flux, ${content?.automations?.deleted || 0} automatisation(s) et ${content?.panels?.deleted || 0} panneau(x) supprimés.`
    : '';
  return `<div class="builder-delete-zone">
    <div>
      <b>Supprimer tout</b>
      <small>Retire uniquement les éléments générés par le constructeur. Le serveur et les membres restent en place.</small>
      ${summary ? `<p class="builder-delete-ok">✓ ${esc(summary)}</p>` : ''}
      ${result?.errors?.length ? `<p class="builder-delete-error">${esc(result.errors[0].name)} : ${esc(result.errors[0].message)}</p>` : ''}
    </div>
    <button class="btn btn-danger btn-sm" data-action="builder-delete-start" data-id="${esc(bot.id)}">${icon('trash')} Supprimer tout</button>
  </div>`;
}

function builderQualityHtml(quality) {
  if (!quality) return '';
  const tone = quality.score >= 85 ? 'great' : quality.score >= 65 ? 'good' : 'warn';
  const iconFor = (status) => (status === 'ok' ? '✓' : status === 'off' ? '–' : '!');
  return `<div class="builder-quality ${tone}">
    <div class="builder-quality-score"><b>${quality.score}</b><small>/100</small><em>${esc(quality.label)}</em></div>
    <div class="builder-quality-main">
      <div class="builder-quality-head"><b>Qualité du plan</b><small>${esc(quality.summary || '')}</small></div>
      <div class="builder-quality-checks">
        ${(quality.checks || [])
          .map(
            (check) => `<span class="builder-check ${esc(check.status)}" title="${esc(check.detail)}"><i>${iconFor(check.status)}</i>${esc(check.label)}</span>`,
          )
          .join('')}
      </div>
      ${
        (quality.suggestions || []).length
          ? `<div class="builder-quality-tips"><b>À peaufiner</b>${quality.suggestions.map((tip) => `<span>${esc(tip)}</span>`).join('')}</div>`
          : '<p class="builder-quality-ok">Tout est prêt : la structure couvre l’accueil, la modération, le support et l’animation.</p>'
      }
    </div>
  </div>`;
}

function builderIntentHtml(intent) {
  if (!intent) return '';
  const chips = [`<span class="pill violet">${esc(intent.scaleLabel || 'Équilibré')}</span>`];
  if (intent.game) chips.push(`<span class="pill gray">${esc(intent.game)}</span>`);
  for (const channel of intent.explicitChannels || []) chips.push(`<span class="pill gray">#${esc(channel)}</span>`);
  for (const role of intent.explicitRoles || []) chips.push(`<span class="pill gray">@${esc(role)}</span>`);
  for (const exclusion of intent.exclusions || []) chips.push(`<span class="pill amber">Sans ${esc(String(exclusion.label || '').toLowerCase())}</span>`);
  return `<div class="builder-intent"><span class="builder-intent-label">Analyse automatique</span>${chips.join('')}</div>`;
}

function builderPlanHtml(bot, plan, result, canBuild, syncError, content, contentError, commandSyncError, draft, server) {
  const accessLabel = { readonly: 'lecture seule', staff: 'staff' };
  const options = { ...defaultBuilderOptions(), ...(draft.options || {}) };
  const styles = plan.styles && typeof plan.styles === 'object' ? plan.styles : normalizeBuilderStyles(draft.styles || {});
  return `<div class="builder-plan" style="--builder-accent:${esc(plan.theme.accent)}">
    <div class="builder-plan-head">
      <span class="builder-plan-icon">${esc(plan.theme.emoji)}</span>
      <div>
        <b>${esc(plan.theme.label)}</b>
        <p>${esc(plan.theme.tagline)}</p>
      </div>
      <span class="builder-live-badge"><i></i> Aperçu en direct</span>
    </div>

    <div class="builder-identity">
      <div class="builder-identity-name">
        <span>Nom du serveur</span>
        <b>${esc(plan.guildName || server?.name || 'Mon serveur')}</b>
        <em class="${options.renameGuild ? 'on' : ''}">${options.renameGuild ? 'Sera renommé à la construction' : 'Nom actuel conservé'}</em>
      </div>
      <div class="builder-style-chips">
        <span>Catégories <b>${esc(builderStyleLabel(styles, 'categories'))}</b></span>
        <span>Salons <b>${esc(builderStyleLabel(styles, 'channels'))}</b></span>
        <span>Rôles <b>${esc(builderStyleLabel(styles, 'roles'))}</b></span>
      </div>
    </div>

    ${builderChatHtml(bot, plan, draft)}

    ${builderIntentHtml(plan.intent)}
    ${
      plan.existing && (plan.existing.channels || plan.existing.roles)
        ? `<p class="builder-existing-note">${icon('check')} Serveur analysé avant construction${plan.existing.syncedAt ? ` (synchro du ${esc(String(plan.existing.syncedAt).slice(0, 10))})` : ''} : <b>${plan.existing.channels || 0}</b> salon(s) et <b>${plan.existing.roles || 0}</b> rôle(s) déjà présents. ${plan.stats.reusedChannels || 0} salon(s) et ${plan.stats.reusedRoles || 0} rôle(s) seront réutilisés, pas dupliqués.</p>`
        : ''
    }
    <p class="hint builder-preview-note">L’aperçu suit automatiquement tes options : décoche un élément pour le retirer du plan.</p>

    <div class="builder-stats">
      <span class="builder-stat"><b>${plan.stats.roles}</b><small>rôles</small></span>
      <span class="builder-stat"><b>${plan.stats.categories}</b><small>catégories</small></span>
      <span class="builder-stat"><b>${plan.stats.channels}</b><small>salons</small></span>
      <span class="builder-stat"><b>${plan.stats.commands}</b><small>commandes</small></span>
      <span class="builder-stat"><b>${plan.stats.flows}</b><small>flux</small></span>
      <span class="builder-stat"><b>${plan.stats.automations}</b><small>automatisations</small></span>
      <span class="builder-stat"><b>${plan.stats.panels || 0}</b><small>panneaux</small></span>
      <span class="builder-stat"><b>${plan.stats.live || 0}</b><small>systèmes live</small></span>
    </div>

    ${builderQualityHtml(plan.quality)}

    <div class="builder-section-head"><b>Rôles</b><small>${plan.roles.length} rôle(s)</small></div>
    <div class="builder-roles">
      ${
        plan.roles.length
          ? plan.roles
              .map(
                (role) => `<span class="builder-role" style="--role-color:${esc(role.color)}"><i></i>${esc(role.name)}${role.reused ? '<em class="builder-reuse" title="Déjà sur le serveur : sera réutilisé">♻</em>' : ''}</span>`,
              )
              .join('')
          : '<span class="builder-channel muted">Rôles désactivés dans les options.</span>'
      }
    </div>

    <div class="builder-section-head"><b>Structure du serveur</b><small>${plan.stats.textChannels} salons texte · ${plan.stats.voiceChannels} vocaux</small></div>
    <div class="builder-categories">
      ${
        plan.categories.length
          ? plan.categories
              .map(
                (category) => `<div class="builder-cat">
            <div class="builder-cat-head"><span>${esc(category.name)}</span><small>${category.channels.length}</small></div>
            <div class="builder-channel-list">
              ${
                category.channels.length
                  ? category.channels
                      .map(
                        (channel) => `<div class="builder-channel ${channel.type === 'voice' ? 'voice' : ''}" title="${esc(channel.topic || channel.name)}">
                          <span class="builder-channel-ic">${channel.type === 'voice' ? (/\p{Extended_Pictographic}/u.test(channel.name) ? '' : '🔊') : '#'}</span>
                          <span>${esc(channel.name)}</span>
                          ${channel.reused ? '<em class="builder-reuse" title="Déjà sur le serveur : sera réutilisé">♻</em>' : ''}
                          ${channel.access ? `<em>${esc(accessLabel[channel.access] || channel.access)}</em>` : ''}
                        </div>`,
                      )
                      .join('')
                  : '<div class="builder-channel muted">Catégorie vide pour l’instant</div>'
              }
            </div>
          </div>`,
              )
              .join('')
          : '<div class="builder-channel muted">Catégories désactivées dans les options.</div>'
      }
    </div>

    <div class="builder-section-head"><b>Systèmes en direct</b><small>${(plan.live || []).length} module(s)</small></div>
    <div class="builder-live-grid">
      ${(plan.live || [])
        .map(
          (system) => `<div class="builder-live-card">
            <span>${esc(system.emoji)}</span>
            <div><b>${esc(system.label)}</b><small>${esc(system.detail)}</small></div>
            <i title="Actif"></i>
          </div>`,
        )
        .join('')}
    </div>

    <div class="builder-section-head"><b>Commandes prêtes</b><small>${(plan.commands || []).length} commande(s)</small></div>
    <div class="builder-command-list">
      ${
        (plan.commands || []).length
          ? (plan.commands || [])
              .map(
                (command) => `<div class="builder-command"><code>/${esc(command.name)}</code><span>${esc(command.description)}</span></div>`,
              )
              .join('')
          : '<div class="builder-channel muted">Commandes désactivées dans les options.</div>'
      }
    </div>

    <div class="builder-section-head"><b>Flux automatiques</b><small>${(plan.flows || []).length} flux</small></div>
    <div class="builder-flow-list">
      ${
        (plan.flows || []).length
          ? (plan.flows || [])
              .map(
                (flow) => `<div class="builder-flow"><b>${esc(flow.name)}</b><small>${esc(flowTriggerLabel(flow.trigger))}</small></div>`,
              )
              .join('')
          : '<div class="builder-channel muted">Flux désactivés dans les options.</div>'
      }
    </div>

    <div class="builder-section-head"><b>Panneaux prêts</b><small>${(plan.panels || []).length} panneau(x) · ${plan.stats.buttons || 0} boutons</small></div>
    <div class="builder-panel-list">
      ${
        (plan.panels || []).length
          ? (plan.panels || [])
              .map(
                (panel) => `<div class="builder-panel-card">
            <div><b>${esc(panel.name)}</b><small>#${esc(panel.channelName)} · ${(panel.buttons || []).length} bouton(s)</small></div>
            <span class="pill gray">${esc(panel.embed?.title || 'Panneau interactif')}</span>
          </div>`,
              )
              .join('')
          : '<div class="builder-channel muted">Panneaux désactivés dans les options.</div>'
      }
    </div>

    <div class="builder-section-head"><b>Automatisations</b><small>${(plan.automations || []).length} réglage(s)</small></div>
    <div class="builder-roles builder-automations">
      ${
        (plan.automations || []).length
          ? (plan.automations || [])
              .map((automation) => `<span class="builder-role builder-auto"><i></i>${esc(automation.label)}</span>`)
              .join('')
          : '<span class="builder-channel muted">Automatisations désactivées dans les options.</span>'
      }
    </div>

    <div class="builder-apply">
      <div>
        <b>Prêt à construire ?</b>
        <small>KyllBot crée les rôles, les salons, les commandes, les flux, les panneaux et les automatisations. Les éléments existants sont réutilisés. Le bot doit avoir « Gérer les rôles », « Gérer les salons »${options.renameGuild ? ' et « Gérer le serveur »' : ''}.</small>
      </div>
      <button class="btn btn-primary" data-action="builder-apply" data-id="${esc(bot.id)}" ${canBuild ? '' : 'disabled'}>${icon('zap')} Construire sur Discord</button>
    </div>
    ${builderResultHtml(result, syncError, content, contentError, commandSyncError)}
    ${builderDeleteHtml(bot, draft, server)}
  </div>`;
}

function viewBotBuilder(bot) {
  const draft = builderDraft(bot.id);
  const servers = builderServers(bot);
  if (!draft.guildId && servers[0]) draft.guildId = servers[0].id;
  const selected = servers.find((server) => server.id === draft.guildId) || servers[0] || null;
  const plan = draft.plan;
  const options = { ...defaultBuilderOptions(), ...(draft.options || {}) };
  const planStyles = plan?.styles && typeof plan.styles === 'object' ? plan.styles : normalizeBuilderStyles({});
  const canBuild = Boolean(bot.hasToken && servers.length);
  const prompt = draft.prompt || '';
  const selectedId = selected?.id || '';
  const enabledCount = builderEnabledCount(options);

  return `<div class="builder-page">
    <section class="builder-hero">
      <div class="builder-hero-copy">
        <span class="builder-kicker">${icon('spark')} Constructeur intelligent</span>
        <h2>Décris ton serveur.<br><span>KyllBot construit le reste.</span></h2>
        <p>Un prompt, un serveur, et KyllBot prépare les rôles, les catégories, les salons, les commandes, les flux, les systèmes en ligne et les automatisations. Pas de structure vide : tout est pensé pour être utilisable tout de suite.</p>
        <div class="builder-hero-pills">
          <span>Rôles colorés</span>
          <span>Catégories stylées</span>
          <span>Salons texte &amp; vocaux</span>
          <span>Commandes prêtes</span>
          <span>Flux automatiques</span>
          <span>Systèmes en ligne</span>
          <span>Automatisations</span>
        </div>
      </div>
      <div class="builder-hero-visual" aria-hidden="true">
        <span class="builder-glow"></span>
        <div class="builder-window">
          <div class="builder-window-bar"><i></i><i></i><i></i></div>
          <div class="builder-window-line w1"></div>
          <div class="builder-window-line w2"></div>
          <div class="builder-window-line w3"></div>
          <div class="builder-window-cards"><span></span><span></span><span></span></div>
        </div>
      </div>
    </section>

    ${
      !bot.hasToken || !servers.length
        ? `<div class="builder-warning">
            <span>${icon('alert')}</span>
            <div>
              <b>${!bot.hasToken ? 'Ajoute le token du bot pour construire sur Discord' : 'Ajoute d’abord le bot à un serveur'}</b>
              <p>${!bot.hasToken ? 'Tu peux déjà générer un aperçu, mais la construction réelle a besoin du token Discord.' : 'Le constructeur a besoin d’un serveur où le bot est présent pour créer les rôles et les salons.'}</p>
            </div>
            <button class="btn btn-ghost btn-sm" data-action="${!bot.hasToken ? 'bot-tab' : 'bot-list-guilds'}" ${!bot.hasToken ? 'data-tab="settings"' : ''} data-id="${esc(bot.id)}">${!bot.hasToken ? 'Ajouter le token' : 'Voir mes serveurs'}</button>
          </div>`
        : ''
    }
    ${
      draft.previewError
        ? `<div class="builder-warning builder-warning-soft">
            <span>${icon('alert')}</span>
            <div><b>L’aperçu automatique n’a pas pu se lancer</b><p>${esc(draft.previewError)}</p></div>
            <button class="btn btn-ghost btn-sm" data-action="builder-preview" data-id="${esc(bot.id)}">Réessayer</button>
          </div>`
        : ''
    }

    <div class="builder-layout">
      <section class="panel builder-form">
        <div class="panel-head"><h3>1 · Ton idée</h3><span class="pill violet">Prompt</span></div>
        <div class="panel-body">
          <div class="builder-examples">
            ${BUILDER_EXAMPLES.map(
              (example) => `<button type="button" class="builder-chip" data-action="builder-example" data-prompt="${esc(example.prompt)}">${esc(example.label)}</button>`,
            ).join('')}
          </div>
          <label class="builder-label" for="builderPrompt">Décris ton serveur</label>
          <textarea class="textarea builder-prompt" id="builderPrompt" data-builder-prompt data-bot-id="${esc(bot.id)}" maxlength="2000" placeholder="Ex : un serveur Minecraft pour ma communauté avec des salons build, redstone, serveurs, des rôles Admin, Modérateur et Joueur, et des vocaux pour jouer ensemble.">${esc(prompt)}</textarea>
          <div class="builder-prompt-foot"><span>Écris tranquillement : rien ne se lance pendant la frappe. Clique sur « Générer l’aperçu complet » quand tu as fini.</span><span data-builder-count>${prompt.length}/2000</span></div>

          <label class="builder-label" for="builderServer">2 · Serveur cible</label>
          <select class="select" id="builderServer" data-builder-server data-bot-id="${esc(bot.id)}" ${servers.length ? '' : 'disabled'}>
            ${
              servers.length
                ? servers
                    .map(
                      (server) => `<option value="${esc(server.id)}" ${server.id === selectedId ? 'selected' : ''}>${esc(server.name)}${server.configured ? ' · ajouté au site' : ' · pas encore ajouté'}</option>`,
                    )
                    .join('')
                : '<option value="">Aucun serveur disponible</option>'
            }
          </select>

          <label class="builder-label" for="builderServerName">3 · Nom du serveur Discord</label>
          <input class="input" id="builderServerName" data-builder-server-name data-bot-id="${esc(bot.id)}" value="${esc(draft.serverName || '')}" placeholder="${esc(selected?.name || 'Mon serveur')}" maxlength="100" autocomplete="off" spellcheck="false">
          <p class="builder-name-hint">Laisse vide pour garder le nom actuel. Nom proposé : <b>${esc(plan?.guildName || 'généré selon ton thème et ton style')}</b>.</p>

          <div class="builder-auto-style">
            <span class="builder-auto-style-ic">${icon('spark')}</span>
            <div>
              <b>Styles choisis par l’IA</b>
              <p>KyllBot choisit automatiquement une palette et une mise en forme parmi des milliers de combinaisons. Chaque nouvelle création change de style, sans réglage manuel.</p>
              ${
                plan
                  ? `<div class="builder-auto-style-chips">
                      <span>Catégories <b>${esc(builderStyleLabel(planStyles, 'categories'))}</b></span>
                      <span>Salons <b>${esc(builderStyleLabel(planStyles, 'channels'))}</b></span>
                      <span>Rôles <b>${esc(builderStyleLabel(planStyles, 'roles'))}</b></span>
                    </div>`
                  : ''
              }
              <button type="button" class="btn btn-ghost btn-sm" data-action="builder-reroll-style" data-id="${esc(bot.id)}">${icon('spark')} Changer de style</button>
            </div>
          </div>

          <div class="builder-options-launch">
            <button type="button" class="builder-options-btn" data-action="builder-options" data-id="${esc(bot.id)}">
              <span class="builder-options-ic">${icon('layers')}</span>
              <span class="builder-options-copy"><b>Choisir les éléments à construire</b><small>${enabledCount} option(s) active(s) sur ${BUILDER_OPTION_KEYS.length}</small></span>
              <span class="builder-options-count">${enabledCount}/${BUILDER_OPTION_KEYS.length}</span>
            </button>
            <div class="builder-options-summary">${builderOptionsSummary(options)}</div>
          </div>
          ${BUILDER_OPTION_KEYS.map(
            (key) => `<input type="hidden" data-builder-option="${esc(key)}" value="${options[key] !== false ? '1' : '0'}">`,
          ).join('')}

          <div class="builder-actions">
            <button class="btn btn-primary builder-generate" data-action="builder-preview" data-id="${esc(bot.id)}" ${draft.previewing ? 'disabled' : ''}>${icon('spark')} ${draft.previewing ? 'Analyse en cours…' : plan ? 'Relancer l’aperçu' : 'Générer l’aperçu complet'}</button>
            ${plan ? `<button class="btn btn-ghost" data-action="builder-reset" data-id="${esc(bot.id)}">${icon('x')} Effacer</button>` : ''}
          </div>
          <p class="hint">KyllBot lit les noms de jeux, les thèmes, les salons en <b>#</b> et les rôles que tu écris. Tu peux aussi écrire « sans vocaux » ou « petit serveur » pour adapter le plan.</p>
        </div>
      </section>

      <section class="panel builder-preview">
        <div class="panel-head">
          <h3>Aperçu du serveur</h3>
          ${
            draft.previewing
              ? '<span class="pill amber">Analyse automatique…</span>'
              : plan
                ? `<span class="pill" style="border-color:${esc(plan.theme.accent)}66;color:${esc(plan.theme.accent)}">${esc(plan.theme.emoji)} ${esc(plan.theme.label)}</span>`
                : '<span class="pill gray">En attente</span>'
          }
        </div>
        <div class="panel-body">
          ${
            plan
              ? builderPlanHtml(bot, plan, draft.result, canBuild, draft.syncError, draft.content, draft.contentError, draft.commandSyncError, draft, selected)
              : `<div class="builder-empty">
                  <span class="builder-empty-ic">${icon('layers')}</span>
                  <b>Ton aperçu apparaîtra ici</b>
                  <p>Écris ton idée : l’aperçu se lance tout seul. Tu peux aussi cliquer sur « Générer l’aperçu complet ».</p>
                </div>`
          }
        </div>
      </section>
    </div>
  </div>`;
}

function viewBotMessages(bot) {
  const messages = bot.savedMessages || [];
  const cards = messages
    .map(
      (message) => `<div class="auto-card saved-card">
        <span class="a-ic">${icon('message')}</span>
        <div class="a-main">
          <h4>${esc(message.label || message.name || 'Message sauvegardé')}
            ${message.hasEmbed ? '<span class="pill violet">embed</span>' : ''}
            ${message.buttonCount ? `<span class="pill cyan">${message.buttonCount} bouton(s)</span>` : ''}
          </h4>
          <p><b>#${esc(message.channelName || message.channelId || 'salon')}</b> · ${
            message.lastSentAt ? `Dernier envoi ${esc(timeAgo(message.lastSentAt))}` : 'Pas encore envoyé'
          }</p>
          <div class="auto-config"><span class="auto-detail">${esc(message.preview || '')}</span></div>
        </div>
        <button class="btn btn-ghost btn-sm" data-action="run-saved-message" data-id="${esc(bot.id)}" data-message="${esc(message.id)}" title="Envoyer maintenant">${icon('play')} Envoyer</button>
        <button class="btn btn-ghost btn-sm" data-action="edit-saved-message" data-id="${esc(bot.id)}" data-message="${esc(message.id)}">${icon('edit')}</button>
        <button class="mini-btn" data-action="duplicate-saved-message" data-id="${esc(bot.id)}" data-message="${esc(message.id)}" title="Dupliquer">${icon('copy')}</button>
        <button class="mini-btn danger" data-action="delete-saved-message" data-id="${esc(bot.id)}" data-message="${esc(message.id)}" title="Supprimer">${icon('trash')}</button>
      </div>`,
    )
    .join('');

  return `<div class="panel">
    <div class="panel-head">
      <h3>Messages sauvegardés</h3>
      <div class="ph-actions">
        <span class="pill cyan">${messages.length}</span>
        <button class="btn btn-primary btn-sm" data-action="new-saved-message" data-id="${esc(bot.id)}">${icon('plus')} Nouveau message</button>
      </div>
    </div>
    <div class="panel-body">
      <p class="hint">Écris un message, garde-le, puis envoie-le quand tu veux. Tu peux ajouter un embed, des boutons, des liens et des réponses au clic.</p>
      ${
        messages.length
          ? `<div class="sched-list">${cards}</div>`
          : `<div class="empty" style="padding:38px 20px">
              <div class="ic">${icon('message')}</div>
              <h3>Aucun message sauvegardé</h3>
              <p>Garde une annonce, une réponse ou un message riche sous la main, puis envoie-le en un clic.</p>
              <button class="btn btn-primary" data-action="new-saved-message" data-id="${esc(bot.id)}">Créer un message</button>
            </div>`
      }
    </div>
  </div>`;
}

function viewBotScheduled(bot) {
  const server = activeBotServer(bot);
  const messages = server
    ? (bot.scheduledMessages || []).filter((message) => itemServerKey(bot, message) === server.id)
    : bot.scheduledMessages || [];
  const serverName = server?.guildName || server?.name || 'ce serveur';
  const active = messages.filter((message) => message.enabled).length;
  const timezone = messages[0]?.timezone || 'Europe/Paris';
  const cards = messages
    .map(
      (message) => `<div class="auto-card sched-card">
        <span class="a-ic">${icon('clock')}</span>
        <div class="a-main">
          <h4>${esc(message.label)} ${message.enabled ? '' : '<span class="pill gray">Désactivé</span>'}</h4>
          <p>${esc(message.scheduleLabel || `À ${message.time}`)} · <b>#${esc(message.channelName || message.channelId || 'salon')}</b></p>
          <div class="auto-config">
            <span class="auto-detail">${
              message.lastSentAt ? `Dernier envoi ${esc(timeAgo(message.lastSentAt))}` : 'Pas encore envoyé'
            }${message.lastError ? ` · Erreur : ${esc(message.lastError)}` : ''}</span>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm" data-action="run-scheduled-message" data-id="${esc(bot.id)}" data-message="${esc(message.id)}" title="Envoyer maintenant">${icon('play')} Envoyer</button>
        <button class="btn btn-ghost btn-sm" data-action="edit-scheduled-message" data-id="${esc(bot.id)}" data-message="${esc(message.id)}">${icon('edit')}</button>
        <button class="switch ${message.enabled ? 'on' : ''}" data-action="toggle-scheduled-message" data-id="${esc(bot.id)}" data-message="${esc(message.id)}" aria-label="Activer ${esc(message.label)}"></button>
        <button class="mini-btn danger" data-action="delete-scheduled-message" data-id="${esc(bot.id)}" data-message="${esc(message.id)}" title="Supprimer">${icon('trash')}</button>
      </div>`,
    )
    .join('');

  return `<div class="panel">
    <div class="panel-head">
      <h3>Messages programmés · ${esc(serverName)}</h3>
      <div class="ph-actions">
        <span class="pill cyan">${active} actif(s)</span>
        <button class="btn btn-primary btn-sm" data-action="new-scheduled-message" data-id="${esc(bot.id)}">${icon('plus')} Programmer</button>
      </div>
    </div>
    <div class="panel-body">
      <p class="hint">Le bot envoie automatiquement le message à l’heure fixée, dans le fuseau <b>${esc(timezone)}</b>. Les envois sont vérifiés toutes les 20 secondes et ne sont jamais dupliqués.</p>
      ${
        messages.length
          ? `<div class="sched-list">${cards}</div>`
          : `<div class="empty" style="padding:38px 20px">
              <div class="ic">${icon('clock')}</div>
              <h3>Aucun message programmé sur ${esc(serverName)}</h3>
              <p>Programme une annonce, un rappel ou un message récurrent à une heure précise.</p>
              <button class="btn btn-primary" data-action="new-scheduled-message" data-id="${esc(bot.id)}">Programmer un message</button>
            </div>`
      }
    </div>
  </div>`;
}

function aiLogEntryHtml(entry) {
  const promptDiff = entry.prompt && entry.prompt !== entry.message;
  return `<article class="ai-log-entry">
    <div class="ai-log-person">
      <span class="ai-log-avatar">${
        entry.userAvatar
          ? `<img src="${esc(entry.userAvatar)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
          : esc(initials(entry.userName))
      }</span>
      <div class="ai-log-person-main">
        <b>${esc(entry.userName || 'Membre')}</b>
        <small>${entry.userTag ? `@${esc(entry.userTag)} · ` : ''}${esc(timeAgo(entry.at))}${
          entry.channelName ? ` · ${esc(entry.channelName)}` : ''
        }</small>
      </div>
      <span class="pill gray">${esc(entry.flowName || 'Réponse IA')}</span>
    </div>
    <div class="ai-log-message"><span>Message de la personne</span><p>${esc(entry.message || '—')}</p></div>
    ${promptDiff ? `<div class="ai-log-prompt"><span>Demande envoyée à l’IA</span><p>${esc(entry.prompt)}</p></div>` : ''}
    <div class="ai-log-reply"><span>Réponse du bot</span><p>${esc(entry.reply || '—')}</p></div>
  </article>`;
}

function viewBotAiLog(bot) {
  const cache = BOT_AI_LOGS.get(bot.id) || { loading: true, entries: [] };
  const entries = Array.isArray(cache.entries) ? cache.entries : [];
  const content = cache.error
    ? `<div class="empty" style="padding:38px 20px">
        <div class="ic">${icon('alert')}</div>
        <h3>Vue AI indisponible</h3>
        <p>${esc(cache.error)}</p>
        <button class="btn btn-primary btn-sm" data-action="reload-ai-log" data-id="${esc(bot.id)}">Réessayer</button>
      </div>`
    : cache.loading
      ? `<div class="empty" style="padding:38px 20px">
          <div class="ic">${icon('clock')}</div>
          <h3>Chargement des conversations…</h3>
          <p>Le studio récupère les échanges IA de ce bot.</p>
        </div>`
      : entries.length
        ? `<div class="ai-log-list">${entries.map((entry) => aiLogEntryHtml(entry)).join('')}</div>`
        : `<div class="empty" style="padding:38px 20px">
            <div class="ic">${icon('spark')}</div>
            <h3>Aucune conversation IA pour l’instant</h3>
            <p>Dès qu’un membre utilise un flux avec un bloc « Réponse IA », son message et la réponse du bot apparaissent ici.</p>
          </div>`;
  return `<div class="panel">
    <div class="panel-head">
      <h3>Vue AI · ${esc(bot.name)}</h3>
      <div class="ph-actions">
        <span class="pill violet">${entries.length} échange(s)</span>
        <button class="btn btn-ghost btn-sm" data-action="reload-ai-log" data-id="${esc(bot.id)}">${icon('shuffle')} Actualiser</button>
      </div>
    </div>
    <div class="panel-body">
      <p class="hint" style="margin:0 0 14px">Réservé au créateur du bot. Tu vois la personne, son message et la réponse générée par l’IA. Les ${entries.length ? 'derniers' : 'prochains'} échanges sont conservés dans l’ordre du plus récent au plus ancien.</p>
      ${content}
    </div>
  </div>`;
}

async function loadBotAiLog(botId, { force = false } = {}) {
  if (!botId) return;
  const cached = BOT_AI_LOGS.get(botId);
  if (!force && cached && !cached.error) return;
  BOT_AI_LOGS.set(botId, { loading: true, entries: cached?.entries || [] });
  render();
  try {
    const data = await api(`/api/bots/${botId}/ai-log`);
    BOT_AI_LOGS.set(botId, { loading: false, entries: Array.isArray(data.entries) ? data.entries : [] });
  } catch (error) {
    BOT_AI_LOGS.set(botId, { loading: false, error: error.message, entries: cached?.entries || [] });
  }
  if (state.route.name === 'bot' && state.route.id === botId) render();
}

function botServerContext(bot) {
  const servers = botDiscordServers(bot);
  const activeServer = activeBotServer(bot);
  const runtime = bot.runtime || {};
  const serverName = activeServer?.guildName || activeServer?.name || 'Aucun serveur';
  const commandsForServer = (server) => (bot.commands || []).filter((command) => itemServerKey(bot, command) === server?.id);
  const visibleCommands = activeServer ? commandsForServer(activeServer) : bot.commands || [];
  const knownGuilds = Array.isArray(bot.discordAccount?.guilds) ? bot.discordAccount.guilds : [];
  const unconfiguredGuilds = knownGuilds.filter((guild) => !servers.some((server) => server.guildId === guild.id));
  return { servers, activeServer, runtime, serverName, commandsForServer, visibleCommands, knownGuilds, unconfiguredGuilds, inviteUrl: botInviteUrl(bot) };
}

function botServerSummary(bot) {
  const { servers, serverName, visibleCommands } = botServerContext(bot);
  return `<div class="server-summary">
    <span>Serveur actif : <b>${esc(serverName)}</b> · ${visibleCommands.length} commande(s)</span>
    <button type="button" class="btn btn-ghost btn-sm" data-action="bot-tab" data-tab="servers" data-id="${esc(bot.id)}">${icon('users')} Serveurs (${servers.length})</button>
  </div>`;
}

function botServersPanel(bot) {
  const { servers, activeServer, runtime, serverName, commandsForServer, unconfiguredGuilds, inviteUrl } = botServerContext(bot);
  return `<div class="panel" style="margin-bottom:14px">
      <div class="panel-head">
        <h3>Serveur des commandes</h3>
        <div class="ph-actions">
          <span class="pill ${activeServer ? 'green' : 'gray'}">${esc(serverName)}</span>
          ${
            inviteUrl
              ? `<a class="btn btn-primary btn-sm" href="${esc(inviteUrl)}" target="_blank" rel="noopener noreferrer">${icon('plus')} Ajouter le bot</a>
                 <button class="btn btn-ghost btn-sm" data-action="bot-list-guilds" data-id="${esc(bot.id)}">${icon('users')} Serveurs où le bot est</button>`
              : `<button class="btn btn-ghost btn-sm" data-action="bot-tab" data-tab="settings">${icon('key')} Ajouter le token</button>`
          }
          <button class="btn btn-ghost btn-sm" data-action="sync-bot-commands" data-id="${esc(bot.id)}">${icon('shuffle')} Synchroniser</button>
        </div>
      </div>
      <div class="panel-body">
        <p class="hint" style="margin:0 0 12px">Chaque serveur garde ses propres commandes. Celles créées ici sont liées uniquement au serveur sélectionné et ne s’afficheront pas sur les autres.</p>
        ${
          servers.length
            ? `<div class="server-list">
                ${servers
                  .map((server) => {
                    const active = activeServer && (server.id === activeServer.id || (server.guildId && server.guildId === activeServer.guildId));
                    return `<div class="server-item">
                      <button type="button" class="server-card ${active ? 'active' : ''}" data-action="bot-command-server" data-id="${esc(bot.id)}" data-guild="${esc(server.guildId || server.id)}">
                        <span class="server-avatar">${esc((server.name || server.guildName || 'S').slice(0, 1).toUpperCase())}</span>
                        <span class="server-main">
                          <b>${esc(server.guildName || server.name || 'Serveur Discord')}</b>
                          <small>${server.guildId ? `ID ${esc(server.guildId)}` : 'Non connecté à Discord'} · ${commandsForServer(server).length} commande(s)</small>
                        </span>
                        ${active ? '<span class="pill green">Commandes ici</span>' : '<span class="pill gray">Choisir</span>'}
                      </button>
                      <button type="button" class="mini-btn danger server-remove" data-action="remove-server" data-id="${esc(bot.id)}" data-guild="${esc(server.guildId || server.id)}" title="Retirer ce serveur du site (le bot reste sur Discord)" aria-label="Retirer ${esc(server.guildName || server.name || 'ce serveur')} du site">${icon('trash')}</button>
                    </div>`;
                  })
                  .join('')}
              </div>`
            : `<div class="empty" style="padding:24px 18px">
                <div class="ic">${icon('bot')}</div>
                <h3>Aucun serveur connecté</h3>
                <p>Connecte un serveur Discord pour choisir où enregistrer les commandes.</p>
                <button class="btn btn-primary btn-sm" data-action="bot-tab" data-tab="settings">Ouvrir les paramètres</button>
              </div>`
        }
        ${
          unconfiguredGuilds.length
            ? `<div class="server-connect">
                <span class="hint">Serveurs où le bot est déjà présent, mais pas encore ajoutés au site :</span>
                ${unconfiguredGuilds
                  .map(
                    (guild) => `<button class="btn btn-ghost btn-sm" data-action="bot-connect-server" data-id="${esc(bot.id)}" data-guild="${esc(guild.id)}">${icon('plus')} Ajouter ${esc(guild.name)} au site</button>`,
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px">
          <span class="hint" style="margin:0">${runtime.lastSyncAt ? `Dernière synchro : ${esc(timeAgo(runtime.lastSyncAt))} · ${runtime.commandCount || 0} commande(s)` : 'Pas encore synchronisé avec Discord.'}</span>
        </div>
        <p class="hint" style="margin-top:8px">${
          inviteUrl
            ? 'Pour ajouter le bot à un nouveau serveur, clique sur « Ajouter le bot », choisis le serveur, puis reviens ici et clique sur « Mes serveurs » pour le configurer.'
            : 'Ajoute le token du bot dans Paramètres pour générer le lien d’invitation vers un nouveau serveur.'
        }</p>
        ${runtime.warning ? `<p class="hint" style="color:#fde68a;margin-top:6px">${esc(runtime.warning)}</p>` : ''}
        ${runtime.lastError ? `<p class="hint" style="color:#fda4af;margin-top:6px">Dernière erreur : ${esc(runtime.lastError)}</p>` : ''}
      </div>
    </div>`;
}

function viewBotServers(bot) {
  return `${botServersPanel(bot)}
    <div class="panel">
      <div class="panel-head"><h3>À quoi sert cet onglet ?</h3></div>
      <div class="panel-body">
        <p class="hint" style="margin:0">Chaque serveur Discord garde ses propres commandes, automatisations et flux. Sélectionne un serveur ici, puis ouvre l’onglet Commandes : tout ce que tu crées s’applique uniquement à ce serveur.</p>
      </div>
    </div>`;
}

function viewBotDetail(id) {
  const bot = state.ws.bots.find((entry) => entry.id === id);
  if (!bot) return emptyState('Bot introuvable', 'Ce bot a peut-être été supprimé.', 'Retour aux bots', 'go-bots');

  const tabServer = activeBotServer(bot);
  const scopedCount = (items) =>
    tabServer ? (items || []).filter((item) => itemServerKey(bot, item) === tabServer.id).length : (items || []).length;
  const canViewAi = !bot.createdBy || bot.createdBy === state.user?.id || state.ws?.owner === true;
  const tabs = [
    ['commands', `Commandes (${scopedCount(bot.commands)})`],
    ['servers', `Serveurs (${botDiscordServers(bot).length})`],
    ...(canViewAi ? [['ai', 'Vue AI']] : []),
    ['builder', 'Constructeur'],
    ['messages', `Messages (${(bot.savedMessages || []).length})`],
    ['flows', `Flux (${scopedCount(bot.flows)})`],
    ['code', `Codage (${(bot.scripts || []).length})`],
    ['automations', `Automatisations (${scopedCount(bot.automations)})`],
    ['scheduled', `Messages programmés (${scopedCount(bot.scheduledMessages)})`],
    ['settings', 'Paramètres'],
  ];

  let body = '';

  if (state.botTab === 'ai' && canViewAi) {
    if (!BOT_AI_LOGS.has(bot.id)) setTimeout(() => loadBotAiLog(bot.id), 0);
    body = viewBotAiLog(bot);
  } else if (state.botTab === 'builder') {
    body = viewBotBuilder(bot);
  } else if (state.botTab === 'code') {
    body = viewBotCode(bot);
  } else if (state.botTab === 'commands') {
    const { servers, serverName, visibleCommands } = botServerContext(bot);
    body = botServerSummary(bot) + `<div class="panel">
      <div class="panel-head">
        <h3>Commandes · ${esc(serverName)} (${visibleCommands.length})</h3>
        <div class="ph-actions">
          ${servers.length > 1 ? `<button class="btn btn-sm btn-ghost" data-action="move-commands" data-id="${esc(bot.id)}">${icon('arrow')} Déplacer</button>` : ''}
          <button class="btn btn-ghost btn-sm" data-action="command-presets" data-id="${esc(bot.id)}">${icon('spark')} Actions prêtes</button>
          <button class="btn btn-primary btn-sm" data-action="new-command" data-id="${esc(bot.id)}">${icon('plus')} Ajouter</button>
        </div>
      </div>
      <div class="panel-body tight">
        ${
          visibleCommands.length
            ? visibleCommands
                .map(
                  (command) => `<div class="command-row">
                    <button class="switch ${command.enabled ? 'on' : ''}" data-action="toggle-command" data-id="${esc(bot.id)}" data-cmd="${esc(command.id)}" aria-label="Activer ${esc(command.name)}"></button>
                    <span class="cmd-name">/${esc(command.name)}</span>
                    <div class="cmd-main"><p>${esc(command.description || commandPreviewText(command) || 'Aucune description')}</p></div>
                    <div class="cmd-uses">${commandVariants(command).length ? `<span class="pill gray">${commandVariants(command).length} variantes</span>` : ''} ${fmt(command.uses)} usages</div>
                    <button class="mini-btn" data-action="edit-command" data-id="${esc(bot.id)}" data-cmd="${esc(command.id)}" title="Modifier">${icon('edit')}</button>
                    <button class="mini-btn danger" data-action="delete-command" data-id="${esc(bot.id)}" data-cmd="${esc(command.id)}" title="Supprimer">${icon('trash')}</button>
                  </div>`,
                )
                .join('')
            : `<div class="empty" style="padding:38px 20px">
                <div class="ic">${icon('code')}</div>
                <h3>Aucune commande sur ce serveur</h3>
                <p>Ajoute une première commande liée à ${esc(serverName)}. Elle restera invisible sur tes autres serveurs.</p>
                <button class="btn btn-primary" data-action="new-command" data-id="${esc(bot.id)}">Ajouter une commande</button>
              </div>`
        }
      </div>
    </div>`;
  } else if (state.botTab === 'servers') {
    body = viewBotServers(bot);
  } else if (state.botTab === 'messages') {
    body = viewBotMessages(bot);
  } else if (state.botTab === 'flows') {
    body = viewBotFlows(bot);
  } else if (state.botTab === 'scheduled') {
    body = viewBotScheduled(bot);
  } else if (state.botTab === 'automations') {
    const automations = tabServer
      ? (bot.automations || []).filter((automation) => itemServerKey(bot, automation) === tabServer.id)
      : bot.automations || [];
    const serverName = tabServer?.guildName || tabServer?.name || 'ce serveur';
    body = `<div class="panel">
      <div class="panel-head"><h3>Automatisations · ${esc(serverName)}</h3><div class="ph-actions"><span class="pill violet">${automations.filter((a) => a.enabled).length} active(s)</span><button class="btn btn-ghost btn-sm" data-action="automation-ai" data-id="${esc(bot.id)}">${icon('spark')} Assistant IA</button><button class="btn btn-primary btn-sm" data-action="new-automation" data-id="${esc(bot.id)}">${icon('plus')} Ajouter</button></div></div>
      <div class="panel-body">
        ${automationPresetGrid(bot)}
        <p class="hint">Aucun flux n’est obligatoire : chaque automatisation fonctionne avec sa configuration. Le bouton « Déclencher » n’apparaît que si un flux est lié.</p>
        <div class="auto-list">
        ${
          automations.length
            ? automations
                .map((automation) => {
                  const flowCount = automationFlowCount(bot, automation);
                  const canRun = automation.enabled && (automation.type === 'ticketPanel' || flowCount > 0);
                  return `<div class="auto-card">
                    <span class="a-ic">${icon(automationIcon(automation.type))}</span>
                    <div class="a-main">
                      <h4>${esc(automation.label)}</h4>
                      <p>${esc(AUTOMATION_DESCRIPTIONS[automation.type] || 'Automatisation personnalisée.')}</p>
                      ${automationSummary(automation)}
                      ${flowCount ? `<span class="auto-detail">${flowCount} flux lié(s)</span>` : ''}
                    </div>
                    <button class="btn btn-ghost btn-sm" data-action="config-automation" data-id="${esc(bot.id)}" data-auto="${esc(automation.id)}">${icon('gear')} Configurer</button>
                    ${canRun ? `<button class="btn btn-ghost btn-sm" data-action="run-automation" data-id="${esc(bot.id)}" data-auto="${esc(automation.id)}" title="Déclencher les flux liés à cette automatisation">${icon('play')} Déclencher</button>` : ''}
                    <button class="mini-btn danger" data-action="delete-automation" data-id="${esc(bot.id)}" data-auto="${esc(automation.id)}" title="Supprimer">${icon('trash')}</button>
                    <button class="switch ${automation.enabled ? 'on' : ''}" data-action="toggle-automation" data-id="${esc(bot.id)}" data-auto="${esc(automation.id)}" aria-label="Activer ${esc(automation.label)}"></button>
                  </div>`;
                })
                .join('')
            : `<div class="empty" style="padding:38px 20px">
                <div class="ic">${icon('zap')}</div>
                <h3>Aucune automatisation sur ${esc(serverName)}</h3>
                <p>Choisissez un salon ou une catégorie, puis activez l’automatisation.</p>
                <button class="btn btn-primary" data-action="new-automation" data-id="${esc(bot.id)}">Ajouter une automatisation</button>
              </div>`
        }
        </div>
      </div>
    </div>`;
  } else {
    const discord = bot.discord || { name: '', channels: [], categories: [], roles: [], guildId: '' };
    const servers = Array.isArray(discord.servers) && discord.servers.length ? discord.servers : [discord];
    const activeServerId = discord.activeGuildId || discord.guildId || servers[0]?.id || '';
    const runtime = bot.runtime || { status: 'offline', logs: [], guilds: [] };
    const runtimeClass =
      runtime.status === 'online' ? 'green' : runtime.status === 'error' ? 'red' : runtime.status === 'starting' ? 'amber' : 'gray';
    const runtimeLabel =
      runtime.status === 'online'
        ? 'Connecté à Discord'
        : runtime.status === 'starting'
          ? 'Connexion…'
          : runtime.status === 'error'
            ? 'Erreur de connexion'
            : 'Hors ligne';
    const knownGuilds = Array.isArray(bot.discordAccount?.guilds) ? bot.discordAccount.guilds : [];
    const inviteUrl = botInviteUrl(bot);
    body = `<div class="panel">
      <div class="panel-head"><h3>Paramètres du bot</h3></div>
      <div class="panel-body">
        <form data-form="bot-settings" data-id="${esc(bot.id)}">
          <div class="form-row">
            <div class="field"><label for="bName">Nom</label><input class="input" id="bName" name="name" value="${esc(bot.name)}" required></div>
            <div class="field"><label for="bPrefix">Préfixe</label><input class="input" id="bPrefix" name="prefix" value="${esc(bot.prefix)}" maxlength="4"></div>
          </div>
          <div class="field"><label for="bDesc">Description</label><textarea class="textarea" id="bDesc" name="description">${esc(bot.description)}</textarea></div>
          <div class="form-row">
            <div class="field"><label for="bColor">Couleur</label><input class="input" id="bColor" name="color" type="color" value="${esc(bot.color)}"></div>
            <div class="field"><label for="bStatus">Statut</label>
              <select class="select" id="bStatus" name="status">
                <option value="online" ${bot.status === 'online' ? 'selected' : ''}>En ligne</option>
                <option value="offline" ${bot.status === 'offline' ? 'selected' : ''}>Hors ligne</option>
                <option value="draft" ${bot.status === 'draft' ? 'selected' : ''}>Brouillon</option>
              </select>
            </div>
          </div>
          <div class="field"><label for="bTags">Étiquettes (séparées par des virgules)</label><input class="input" id="bTags" name="tags" value="${esc(bot.tags.join(', '))}"></div>
          <button class="btn btn-primary" type="submit">Enregistrer les modifications</button>
        </form>
      </div>
    </div>
    <div class="panel" style="margin-top:14px">
      <div class="panel-head">
        <h3>Serveur Discord</h3>
        <div class="ph-actions">
          ${inviteUrl ? `<a class="btn btn-primary btn-sm" href="${esc(inviteUrl)}" target="_blank" rel="noopener noreferrer">${icon('plus')} Ajouter le bot</a>
          <button class="btn btn-ghost btn-sm" data-action="bot-list-guilds" data-id="${esc(bot.id)}">${icon('users')} Serveurs où le bot est</button>` : ''}
          <button class="btn btn-ghost btn-sm" data-action="bot-sync-discord" data-id="${esc(bot.id)}">${icon('shuffle')} Synchroniser depuis Discord</button>
          <span class="pill violet">${discord.channels.length} salon(s) · ${discord.categories.length} catégorie(s)</span>
        </div>
      </div>
      <div class="panel-body">
        <div class="server-list-head">
          <div>
            <b>Serveurs ajoutés au site</b>
            <p class="hint" style="margin:3px 0 0">Choisis un serveur : les salons, catégories et rôles affichés ensuite sont uniquement ceux de ce serveur. Utilise « Serveurs où le bot est » pour ajouter les autres serveurs Discord.</p>
          </div>
          <span class="pill violet">${servers.length} serveur(s)</span>
        </div>
        <div class="server-list">
          ${servers
            .map(
              (server) => `<div class="server-item">
                <button type="button" class="server-card ${server.id === activeServerId ? 'active' : ''}" data-action="bot-select-server" data-id="${esc(bot.id)}" data-guild="${esc(server.guildId || server.id)}">
                  <span class="server-avatar">${esc((server.name || 'S').slice(0, 1).toUpperCase())}</span>
                  <span class="server-main">
                    <b>${esc(server.name || 'Serveur Discord')}</b>
                    <small>${server.guildId ? `ID ${esc(server.guildId)}` : 'Non connecté à Discord'} · ${server.channels?.length || 0} salon(s) · ${server.roles?.length || 0} rôle(s)</small>
                  </span>
                  ${server.id === activeServerId ? '<span class="pill green">Actif</span>' : '<span class="pill gray">Choisir</span>'}
                </button>
                <button type="button" class="mini-btn danger server-remove" data-action="remove-server" data-id="${esc(bot.id)}" data-guild="${esc(server.guildId || server.id)}" title="Retirer ce serveur du site (le bot reste sur Discord)" aria-label="Retirer ${esc(server.name || 'ce serveur')} du site">${icon('trash')}</button>
              </div>`,
            )
            .join('')}
        </div>
        ${
          knownGuilds.filter((guild) => !servers.some((server) => server.guildId === guild.id)).length
            ? `<div class="server-connect">
                <span class="hint">Serveurs où le bot est déjà présent, mais pas encore ajoutés au site :</span>
                ${knownGuilds
                  .filter((guild) => !servers.some((server) => server.guildId === guild.id))
                  .map(
                    (guild) => `<button class="btn btn-ghost btn-sm" data-action="bot-connect-server" data-id="${esc(bot.id)}" data-guild="${esc(guild.id)}">${icon('plus')} Ajouter ${esc(guild.name)} au site</button>`,
                  )
                  .join('')}
              </div>`
            : ''
        }
        <p class="hint">La corbeille retire le serveur de KyllBot Studio uniquement : le bot reste sur Discord. Les commandes, flux, automatisations et messages programmés liés à ce serveur sont aussi supprimés du site.</p>
        <p class="hint">${
          discord.syncedAt
            ? `Dernière synchronisation Discord : ${esc(timeAgo(discord.syncedAt))}. Les listes ci-dessous viennent du serveur actif.`
            : 'Ces listes sont des données de démonstration. Clique sur « Synchroniser depuis Discord » pour récupérer les vrais salons, catégories et rôles du serveur actif.'
        }</p>
        <form data-form="bot-discord" data-id="${esc(bot.id)}">
          <div class="field"><label for="bdName">Nom du serveur</label><input class="input" id="bdName" name="serverName" value="${esc(discord.name)}"></div>
          <div class="field">
            <label for="bdGuildId">ID du serveur Discord</label>
            <div class="form-row">
              ${
                knownGuilds.length
                  ? `<select class="select" data-fill-target="bdGuildId"><option value="">Choisir un serveur…</option>${knownGuilds
                      .map((guild) => `<option value="${esc(guild.id)}" ${discord.guildId === guild.id ? 'selected' : ''}>${esc(guild.name)}</option>`)
                      .join('')}</select>`
                  : ''
              }
              <input class="input" id="bdGuildId" name="guildId" value="${esc(discord.guildId || '')}" placeholder="123456789012345678">
            </div>
            <div class="hint">Requis pour synchroniser les commandes instantanément. ${
              knownGuilds.length ? `${knownGuilds.length} serveur(s) détecté(s) avec ce token.` : 'Ajoute le token pour détecter automatiquement tes serveurs.'
            }</div>
          </div>
          <div class="field">
            <label for="bdChannels">Salons <span class="muted-small">(un par ligne · format #salon | Catégorie | text/voice/forum)</span></label>
            <textarea class="textarea" id="bdChannels" name="channels" rows="6">${esc(discord.channels.map((channel) => `#${channel.name} | ${channel.category || 'Général'} | ${channel.type || 'text'}`).join('\n'))}</textarea>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="bdCategories">Catégories <span class="muted-small">(une par ligne)</span></label>
              <textarea class="textarea" id="bdCategories" name="categories" rows="4">${esc(discord.categories.join('\n'))}</textarea>
            </div>
            <div class="field">
              <label for="bdRoles">Rôles <span class="muted-small">(format Nom | #couleur)</span></label>
              <textarea class="textarea" id="bdRoles" name="roles" rows="4">${esc(discord.roles.map((role) => `${role.name} | ${role.color || '#7c5cff'}`).join('\n'))}</textarea>
            </div>
          </div>
          <label class="check-row"><input type="checkbox" name="privilegedIntents" ${discord.privilegedIntents !== false ? 'checked' : ''}> <span>Activer les intents privilégiés (membres + contenu des messages)</span></label>
          <p class="hint">« Synchroniser depuis Discord » remplace ces listes par les vrais salons, catégories et rôles du serveur. Ces données alimentent les automatisations et les flux. Les intents privilégiés doivent aussi être activés dans le portail développeur Discord ; sinon le bot bascule automatiquement en mode sûr (commandes OK, accueil et messages limités).</p>
          <button class="btn btn-primary" type="submit">Enregistrer le serveur</button>
        </form>
      </div>
    </div>
    <div class="panel" style="margin-top:14px">
      <div class="panel-head">
        <h3>Connexion Discord</h3>
        <div class="ph-actions"><span class="pill ${runtimeClass}">${runtimeLabel}</span></div>
      </div>
      <div class="panel-body">
        <div class="token-row">
          <span class="a-ic" style="width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:rgba(124,92,255,.13);color:#c2b4ff">${icon('key')}</span>
          <div style="flex:1;min-width:0">
            <b style="font-family:var(--mono);font-size:12.5px">${bot.hasToken ? `••••••••${esc(bot.tokenHint || '')}` : 'Aucun token'}</b>
            <p style="font-size:11.5px;color:var(--muted-2);margin-top:2px">${bot.hasToken ? `Mis à jour ${esc(timeAgo(bot.tokenUpdatedAt))}` : 'Ajoutez le token pour connecter ce bot à Discord.'}</p>
          </div>
          <button class="btn btn-ghost btn-sm" data-action="bot-token" data-id="${esc(bot.id)}">${icon('key')} ${bot.hasToken ? 'Remplacer' : 'Ajouter'} le token</button>
          ${bot.hasToken ? `<button class="btn btn-danger btn-sm" data-action="bot-token-clear" data-id="${esc(bot.id)}">Supprimer</button>` : ''}
        </div>
        ${
          bot.tokenNeedsReconnect
            ? '<p class="hint" style="color:#fde68a">Cet ancien token était stocké sous forme d’empreinte et ne peut plus être utilisé. Réenregistre le token pour activer la connexion réelle.</p>'
            : ''
        }
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <button class="btn btn-ghost btn-sm" data-action="bot-test-connection" data-id="${esc(bot.id)}">${icon('zap')} Tester la connexion</button>
          <button class="btn btn-ghost btn-sm" data-action="bot-sync" data-id="${esc(bot.id)}">${icon('shuffle')} Synchroniser les commandes</button>
          <button class="btn btn-ghost btn-sm" data-action="bot-test-message" data-id="${esc(bot.id)}">${icon('message')} Message de test</button>
          <button class="btn btn-ghost btn-sm" data-action="bot-restart" data-id="${esc(bot.id)}">${icon('play')} Reconnecter</button>
        </div>
        <div style="margin-top:12px;display:grid;gap:4px">
          ${runtime.tag ? `<p class="hint">Connecté en tant que <b>${esc(runtime.tag)}</b>${runtime.guilds?.length ? ` · ${runtime.guilds.length} serveur(s)` : ''}</p>` : ''}
          ${runtime.lastSyncAt ? `<p class="hint">Dernière synchro : ${esc(timeAgo(runtime.lastSyncAt))} · ${runtime.commandCount} commande(s)</p>` : ''}
          ${runtime.lastError ? `<p class="hint" style="color:#fda4af">Dernière erreur : ${esc(runtime.lastError)}</p>` : ''}
          ${runtime.warning ? `<p class="hint" style="color:#fde68a">${esc(runtime.warning)}</p>` : ''}
        </div>
        ${
          runtime.logs?.length
            ? `<details class="token-help"><summary>Journal de connexion</summary>${runtime.logs
                .slice(0, 6)
                .map((entry) => `<p>${esc(entry.message)}</p>`)
                .join('')}</details>`
            : ''
        }
        <p class="hint">Le token est stocké chiffré (AES-256-GCM) et n’est jamais réaffiché. Le bot se connecte réellement à Discord quand un token valide et l’ID du serveur sont enregistrés.</p>
      </div>
    </div>
    <div class="panel" style="margin-top:14px;border-color:rgba(251,113,133,.25)">
      <div class="panel-head"><h3 style="color:#fda4af">Zone sensible</h3></div>
      <div class="panel-body" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
        <p style="flex:1;min-width:200px;font-size:12.5px;color:var(--muted)">Supprimer ce bot. Il reste récupérable dans la corbeille pendant 30 jours.</p>
        <button class="btn btn-danger btn-sm" data-action="delete-bot" data-id="${esc(bot.id)}">Supprimer le bot</button>
      </div>
    </div>`;
  }

  return `<a class="back-link" href="#/bots">${icon('arrowLeft')} Retour aux bots</a>
    <div class="page-head">
      <span class="bot-avatar" style="width:52px;height:52px;border-radius:15px;font-size:20px;background:linear-gradient(140deg,${esc(bot.color)},${esc(bot.color)}99)">${esc(initials(bot.name))}</span>
      <div>
        <h1 style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">${esc(bot.name)} ${statusPill(bot.runtime?.status || bot.status)}</h1>
        <p class="sub">${esc(bot.description || 'Aucune description.')} · préfixe <b>${esc(bot.prefix)}</b> · créé ${esc(timeAgo(bot.createdAt))}</p>
        <p class="sub">⏱️ En ligne aujourd’hui : <b>${esc(durationLabel(bot.uptime?.todayMs))}</b> · ce mois : <b>${esc(durationLabel(bot.uptime?.monthMs))}</b></p>
        ${state.server?.keepAlive?.enabled
          ? `<p class="sub">🛰️ Serveur maintenu éveillé : ping toutes les ${esc(Math.round((state.server.keepAlive.intervalMs || 300000) / 60000))} min${state.server.keepAlive.lastLatencyMs ? ` · dernière réponse ${esc(state.server.keepAlive.lastLatencyMs)} ms` : ''}</p>`
          : ''}
      </div>
      <div class="page-actions">
        <button class="btn btn-ghost" data-action="test-bot" data-id="${esc(bot.id)}">${icon('play')} Simuler</button>
        <button class="btn btn-primary" data-action="toggle-bot-status" data-id="${esc(bot.id)}">${icon('zap')} ${bot.runtime?.status === 'online' ? 'Déconnecter' : 'Connecter'}</button>
      </div>
    </div>
    <div class="tabs">
      ${tabs.map(([key, label]) => `<button class="tab ${state.botTab === key ? 'active' : ''}" data-action="bot-tab" data-tab="${key}" data-id="${esc(bot.id)}">${label}</button>`).join('')}
    </div>
    ${body}`;
}

/* ------------------------------------------------------------------ */
/* modales & actions : bots                                            */
/* ------------------------------------------------------------------ */

function savedButtonRow(button = {}) {
  const type = button.url ? 'link' : button.label ? 'action' : 'link';
  return `<div class="msg-btn-row">
    <input class="input" data-field="label" maxlength="80" placeholder="Libellé" value="${esc(button.label || '')}">
    <select class="select" data-field="type">
      <option value="link" ${type === 'link' ? 'selected' : ''}>Lien</option>
      <option value="action" ${type === 'action' ? 'selected' : ''}>Réponse</option>
    </select>
    <input class="input ${type === 'link' ? '' : 'is-hidden'}" data-field="url" maxlength="512" placeholder="https://..." value="${esc(button.url || '')}">
    <input class="input ${type === 'action' ? '' : 'is-hidden'}" data-field="response" maxlength="1000" placeholder="Réponse au clic" value="${esc(button.response || '')}">
    <input class="input msg-btn-emoji" data-field="emoji" maxlength="32" placeholder="😀" value="${esc(button.emoji || '')}">
    <select class="select ${type === 'action' ? '' : 'is-hidden'}" data-field="style">
      <option value="primary" ${button.style === 'primary' || !button.style ? 'selected' : ''}>Bleu</option>
      <option value="secondary" ${button.style === 'secondary' ? 'selected' : ''}>Gris</option>
      <option value="success" ${button.style === 'success' ? 'selected' : ''}>Vert</option>
      <option value="danger" ${button.style === 'danger' ? 'selected' : ''}>Rouge</option>
    </select>
    <button type="button" class="mini-btn danger" data-remove-saved-button title="Retirer">${icon('x')}</button>
  </div>`;
}

function mountSavedButtonEditor(form, initialButtons = []) {
  const container = form.querySelector('#savedButtons');
  if (!container) return;
  const syncRow = (row) => {
    const type = row.querySelector('[data-field="type"]').value;
    row.querySelector('[data-field="url"]').classList.toggle('is-hidden', type !== 'link');
    row.querySelector('[data-field="response"]').classList.toggle('is-hidden', type !== 'action');
    row.querySelector('[data-field="style"]').classList.toggle('is-hidden', type !== 'action');
  };
  const addRow = (button = {}) => {
    if (container.children.length >= 5) {
      toast('Maximum 5 boutons par message.', 'error');
      return;
    }
    const wrapper = document.createElement('div');
    wrapper.innerHTML = savedButtonRow(button);
    const row = wrapper.firstElementChild;
    row.querySelector('[data-field="type"]').addEventListener('change', () => syncRow(row));
    row.querySelector('[data-remove-saved-button]').addEventListener('click', () => row.remove());
    container.appendChild(row);
    syncRow(row);
  };
  (initialButtons.length ? initialButtons : [{}]).slice(0, 5).forEach(addRow);
  form.querySelector('[data-add-saved-button]')?.addEventListener('click', () => addRow());
}

function savedMessageModal(bot, message = null) {
  const discordChannels = discordChannelBuckets(bot.discord);
  const channels = discordChannels.live.filter((channel) => channel.type !== 'voice');
  const embed = message?.embed || {};
  const hasEmbed = Boolean(embed.title || embed.description || embed.footer || embed.image || embed.thumbnail);
  const form = openModal({
    title: message ? 'Modifier le message' : 'Nouveau message',
    subtitle: 'Écris, sauvegarde, puis envoie quand tu veux.',
    wide: true,
    submitLabel: message ? 'Enregistrer' : 'Sauvegarder le message',
    body: `
      <div class="field">
        <label for="savedName">Nom interne</label>
        <input class="input" id="savedName" name="name" maxlength="80" value="${esc(message?.name || '')}" placeholder="Annonce de lancement">
      </div>
      <div class="field">
        <label for="savedChannelName">Salon Discord</label>
        <div class="form-row">
          <select class="select" name="channelId">
            <option value="">Choisir un salon…</option>
            ${channels
              .map(
                (channel) => `<option value="${esc(channel.id)}" data-name="${esc(channel.name)}" ${
                  message?.channelId === channel.id || (!message?.channelId && message?.channelName === channel.name) ? 'selected' : ''
                }>#${esc(channel.name)}${channel.category ? ` · ${esc(channel.category)}` : ''}</option>`,
              )
              .join('')}
          </select>
          <input class="input" id="savedChannelName" name="channelName" list="savedChannelSuggestions" value="${esc(message?.channelName || '')}" placeholder="#annonces">
        </div>
        <div class="hint">Choisis un salon synchronisé, ou écris son nom / son ID.</div>
        <datalist id="savedChannelSuggestions">
          ${channels.map((channel) => `<option value="${esc(channel.name)}"></option>`).join('')}
        </datalist>
      </div>
      <div class="field">
        <label for="savedContent">Message</label>
        <textarea class="textarea" id="savedContent" name="content" rows="5" maxlength="2000" placeholder="Bonjour à tous ! Voici les annonces du jour…">${esc(message?.content || '')}</textarea>
      </div>
      <details class="msg-embed" ${hasEmbed ? 'open' : ''}>
        <summary>Ajouter un embed (titre, description, couleur, image…)</summary>
        <div class="form-row">
          <div class="field">
            <label for="savedEmbedTitle">Titre</label>
            <input class="input" id="savedEmbedTitle" name="embedTitle" maxlength="256" value="${esc(embed.title || '')}" placeholder="Annonce importante">
          </div>
          <div class="field">
            <label for="savedEmbedColor">Couleur</label>
            <input class="input" id="savedEmbedColor" name="embedColor" type="color" value="${esc(embed.color || '#7c5cff')}">
          </div>
        </div>
        <div class="field">
          <label for="savedEmbedDescription">Description</label>
          <textarea class="textarea" id="savedEmbedDescription" name="embedDescription" rows="3" maxlength="4096" placeholder="Le texte de l’embed…">${esc(embed.description || '')}</textarea>
        </div>
        <div class="form-row">
          <div class="field">
            <label for="savedEmbedFooter">Pied de page</label>
            <input class="input" id="savedEmbedFooter" name="embedFooter" maxlength="2048" value="${esc(embed.footer || '')}" placeholder="KyllBot Studio">
          </div>
          <div class="field">
            <label for="savedEmbedImage">Image (URL)</label>
            <input class="input" id="savedEmbedImage" name="embedImage" maxlength="512" value="${esc(embed.image || '')}" placeholder="https://...">
          </div>
        </div>
        <div class="field">
          <label for="savedEmbedThumbnail">Miniature (URL)</label>
          <input class="input" id="savedEmbedThumbnail" name="embedThumbnail" maxlength="512" value="${esc(embed.thumbnail || '')}" placeholder="https://...">
        </div>
      </details>
      <div class="msg-buttons-head">
        <label>Boutons</label>
        <button type="button" class="btn btn-ghost btn-sm" data-add-saved-button>${icon('plus')} Ajouter un bouton</button>
      </div>
      <div class="msg-buttons" id="savedButtons"></div>
      <p class="hint">Un bouton « lien » ouvre une URL. Un bouton « réponse » répond au clic avec le texte prévu. Maximum 5 boutons.</p>
    `,
    onSubmit: async (formData) => {
      const select = form.querySelector('select[name="channelId"]');
      const selectedOption = select?.selectedOptions?.[0];
      let channelId = String(formData.get('channelId') || '').trim();
      let channelName = String(formData.get('channelName') || '').trim().replace(/^#/, '');
      if (!channelName && selectedOption?.dataset?.name) channelName = selectedOption.dataset.name;
      if (channelId && channelName && selectedOption?.dataset?.name && channelName.toLowerCase() !== selectedOption.dataset.name.toLowerCase()) {
        channelId = '';
      }
      const buttons = [...form.querySelectorAll('.msg-btn-row')]
        .map((row) => {
          const label = String(row.querySelector('[data-field="label"]')?.value || '').trim();
          if (!label) return null;
          const type = row.querySelector('[data-field="type"]')?.value || 'link';
          const url = String(row.querySelector('[data-field="url"]')?.value || '').trim();
          const response = String(row.querySelector('[data-field="response"]')?.value || '').trim();
          if (type === 'link' && !/^https?:\/\/\S+$/i.test(url)) {
            throw new Error(`Le bouton « ${label} » doit avoir une URL qui commence par http:// ou https://.`);
          }
          if (type === 'action' && !response) {
            throw new Error(`Renseigne la réponse du bouton « ${label} ».`);
          }
          return {
            label,
            emoji: String(row.querySelector('[data-field="emoji"]')?.value || '').trim(),
            style: row.querySelector('[data-field="style"]')?.value || 'primary',
            url: type === 'link' ? url : '',
            response: type === 'action' ? response : '',
            ephemeral: true,
          };
        })
        .filter(Boolean);
      const payload = {
        name: String(formData.get('name') || '').trim(),
        channelId,
        channelName,
        content: String(formData.get('content') || '').trim(),
        embed: {
          title: String(formData.get('embedTitle') || '').trim(),
          description: String(formData.get('embedDescription') || '').trim(),
          color: String(formData.get('embedColor') || '#7c5cff').trim(),
          footer: String(formData.get('embedFooter') || '').trim(),
          image: String(formData.get('embedImage') || '').trim(),
          thumbnail: String(formData.get('embedThumbnail') || '').trim(),
        },
        buttons,
      };
      const hasEmbedContent = Boolean(
        payload.embed.title || payload.embed.description || payload.embed.footer || payload.embed.image || payload.embed.thumbnail,
      );
      if (!payload.content && !hasEmbedContent && !buttons.length) {
        throw new Error('Écris un message, un embed ou ajoute au moins un bouton.');
      }
      await api(
        message ? `/api/bots/${bot.id}/messages/${message.id}` : `/api/bots/${bot.id}/messages`,
        { method: message ? 'PATCH' : 'POST', body: JSON.stringify(payload) },
      );
      await refresh();
      toast(message ? 'Message mis à jour.' : 'Message sauvegardé.');
    },
  });

  const channelSelect = form.querySelector('select[name="channelId"]');
  channelSelect?.addEventListener('change', () => {
    const option = channelSelect.selectedOptions[0];
    const input = form.querySelector('#savedChannelName');
    if (option?.value && option.dataset.name && input) input.value = option.dataset.name;
  });
  mountSavedButtonEditor(form, message?.buttons || []);
  return form;
}

function scheduledMessageModal(bot, message = null) {
  const server = activeBotServer(bot);
  const serverName = server?.guildName || server?.name || 'Aucun serveur';
  const discordChannels = discordChannelBuckets(bot.discord);
  const channels = discordChannels.live.filter((channel) => channel.type !== 'voice');
  const days = Array.isArray(message?.days) ? message.days : [0, 1, 2, 3, 4, 5, 6];
  const dayOptions = [
    [1, 'Lun'],
    [2, 'Mar'],
    [3, 'Mer'],
    [4, 'Jeu'],
    [5, 'Ven'],
    [6, 'Sam'],
    [0, 'Dim'],
  ];
  const form = openModal({
    title: message ? 'Modifier le message programmé' : 'Nouveau message programmé',
    subtitle: 'Choisis le salon, l’heure fixe et les jours d’envoi.',
    submitLabel: message ? 'Enregistrer' : 'Programmer le message',
    body: `
      <div class="field">
        <label>Serveur du message</label>
        <input class="input" value="${esc(serverName)}" disabled>
      </div>
      <div class="field">
        <label for="schedLabel">Nom du message</label>
        <input class="input" id="schedLabel" name="label" maxlength="80" value="${esc(message?.label || '')}" placeholder="Annonce du lundi">
      </div>
      <div class="field">
        <label for="schedChannelName">Salon Discord</label>
        <div class="form-row">
          <select class="select" name="channelId">
            <option value="">Choisir un salon…</option>
            ${channels
              .map(
                (channel) => `<option value="${esc(channel.id)}" data-name="${esc(channel.name)}" ${
                  message?.channelId === channel.id || (!message?.channelId && message?.channelName === channel.name) ? 'selected' : ''
                }>#${esc(channel.name)}${channel.category ? ` · ${esc(channel.category)}` : ''}</option>`,
              )
              .join('')}
          </select>
          <input class="input" id="schedChannelName" name="channelName" list="scheduledChannelSuggestions" value="${esc(message?.channelName || '')}" placeholder="#annonces">
        </div>
        <div class="hint">Choisis un salon synchronisé, ou écris son nom / son ID. Le bot doit avoir la permission d’envoyer dans ce salon.</div>
        <datalist id="scheduledChannelSuggestions">
          ${channels.map((channel) => `<option value="${esc(channel.name)}"></option>`).join('')}
        </datalist>
      </div>
      <div class="form-row">
        <div class="field">
          <label for="schedTime">Heure fixe</label>
          <input class="input" id="schedTime" name="time" type="time" value="${esc(message?.time || '09:00')}" required>
        </div>
        <div class="field">
          <label for="schedTimezone">Fuseau horaire</label>
          <input class="input" id="schedTimezone" name="timezone" value="${esc(message?.timezone || 'Europe/Paris')}" placeholder="Europe/Paris">
        </div>
      </div>
      <div class="field">
        <label>Jours d’envoi</label>
        <div class="sched-days">
          ${dayOptions
            .map(
              ([value, label]) => `<label class="sched-day"><input type="checkbox" name="days" value="${value}" ${
                days.includes(value) ? 'checked' : ''
              }> <span>${label}</span></label>`,
            )
            .join('')}
        </div>
        <div class="hint">Laisse tous les jours cochés pour un envoi quotidien.</div>
      </div>
      <div class="field">
        <label for="schedContent">Message à envoyer</label>
        <textarea class="textarea" id="schedContent" name="content" rows="5" maxlength="2000" required placeholder="Bonjour à tous ! Voici les annonces du jour…">${esc(message?.content || '')}</textarea>
      </div>
      <label class="check-row"><input type="checkbox" name="enabled" ${message?.enabled !== false ? 'checked' : ''}> <span>Message actif</span></label>
      <p class="hint">Le message est envoyé par le bot Discord, pas par KyllBot Studio. Les mentions sont désactivées pour éviter les pings involontaires.</p>
    `,
    onSubmit: async (formData) => {
      const select = form.querySelector('select[name="channelId"]');
      const selectedOption = select?.selectedOptions?.[0];
      let channelId = String(formData.get('channelId') || '').trim();
      let channelName = String(formData.get('channelName') || '').trim().replace(/^#/, '');
      if (!channelName && selectedOption?.dataset?.name) channelName = selectedOption.dataset.name;
      if (channelId && channelName && selectedOption?.dataset?.name && channelName.toLowerCase() !== selectedOption.dataset.name.toLowerCase()) {
        channelId = '';
      }
      const selectedDays = [...form.querySelectorAll('input[name="days"]:checked')].map((input) => Number(input.value));
      const payload = {
        label: String(formData.get('label') || '').trim(),
        serverId: message?.serverId || server?.id || '',
        channelId,
        channelName,
        time: String(formData.get('time') || '').trim(),
        timezone: String(formData.get('timezone') || 'Europe/Paris').trim(),
        days: selectedDays,
        content: String(formData.get('content') || '').trim(),
        enabled: formData.get('enabled') === 'on',
      };
      await api(
        message ? `/api/bots/${bot.id}/scheduled-messages/${message.id}` : `/api/bots/${bot.id}/scheduled-messages`,
        { method: message ? 'PATCH' : 'POST', body: JSON.stringify(payload) },
      );
      await refresh();
      toast(message ? 'Message programmé mis à jour.' : 'Message programmé ajouté.');
    },
  });

  const channelSelect = form.querySelector('select[name="channelId"]');
  channelSelect?.addEventListener('change', () => {
    const option = channelSelect.selectedOptions[0];
    const input = form.querySelector('#schedChannelName');
    if (option?.value && option.dataset.name && input) input.value = option.dataset.name;
  });
  return form;
}

function newBotModal() {
  openModal({
    title: 'Créer un bot',
    subtitle: 'Vous pourrez ajouter vos commandes et automatisations juste après.',
    submitLabel: 'Créer le bot',
    body: `
      <div class="field"><label for="nbName">Nom du bot</label><input class="input" id="nbName" name="name" placeholder="KyllBot Communauté" required></div>
      <div class="token-callout">
        <b>${icon('key')} Token Discord — la clé qui connecte ton bot</b>
        <p>Le token relie ton bot à Discord. Sans token, tu peux préparer le bot mais il ne sera pas en ligne. Tu pourras l’ajouter plus tard dans <b>Paramètres → Connexion Discord</b>.</p>
        <a href="https://discord.com/developers/applications" target="_blank" rel="noopener">Ouvrir le portail développeur Discord</a>
        <ol>
          <li>Crée une application, puis ouvre l’onglet <b>Bot</b>.</li>
          <li>Clique sur <b>Reset Token</b> et copie le token.</li>
          <li>Colle-le ci-dessous. Ne le partage jamais et ne le mets jamais sur GitHub.</li>
        </ol>
      </div>
      <div class="field">
        <label for="nbToken">Token du bot Discord <span class="muted-small">(fortement recommandé)</span></label>
        <div class="form-row">
          <input class="input" id="nbToken" name="token" type="password" placeholder="Collez le token depuis le portail développeur Discord" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
          <button type="button" class="btn btn-ghost btn-sm" data-token-toggle="nbToken">Afficher</button>
        </div>
        <div class="hint">Le token est le mot de passe du bot : il est vérifié auprès de Discord, chiffré (AES-256-GCM) et n’est jamais réaffiché. S’il est refusé, le bot est quand même créé : tu pourras le corriger ensuite.</div>
      </div>
      <div class="field"><label for="nbDesc">Description</label><textarea class="textarea" id="nbDesc" name="description" placeholder="Ce que fait votre bot, en une phrase."></textarea></div>
      <div class="form-row">
        <div class="field"><label for="nbPrefix">Préfixe</label><input class="input" id="nbPrefix" name="prefix" value="!" maxlength="4"></div>
        <div class="field"><label for="nbColor">Couleur</label><input class="input" id="nbColor" name="color" type="color" value="#7c5cff"></div>
      </div>
      <div class="field"><label for="nbTags">Étiquettes</label><input class="input" id="nbTags" name="tags" placeholder="Communauté, Modération"></div>
    `,
    onSubmit: async (formData) => {
      const data = await api('/api/bots', {
        method: 'POST',
        body: JSON.stringify({
          name: formData.get('name'),
          description: formData.get('description'),
          prefix: formData.get('prefix'),
          color: formData.get('color'),
          token: String(formData.get('token') || '').trim() || undefined,
          tags: String(formData.get('tags') || '')
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
        }),
      });
      await refresh();
      toast(
        data.bot?.hasToken
          ? 'Bot créé et token enregistré. Il peut maintenant se connecter à Discord.'
          : 'Bot créé. Ajoute son token dans Paramètres → Connexion Discord pour le mettre en ligne.',
        data.bot?.hasToken ? 'success' : 'info',
      );
    },
  });
}

function commandNameSlug(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

const COMMAND_PRESETS = [
  {
    key: 'welcome',
    label: 'Bienvenue',
    name: 'bienvenue',
    description: "Affiche le message d'accueil",
    response: 'Bienvenue {user} sur **{server}** !',
    embed: { title: 'Bienvenue !', description: 'Passe lire les règles, puis présente-toi dans #présentations.', color: '#7c5cff', footer: 'KyllBot Studio' },
  },
  {
    key: 'rules',
    label: 'Règles',
    name: 'regles',
    description: 'Rappelle les règles du serveur',
    response: '',
    embed: { title: 'Règles du serveur', description: '1. Respect · 2. Pas de spam · 3. Pas de publicité non autorisée.', color: '#22d3ee', footer: 'KyllBot Studio' },
  },
  {
    key: 'ping',
    label: 'Ping',
    name: 'ping',
    description: 'Affiche la latence du bot',
    response: 'Pong ! Latence : **{latency} ms**.',
    embed: { title: '', description: '', color: '#7c5cff', footer: 'KyllBot Studio' },
  },
  {
    key: 'help',
    label: 'Aide',
    name: 'aide',
    description: 'Liste les commandes disponibles',
    response: '',
    embed: { title: 'Commandes disponibles', description: '/bienvenue · /regles · /ticket · /rank · /ping', color: '#a3e635', footer: 'KyllBot Studio' },
  },
  {
    key: 'ticket',
    label: 'Ticket',
    name: 'ticket',
    description: 'Ouvre un ticket de support',
    response: 'Ticket ouvert : un membre du staff arrive.',
    embed: { title: 'Support', description: 'Décris ton problème, un membre du staff te répondra ici.', color: '#f472b6', footer: 'Support' },
  },
  {
    key: 'poll',
    label: 'Sondage',
    name: 'sondage',
    description: 'Lance un sondage rapide',
    response: '',
    embed: { title: 'Sondage', description: 'Réagis avec ✅ pour oui ou ❌ pour non.', color: '#fbbf24', footer: 'KyllBot Studio' },
  },
  {
    key: 'rank',
    label: 'Niveau',
    name: 'rank',
    description: 'Affiche le niveau et l’XP',
    response: '{user} est niveau **{level}** avec **{xp} XP**.',
    embed: { title: '', description: '', color: '#7c5cff', footer: 'KyllBot Studio' },
  },
  {
    key: 'announce',
    label: 'Annonce',
    name: 'annonce',
    description: 'Publie une annonce',
    response: '',
    embed: { title: '📢 Annonce', description: 'Votre annonce ici.', color: '#7c5cff', footer: 'Staff' },
  },
  {
    key: 'verification',
    label: 'Vérification',
    name: 'verifier',
    description: 'Demande au membre de valider les règles',
    response: '',
    embed: { title: '✅ Vérification', description: 'Clique sur le bouton ci-dessous pour confirmer que tu as lu les règles.', color: '#22d3ee', footer: 'KyllBot Studio' },
  },
  {
    key: 'giveaway',
    label: 'Giveaway',
    name: 'giveaway',
    description: 'Lance un tirage au sort',
    response: '',
    embed: { title: '🎁 Giveaway', description: 'Réagis avec 🎉 pour participer. Fin dans 24 h !', color: '#f472b6', footer: 'KyllBot Studio' },
  },
  {
    key: 'dm',
    label: 'Message privé',
    name: 'mp',
    description: 'Envoie un message privé au membre',
    response: 'Un message privé vient de t’être envoyé.',
    embed: { title: '💬 Message privé', description: 'Ce message est visible uniquement par toi.', color: '#a3e635', footer: 'KyllBot Studio' },
  },
  {
    key: 'stats',
    label: 'Statistiques',
    name: 'stats',
    description: 'Affiche les statistiques du serveur',
    response: '**{server}** · Niveau **{level}** · **{xp} XP**',
    embed: { title: '📊 Statistiques', description: 'Membres actifs, messages et progression de la communauté.', color: '#7c5cff', footer: 'KyllBot Studio' },
  },
  {
    key: 'invite',
    label: 'Invitation',
    name: 'invitation',
    description: 'Partage le lien d’invitation du serveur',
    response: 'Rejoins-nous sur **{server}** !',
    embed: { title: '🔗 Invitation', description: 'Partage ce lien avec tes amis.', color: '#fbbf24', footer: 'KyllBot Studio' },
  },
  {
    key: 'say',
    label: 'Dire',
    name: 'dire',
    description: 'Fait parler le bot dans le salon',
    response: '📣 **{user}** : {message}',
    embed: { title: '', description: '', color: '#7c5cff', footer: 'KyllBot Studio' },
  },
  {
    key: 'serverinfo',
    label: 'Infos serveur',
    name: 'serveur',
    description: 'Affiche les informations du serveur',
    response: '',
    embed: { title: '🏠 {server}', description: 'Membres, salons et rôles du serveur.', color: '#22d3ee', footer: 'KyllBot Studio' },
  },
  {
    key: 'userinfo',
    label: 'Infos membre',
    name: 'profil',
    description: 'Affiche le profil d’un membre',
    response: '**{user}** · Niveau **{level}** · **{xp} XP**',
    embed: { title: '👤 Profil', description: 'Pseudo, rôle et progression du membre.', color: '#a3e635', footer: 'KyllBot Studio' },
  },
  {
    key: 'avatar',
    label: 'Avatar',
    name: 'avatar',
    description: 'Affiche l’avatar d’un membre',
    response: '',
    embed: { title: '🖼️ Avatar', description: 'Avatar de {user}', color: '#7c5cff', footer: 'KyllBot Studio' },
  },
  {
    key: 'suggest',
    label: 'Suggestion',
    name: 'suggestion',
    description: 'Ouvre une suggestion communautaire',
    response: '',
    embed: { title: '💡 Suggestion', description: 'Décris ton idée. Les membres voteront avec ✅ ou ❌.', color: '#fbbf24', footer: 'Communauté' },
  },
  {
    key: 'report',
    label: 'Signaler',
    name: 'signaler',
    description: 'Signale un membre au staff',
    response: 'Merci, ton signalement a été transmis au staff.',
    embed: { title: '🚨 Signalement', description: 'Décris le problème et mentionne le membre concerné.', color: '#f87171', footer: 'Staff' },
  },
  {
    key: 'coinflip',
    label: 'Pile ou face',
    name: 'pileouface',
    description: 'Lance une pièce',
    response: '🪙 **Pile !**',
    cooldown: 3,
    variantMode: true,
    variants: ['🪙 **Pile !**', '🪙 **Face !**'],
    embed: { title: '', description: '', color: '#fbbf24', footer: 'KyllBot Studio' },
  },
  {
    key: 'presentation',
    label: 'Présentation',
    name: 'presentation',
    description: 'Invite les nouveaux à se présenter',
    response: '',
    embed: { title: '👋 Présente-toi', description: 'Dis-nous ton prénom, ce que tu aimes et comment tu as connu le serveur.', color: '#22d3ee', footer: 'Communauté' },
  },
  {
    key: 'roles',
    label: 'Rôles',
    name: 'roles',
    description: 'Explique comment obtenir les rôles',
    response: '',
    embed: { title: '🎭 Rôles disponibles', description: 'Choisis tes rôles dans #rôles ou demande au staff. Les rôles donnent accès aux salons et aux annonces.', color: '#7c5cff', footer: 'KyllBot Studio' },
  },
  {
    key: 'recruitment',
    label: 'Recrutement',
    name: 'recrutement',
    description: 'Affiche les postes ouverts dans l’équipe',
    response: '',
    embed: { title: '📣 On recrute !', description: 'Envoie ta candidature au staff avec ton pseudo, ton âge et tes disponibilités.', color: '#a3e635', footer: 'Staff' },
  },
  {
    key: 'service',
    label: 'Prise de service',
    name: 'service',
    description: 'Démarre ou arrête le pointage',
    response: '⏱️ Service enregistré pour **{user}**. Utilise /service pour voir ton temps.',
    embed: { title: '', description: '', color: '#22d3ee', footer: 'KyllBot Studio' },
  },
  {
    key: 'bug',
    label: 'Signaler un bug',
    name: 'bug',
    description: 'Ouvre un rapport de bug pour le staff',
    response: '',
    embed: { title: '🐛 Signaler un bug', description: 'Décris ce qui ne marche pas, l’endroit et ce que tu attendais. Une capture aide beaucoup.', color: '#f87171', footer: 'Support' },
  },
  {
    key: 'idea',
    label: 'Proposer une idée',
    name: 'idee',
    description: 'Recueille les idées de la communauté',
    response: '',
    embed: { title: '💡 Une idée ?', description: 'Explique ton idée et pourquoi elle serait utile. Les membres voteront avec ✅ ou ❌.', color: '#fbbf24', footer: 'Communauté' },
  },
  {
    key: 'resources',
    label: 'Ressources',
    name: 'ressources',
    description: 'Partage les liens et outils utiles',
    response: '',
    embed: { title: '📚 Ressources utiles', description: 'Retrouve ici les guides, les liens et les outils recommandés par la communauté.', color: '#67e8f9', footer: 'KyllBot Studio' },
  },
  {
    key: 'reminder',
    label: 'Rappel',
    name: 'rappel',
    description: 'Crée un rappel simple',
    response: '⏰ Rappel enregistré pour **{user}**.',
    embed: { title: '⏰ Rappel', description: 'Dis-moi quoi te rappeler et quand. Exemple : « demain 18 h, réunion »', color: '#fcd34d', footer: 'KyllBot Studio' },
  },
  {
    key: 'support',
    label: 'Support',
    name: 'support',
    description: 'Guide vers le support',
    response: 'Besoin d’aide ? Ouvre un ticket dans #support, un membre de l’équipe arrive.',
    embed: { title: '🎫 Support', description: 'Décris ton problème, joins une capture et indique l’heure.', color: '#a3e635', footer: 'KyllBot Studio' },
  },
  {
    key: 'daily',
    label: 'Récompense quotidienne',
    name: 'quotidien',
    description: 'Rappelle la récompense quotidienne',
    response: '🎁 {user}, ta récompense quotidienne t’attend ! Reviens chaque jour pour gagner des crédits.',
    embed: { title: '🎁 Récompense quotidienne', description: 'Ouvre le tableau de bord pour réclamer tes crédits et débloquer des avantages.', color: '#fbbf24', footer: 'KyllBot Studio' },
  },
  {
    key: 'eightball',
    label: 'Boule de cristal',
    name: 'boule',
    description: 'Pose une question fermée',
    response: '🎱 La boule réfléchit…',
    embed: { title: '', description: '', color: '#7c5cff', footer: 'KyllBot Studio' },
    cooldown: 4,
    variantMode: true,
    variants: ['🎱 Oui, absolument !', '🎱 Non, pas maintenant.', '🎱 Peut-être… demande plus tard.', '🎱 C’est certain.', '🎱 Les astres disent non.', '🎱 Très bonne idée !'],
  },
];

const COMMAND_PRESET_PACK = ['welcome', 'rules', 'help', 'ticket', 'rank'];


function commandPresetModal(bot) {
  const server = activeBotServer(bot);
  const where = server ? server.guildName || server.name || 'ce serveur' : 'le serveur actif';
  openModal({
    title: 'Actions prêtes à l’emploi',
    subtitle: `${COMMAND_PRESETS.length} commandes complètes. Un clic crée la commande sur ${where}.`,
    wide: true,
    hideFooter: true,
    body: `<div class="preset-picker">
      <div class="preset-picker-head">
        <p class="hint">Tu pourras modifier chaque commande juste après.</p>
        <button type="button" class="btn btn-ghost btn-sm" data-preset-pack>${icon('plus')} Ajouter le pack essentiel</button>
      </div>
      <div class="preset-picker-grid">
        ${COMMAND_PRESETS.map(
          (preset) => `<button type="button" class="preset-tile" data-preset-key="${esc(preset.key)}">
            <b>/${esc(preset.name)}</b>
            <small>${esc(preset.description)}</small>
          </button>`,
        ).join('')}
      </div>
    </div>`,
  });

  const form = document.getElementById('modalForm');
  if (!form) return;
  form.querySelectorAll('[data-preset-key]').forEach((button) => {
    button.addEventListener('click', async () => {
      button.disabled = true;
      if (await addQuickCommand(bot.id, button.dataset.presetKey)) closeModal();
      else button.disabled = false;
    });
  });
  form.querySelector('[data-preset-pack]')?.addEventListener('click', async (event) => {
    const packButton = event.currentTarget;
    packButton.disabled = true;
    if (await addQuickCommandPack(bot.id)) closeModal();
    else packButton.disabled = false;
  });
}


const BOT_INVITE_PERMISSIONS = '1100454816983';

function botInviteUrl(bot, guildId = '') {
  const appId = String(bot?.discordAccount?.id || bot?.runtime?.userId || '').trim();
  if (!/^\d{17,20}$/.test(appId)) return '';
  const guild = guildId ? `&guild_id=${encodeURIComponent(guildId)}&disable_guild_select=true` : '';
  return `https://discord.com/oauth2/authorize?client_id=${appId}&permissions=${BOT_INVITE_PERMISSIONS}&scope=bot%20applications.commands${guild}`;
}

function botDiscordServers(bot) {
  const discord = bot?.discord || {};
  return Array.isArray(discord.servers) && discord.servers.length ? discord.servers : discord.guildId ? [discord] : [];
}

function activeBotServer(bot) {
  const discord = bot?.discord || {};
  const servers = botDiscordServers(bot);
  const key = discord.activeGuildId || discord.guildId || '';
  return servers.find((server) => server.id === key || server.guildId === key) || servers[0] || null;
}

function builderServers(bot) {
  const found = new Map();
  for (const guild of bot?.discordAccount?.guilds || []) {
    if (!/^\d{17,20}$/.test(String(guild.id || ''))) continue;
    found.set(String(guild.id), { id: String(guild.id), name: guild.name || 'Serveur Discord', configured: false });
  }
  for (const server of botDiscordServers(bot)) {
    if (!/^\d{17,20}$/.test(String(server.guildId || ''))) continue;
    found.set(String(server.guildId), {
      id: String(server.guildId),
      name: server.guildName || server.name || 'Serveur Discord',
      configured: true,
    });
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

function itemServerKey(bot, item) {
  const key = String(item?.serverId || '').trim();
  if (!key) return activeBotServer(bot)?.id || '';
  const found = botDiscordServers(bot).find((server) => server.id === key || server.guildId === key);
  return found?.id || '';
}

async function openBotGuildsModal(bot) {
  try {
    const data = await api(`/api/bots/${bot.id}/discord/guilds`);
    const guilds = data.guilds || [];
    const body = guilds.length
      ? `<p class="hint">Serveurs où le bot est déjà présent. Clique sur « Ajouter au site » pour synchroniser les salons, les rôles et les commandes.</p>
        <div class="server-list">${guilds
          .map(
            (guild) => `<div class="server-item">
              <div class="server-card">
                <span class="server-avatar">${esc((guild.name || 'S').slice(0, 1).toUpperCase())}</span>
                <span class="server-main"><b>${esc(guild.name)}</b><small>${guild.owner ? 'Tu es propriétaire' : 'Serveur du bot'}${guild.configured ? ' · ajouté au site' : ' · pas encore ajouté'}</small></span>
                ${
                  guild.configured
                    ? '<span class="pill green">Sur le site</span>'
                    : `<button type="button" class="btn btn-primary btn-sm" data-action="bot-connect-server" data-id="${esc(bot.id)}" data-guild="${esc(guild.id)}" data-close-modal="1">Ajouter au site</button>`
                }
              </div>
              ${
                guild.configured
                  ? `<button type="button" class="mini-btn danger server-remove" data-action="remove-server" data-id="${esc(bot.id)}" data-guild="${esc(guild.id)}" title="Retirer ce serveur du site (le bot reste sur Discord)" aria-label="Retirer ${esc(guild.name)} du site">${icon('trash')}</button>`
                  : ''
              }
            </div>`,
          )
          .join('')}</div>
        <p class="hint">La corbeille retire le serveur de KyllBot Studio uniquement : le bot reste membre du serveur sur Discord. Si le serveur de ton ami n’apparaît pas, clique d’abord sur « Ajouter le bot », choisis son serveur, puis rouvre cette fenêtre.</p>`
      : `<div class="empty" style="padding:24px 18px"><div class="ic">${icon('users')}</div><h3>Aucun serveur trouvé</h3><p>Ajoute d’abord le bot avec le bouton « Ajouter le bot », puis rouvre « Serveurs où le bot est ».</p></div>`;
    openModal({
      title: 'Serveurs où le bot est',
      subtitle: 'Ajoute un serveur au site ou retire-le sans toucher à Discord.',
      body,
      hideFooter: true,
      wide: true,
    });
  } catch (error) {
    toast(error.message, 'error');
  }
}

function commandVariants(command) {
  return Array.isArray(command?.variants) ? command.variants.filter((variant) => variant?.text) : [];
}

function commandPreviewText(command) {
  const variants = commandVariants(command);
  if (command?.variantMode && variants.length) return variants[0].text;
  return command?.response || '';
}

function commandVariantRow(variant = {}) {
  return `<div class="command-variant-row" data-command-variant>
    <span class="variant-badge">V</span>
    <div class="variant-main">
      <textarea class="textarea" rows="2" name="variantText" placeholder="Texte de la variante">${esc(variant.text || '')}</textarea>
      <div class="variant-meta">
        <label>Poids <input class="input" type="number" name="variantWeight" min="1" max="100" value="${esc(variant.weight || 1)}"></label>
      </div>
    </div>
    <input type="hidden" name="variantId" value="${esc(variant.id || '')}">
    <button type="button" class="mini-btn danger" data-remove-command-variant title="Supprimer">${icon('x')}</button>
  </div>`;
}

function commandModal(bot, command) {
  const value = command || {
    name: '',
    description: '',
    response: '',
    cooldown: 3,
    variants: [],
    variantMode: false,
    embed: { title: '', description: '', color: bot.color || '#7c5cff', footer: 'KyllBot Studio' },
  };
  const initialVariants = commandVariants(value);
  const servers = botDiscordServers(bot);
  const activeServer = activeBotServer(bot);
  const editingServer = command
    ? servers.find((server) => server.id === command.serverId || server.guildId === command.serverId) || null
    : null;
  const targetServerId = editingServer?.id || command?.serverId || activeServer?.id || '';
  const serverField = command
    ? `<div class="field">
        <label>Serveur de la commande</label>
        <input class="input" value="${esc(editingServer?.guildName || editingServer?.name || 'Serveur introuvable')}" disabled>
        <div class="hint">Le serveur ne change pas quand tu modifies une commande. Utilise « Déplacer » pour la transférer vers un autre serveur.</div>
      </div>`
    : `<div class="field">
        <label for="cServer">Serveur cible</label>
        <select class="select" id="cServer" name="serverId" ${servers.length ? '' : 'disabled'}>
          ${
            servers.length
              ? servers
                  .map(
                    (server) =>
                      `<option value="${esc(server.id)}" ${
                        server.id === targetServerId || server.guildId === targetServerId ? 'selected' : ''
                      }>${esc(server.guildName || server.name || 'Serveur Discord')}${server.guildId ? '' : ' (non connecté)'}</option>`,
                  )
                  .join('')
              : '<option value="">Aucun serveur configuré</option>'
          }
        </select>
        <div class="hint">La commande sera créée uniquement sur ce serveur. Elle restera invisible sur les autres.</div>
      </div>`;

  const form = openModal({
    title: command ? 'Modifier la commande' : 'Nouvelle commande',
    subtitle: 'Prévisualisez le rendu Discord en direct. La commande est liée à un seul serveur.',
    wide: true,
    submitLabel: command ? 'Enregistrer' : 'Créer la commande',
    body: `
      ${serverField}
      <div class="field">
        <label for="cPreset">Action prête à l’emploi</label>
        <select class="select" id="cPreset">
          <option value="">Choisir une action… (${COMMAND_PRESETS.length})</option>
          ${COMMAND_PRESETS.map((preset) => `<option value="${esc(preset.key)}">${esc(preset.label)} · /${esc(preset.name)}</option>`).join('')}
        </select>
        <div class="hint">Un choix remplit le formulaire, puis adapte le texte.</div>
      </div>
      <div class="form-row">
        <div class="field"><label for="cName">Nom</label><input class="input" id="cName" name="name" placeholder="bienvenue" value="${esc(value.name)}" required autocomplete="off"><div class="hint" id="cmdNameHint">Nom final : /...</div></div>
        <div class="field"><label for="cCooldown">Cooldown (secondes)</label><input class="input" id="cCooldown" name="cooldown" type="number" min="0" max="600" value="${esc(value.cooldown)}"></div>
      </div>
      <div class="field"><label for="cDesc">Description</label><input class="input" id="cDesc" name="description" maxlength="100" placeholder="Affiche le message d'accueil" value="${esc(value.description)}"><div class="hint">100 caractères maximum, comme dans Discord.</div></div>
      <div class="field"><label for="cResp">Réponse texte</label><textarea class="textarea" id="cResp" name="response" placeholder="Bienvenue {user} sur {server} !">${esc(value.response)}</textarea><div class="hint">Variables disponibles : {user}, {server}, {level}, {xp}. Au-delà de 2000 caractères, la réponse est envoyée en plusieurs messages.</div></div>
      <div class="field">
        <div class="variant-editor-head">
          <b>Variantes de réponse</b>
          <span class="pill gray" id="cmdVariantCount">0 variante</span>
        </div>
        <label class="check-row" style="margin:8px 0"><input type="checkbox" name="variantMode" ${value.variantMode ? 'checked' : ''}> <span>Choisir une variante au hasard à chaque utilisation</span></label>
        <p class="hint">Ajoute plusieurs textes : le bot en tire un au hasard selon son poids. Si l'option est désactivée, la réponse texte ci-dessus est utilisée. Les textes longs sont découpés automatiquement en plusieurs messages.</p>
        <div class="variants" id="cmdVariants">${initialVariants.map((variant) => commandVariantRow(variant)).join('')}</div>
        <button type="button" class="link-btn" id="cmdAddVariant" style="margin-top:8px">${icon('plus')} Ajouter une variante</button>
      </div>
      <div class="form-row">
        <div class="field"><label for="eTitle">Titre de l'embed</label><input class="input" id="eTitle" name="embedTitle" value="${esc(value.embed.title)}"></div>
        <div class="field"><label for="eColor">Couleur de l'embed</label><input class="input" id="eColor" name="embedColor" type="color" value="${esc(value.embed.color)}"></div>
      </div>
      <div class="field"><label for="eDesc">Description de l'embed</label><textarea class="textarea" id="eDesc" name="embedDescription">${esc(value.embed.description)}</textarea></div>
      <div class="field"><label for="eFooter">Pied de page</label><input class="input" id="eFooter" name="embedFooter" value="${esc(value.embed.footer)}"></div>
      <div class="field"><label>Aperçu Discord</label><div class="modal-preview" id="cmdPreview"></div></div>
    `,
    onSubmit: async (formData) => {
      const variantIds = formData.getAll('variantId');
      const variantTexts = formData.getAll('variantText');
      const variantWeights = formData.getAll('variantWeight');
      const variants = variantTexts
        .map((text, index) => ({
          id: String(variantIds[index] || '').trim(),
          text: String(text || '').trim(),
          weight: Math.min(100, Math.max(1, Number(variantWeights[index]) || 1)),
        }))
        .filter((variant) => variant.text);
      const payload = {
        name: formData.get('name'),
        description: formData.get('description'),
        response: formData.get('response'),
        cooldown: Number(formData.get('cooldown')),
        variantMode: Boolean(formData.get('variantMode')),
        variants,
        embed: {
          title: formData.get('embedTitle'),
          description: formData.get('embedDescription'),
          color: formData.get('embedColor'),
          footer: formData.get('embedFooter'),
        },
      };
      if (!command) payload.serverId = String(formData.get('serverId') || targetServerId);
      if (!String(payload.name || '').trim()) throw new Error('Le nom de la commande est requis.');
      if (command) {
        await api(`/api/bots/${bot.id}/commands/${command.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await api(`/api/bots/${bot.id}/commands`, { method: 'POST', body: JSON.stringify(payload) });
      }
      await refresh();
      toast(command ? 'Commande mise à jour.' : 'Commande créée.');
    },
  });

  const variantsHost = form.querySelector('#cmdVariants');
  const variantCount = form.querySelector('#cmdVariantCount');
  const refreshVariantCount = () => {
    if (!variantCount) return;
    const count = variantsHost?.querySelectorAll('[data-command-variant]').length || 0;
    variantCount.textContent = `${count} variante${count > 1 ? 's' : ''}`;
  };
  const addVariant = (variant = {}) => {
    if (!variantsHost) return;
    variantsHost.insertAdjacentHTML('beforeend', commandVariantRow(variant));
    refreshVariantCount();
    update();
  };

  form.querySelector('#cmdAddVariant')?.addEventListener('click', () => addVariant());
  variantsHost?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-command-variant]');
    if (!button) return;
    button.closest('[data-command-variant]')?.remove();
    refreshVariantCount();
    update();
  });

  const update = () => {
    const data = new FormData(form);
    const preview = document.getElementById('cmdPreview');
    const nameHint = form.querySelector('#cmdNameHint');
    refreshVariantCount();
    const slug = commandNameSlug(data.get('name'));
    if (nameHint) {
      const duplicate = Boolean(slug) && bot.commands.some(
        (entry) => entry.id !== command?.id && entry.name === slug && itemServerKey(bot, entry) === targetServerId,
      );
      const flowConflict = Boolean(slug) && (bot.flows || []).some(
        (flow) => itemServerKey(bot, flow) === targetServerId && flow.trigger?.type === 'slash' && String(flow.trigger.command || '').trim() === slug,
      );
      nameHint.textContent = duplicate
        ? `⚠️ /${slug} existe déjà sur ce serveur.`
        : flowConflict
          ? `⚠️ /${slug} est déjà utilisé par un flux.`
          : `Nom final : /${slug || '...'}`;
      nameHint.classList.toggle('danger-text', duplicate || flowConflict);
    }
    if (!preview) return;
    const variantTexts = data.getAll('variantText').map((value) => String(value).trim()).filter(Boolean);
    const response = data.get('variantMode') && variantTexts.length ? variantTexts[0] : data.get('response') || variantTexts[0] || '';
    preview.innerHTML = embedPreview({
      title: data.get('embedTitle'),
      description: data.get('embedDescription'),
      color: data.get('embedColor'),
      footer: data.get('embedFooter'),
      response,
    });
  };
  form.addEventListener('input', update);

  const applyPreset = (key) => {
    const preset = COMMAND_PRESETS.find((entry) => entry.key === key);
    if (!preset) return;
    const set = (name, value) => {
      const field = form.querySelector(`[name="${name}"]`);
      if (field) field.value = value;
    };
    set('name', preset.name);
    set('description', preset.description);
    set('response', preset.response);
    set('cooldown', preset.cooldown || 3);
    set('embedTitle', preset.embed.title);
    set('embedDescription', preset.embed.description);
    set('embedColor', preset.embed.color);
    set('embedFooter', preset.embed.footer);
    if (preset.variants?.length) {
      if (variantsHost) variantsHost.innerHTML = '';
      preset.variants.forEach((text) => addVariant({ text, weight: 1 }));
      const mode = form.querySelector('[name="variantMode"]');
      if (mode) mode.checked = Boolean(preset.variantMode);
    }
    update();
    form.querySelector('[name="name"]')?.focus();
  };
  form.querySelector('#cPreset')?.addEventListener('change', (event) => applyPreset(event.target.value));
  update();
}

function moveCommandsModal(bot) {
  const servers = botDiscordServers(bot);
  const source = activeBotServer(bot);
  const targets = servers.filter((server) => server.id !== source?.id);
  if (!source || !targets.length) {
    toast('Ajoute d’abord un second serveur Discord à ce bot.', 'info');
    return;
  }
  const commandCount = (bot.commands || []).filter((command) => itemServerKey(bot, command) === source.id).length;
  const flowCount = (bot.flows || []).filter(
    (flow) => flow.trigger?.type === 'slash' && itemServerKey(bot, flow) === source.id,
  ).length;
  openModal({
    title: 'Déplacer les commandes',
    subtitle: `Source : ${source.guildName || source.name || 'serveur actif'}.`,
    submitLabel: 'Déplacer',
    body: `
      <p class="hint" style="margin:0 0 14px">${commandCount} commande(s) et ${flowCount} flux slash seront déplacés vers le serveur choisi. Les commandes déjà présentes sur le serveur cible sont ignorées.</p>
      <div class="field">
        <label for="moveTarget">Serveur cible</label>
        <select class="select" id="moveTarget" name="toServerId" required>
          ${targets
            .map(
              (server) =>
                `<option value="${esc(server.id)}">${esc(server.guildName || server.name || 'Serveur Discord')}${server.guildId ? '' : ' (non connecté)'}</option>`,
            )
            .join('')}
        </select>
      </div>
      <label class="check-row"><input type="checkbox" name="includeFlows" checked> <span>Déplacer aussi les flux slash</span></label>
    `,
    onSubmit: async (formData) => {
      const result = await api(`/api/bots/${bot.id}/commands/move`, {
        method: 'POST',
        body: JSON.stringify({
          fromServerId: source.id,
          toServerId: formData.get('toServerId'),
          includeFlows: Boolean(formData.get('includeFlows')),
        }),
      });
      await refresh();
      const skipped = (result.skipped || []).map((entry) => entry.name);
      const details = skipped.length ? ` ${skipped.length} ignoré(s) car déjà présent(s) : ${skipped.join(', ')}.` : '';
      const syncError = result.sync?.error ? ` Synchronisation Discord : ${result.sync.error}` : '';
      toast(
        `${result.moved.length} élément(s) déplacé(s) vers ${result.to.name}.${details}${syncError}`,
        skipped.length || syncError ? 'info' : 'success',
      );
    },
  });
}

const formatDiscord = (text) => esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

function embedPreview({ title, description, color, footer, response }) {
  const desc = description || response || 'Votre réponse apparaîtra ici.';
  return `<div class="embed-preview" style="border-left-color:${esc(color || '#7c5cff')}">
    ${title ? `<div class="ep-title">${esc(title)}</div>` : ''}
    <div class="ep-desc">${formatDiscord(desc)}</div>
    <div class="ep-footer"><span class="avatar" style="width:16px;height:16px;font-size:7px">K</span>${esc(footer || 'KyllBot Studio')} · aujourd'hui</div>
  </div>`;
}

onAction('new-bot', newBotModal);

onAction('delete-bot', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  confirmDialog({
    title: `Supprimer « ${bot.name} » ?`,
    message: 'Le bot part dans la corbeille. Tu pourras le restaurer pendant 30 jours depuis la page Mes bots.',
    confirmLabel: 'Supprimer',
    onConfirm: async () => {
      await api(`/api/bots/${bot.id}`, { method: 'DELETE' });
      if (state.route.name === 'bot') window.location.hash = '#/bots';
      await refresh();
      toast('Bot supprimé.', 'info');
    },
  });
});

onAction('restore-bot', async (el) => {
  try {
    await api(`/api/bots/${el.dataset.id}/restore`, { method: 'POST' });
    await refresh();
    toast('Bot restauré.', 'success');
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('toggle-bot-status', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const online = bot.runtime?.status === 'online';
  const next = online ? 'offline' : 'online';
  try {
    const result = await api(`/api/bots/${bot.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
    await refresh();
    if (next === 'offline') toast(`${bot.name} est déconnecté de Discord.`, 'info');
    else if (result.runtime?.status === 'online') toast(`${bot.name} est connecté à Discord.`);
    else if (!bot.hasToken) toast('Ajoute un token Discord dans Paramètres → Connexion Discord.', 'info');
    else toast(result.runtime?.lastError || 'Connexion à Discord en cours…', result.runtime?.status === 'error' ? 'error' : 'info');
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('bot-test-connection', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  try {
    const result = await api(`/api/bots/${bot.id}/test`, { method: 'POST' });
    const account = result.account || {};
    toast(`Connexion réelle OK : ${account.globalName || account.username || 'bot Discord'} · ${(result.guilds || []).length} serveur(s).`);
    await refresh();
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('bot-sync', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  try {
    const result = await api(`/api/bots/${bot.id}/sync`, { method: 'POST' });
    const metadata = result.metadata?.ok
      ? ` · ${result.metadata.channels} salon(s), ${result.metadata.roles} rôle(s) synchronisés`
      : '';
    toast(
      `${result.count} commande(s) synchronisée(s)${result.global ? ' globalement (propagation jusqu’à 1 h)' : ' sur le serveur'}${metadata}.`,
      result.global ? 'info' : 'success',
    );
    await refresh();
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('bot-sync-discord', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  try {
    const result = await api(`/api/bots/${bot.id}/discord/sync`, { method: 'POST' });
    toast(
      `${result.channels} salon(s), ${result.categories} catégorie(s) et ${result.roles} rôle(s) synchronisés depuis ${result.guildName || 'Discord'}.`,
      'success',
    );
    await refresh();
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('bot-select-server', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  try {
    await api(`/api/bots/${bot.id}/discord/server`, { method: 'POST', body: JSON.stringify({ guildId: el.dataset.guild }) });
    await refresh();
    toast('Serveur actif changé. Les salons et rôles affichés sont ceux de ce serveur.', 'info');
    setTimeout(() => api('/api/workspace', { quiet: true }).then(() => refresh()).catch(() => {}), 3000);
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('bot-command-server', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const target = (bot.discord?.servers || []).find((server) => server.id === el.dataset.guild || server.guildId === el.dataset.guild);
  const serverName = target?.guildName || target?.name || 'ce serveur';
  try {
    await api(`/api/bots/${bot.id}/discord/server`, { method: 'POST', body: JSON.stringify({ guildId: el.dataset.guild }) });
    await refresh();
    setTimeout(() => api('/api/workspace', { quiet: true }).then(() => refresh()).catch(() => {}), 3000);
    toast(
      bot.hasToken
        ? `Serveur actif : ${serverName}. Les nouvelles commandes iront sur ce serveur.`
        : `Serveur actif : ${serverName}. Ajoute un token Discord pour enregistrer les commandes.`,
      'success',
    );
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('sync-bot-commands', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  try {
    const result = await api(`/api/bots/${bot.id}/commands/sync`, { method: 'POST' });
    await refresh();
    const details = (result.servers || [])
      .map((server) => `${server.name} : ${server.count}`)
      .join(' · ');
    toast(
      `${result.count} commande(s) synchronisée(s) sur ${result.servers?.length || 1} serveur(s).${details ? ` (${details})` : ''}${result.warning ? ` ${result.warning}` : ''}`,
      result.warning ? 'info' : 'success',
    );
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('bot-list-guilds', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (bot) await openBotGuildsModal(bot);
});

onAction('bot-connect-server', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  try {
    const result = await api(`/api/bots/${bot.id}/discord/sync`, { method: 'POST', body: JSON.stringify({ guildId: el.dataset.guild }) });
    let commandInfo = '';
    let tone = 'success';
    try {
      const sync = await api(`/api/bots/${bot.id}/commands/sync`, { method: 'POST' });
      commandInfo = ` ${sync.count} commande(s) synchronisée(s) sur ${sync.servers?.length || 1} serveur(s).`;
    } catch (error) {
      commandInfo = ` Commandes non synchronisées : ${error.message}`;
      tone = 'info';
    }
    toast(`${result.guildName || 'Serveur'} ajouté au site : ${result.channels} salons et ${result.roles} rôles.${commandInfo}`, tone);
    await refresh();
    if (el.dataset.closeModal === '1') closeModal();
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('remove-server', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const target = (bot.discord?.servers || []).find((server) => server.id === el.dataset.guild || server.guildId === el.dataset.guild);
  if (!target) return;
  const name = target.guildName || target.name || 'ce serveur';
  confirmDialog({
    title: `Retirer « ${name} » du site ?`,
    message: `Le serveur sera retiré de KyllBot Studio, mais le bot restera membre de « ${name} » sur Discord. Les commandes, flux, automatisations et messages programmés liés à ce serveur seront supprimés du site.`,
    confirmLabel: 'Retirer du site',
    onConfirm: async () => {
      const result = await api(
        `/api/bots/${bot.id}/discord/servers/${encodeURIComponent(target.guildId || target.id)}`,
        { method: 'DELETE' },
      );
      await refresh();
      const details = Object.values(result.counts || {}).filter(Boolean).join(', ');
      toast(`Serveur retiré du site.${details ? ` ${details} supprimé(s).` : ''} Le bot reste sur Discord.`, 'info');
    },
  });
});

onAction('bot-restart', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  try {
    const result = await api(`/api/bots/${bot.id}/restart`, { method: 'POST' });
    toast(
      result.runtime?.status === 'online' ? 'Bot reconnecté à Discord.' : `Connexion : ${result.runtime?.lastError || 'en cours…'}`,
      result.runtime?.status === 'error' ? 'error' : 'success',
    );
    await refresh();
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('bot-test-message', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const discordChannels = discordChannelBuckets(bot.discord);
  const channels = discordChannels.live.filter((channel) => channel.type !== 'voice');
  openModal({
    title: 'Envoyer un message de test réel',
    subtitle: 'Le message sera publié sur ton serveur Discord avec le token du bot.',
    submitLabel: 'Envoyer sur Discord',
    body: `
      <div class="field"><label for="tmChannel">Salon</label>
        <select class="select" id="tmChannel" name="channel">
          <option value="">Premier salon textuel</option>
          ${channels.map((channel) => `<option value="#${esc(channel.name)}">#${esc(channel.name)}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label for="tmCustom">Ou ID / nom exact du salon</label><input class="input" id="tmCustom" name="channelCustom" placeholder="#général ou 123456789012345678"></div>
      <p class="hint">Le bot doit être connecté et avoir la permission « Envoyer des messages » dans ce salon.</p>
    `,
    onSubmit: async (formData) => {
      const channel = String(formData.get('channelCustom') || '').trim() || String(formData.get('channel') || '').trim();
      const result = await api(`/api/bots/${bot.id}/test-message`, {
        method: 'POST',
        body: JSON.stringify({ channel }),
      });
      toast(`Message réel envoyé dans #${result.channel?.name || 'salon'}.`);
    },
  });
});

onAction('bot-token', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  openModal({
    title: bot.hasToken ? 'Remplacer le token Discord' : 'Ajouter le token Discord',
    subtitle: 'Le token est vérifié auprès de Discord puis stocké chiffré (AES-256-GCM).',
    submitLabel: 'Enregistrer le token',
    body: `
      <div class="field">
        <label for="botToken">Token du bot</label>
        <div class="form-row">
          <input class="input" id="botToken" name="token" type="password" placeholder="Collez le token Discord" autocomplete="off" required>
          <button type="button" class="btn btn-ghost btn-sm" data-token-toggle="botToken">Afficher</button>
        </div>
        <div class="hint">Portail développeur Discord → votre application → Bot → Reset Token. Ne partagez jamais ce token.</div>
      </div>
      <div class="field"><label class="check-row"><input type="checkbox" checked disabled> <span>Le bot se connecte réellement et synchronise ses commandes après l’enregistrement</span></label></div>
    `,
    onSubmit: async (formData) => {
      const result = await api(`/api/bots/${bot.id}/token`, {
        method: 'POST',
        body: JSON.stringify({ token: String(formData.get('token') || '').trim() }),
      });
      await refresh();
      if (result.runtime?.status === 'online') toast('Token valide. Le bot est connecté à Discord.');
      else toast(`Token enregistré. ${result.runtime?.lastError || 'Connexion à Discord en cours…'}`, result.runtime?.status === 'error' ? 'error' : 'info');
    },
  });
});

onAction('bot-token-clear', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  confirmDialog({
    title: 'Supprimer le token ?',
    message: 'Le bot sera déconnecté de Discord. Vous pourrez ajouter un nouveau token plus tard.',
    confirmLabel: 'Supprimer le token',
    onConfirm: async () => {
      await api(`/api/bots/${bot.id}/token`, { method: 'DELETE' });
      await refresh();
      toast('Token supprimé.', 'info');
    },
  });
});


function builderFormValues() {
  const promptInput = document.querySelector('[data-builder-prompt]');
  const prompt = String(promptInput?.value || '').trim();
  const serverSelect = document.querySelector('[data-builder-server]');
  const guildId = serverSelect && !serverSelect.disabled ? String(serverSelect.value || '').trim() : '';
  const serverName = String(document.querySelector('[data-builder-server-name]')?.value || '').trim();
  const options = {};
  for (const key of BUILDER_OPTION_KEYS) {
    const input = document.querySelector(`[data-builder-option="${key}"]`);
    options[key] = input ? (input.type === 'checkbox' ? input.checked : input.value !== '0') : true;
  }
  const draft = promptInput?.dataset.botId ? builderDraft(promptInput.dataset.botId) : null;
  const styles = defaultBuilderStyles();
  return { prompt, guildId, serverName, options, styles, styleSeed: draft?.styleSeed || '' };
}

onAction('builder-options', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const draft = builderDraft(bot.id);
  const options = { ...defaultBuilderOptions(), ...(draft.options || {}) };
  openModal({
    title: 'Choisir les éléments à construire',
    subtitle: 'Plusieurs choix possibles. KyllBot préparera uniquement ce que tu coches.',
    body: builderOptionsModalBody(options),
    submitLabel: 'Appliquer les options',
    wide: true,
    onSubmit: (formData) => {
      for (const key of BUILDER_OPTION_KEYS) draft.options[key] = formData.has(key);
      saveBuilderStored(bot.id, draft);
      render();
      scheduleBuilderPreview(bot.id, { immediate: true });
      toast(`${builderEnabledCount(draft.options)} option(s) sélectionnée(s).`, 'success');
    },
  });
});

function builderPreviewSignature(values) {
  return JSON.stringify({
    prompt: values.prompt,
    guildId: values.guildId,
    serverName: values.serverName,
    options: values.options,
    styles: values.styles,
    styleSeed: values.styleSeed,
  });
}

function renderBuilderPreservingFocus() {
  const active = document.activeElement;
  const selector = active?.matches?.('[data-builder-prompt]')
    ? '[data-builder-prompt]'
    : active?.matches?.('[data-builder-server-name]')
      ? '[data-builder-server-name]'
      : '';
  const start = selector === '[data-builder-prompt]' ? active.selectionStart : null;
  const end = selector === '[data-builder-prompt]' ? active.selectionEnd : null;
  const scrollY = window.scrollY;
  render();
  if (!selector) return;
  const next = document.querySelector(selector);
  if (!next) return;
  next.focus({ preventScroll: true });
  if (start != null) next.setSelectionRange(start, end);
  if (Math.abs(window.scrollY - scrollY) > 2) window.scrollTo({ top: scrollY });
}

async function runBuilderPreview(botId, { force = false } = {}) {
  const promptInput = document.querySelector('[data-builder-prompt]');
  if (!promptInput || promptInput.dataset.botId !== botId) return false;
  const values = builderFormValues();
  if (values.prompt.length < 10) return false;
  const draft = builderDraft(botId);
  if (draft.previewing) return false;
  const signature = `${builderPreviewSignature(values)}::${builderChatSignature(draft)}`;
  if (!force && draft.plan && draft.previewSignature === signature) return false;
  const seq = ++BUILDER_PREVIEW_SEQ;
  draft.prompt = values.prompt;
  draft.guildId = values.guildId;
  draft.options = values.options;
  draft.styles = values.styles;
  draft.styleSeed = values.styleSeed || draft.styleSeed;
  draft.previewing = true;
  draft.previewError = '';
  saveBuilderStored(botId, draft);
  renderBuilderPreservingFocus();
  try {
    const data = await api(`/api/bots/${botId}/server-builder/preview`, {
      method: 'POST',
      body: JSON.stringify({
        prompt: values.prompt,
        guildId: values.guildId,
        styles: values.styles,
        styleSeed: values.styleSeed,
        serverName: values.serverName,
        options: values.options,
        history: builderChatHistory(draft),
      }),
    });
    if (seq !== BUILDER_PREVIEW_SEQ) return false;
    draft.plan = data.plan;
    draft.previewSignature = signature;
    draft.previewError = '';
    draft.result = null;
    draft.syncError = null;
    draft.content = null;
    draft.contentError = null;
    draft.commandSyncError = null;
    if (draft.serverNameAuto !== false && data.plan?.guildName) draft.serverName = data.plan.guildName;
    const intro = data.plan?.chatIntro;
    if (intro) {
      const first = draft.chat[0];
      if (first?.intro) first.text = intro;
      else if (!draft.chat.length) draft.chat.push({ role: 'ai', text: intro, intro: true });
    }
    saveBuilderStored(botId, draft);
    return true;
  } catch (error) {
    if (seq !== BUILDER_PREVIEW_SEQ) return false;
    draft.previewError = error.message;
    toast(error.message, 'error');
    return false;
  } finally {
    if (seq === BUILDER_PREVIEW_SEQ) {
      draft.previewing = false;
      renderBuilderPreservingFocus();
    }
  }
}

function scheduleBuilderPreview(botId, { immediate = false } = {}) {
  if (!botId) return;
  const existing = BUILDER_PREVIEW_TIMERS.get(botId);
  if (existing) clearTimeout(existing);
  const run = () => {
    BUILDER_PREVIEW_TIMERS.delete(botId);
    const promptInput = document.querySelector('[data-builder-prompt]');
    if (!promptInput || promptInput.dataset.botId !== botId) return;
    const prompt = String(promptInput.value || '').trim();
    if (prompt.length < 10) return;
    const draft = builderDraft(botId);
    if (draft.previewing) {
      BUILDER_PREVIEW_TIMERS.set(botId, setTimeout(run, 500));
      return;
    }
    void runBuilderPreview(botId);
  };
  BUILDER_PREVIEW_TIMERS.set(botId, setTimeout(run, immediate ? 80 : 1200));
}

onAction('builder-example', (el) => {
  const textarea = document.querySelector('[data-builder-prompt]');
  if (!textarea) return;
  textarea.value = el.dataset.prompt || '';
  const counter = document.querySelector('[data-builder-count]');
  if (counter) counter.textContent = `${textarea.value.length}/2000`;
  document.querySelectorAll('.builder-chip').forEach((chip) => chip.classList.toggle('active', chip === el));
  const botId = textarea.dataset.botId;
  const draft = BUILDER_DRAFTS.get(botId);
  if (draft) {
    draft.prompt = textarea.value;
    draft.serverName = '';
    draft.serverNameAuto = true;
    const serverNameInput = document.querySelector('[data-builder-server-name]');
    if (serverNameInput) serverNameInput.value = '';
    saveBuilderStored(botId, draft);
  }
  textarea.focus();
  scheduleBuilderPreview(botId, { immediate: true });
});

onAction('builder-preview', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const values = builderFormValues();
  if (values.prompt.length < 10) {
    toast('Décris ton serveur en quelques mots pour lancer la génération.', 'info');
    document.querySelector('[data-builder-prompt]')?.focus();
    return;
  }
  const draft = builderDraft(bot.id);
  saveBuilderStored(bot.id, draft);
  const ok = await runBuilderPreview(bot.id, { force: true });
  if (ok) toast('Aperçu généré. Vérifie la structure puis lance la construction.', 'success');
});

onAction('builder-reset', (el) => {
  clearBuilderStored(el.dataset.id);
  BUILDER_DRAFTS.delete(el.dataset.id);
  render();
});

onAction('builder-reroll-style', (el) => {
  const draft = builderDraft(el.dataset.id);
  draft.styleSeed = randomBuilderSeed();
  draft.plan = null;
  draft.previewSignature = '';
  saveBuilderStored(el.dataset.id, draft);
  render();
  scheduleBuilderPreview(el.dataset.id, { immediate: true });
  toast('Nouveau style choisi : l’aperçu se régénère.', 'info');
});

function scrollBuilderChat() {
  const thread = document.querySelector('[data-builder-chat-thread]');
  if (thread) thread.scrollTop = thread.scrollHeight;
}

const BUILDER_QUESTION_START = /^(?:combien|il y a combien|total|recap|resume|bilan|quel|quelle|quels|quelles|c est quoi|qu est ce que)\b/;
const BUILDER_CHANGE_WORDS = /(ajoute|rajoute|enleve|retire|supprime|change|modifie|mets|met |plus de|moins de|theme|ambiance)/;

function builderIsQuestionOnly(text) {
  const flat = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .trim();
  if (BUILDER_CHANGE_WORDS.test(flat)) return false;
  return BUILDER_QUESTION_START.test(flat) || flat.endsWith('?');
}

function builderAnswerQuestion(text, plan) {
  const stats = plan?.stats || {};
  const flat = String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/vocal|voix/.test(flat)) return `Tu as ${stats.voiceChannels || 0} salon(s) vocal(aux) sur ${stats.channels || 0} salons.`;
  if (/salon|channel/.test(flat)) return `Tu as ${stats.channels || 0} salons : ${stats.textChannels || 0} texte et ${stats.voiceChannels || 0} vocaux.`;
  if (/role|grade/.test(flat)) return `Tu as ${stats.roles || 0} rôles.`;
  if (/commande/.test(flat)) return `Tu as ${stats.commands || 0} commandes.`;
  if (/categorie/.test(flat)) return `Tu as ${stats.categories || 0} catégories.`;
  return `Pour l’instant : ${stats.roles || 0} rôles, ${stats.categories || 0} catégories, ${stats.channels || 0} salons (${stats.textChannels || 0} texte, ${stats.voiceChannels || 0} vocaux) et ${stats.commands || 0} commandes.`;
}

async function sendBuilderChat(botId, text) {
  const message = String(text || '').trim();
  if (!message) return;
  const values = builderFormValues();
  if (values.prompt.length < 10) {
    toast('Décris d’abord ton serveur en quelques mots.', 'info');
    document.querySelector('[data-builder-prompt]')?.focus();
    return;
  }
  const draft = builderDraft(botId);
  if (draft.chatBusy) return;
  if (draft.plan && builderIsQuestionOnly(message)) {
    draft.chat.push({ role: 'user', text: message });
    draft.chat.push({ role: 'ai', text: builderAnswerQuestion(message, draft.plan) });
    saveBuilderStored(botId, draft);
    render();
    scrollBuilderChat();
    return;
  }
  draft.prompt = values.prompt;
  draft.serverName = values.serverName;
  draft.guildId = values.guildId;
  draft.chat.push({ role: 'user', text: message });
  draft.chatBusy = true;
  render();
  scrollBuilderChat();
  try {
    const data = await api(`/api/bots/${botId}/server-builder/chat`, {
      method: 'POST',
      body: JSON.stringify({
        prompt: values.prompt,
        message,
        history: builderChatHistory({ chat: draft.chat.slice(0, -1) }),
        guildId: values.guildId,
        styles: values.styles,
        styleSeed: values.styleSeed || draft.styleSeed,
        serverName: values.serverName,
        options: values.options,
        previous: builderPlanSummary(draft.plan),
      }),
    });
    draft.plan = data.plan;
    draft.previewSignature = `${builderPreviewSignature(values)}::${builderChatSignature(draft)}`;
    if (draft.serverNameAuto !== false && data.plan?.guildName) draft.serverName = data.plan.guildName;
    const intro = draft.chat[0];
    if (intro?.intro && data.plan?.chatIntro) intro.text = data.plan.chatIntro;
    draft.chat.push({ role: 'ai', text: data.reply });
  } catch (error) {
    draft.chat.push({ role: 'ai', text: `Je n’ai pas réussi : ${error.message}` });
    toast(error.message, 'error');
  } finally {
    draft.chatBusy = false;
    saveBuilderStored(botId, draft);
    render();
    scrollBuilderChat();
  }
}

onAction('builder-chat-chip', (el) => {
  void sendBuilderChat(el.dataset.id, el.dataset.text || '');
});

document.addEventListener('keydown', (event) => {
  const field = event.target;
  if (!field?.matches?.('[data-builder-chat-input]')) return;
  if (event.key !== 'Enter' || event.shiftKey) return;
  event.preventDefault();
  field.closest('form')?.requestSubmit?.();
});

onForm('builder-chat', async (form, formData) => {
  const text = String(formData.get('message') || '').trim();
  if (!text) return;
  const input = form.querySelector('[data-builder-chat-input]');
  if (input) input.value = '';
  await sendBuilderChat(form.dataset.bot, text);
});

onAction('builder-apply', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const draft = builderDraft(bot.id);
  if (!draft.plan) return;
  const values = builderFormValues();
  if (values.prompt !== draft.prompt) {
    toast('Le prompt a changé : clique sur « Générer l’aperçu » avant de construire.', 'info');
    return;
  }
  if (JSON.stringify(values.styles) !== JSON.stringify(draft.styles || {})) {
    toast('Les styles ont changé : régénère l’aperçu avant de construire.', 'info');
    return;
  }
  const server = builderServers(bot).find((entry) => entry.id === values.guildId);
  if (!server) {
    toast('Choisis un serveur Discord valide.', 'error');
    return;
  }
  if (!bot.hasToken) {
    toast('Ajoute le token Discord du bot avant de construire le serveur.', 'error');
    return;
  }
  draft.guildId = values.guildId;
  draft.options = values.options;
  draft.serverName = values.serverName;
  const targetName = values.serverName || draft.plan.guildName || server.name;
  const renameMessage = values.options.renameGuild
    ? `Le serveur sera renommé « ${targetName} ».`
    : 'Le nom actuel du serveur restera inchangé.';
  confirmDialog({
    title: `Construire « ${draft.plan.theme.label} » sur ${server.name} ?`,
    message: `KyllBot va créer ${draft.plan.stats.roles} rôle(s), ${draft.plan.stats.categories} catégorie(s), ${draft.plan.stats.channels} salon(s), ${draft.plan.stats.commands} commande(s), ${draft.plan.stats.flows} flux, ${draft.plan.stats.automations} automatisation(s), ${draft.plan.stats.panels || 0} panneaux interactifs et ${draft.plan.stats.buttons || 0} boutons sur « ${server.name} ». ${renameMessage} Les éléments qui existent déjà seront réutilisés. Tu pourras tout modifier ensuite sur Discord.`,
    confirmLabel: 'Construire',
    onConfirm: async () => {
      const data = await api(`/api/bots/${bot.id}/server-builder/apply`, {
        method: 'POST',
        body: JSON.stringify({ prompt: draft.prompt, guildId: values.guildId, options: values.options, styles: values.styles, styleSeed: values.styleSeed || draft.styleSeed, serverName: values.serverName }),
      });
      draft.plan = data.plan;
      draft.result = data.result;
      draft.syncError = data.syncError;
      draft.content = data.content;
      draft.contentError = data.contentError;
      draft.commandSyncError = data.commandSyncError;
      const report = builderActionLines(draft);
      if (report.length) {
        draft.chat.push({
          role: 'ai',
          text: `C’est construit sur Discord !\n\n${report.map((line) => `• ${line}`).join('\n')}`,
        });
      }
      await refresh();
      const contentCount = data.content
        ? ` ${data.content.commands.created} commande(s), ${data.content.flows.created} flux, ${data.content.automations.created} automatisation(s) et ${data.content.panels?.created || 0} panneau(x) ajoutés.`
        : '';
      toast(
        data.result?.stopped
          ? `Construction partielle : ${data.result.stopped}`
          : `Serveur construit sur Discord.${contentCount}`,
        data.result?.stopped ? 'info' : 'success',
      );
    },
  });
});

onAction('builder-delete-start', (el) => {
  const draft = builderDraft(el.dataset.id);
  draft.deleteStep = 'confirm';
  draft.deleteName = '';
  draft.deleteError = '';
  render();
});

onAction('builder-delete-cancel', (el) => {
  const draft = builderDraft(el.dataset.id);
  draft.deleteStep = null;
  draft.deleteName = '';
  draft.deleteError = '';
  render();
});

onAction('builder-delete-continue', (el) => {
  const draft = builderDraft(el.dataset.id);
  draft.deleteStep = 'name';
  draft.deleteError = '';
  render();
  requestAnimationFrame(() => document.querySelector('[data-builder-delete-name]')?.focus());
});

onAction('builder-delete-now', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const draft = builderDraft(bot.id);
  if (!draft.plan) return;
  const server = builderServers(bot).find((entry) => entry.id === draft.guildId);
  if (!server) {
    toast('Choisis le serveur à nettoyer.', 'error');
    return;
  }
  const typed = String(document.querySelector('[data-builder-delete-name]')?.value || '').trim();
  draft.deleteName = typed;
  if (typed.toLowerCase() !== server.name.trim().toLowerCase()) {
    draft.deleteError = 'Le nom ne correspond pas. Tape exactement le nom du serveur.';
    render();
    return;
  }
  el.disabled = true;
  el.textContent = 'Suppression…';
  try {
    const data = await api(`/api/bots/${bot.id}/server-builder/delete`, {
      method: 'POST',
      body: JSON.stringify({ prompt: draft.prompt, guildId: draft.guildId, confirmation: typed, styles: draft.styles || defaultBuilderStyles(), styleSeed: draft.styleSeed || '' }),
    });
    draft.deleteResult = data;
    draft.deleteStep = null;
    draft.deleteName = '';
    draft.deleteError = '';
    draft.result = null;
    draft.syncError = null;
    draft.content = null;
    draft.contentError = null;
    draft.commandSyncError = null;
    await refresh();
    render();
    toast(
      data.result?.errors?.length
        ? 'Suppression partielle : vérifie les permissions du bot.'
        : 'Construction supprimée. Le serveur et les membres sont intacts.',
      data.result?.errors?.length ? 'info' : 'success',
    );
  } catch (error) {
    draft.deleteError = error.message;
    draft.deleteStep = 'name';
    render();
    toast(error.message, 'error');
  }
});

onAction('bot-tab', (el) => {
  state.botTab = el.dataset.tab;
  const botId = el.dataset.id || state.route.id;
  render();
  if (state.botTab === 'ai' && botId) {
    const cached = BOT_AI_LOGS.get(botId);
    if (!cached || cached.error) loadBotAiLog(botId, { force: Boolean(cached?.error) });
  }
});

onAction('reload-ai-log', (el) => {
  loadBotAiLog(el.dataset.id, { force: true });
});

onAction('go-bots', () => {
  window.location.hash = '#/bots';
});

onAction('command-presets', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (bot) commandPresetModal(bot);
});

onAction('quick-command', (el) => addQuickCommand(el.dataset.id, el.dataset.preset));

async function addQuickCommand(botId, presetKey) {
  const bot = state.ws.bots.find((entry) => entry.id === botId);
  const preset = COMMAND_PRESETS.find((entry) => entry.key === presetKey);
  if (!bot || !preset) return false;
  const server = activeBotServer(bot);
  if (!server) {
    toast('Choisis d’abord un serveur Discord pour cette commande.', 'error');
    return false;
  }
  if (bot.commands.some((command) => command.name === preset.name && itemServerKey(bot, command) === server.id)) {
    toast(`/${preset.name} existe déjà sur ce serveur.`, 'info');
    return false;
  }
  try {
    const { command } = await api(`/api/bots/${bot.id}/commands`, {
      method: 'POST',
      body: JSON.stringify({
        name: preset.name,
        description: preset.description,
        response: preset.response,
        embed: preset.embed,
        cooldown: preset.cooldown || 3,
        enabled: true,
        variants: preset.variants || [],
        variantMode: Boolean(preset.variantMode),
        serverId: server.id,
      }),
    });
    bot.commands.push(command);
    await refresh();
    toast(`/${command.name} ajoutée. Tu peux la modifier quand tu veux.`, 'success');
    return true;
  } catch (error) {
    toast(error.message, 'error');
    return false;
  }
}

onAction('quick-command-pack', (el) => addQuickCommandPack(el.dataset.id));

async function addQuickCommandPack(botId) {
  const bot = state.ws.bots.find((entry) => entry.id === botId);
  if (!bot) return false;
  const server = activeBotServer(bot);
  if (!server) {
    toast('Choisis d’abord un serveur Discord pour ces commandes.', 'error');
    return false;
  }
  const existing = new Set((bot.commands || []).filter((command) => itemServerKey(bot, command) === server.id).map((command) => command.name));
  const presets = COMMAND_PRESET_PACK.map((key) => COMMAND_PRESETS.find((preset) => preset.key === key)).filter(Boolean);
  let added = 0;
  for (const preset of presets) {
    if (existing.has(preset.name)) continue;
    try {
      const { command } = await api(`/api/bots/${bot.id}/commands`, {
        method: 'POST',
        body: JSON.stringify({
          name: preset.name,
          description: preset.description,
          response: preset.response,
          embed: preset.embed,
          cooldown: preset.cooldown || 3,
          enabled: true,
          variants: preset.variants || [],
          variantMode: Boolean(preset.variantMode),
          serverId: server.id,
        }),
      });
      bot.commands.push(command);
      existing.add(command.name);
      added += 1;
    } catch (error) {
      toast(`/${preset.name} : ${error.message}`, 'error');
    }
  }
  await refresh();
  toast(added ? `${added} commande(s) essentielle(s) ajoutée(s).` : 'Le pack essentiel est déjà installé.', added ? 'success' : 'info');
  return true;
}

onAction('new-command', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  if (!activeBotServer(bot)) {
    toast('Choisis d’abord un serveur Discord pour cette commande.', 'error');
    return;
  }
  commandModal(bot);
});

onAction('move-commands', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (bot) moveCommandsModal(bot);
});

onAction('edit-command', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const command = bot?.commands.find((entry) => entry.id === el.dataset.cmd);
  if (bot && command) commandModal(bot, command);
});

onAction('delete-command', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const command = bot?.commands.find((entry) => entry.id === el.dataset.cmd);
  if (!bot || !command) return;
  confirmDialog({
    title: `Supprimer /${command.name} ?`,
    message: 'La commande sera définitivement retirée de ce bot.',
    confirmLabel: 'Supprimer',
    onConfirm: async () => {
      await api(`/api/bots/${bot.id}/commands/${command.id}`, { method: 'DELETE' });
      await refresh();
      toast('Commande supprimée.', 'info');
    },
  });
});

onAction('toggle-command', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const command = bot?.commands.find((entry) => entry.id === el.dataset.cmd);
  if (!bot || !command) return;
  await api(`/api/bots/${bot.id}/commands/${command.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled: !command.enabled }),
  });
  await refresh();
});

function discordChoiceDatalists(bot) {
  const discord = bot?.discord || {};
  const buckets = discordChannelBuckets(discord);
  const channels = buckets.live.filter((channel) => channel.type !== 'voice');
  const categories = [...new Set(buckets.live.map((channel) => channel.category).filter(Boolean))];
  const roles = (discord.roles || []).filter((role) => DISCORD_SNOWFLAKE.test(String(role?.id || '')));
  return `
    <datalist id="channelSuggestions">${channels.map((channel) => `<option value="#${esc(channel.name)}"></option>`).join('')}</datalist>
    <datalist id="categorySuggestions">${categories.map((item) => `<option value="${esc(item)}"></option>`).join('')}</datalist>
    <datalist id="roleSuggestions">${roles.map((role) => `<option value="${esc(role.name)}"></option>`).join('')}</datalist>`;
}

function openAutomationModal(bot, preset = null) {
  const server = activeBotServer(bot);
  if (!server) {
    toast('Choisis d’abord un serveur Discord.', 'error');
    return;
  }
  const serverName = server?.guildName || server?.name || 'Aucun serveur';
  const initialType = preset?.type || AUTOMATION_TYPES[0].type;
  const initialLabel = preset?.label || AUTOMATION_TYPES.find((entry) => entry.type === initialType)?.label || 'Automatisation';
  const datalists = discordChoiceDatalists(bot);
  const form = openModal({
    title: preset ? `Configurer « ${preset.label} »` : 'Ajouter une automatisation',
    subtitle: preset
      ? 'Choisis le salon, la catégorie et les options avant d’activer ce modèle.'
      : 'Choisissez le type, le salon ou la catégorie, puis activez-la.',
    submitLabel: preset ? 'Activer l’automatisation' : 'Ajouter l’automatisation',
    body: `
      <div class="field"><label>Serveur de l’automatisation</label><input class="input" value="${esc(serverName)}" disabled><div class="hint">Elle sera active uniquement sur ce serveur.</div></div>
      <div class="field"><label for="autoType">Type d’automatisation</label>
        <select class="select" id="autoType" name="type" ${preset ? 'disabled' : ''}>
          ${AUTOMATION_TYPES.map((entry) => `<option value="${esc(entry.type)}" ${entry.type === initialType ? 'selected' : ''}>${esc(entry.label)}</option>`).join('')}
        </select>
        ${preset ? `<input type="hidden" name="type" value="${esc(initialType)}">` : ''}
      </div>
      <div class="field"><label for="autoLabel">Nom</label>
        <input class="input" id="autoLabel" name="label" value="${esc(initialLabel)}" maxlength="80">
      </div>
      <div id="autoFields"></div>
      ${datalists}
      <p class="hint">Le salon et la catégorie sont utilisés dès que le bot est connecté avec son token.</p>
      <p class="hint">Un flux n’est pas obligatoire : l’automatisation fonctionne avec sa configuration. Ajoute un flux seulement si tu veux une réaction personnalisée.</p>
    `,
    onSubmit: async (formData) => {
      const type = String(formData.get('type') || initialType);
      const config = {};
      for (const field of automationFields(type)) {
        const raw = formData.get(field.key);
        if (field.type === 'boolean') config[field.key] = raw === 'on';
        else if (field.type === 'number') config[field.key] = raw === '' || raw === null ? (field.default ?? 0) : Number(raw) || 0;
        else if (field.type === 'roles') config[field.key] = roleList(formData.getAll(field.key));
        else config[field.key] = String(raw || '').trim();
      }
      const { automation } = await api(`/api/bots/${bot.id}/automations`, {
        method: 'POST',
        body: JSON.stringify({ type, label: formData.get('label'), config, serverId: server?.id || '' }),
      });
      if (type === 'ticketPanel' && automation?.id) {
        await api(`/api/bots/${bot.id}/automations/${automation.id}/run`, { method: 'POST' }).catch(() => {});
      }
      await refresh();
      toast(preset ? `« ${formData.get('label')} » activée.` : 'Automatisation ajoutée.', 'success');
    },
  });
  const typeSelect = form.querySelector('#autoType');
  const fieldsHost = form.querySelector('#autoFields');
  const labelInput = form.querySelector('#autoLabel');
  const renderFields = () => {
    const type = typeSelect.value;
    const typePreset = AUTOMATION_TYPES.find((entry) => entry.type === type);
    if (!preset && labelInput && typePreset) labelInput.value = typePreset.label;
    if (fieldsHost) {
      const config = preset && preset.type === type ? preset.config || {} : {};
      fieldsHost.innerHTML = automationFields(type).map((field) => automationFieldControl(field, config[field.key], bot.discord || {})).join('');
      bindAutomationPickers(fieldsHost);
    }
  };
  typeSelect?.addEventListener('change', renderFields);
  renderFields();
}

function automationAiDraftCard(draft, targetId) {
  const typeLabel = AUTOMATION_TYPES.find((entry) => entry.type === draft.type)?.label || draft.type;
  const pills = Object.entries(draft.config || {})
    .map(([key, value]) => {
      const shown = Array.isArray(value) ? value.join(' · ') : typeof value === 'boolean' ? (value ? 'oui' : 'non') : String(value);
      return `<span class="pill cyan">${esc(key)} : ${esc(shown)}</span>`;
    })
    .join('');
  return `<div class="fai-plan">
    <div class="fai-plan-head"><b>${esc(draft.label || typeLabel)}</b><span class="pill violet">${esc(typeLabel)}</span></div>
    <div class="auto-config">${pills || '<span class="auto-detail">Aucun réglage proposé.</span>'}</div>
    <div class="fai-plan-actions">
      <button type="button" class="btn btn-primary btn-sm" data-auto-ai-apply>${icon('check')} ${targetId ? 'Mettre à jour' : 'Créer l’automatisation'}</button>
      <button type="button" class="btn btn-ghost btn-sm" data-auto-ai-ignore>Ignorer</button>
    </div>
    <p class="fai-note">${targetId ? 'L’automatisation existante sera mise à jour et activée.' : 'Elle sera créée et activée dans l’onglet Automatisations, jamais dans les flux.'}</p>
  </div>`;
}

function openAutomationAssistant(bot) {
  const server = activeBotServer(bot);
  if (!server) {
    toast('Choisis d’abord un serveur Discord.', 'error');
    return;
  }
  const chat = { messages: [], questions: [], draft: null, targetId: '', busy: false };
  const form = openModal({
    title: 'Assistant des automatisations',
    subtitle: 'Discute : il pose des questions, puis prépare l’automatisation.',
    hideFooter: true,
    body: `<div class="ai-chat-shell">
      <div class="fai-log" id="autoAiLog"></div>
      <div class="fai-extra" id="autoAiExtra"></div>
      <div class="fai-composer">
        <textarea class="textarea" id="autoAiInput" rows="4" placeholder="Ex. réponds « bonjour » quand un membre dit salut dans #général (Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne)"></textarea>
        <button type="button" class="btn btn-primary btn-sm" id="autoAiSend">Envoyer</button>
      </div>
      <p class="hint">Les automatisations créées ici vivent dans l’onglet Automatisations : elles n’apparaissent pas dans les flux.</p>
    </div>`,
  });
  const log = form.querySelector('#autoAiLog');
  const extra = form.querySelector('#autoAiExtra');
  const input = form.querySelector('#autoAiInput');
  const sendButton = form.querySelector('#autoAiSend');

  const paint = () => {
    log.innerHTML =
      (chat.messages.length
        ? chat.messages.map((message) => `<div class="fai-msg${message.role === 'user' ? ' me' : ''}">${esc(message.text)}</div>`).join('')
        : '<p class="fai-empty">Exemples : « des réponses automatiques quand on dit bonjour dans #général » · « un MP de bienvenue » · « des salons vocaux temporaires » · « améliore l’anti-spam ».</p>') +
      (chat.busy ? '<div class="fai-typing">L’assistant réfléchit…</div>' : '');
    extra.innerHTML =
      (chat.questions.length ? `<div class="fai-questions">${chat.questions.map((question) => `<span>${esc(question)}</span>`).join('')}</div>` : '') +
      (chat.draft ? automationAiDraftCard(chat.draft, chat.targetId) : '');
    log.scrollTop = log.scrollHeight;
  };

  const ask = async () => {
    const text = input.value.trim();
    if (!text || chat.busy) return;
    const history = chat.messages.map((message) => ({ role: message.role, text: message.text }));
    chat.messages.push({ role: 'user', text });
    input.value = '';
    chat.busy = true;
    chat.draft = null;
    chat.questions = [];
    paint();
    try {
      const result = await api('/api/ai/automation', {
        method: 'POST',
        body: JSON.stringify({ botId: bot.id, prompt: text, history }),
      });
      chat.messages.push({ role: 'assistant', text: result.reply || 'Voilà ce que je propose.' });
      chat.questions = Array.isArray(result.questions) ? result.questions : [];
      chat.draft = result.automation || null;
      chat.targetId = result.targetId || '';
    } catch (error) {
      chat.messages.push({ role: 'assistant', text: error.message || 'Impossible de préparer l’automatisation.' });
    } finally {
      chat.busy = false;
      paint();
      input.focus();
    }
  };

  const applyDraft = async () => {
    const draft = chat.draft;
    if (!draft) return;
    try {
      let automation;
      if (chat.targetId) {
        const response = await api(`/api/bots/${bot.id}/automations/${chat.targetId}`, {
          method: 'PATCH',
          body: JSON.stringify({ label: draft.label, config: draft.config, enabled: true }),
        });
        automation = response.automation;
      } else {
        const response = await api(`/api/bots/${bot.id}/automations`, {
          method: 'POST',
          body: JSON.stringify({
            type: draft.type,
            label: draft.label,
            config: draft.config,
            enabled: true,
            serverId: server?.id || '',
          }),
        });
        automation = response.automation;
      }
      if (['ticketPanel', 'reactionRoles'].includes(draft.type) && automation?.id) {
        await api(`/api/bots/${bot.id}/automations/${automation.id}/run`, { method: 'POST' }).catch(() => {});
      }
      chat.draft = null;
      chat.targetId = '';
      chat.questions = [];
      chat.messages.push({ role: 'assistant', text: 'Automatisation enregistrée et activée.' });
      paint();
      await refresh();
      toast('Automatisation enregistrée.', 'success');
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  sendButton.addEventListener('click', ask);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      ask();
    }
  });
  extra.addEventListener('click', (event) => {
    if (event.target.closest('[data-auto-ai-apply]')) {
      applyDraft();
      return;
    }
    if (event.target.closest('[data-auto-ai-ignore]')) {
      chat.draft = null;
      chat.questions = [];
      paint();
    }
  });
  paint();
  setTimeout(() => input.focus(), 80);
}

onAction('automation-ai', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (bot) openAutomationAssistant(bot);
});

onAction('new-automation', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (bot) openAutomationModal(bot);
});

onAction('add-automation-preset', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const preset = AUTOMATION_PRESETS.find((entry) => entry.id === el.dataset.preset);
  if (!bot || !preset) return;
  const server = activeBotServer(bot);
  if (!server) {
    toast('Choisis d’abord un serveur Discord.', 'error');
    return;
  }
  const existing = (bot.automations || []).find(
    (entry) => entry.type === preset.type && entry.label === preset.label && itemServerKey(bot, entry) === server.id,
  );
  if (existing) {
    toast('Cette automatisation est déjà installée sur ce serveur.', 'info');
    return;
  }
  openAutomationModal(bot, preset);
});

onAction('delete-automation', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const automation = bot?.automations.find((entry) => entry.id === el.dataset.auto);
  if (!bot || !automation) return;
  confirmDialog({
    title: `Supprimer « ${automation.label} » ?`,
    message: 'Cette automatisation sera retirée du bot. Vous pourrez en ajouter une autre à tout moment.',
    confirmLabel: 'Supprimer',
    onConfirm: async () => {
      await api(`/api/bots/${bot.id}/automations/${automation.id}`, { method: 'DELETE' });
      await refresh();
      toast('Automatisation supprimée.', 'info');
    },
  });
});

onAction('config-automation', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const automation = bot?.automations.find((entry) => entry.id === el.dataset.auto);
  if (!bot || !automation) return;
  const fields = automationFields(automation.type);
  const config = automation.config || {};
  const form = openModal({
    title: `Configurer ${automation.label}`,
    subtitle: 'Choisissez le salon, la catégorie et les options de cette automatisation.',
    submitLabel: 'Enregistrer la configuration',
    body: `
      <div class="field"><label for="autoLabel">Nom de l’automatisation</label>
        <input class="input" id="autoLabel" name="label" value="${esc(automation.label)}" maxlength="80">
      </div>
      ${fields.map((field) => automationFieldControl(
        field,
        field.type === 'roles' && field.key === 'roles'
          ? config.roles ?? config.role
          : field.type === 'roles' && field.key === 'staffRoles'
            ? config.staffRoles ?? config.staffRole
            : config[field.key],
        bot.discord || {},
      )).join('')}
      ${discordChoiceDatalists(bot)}
      <p class="hint">Le salon et la catégorie sont utilisés dès que le bot est connecté avec son token.</p>
      <p class="hint">Un flux n’est pas obligatoire : l’automatisation fonctionne avec sa configuration. Ajoute un flux seulement si tu veux une réaction personnalisée.</p>
    `,
    onSubmit: async (formData) => {
      const nextConfig = {};
      for (const field of fields) {
        const raw = formData.get(field.key);
        if (field.type === 'boolean') nextConfig[field.key] = raw === 'on';
        else if (field.type === 'number') nextConfig[field.key] = raw === '' || raw === null ? (field.default ?? 0) : Number(raw) || 0;
        else if (field.type === 'roles') nextConfig[field.key] = roleList(formData.getAll(field.key));
        else nextConfig[field.key] = String(raw || '').trim();
      }
      await api(`/api/bots/${bot.id}/automations/${automation.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ label: formData.get('label'), config: nextConfig }),
      });
      if (automation.type === 'ticketPanel') {
        await api(`/api/bots/${bot.id}/automations/${automation.id}/run`, { method: 'POST' }).catch(() => {});
      }
      await refresh();
      toast('Automatisation configurée.');
    },
  });
  bindAutomationPickers(form);
});

onAction('run-automation', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const automation = bot?.automations.find((entry) => entry.id === el.dataset.auto);
  if (!bot || !automation) return;
  try {
    const result = await api(`/api/bots/${bot.id}/automations/${automation.id}/run`, { method: 'POST' });
    if (automation.type === 'ticketPanel') {
      toast(
        result.count
          ? 'Panneau de tickets envoyé dans le salon configuré.'
          : 'Panneau non envoyé : vérifie le salon, la connexion du bot et que l’automatisation est active.',
        result.count ? 'success' : 'error',
      );
      return;
    }
    toast(
      result.count
        ? `${result.count} flux déclenché(s) par « ${automation.label} ».`
        : `Aucun flux n’est configuré sur le déclencheur « Automatisation » pour ${automation.label}.`,
      result.count ? 'success' : 'info',
    );
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('toggle-automation', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const automation = bot?.automations.find((entry) => entry.id === el.dataset.auto);
  if (!bot || !automation) return;
  await api(`/api/bots/${bot.id}/automations/${automation.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled: !automation.enabled }),
  });
  await refresh();
  toast(automation.enabled ? `${automation.label} désactivée.` : `${automation.label} activée.`, 'info');
});

onAction('new-saved-message', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (bot) savedMessageModal(bot);
});

onAction('edit-saved-message', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const message = bot?.savedMessages?.find((entry) => entry.id === el.dataset.message);
  if (bot && message) savedMessageModal(bot, message);
});

onAction('duplicate-saved-message', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const message = bot?.savedMessages?.find((entry) => entry.id === el.dataset.message);
  if (!bot || !message) return;
  await api(`/api/bots/${bot.id}/messages/${message.id}/duplicate`, { method: 'POST' });
  await refresh();
  toast('Message dupliqué.', 'info');
});

onAction('delete-saved-message', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const message = bot?.savedMessages?.find((entry) => entry.id === el.dataset.message);
  if (!bot || !message) return;
  confirmDialog({
    title: `Supprimer « ${message.label || message.name} » ?`,
    message: 'Ce message sauvegardé sera définitivement supprimé. Les messages déjà envoyés sur Discord ne sont pas touchés.',
    confirmLabel: 'Supprimer',
    onConfirm: async () => {
      await api(`/api/bots/${bot.id}/messages/${message.id}`, { method: 'DELETE' });
      await refresh();
      toast('Message supprimé.', 'info');
    },
  });
});

onAction('run-saved-message', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const message = bot?.savedMessages?.find((entry) => entry.id === el.dataset.message);
  if (!bot || !message) return;
  const result = await api(`/api/bots/${bot.id}/messages/${message.id}/run`, { method: 'POST' });
  toast(`Message envoyé dans #${result.channel?.name || message.channelName || 'le salon'}.`);
  await refresh();
});

onAction('new-scheduled-message', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (bot) scheduledMessageModal(bot);
});

onAction('edit-scheduled-message', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const message = bot?.scheduledMessages?.find((entry) => entry.id === el.dataset.message);
  if (bot && message) scheduledMessageModal(bot, message);
});

onAction('toggle-scheduled-message', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const message = bot?.scheduledMessages?.find((entry) => entry.id === el.dataset.message);
  if (!bot || !message) return;
  await api(`/api/bots/${bot.id}/scheduled-messages/${message.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled: !message.enabled }),
  });
  await refresh();
  toast(message.enabled ? 'Message programmé désactivé.' : 'Message programmé activé.', 'info');
});

onAction('delete-scheduled-message', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const message = bot?.scheduledMessages?.find((entry) => entry.id === el.dataset.message);
  if (!bot || !message) return;
  confirmDialog({
    title: `Supprimer « ${message.label} » ?`,
    message: 'Ce message programmé sera définitivement supprimé. Le bot ne l’enverra plus.',
    confirmLabel: 'Supprimer',
    onConfirm: async () => {
      await api(`/api/bots/${bot.id}/scheduled-messages/${message.id}`, { method: 'DELETE' });
      await refresh();
      toast('Message programmé supprimé.', 'info');
    },
  });
});

onAction('run-scheduled-message', async (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  const message = bot?.scheduledMessages?.find((entry) => entry.id === el.dataset.message);
  if (!bot || !message) return;
  const result = await api(`/api/bots/${bot.id}/scheduled-messages/${message.id}/run`, { method: 'POST' });
  toast(`Message envoyé dans #${result.channel?.name || message.channelName || 'le salon'}.`);
  await refresh();
});

onAction('test-bot', (el) => {
  const bot = state.ws.bots.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const options = bot.commands.map((command) => `<option value="${esc(command.id)}">/${esc(command.name)}</option>`).join('');
  const form = openModal({
    title: `Tester ${bot.name}`,
    subtitle: 'Simulation locale : aucune action réelle n’est envoyée sur Discord. Pour la connexion réelle, ouvre Paramètres → Connexion Discord.',
    submitLabel: 'Fermer',
    body: `
      ${
        bot.commands.length
          ? `<div class="field"><label for="testCmd">Commande</label><select class="select" id="testCmd" name="command">${options}</select></div>
             <div class="field"><label>Réponse simulée</label><div id="testOut"></div></div>
             <div class="field" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
               <button type="button" class="btn btn-primary btn-sm" id="testRun">${icon('play')} Exécuter la commande</button>
               <span style="font-size:11px;color:var(--muted-2)">Chaque exécution alimente les statistiques réelles.</span>
             </div>`
          : '<p style="font-size:13px;color:var(--muted)">Ce bot n’a encore aucune commande à tester.</p>'
      }
    `,
    onSubmit: () => {},
  });
  const select = form.querySelector('#testCmd');
  const out = form.querySelector('#testOut');
  const update = () => {
    const command = bot.commands.find((entry) => entry.id === select?.value);
    if (!command || !out) return;
    const response = (commandPreviewText(command) || '').replace(/\{user\}/g, '@Alex').replace(/\{server\}/g, 'Kyll Community');
    out.innerHTML =
      embedPreview({ ...command.embed, response }) +
      `<p style="font-size:11.5px;color:var(--muted-2);margin-top:9px">Cooldown : ${command.cooldown}s · ${fmt(command.uses)} usages cumulés</p>`;
  };
  select?.addEventListener('change', update);
  form.querySelector('#testRun')?.addEventListener('click', async () => {
    const command = bot.commands.find((entry) => entry.id === select?.value);
    if (!command) return;
    try {
      const result = await api(`/api/bots/${bot.id}/commands/${command.id}/run`, { method: 'POST' });
      command.uses = result.uses;
      update();
      toast('Commande exécutée : statistiques mises à jour.');
    } catch (error) {
      toast(error.message, 'error');
    }
  });
  update();
});

document.addEventListener('input', (event) => {
  if (event.target.matches('[data-builder-delete-name]')) {
    const expected = String(event.target.dataset.serverName || '').trim().toLowerCase();
    const button = document.querySelector('[data-action="builder-delete-now"]');
    if (button) button.disabled = event.target.value.trim().toLowerCase() !== expected;
    return;
  }
  if (event.target.matches('[data-builder-server-name]')) {
    const botId = event.target.dataset.botId;
    const draft = BUILDER_DRAFTS.get(botId);
    if (draft) {
      draft.serverName = event.target.value;
      draft.serverNameAuto = !event.target.value.trim();
    }
    return;
  }
  if (!event.target.matches('[data-builder-prompt]')) return;
  const counter = document.querySelector('[data-builder-count]');
  if (counter) counter.textContent = `${event.target.value.length}/2000`;
  const botId = event.target.dataset.botId;
  const draft = BUILDER_DRAFTS.get(botId);
  // La frappe ne déclenche plus de génération : l'aperçu attend un clic
  // explicite, sinon la page se reconstruit pendant qu'on écrit.
  if (draft) draft.prompt = event.target.value;
});

document.addEventListener('change', (event) => {
  const serverSelect = event.target.closest('[data-builder-server]');
  if (serverSelect) {
    const botId = serverSelect.dataset.botId;
    const draft = BUILDER_DRAFTS.get(botId);
    if (draft) {
      draft.guildId = serverSelect.value;
      saveBuilderStored(botId, draft);
      scheduleBuilderPreview(botId);
    }
  }
});

document.addEventListener('click', (event) => {
  const toggle = event.target.closest('[data-token-toggle]');
  if (!toggle) return;
  const input = document.getElementById(toggle.dataset.tokenToggle);
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Masquer' : 'Afficher';
});
