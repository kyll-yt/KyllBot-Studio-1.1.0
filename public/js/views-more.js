'use strict';

/* ------------------------------------------------------------------ */
/* vue : nouveautés                                                    */
/* ------------------------------------------------------------------ */

function viewNews() {
  const latest = APP_CHANGELOG[0];
  return `<div class="page-head">
      <div>
        <span class="pill violet">Version ${esc(APP_VERSION)}</span>
        <h1 style="margin-top:10px">Nouveautés</h1>
        <p class="sub">Tout ce qui vient d’arriver dans KyllBot Studio.</p>
        <p class="sub" style="margin-top:6px">Version installée : <b>v${esc(APP_VERSION)}</b> · build <b>${esc((window.KB_BUILD || 'chargement…').replace('kyllbot-studio-', ''))}</b></p>
      </div>
    </div>

    <div class="news-hero">
      <span class="news-hero-ic">${icon('spark')}</span>
      <div>
        <span class="pill green">Nouvelle version</span>
        <h2>${esc(latest.title)}</h2>
        <p>Version ${esc(latest.version)} · ${esc(new Date(latest.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}</p>
      </div>
    </div>

    <div class="news-list">
      ${APP_CHANGELOG.map(
        (entry) => `<article class="panel news-card">
          <div class="panel-head">
            <h3>Version ${esc(entry.version)} — ${esc(entry.title)}</h3>
            <span class="pill gray">${esc(new Date(entry.date).toLocaleDateString('fr-FR'))}</span>
          </div>
          <div class="panel-body">
            <ul class="news-items">
              ${entry.items.map((item) => `<li>${icon('check')} <span>${esc(item)}</span></li>`).join('')}
            </ul>
          </div>
        </article>`,
      ).join('')}
    </div>

    <div class="panel news-feedback">
      <div class="panel-body">
        <div class="empty-inline">
          <span class="a-ic" style="width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:rgba(124,92,255,.14);color:#c2b4ff">${icon('message')}</span>
          <div>
            <b>Une idée pour la prochaine version ?</b>
            <p>Les avis et suggestions aident à choisir les prochaines fonctionnalités.</p>
          </div>
          <a class="btn btn-ghost btn-sm" href="#/feedback">Donner mon avis</a>
        </div>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* vue : statistiques                                                  */
/* ------------------------------------------------------------------ */

function runSourceText(entry) {
  const parts = [];
  if (entry.studio) parts.push(`${fmt(entry.studio)} studio`);
  if (entry.discord) parts.push(`${fmt(entry.discord)} Discord`);
  return parts.length ? parts.join(' · ') : '—';
}

function runTable(rows, { nameLabel, emptyText, namePrefix = '/' }) {
  if (!rows.length) {
    return `<div class="empty" style="padding:32px 20px"><p>${esc(emptyText)}</p></div>`;
  }
  return `<div class="table-wrap"><table class="table">
      <thead><tr><th>${esc(nameLabel)}</th><th>Bot</th><th style="text-align:right">Exécutions</th><th>Source</th><th>Dernière</th></tr></thead>
      <tbody>${rows
        .map(
          (entry) => `<tr>
            <td><span class="cmd-name">${esc(namePrefix === '/' ? `/${entry.name}` : entry.name)}</span></td>
            <td style="color:var(--muted)">${esc(entry.botName)}</td>
            <td style="text-align:right;font-weight:600">${fmt(entry.runs)}</td>
            <td style="color:var(--muted);font-size:11.5px">${esc(runSourceText(entry))}</td>
            <td style="color:var(--muted-2);font-size:11.5px" title="${esc(entry.lastRunAt || '')}">${entry.lastRunAt ? esc(timeAgo(entry.lastRunAt)) : '—'}</td>
          </tr>`,
        )
        .join('')}</tbody>
    </table></div>`;
}

function viewStats() {
  const { stats, ws } = state;
  const topCommands = (stats.topCommands || []).slice(0, 8);
  const topFlows = (stats.topFlows || []).slice(0, 6);

  const buckets = [
    { label: '0 – 25 %', count: 0 },
    { label: '26 – 50 %', count: 0 },
    { label: '51 – 75 %', count: 0 },
    { label: '76 – 99 %', count: 0 },
    { label: '100 % (certifiés)', count: 0 },
  ];
  ws.learners.forEach((learner) => {
    if (learner.progress <= 25) buckets[0].count += 1;
    else if (learner.progress <= 50) buckets[1].count += 1;
    else if (learner.progress <= 75) buckets[2].count += 1;
    else if (learner.progress < 100) buckets[3].count += 1;
    else buckets[4].count += 1;
  });
  const maxBucket = Math.max(...buckets.map((bucket) => bucket.count), 1);

  const activeAutomations = ws.bots.reduce((sum, bot) => sum + bot.automations.filter((a) => a.enabled).length, 0);
  const totalRuns = stats.runs?.total || 0;

  return `<div class="page-head">
      <div>
        <h1>Statistiques</h1>
        <p class="sub">Vue consolidée de l'activité de vos bots et de vos formations. Chaque chiffre provient des événements réels de votre studio.</p>
      </div>
      <div class="page-actions">
        <span class="pill green">${icon('check')} Données réelles</span>
        <button class="btn btn-ghost" data-action="export-stats">${icon('download')} Exporter le rapport</button>
      </div>
    </div>

    <div class="grid-stats">
      ${statCard('Commandes exécutées', fmt(stats.executions), `${fmt(stats.executions7d)} sur les 7 derniers jours`, 'zap')}
      ${statCard('Flux déclenchés', fmt(stats.flowRuns), `${fmt(stats.flowRuns7d)} sur les 7 derniers jours`, 'flow')}
      ${statCard('Automatisations actives', String(activeAutomations), `sur ${ws.bots.reduce((s, b) => s + b.automations.length, 0)} configurées`, 'shield')}
      ${statCard('Progression moyenne', `${stats.avgProgress} %`, `${stats.learners} apprenants suivis`, 'chart')}
    </div>

    <p class="stats-note">${icon('check')} ${totalRuns
      ? `${fmt(totalRuns)} exécution(s) enregistrée(s) au total : ${fmt(stats.runs?.studio || 0)} depuis le studio, ${fmt(stats.runs?.discord || 0)} depuis Discord.`
      : 'Aucune exécution pour le moment : lance une commande depuis « Tester le bot » ou déclenche un flux, le compteur monte aussitôt.'}</p>

    <div class="panel" style="margin-top:16px">
      <div class="panel-head">
        <h3>Activité sur 14 jours</h3>
        <div class="ph-actions"><div class="legend"><span><i></i>Commandes</span><span><i class="alt"></i>Apprenants actifs</span></div></div>
      </div>
      <div class="panel-body">${areaChart(stats.series)}</div>
    </div>

    <div class="panel" style="margin-top:16px">
      <div class="panel-head">
        <h3>Commandes les plus utilisées</h3>
        <span class="pill gray">${fmt(stats.runs?.commands || 0)} exécution(s)</span>
      </div>
      <div class="panel-body tight">
        ${runTable(topCommands, {
          nameLabel: 'Commande',
          emptyText: 'Aucune commande exécutée pour le moment. Ouvre un bot, va dans « Tester le bot » et exécute une commande.',
        })}
      </div>
    </div>

    <div class="dash-grid" style="margin-top:16px">
      <div class="panel">
        <div class="panel-head">
          <h3>Flux les plus déclenchés</h3>
          <span class="pill gray">${fmt(stats.runs?.flows || 0)} déclenchement(s)</span>
        </div>
        <div class="panel-body tight">
          ${runTable(topFlows, {
            nameLabel: 'Flux',
            namePrefix: '',
            emptyText: 'Aucun flux déclenché pour le moment. Teste un bloc depuis l’éditeur ou laisse le bot déclencher un flux sur Discord.',
          })}
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>Complétion des formations</h3></div>
        <div class="panel-body">
          ${buckets
            .map(
              (bucket) => `<div style="margin-bottom:14px">
                <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:6px">
                  <span style="color:var(--muted)">${esc(bucket.label)}</span>
                  <b>${bucket.count}</b>
                </div>
                <div class="progress"><i style="width:${(bucket.count / maxBucket) * 100}%"></i></div>
              </div>`,
            )
            .join('')}
        </div>
      </div>
    </div>

    <div class="panel" style="margin-top:16px">
      <div class="panel-head"><h3>Activité par bot</h3></div>
      <div class="panel-body">${perBotBars(stats.perBot)}</div>
    </div>`;
}

onAction('export-stats', () => {
  const report = {
    exportedAt: new Date().toISOString(),
    studio: state.ws.studioName,
    stats: state.stats,
    bots: state.ws.bots.map((bot) => ({ name: bot.name, status: bot.status, commands: bot.commands.length })),
    learners: state.ws.learners.map((learner) => ({ name: learner.name, progress: learner.progress, score: learner.score })),
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'kyllbot-rapport.json';
  link.click();
  URL.revokeObjectURL(link.href);
  toast('Rapport exporté.');
});

/* ------------------------------------------------------------------ */
/* vue : modèles                                                       */
/* ------------------------------------------------------------------ */

const TEMPLATES = [
  {
    key: 'community',
    kind: 'bot',
    name: 'Communauté & accueil',
    cover: 0,
    glyph: 'users',
    description: 'Accueil personnalisé, autorôle, niveaux et panneau de tickets.',
    meta: '3 commandes · 2 automatisations',
    color: '#7c5cff',
    prefix: '!',
    commands: [
      { name: 'bienvenue', description: 'Message d’accueil', response: 'Bienvenue {user} sur **{server}** !' },
      { name: 'rank', description: 'Niveau et XP', response: '{user} est niveau **{level}** avec **{xp} XP**.' },
      { name: 'ticket', description: 'Ouvre un ticket support', response: 'Un membre du staff arrive.' },
    ],
  },
  {
    key: 'moderation',
    kind: 'bot',
    name: 'Modération avancée',
    cover: 2,
    glyph: 'shield',
    description: 'Sanctions graduées, anti-spam et journal des actions.',
    meta: '3 commandes · 2 automatisations',
    color: '#f472b6',
    prefix: '?',
    commands: [
      { name: 'ban', description: 'Bannit un membre', response: '**{user}** a été banni.' },
      { name: 'warn', description: 'Avertit un membre', response: 'Avertissement pour **{user}**.' },
      { name: 'clear', description: 'Supprime des messages', response: 'Messages supprimés.' },
    ],
  },
  {
    key: 'minigames',
    kind: 'bot',
    name: 'Mini-jeux & animations',
    cover: 3,
    glyph: 'spark',
    description: 'Jeux rapides pour animer votre serveur au quotidien.',
    meta: '2 commandes · 1 automatisation',
    color: '#a3e635',
    prefix: '!',
    commands: [
      { name: 'pendu', description: 'Lance une partie de pendu', response: 'Partie de pendu lancée !' },
      { name: 'devine', description: 'Devine le nombre', response: 'Devine un nombre entre 1 et 100.' },
    ],
  },
  {
    key: 'onboarding',
    kind: 'course',
    name: 'Onboarding produit',
    cover: 1,
    glyph: 'book',
    description: 'Trois modules, quiz final et certificat automatique.',
    meta: '2 modules · 4 leçons · quiz',
    category: 'Pédagogie',
    level: 'Débutant',
    modules: [
      {
        title: 'Module 1 — Découverte',
        lessons: [
          { title: 'Bienvenue dans le produit', type: 'video', duration: 8, content: 'Tour d’horizon des fonctionnalités clés.' },
          { title: 'Premiers pas', type: 'text', duration: 10, content: 'Créez votre espace et invitez votre équipe.' },
        ],
      },
      {
        title: 'Module 2 — Pratique',
        lessons: [
          { title: 'Cas d’usage concrets', type: 'video', duration: 14, content: 'Trois scénarios pas à pas.' },
          { title: 'Évaluation', type: 'quiz', duration: 5 },
        ],
      },
    ],
    quiz: [
      { question: 'Que fait-on en premier ?', options: ['Inviter l’équipe', 'Supprimer son compte', 'Rien'], answer: 0 },
    ],
  },
  {
    key: 'security',
    kind: 'course',
    name: 'Sécurité Discord',
    cover: 2,
    glyph: 'shield',
    description: 'Protéger une communauté : permissions, anti-raid, réaction.',
    meta: '2 modules · 4 leçons · quiz',
    category: 'Modération',
    level: 'Avancé',
    modules: [
      {
        title: 'Prévenir',
        lessons: [
          { title: 'Le moindre privilège', type: 'text', duration: 12, content: 'Limitez les droits au strict nécessaire.' },
          { title: 'Anti-raid', type: 'video', duration: 18, content: 'Détecter et bloquer une attaque.' },
        ],
      },
      {
        title: 'Réagir',
        lessons: [
          { title: 'Sanctions graduées', type: 'video', duration: 15, content: 'Une échelle cohérente et documentée.' },
          { title: 'Journalisation', type: 'text', duration: 9, content: 'Ce qu’il faut tracer et conserver.' },
        ],
      },
    ],
    quiz: [
      { question: 'Le moindre privilège consiste à…', options: ['Tout autoriser', 'Limiter les droits', 'Désactiver les logs'], answer: 1 },
    ],
  },
  {
    key: 'creator',
    kind: 'course',
    name: 'Créer une formation',
    cover: 0,
    glyph: 'book',
    description: 'La méthode pour scénariser un parcours engageant.',
    meta: '2 modules · 4 leçons · quiz',
    category: 'Pédagogie',
    level: 'Intermédiaire',
    modules: [
      {
        title: 'Concevoir',
        lessons: [
          { title: 'Objectifs pédagogiques', type: 'text', duration: 10, content: 'Formulez des objectifs mesurables.' },
          { title: 'Micro-learning', type: 'video', duration: 12, content: 'Découpez en séquences de 5 à 10 minutes.' },
        ],
      },
      {
        title: 'Engager',
        lessons: [
          { title: 'Mises en situation', type: 'video', duration: 16, content: 'Ancrez avec des cas concrets.' },
          { title: 'Quiz interactif', type: 'quiz', duration: 6 },
        ],
      },
    ],
    quiz: [
      { question: 'Durée idéale d’une séquence ?', options: ['45 min', '5 à 10 min', '2 h'], answer: 1 },
    ],
  },
];

let templateAI = { prompt: '', kind: 'bot', busy: false, draft: null };

function templateAIPreview(draft) {
  if (!draft) return '';
  const isCourse = draft.kind === 'course';
  const detail = isCourse
    ? `<ul class="ai-list">
        ${draft.modules
          .map(
            (module) => `<li><b>${esc(module.title)}</b><span>${module.lessons.length} leçon(s)</span></li>`,
          )
          .join('')}
      </ul>
      <div class="ai-meta">${draft.modules.length} modules · ${draft.modules.reduce((sum, m) => sum + m.lessons.length, 0)} leçons · ${draft.quiz.length} question(s) de quiz · niveau ${esc(draft.level)}</div>`
    : `<ul class="ai-list">
        ${draft.commands
          .map(
            (command) => `<li><b>/${esc(command.name)}</b><span>${esc(command.description)}</span></li>`,
          )
          .join('')}
      </ul>
      <div class="ai-meta">${draft.commands.length} commande(s) · préfixe ${esc(draft.prefix)}</div>`;

  return `<div class="ai-preview">
      <div class="ai-preview-head">
        <span class="pill violet">${isCourse ? 'Formation' : 'Bot Discord'}</span>
        <b>${esc(isCourse ? draft.title : draft.name)}</b>
        <small>${draft.source === 'local' ? 'Généré avec les modèles du studio' : 'Généré par l’IA'}</small>
        ${templateTrustBadge(draft.trust)}
      </div>
      <p>${esc(draft.description)}</p>
      ${detail}
      ${draft.trust ? templateTrustPanel(draft.trust) : ''}
      <div class="bot-actions" style="margin-top:12px">
        <button class="btn btn-primary btn-sm" data-action="install-ai-template">${icon('download')} ${isCourse ? 'Créer la formation' : 'Installer ce modèle'}</button>
        <button class="btn btn-ghost btn-sm" data-action="discard-ai-template">${icon('x')} Recommencer</button>
      </div>
    </div>`;
}

function templateAIPanel() {
  return `<div class="panel ai-panel">
    <div class="panel-head">
      <h3 class="code-head">${icon('spark')} Créer un modèle avec l’IA</h3>
      <span class="pill gray">facultatif</span>
    </div>
    <div class="panel-body">
      <p class="hint">Décris ton projet en une phrase : l’assistant prépare un modèle de bot complet (10 à 14 commandes),
      une formation (modules, leçons et quiz) ou un kit de commandes prêtes à réutiliser.
      Il connaît les flux, les automatisations et les blocs du studio, donc ses réponses collent à ce que tu peux vraiment installer.</p>
      <form class="ai-form" data-form="template-ai">
        <select class="select" name="kind">
          <option value="bot" ${templateAI.kind === 'course' ? '' : 'selected'}>Modèle de bot</option>
          <option value="course" ${templateAI.kind === 'course' ? 'selected' : ''}>Formation</option>
        </select>
        <textarea class="textarea" name="prompt" rows="3" maxlength="600" placeholder="Ex. un bot Minecraft avec tickets, rôles et annonces d’événements">${esc(templateAI.prompt)}</textarea>
        <button class="btn btn-primary" type="submit" ${templateAI.busy ? 'disabled' : ''}>${templateAI.busy ? 'L’IA prépare…' : 'Générer'}</button>
      </form>
      ${templateAIPreview(templateAI.draft)}
    </div>
  </div>`;
}

const TEMPLATE_KIND_META = {
  bot: { label: 'Bot Discord', glyph: 'bot', cover: 0 },
  flow: { label: 'Flux', glyph: 'flow', cover: 1 },
  course: { label: 'Formation', glyph: 'book', cover: 2 },
  commands: { label: 'Commandes', glyph: 'slash', cover: 3 },
};

const TEMPLATE_STATUS_META = {
  test: { label: 'En test', hint: 'Visible seulement par toi.', pill: 'pill gray' },
  beta: { label: 'En bêta', hint: 'Publié et marqué « Bêta » sur le marché.', pill: 'pill amber' },
  public: { label: 'Public', hint: 'Publié pour tous les membres.', pill: 'pill violet' },
};

const TEMPLATE_TYPE_CARDS = [
  {
    kind: 'commands',
    label: 'Commandes',
    hint: 'Des commandes slash prêtes à ajouter à un bot existant.',
    glyph: 'slash',
  },
  {
    kind: 'flow',
    label: 'Flux',
    hint: 'Un scénario : un déclencheur, puis des messages.',
    glyph: 'flow',
  },
  {
    kind: 'course',
    label: 'Formation',
    hint: 'Des modules et des leçons pour tes apprenants.',
    glyph: 'book',
  },
  {
    kind: 'bot',
    label: 'Bot complet',
    hint: 'Un bot neuf avec son nom, son préfixe et ses commandes.',
    glyph: 'bot',
  },
];

let templateTab = 'mine';
const marketTemplates = { loaded: false, loading: false, error: null, items: [] };

function templateKindMeta(kind) {
  return TEMPLATE_KIND_META[kind] || { label: 'Modèle', glyph: 'template', cover: 3 };
}

const TEMPLATE_TRUST_META = {
  safe: { label: 'Vérifié', pill: 'pill green', glyph: 'check' },
  caution: { label: 'À vérifier', pill: 'pill amber', glyph: 'alert' },
  danger: { label: 'Arnaque probable', pill: 'pill red', glyph: 'x' },
};

function templateTrustMeta(trust) {
  return trust ? TEMPLATE_TRUST_META[trust.level] || TEMPLATE_TRUST_META.caution : null;
}

function templateTrustBadge(trust) {
  const meta = templateTrustMeta(trust);
  if (!meta || !trust) return '';
  return `<span class="${meta.pill}" title="Score ${esc(String(trust.score))}/100">${icon(meta.glyph)} ${esc(meta.label)}</span>`;
}

function templateTrustPanel(trust) {
  if (!trust) return '';
  const meta = templateTrustMeta(trust) || TEMPLATE_TRUST_META.caution;
  const flags = Array.isArray(trust.flags) ? trust.flags : [];
  return `<div class="tpl-trust" style="margin-top:14px;border:1px solid var(--line);border-radius:12px;padding:14px">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <span class="${meta.pill}">${icon(meta.glyph)} ${esc(meta.label)}</span>
        <b style="font-size:12.5px">Vérification anti-arnaque · ${esc(String(trust.score))}/100</b>
      </div>
      ${
        flags.length
          ? `<ul style="margin:10px 0 0;padding-left:18px;font-size:12px;color:var(--muted);line-height:1.6">${flags
              .map(
                (flag) =>
                  `<li><b style="color:var(--text)">${esc(flag.label)}</b> — ${esc(flag.detail)}</li>`,
              )
              .join('')}</ul>`
          : '<p style="margin:8px 0 0;font-size:12px;color:var(--muted)">Aucun signal d’arnaque détecté : token, mot de passe, paiement réel, Nitro gratuit, raid et contenu caché sont contrôlés automatiquement.</p>'
      }
      ${
        trust.canPublish === false
          ? '<p style="margin:10px 0 0;font-size:12px;color:var(--danger,#f87171)">Publication bloquée tant que ces points ne sont pas corrigés.</p>'
          : ''
      }
    </div>`;
}

function templateFavoriteKeys() {
  return Array.isArray(state.ws?.templateFavorites) ? state.ws.templateFavorites : [];
}

function templatePriceLabel(price) {
  return Number(price) > 0 ? `${fmt(price)} crédits` : 'Gratuit';
}

function templateCard({ key, template, actions = '', badge = '', price }) {
  const meta = templateKindMeta(template.kind);
  const favorite = templateFavoriteKeys().includes(key);
  const priceLabel = price === undefined ? templatePriceLabel(template.price) : price;
  return `<article class="tpl-card">
      <div class="tpl-cover c${meta.cover}">${icon(template.glyph || meta.glyph)}</div>
      <div class="tpl-body">
        <div class="tpl-top">
          <span class="tk">${esc(template.kindLabel || meta.label)}</span>
          ${priceLabel ? `<span class="tpl-price${Number(template.price) > 0 ? ' is-paid' : ''}">${esc(priceLabel)}</span>` : ''}
        </div>
        <h3>${esc(template.name)}</h3>
        <p>${esc(template.description || 'Aucune description.')}</p>
        <div class="tpl-meta">
          ${badge ? `<span class="tpl-badge">${esc(badge)}</span>` : ''}
          ${templateTrustBadge(template.trust)}
          <span>${esc(
            [
              template.summary || template.meta || '',
              template.authorName ? `par ${template.authorName}` : '',
              Number(template.uses) > 0 ? `${fmt(template.uses)} utilisation(s)` : '',
            ]
              .filter(Boolean)
              .join(' · '),
          )}</span>
        </div>
        <div class="tpl-actions">
          ${actions}
          <button class="icon-btn${favorite ? ' is-fav' : ''}" title="${favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}" data-action="template-favorite" data-key="${esc(key)}">${icon('star')}</button>
        </div>
      </div>
    </article>`;
}

function ownTemplateCards() {
  return (state.ws?.templates || []).map((template) => {
    const status = TEMPLATE_STATUS_META[template.status] || TEMPLATE_STATUS_META.test;
    return {
      key: `own:${template.id}`,
      template,
      badge: status.label,
      price: template.public ? templatePriceLabel(template.price) : '',
      actions: `<button class="btn btn-primary btn-sm" data-action="template-install" data-id="${esc(template.id)}">${icon('download')} Utiliser</button>
      <button class="icon-btn" title="Modifier et publier" data-action="template-edit" data-id="${esc(template.id)}">${icon('edit')}</button>
      <button class="icon-btn danger-text" title="Supprimer" data-action="template-delete" data-id="${esc(template.id)}">${icon('trash')}</button>`,
    };
  });
}

function siteTemplateCards() {
  return TEMPLATES.map((template) => ({
    key: `site:${template.key}`,
    template: { ...template, authorName: 'KyllBot Studio' },
    actions: `<button class="btn btn-ghost btn-sm" data-action="use-template" data-key="${esc(template.key)}">${icon('download')} Utiliser</button>`,
  }));
}

function marketTemplateCards() {
  return (marketTemplates.items || [])
    .filter((template) => !template.mine)
    .map((template) => ({
      key: `market:${template.ownerId}:${template.id}`,
      template,
      badge: template.owned ? 'Déjà installé' : template.beta ? 'Bêta' : '',
      actions: template.owned
        ? `<button class="btn btn-ghost btn-sm" data-action="template-buy" data-owner="${esc(template.ownerId)}" data-id="${esc(template.id)}" data-kind="${esc(template.kind)}" data-name="${esc(template.name)}" data-price="0">${icon('download')} Réinstaller</button>`
        : `<button class="btn btn-primary btn-sm" data-action="template-buy" data-owner="${esc(template.ownerId)}" data-id="${esc(template.id)}" data-kind="${esc(template.kind)}" data-name="${esc(template.name)}" data-price="${Number(template.price) || 0}">${Number(template.price) > 0 ? `${icon('card')} Acheter · ${template.price} cr.` : `${icon('download')} Installer`}</button>`,
    }));
}

function templateEmptyState(title, hint, action = '') {
  return `<div class="tpl-empty">
      <span class="tpl-empty-icon">${icon('template')}</span>
      <b>${esc(title)}</b>
      <p>${esc(hint)}</p>
      ${action}
    </div>`;
}

function viewTemplates() {
  if (!marketTemplates.loaded && !marketTemplates.loading && !marketTemplates.error) void loadMarketTemplates();
  const mine = ownTemplateCards();
  const site = siteTemplateCards();
  const market = marketTemplateCards();
  const favorites = [...mine, ...market, ...site].filter((card) => templateFavoriteKeys().includes(card.key));
  const tabs = [
    ['mine', `Mes modèles${mine.length ? ` (${mine.length})` : ''}`],
    ['favorites', `Modèles en favoris${favorites.length ? ` (${favorites.length})` : ''}`],
    ['community', `Communauté${market.length ? ` (${market.length})` : ''}`],
    ['site', 'Modèles du site'],
  ];
  const grid = (cards) => `<div class="tpl-grid">${cards.map(templateCard).join('')}</div>`;

  let body = '';
  if (templateTab === 'mine') {
    body = `${templateAIPanel()}${
      mine.length
        ? grid(mine)
        : templateEmptyState(
            'Aucun modèle à toi pour le moment',
            'Enregistre un bot, un flux ou une formation comme modèle : tu pourras le réutiliser, le garder privé ou le publier en crédits.',
            `<button class="btn btn-primary btn-sm" data-action="create-template">${icon('plus')} Créer un modèle</button>`,
          )
    }`;
  } else if (templateTab === 'favorites') {
    body = favorites.length
      ? grid(favorites)
      : templateEmptyState(
          'Aucun favori',
          'Clique sur l’étoile d’un modèle pour le retrouver ici, qu’il vienne de toi, du site ou de la communauté.',
          `<button class="btn btn-ghost btn-sm" data-action="templates-tab" data-tab="community">Voir les modèles de la communauté</button>`,
        );
  } else if (templateTab === 'community') {
    body = `<div class="tpl-section-head">
        <div>
          <h3>Modèles publiés par la communauté</h3>
          <p>Des modèles créés par d’autres membres. Les modèles payants se règlent en crédits : le créateur reçoit les crédits.</p>
        </div>
        <span class="pill gray">${market.length}</span>
      </div>
      ${
        marketTemplates.loading && !marketTemplates.loaded
          ? `<div class="tpl-empty"><span class="tpl-empty-icon">${icon('clock')}</span><b>Chargement…</b><p>On récupère les modèles publiés.</p></div>`
          : marketTemplates.error
            ? templateEmptyState(
                'Impossible de charger les modèles de la communauté',
                marketTemplates.error,
                `<button class="btn btn-ghost btn-sm" data-action="market-retry">Réessayer</button>`,
              )
            : market.length
              ? grid(market)
              : templateEmptyState(
                  'Aucun modèle publié par la communauté',
                  'Sois le premier : crée un modèle, puis publie-le depuis « Mes modèles ». Il apparaîtra ici pour tous les membres.',
                  `<button class="btn btn-primary btn-sm" data-action="create-template">${icon('plus')} Créer un modèle</button>`,
                )
      }`;
  } else {
    body = `<div class="tpl-section-head">
        <div>
          <h3>Modèles officiels du studio</h3>
          <p>Des bases prêtes à l’emploi, gratuites, entretenues par KyllBot Studio.</p>
        </div>
        <span class="pill gray">${site.length}</span>
      </div>
      ${grid(site)}`;
  }

  return `<div class="page-head">
      <div>
        <h1>Modèles</h1>
        <p class="sub">Réutilise une base solide, garde tes favoris et publie tes propres modèles.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="create-template">${icon('plus')} Créer un modèle</button>
      </div>
    </div>
    <div class="tabs">
      ${tabs.map(([key, label]) => `<button class="tab${templateTab === key ? ' active' : ''}" data-action="templates-tab" data-tab="${key}">${esc(label)}</button>`).join('')}
    </div>
    ${body}`;
}

async function loadMarketTemplates(force = false) {
  if (marketTemplates.loading) return;
  if (marketTemplates.loaded && !force) return;
  marketTemplates.loading = true;
  try {
    const data = await api('/api/market/templates');
    marketTemplates.items = data.templates || [];
    marketTemplates.loaded = true;
    marketTemplates.error = null;
  } catch (error) {
    marketTemplates.error = error.message;
  } finally {
    marketTemplates.loading = false;
    render();
  }
}

async function installTemplate(template) {
  if (template.kind === 'bot') {
    const { bot } = await api('/api/bots', {
      method: 'POST',
      body: JSON.stringify({
        name: template.name,
        description: template.description,
        prefix: template.prefix,
        color: template.color,
        tags: [template.name.split(' ')[0]],
      }),
    });
    for (const command of template.commands) {
      await api(`/api/bots/${bot.id}/commands`, { method: 'POST', body: JSON.stringify(command) });
    }
    await refresh();
    return `#/bots/${bot.id}`;
  }
  const { course } = await api('/api/courses', {
    method: 'POST',
    body: JSON.stringify({
      title: template.title || template.name,
      description: template.description,
      category: template.category,
      level: template.level,
    }),
  });
  for (const module of template.modules) {
    const created = await api(`/api/courses/${course.id}/modules`, {
      method: 'POST',
      body: JSON.stringify({ title: module.title }),
    });
    for (const lesson of module.lessons) {
      await api(`/api/courses/${course.id}/modules/${created.module.id}/lessons`, {
        method: 'POST',
        body: JSON.stringify(lesson),
      });
    }
  }
  for (const question of template.quiz) {
    await api(`/api/courses/${course.id}/quiz`, { method: 'POST', body: JSON.stringify(question) });
  }
  const leftover = course.modules?.[0];
  if (leftover && !leftover.lessons?.length) {
    await api(`/api/courses/${course.id}/modules/${leftover.id}`, { method: 'DELETE' });
  }
  await refresh();
  return `#/courses/${course.id}`;
}

onForm('template-ai', async (form, formData) => {
  const prompt = String(formData.get('prompt') || '').trim();
  if (prompt.length < 6) {
    toast('Décris ton projet en quelques mots.', 'error');
    return;
  }
  templateAI = { prompt, kind: String(formData.get('kind') || 'bot'), busy: true, draft: null };
  render();
  try {
    const { template } = await api('/api/ai/template', {
      method: 'POST',
      body: JSON.stringify({ prompt, kind: templateAI.kind }),
    });
    templateAI = { ...templateAI, busy: false, draft: template };
  } catch (error) {
    templateAI = { ...templateAI, busy: false, draft: null };
    toast(error.message, 'error');
  }
  render();
});

onAction('install-ai-template', async (el) => {
  const template = templateAI.draft;
  if (!template) return;
  const trust = template.trust;
  if (trust && trust.level === 'danger') {
    const ok = window.confirm(
      `Attention : ce modèle ne passe pas la vérification anti-arnaque (${trust.score}/100).\n\n${(trust.flags || [])
        .map((flag) => `• ${flag.label}`)
        .join('\n')}\n\nL’installer quand même ?`,
    );
    if (!ok) return;
  } else if (trust && trust.level === 'caution') {
    const ok = window.confirm(
      `Ce modèle est à vérifier (${trust.score}/100) : ${(trust.flags || []).map((flag) => flag.label).join(', ')}.\n\nL’installer ?`,
    );
    if (!ok) return;
  }
  el.disabled = true;
  el.textContent = 'Installation…';
  try {
    const hash = await installTemplate(template);
    toast(`Modèle « ${template.title || template.name} » installé.`);
    templateAI = { prompt: '', kind: 'bot', busy: false, draft: null };
    window.location.hash = hash;
  } catch (error) {
    toast(error.message, 'error');
    el.disabled = false;
    el.textContent = template.kind === 'course' ? 'Créer la formation' : 'Installer ce modèle';
  }
});

onAction('tpl-scan', async (el) => {
  const form = el.closest('form');
  if (!form) return;
  syncTemplateEditor(form);
  const out = form.querySelector('#tplTrustOut');
  el.disabled = true;
  try {
    const payload = templateEditorPayload();
    const result = await api('/api/templates/scan', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        name: templateDraft.name,
        description: templateDraft.description,
        price: templateDraft.price,
      }),
    });
    if (out) out.innerHTML = templateTrustPanel(result.trust);
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    el.disabled = false;
  }
});

onAction('discard-ai-template', () => {
  templateAI = { prompt: '', kind: 'bot', busy: false, draft: null };
  render();
});

onAction('use-template', async (el) => {
  const template = TEMPLATES.find((entry) => entry.key === el.dataset.key);
  if (!template) return;
  el.disabled = true;
  el.textContent = 'Installation…';
  try {
    const hash = await installTemplate(template);
    toast(`Modèle « ${template.name} » installé.`);
    window.location.hash = hash;
  } finally {
    el.disabled = false;
    el.textContent = 'Utiliser ce modèle';
  }
});

/* ------------------------------------------------------------------ */
/* actions : modèles personnels, favoris, publication, marché          */
/* ------------------------------------------------------------------ */

onAction('templates-tab', (el) => {
  templateTab = el.dataset.tab || 'mine';
  render();
});

/* ------------------------------------------------------------------ */
/* assistant de création de modèle (type → détails → contenu)          */
/* ------------------------------------------------------------------ */

const emptyCommand = () => ({ name: '', description: '', response: '' });
const emptyTplDraft = () => ({
  kind: 'commands',
  name: '',
  description: '',
  price: 0,
  status: 'test',
  bot: { name: '', prefix: '!' },
  commands: [emptyCommand()],
  flow: { name: '', triggerType: 'slash', command: '', keyword: '', messages: [''] },
  course: {
    title: '',
    description: '',
    level: 'Débutant',
    modules: [{ title: '', lessons: [{ title: '', content: '' }] }],
  },
});

let templateDraft = emptyTplDraft();
let templateEditingId = '';

const tplClean = (value) => String(value ?? '').trim();

function tplStatusChoices(selected) {
  return `<div class="tpl-status-row">
    ${['test', 'beta', 'public']
      .map((key) => {
        const meta = TEMPLATE_STATUS_META[key];
        return `<label class="tpl-status${selected === key ? ' is-active' : ''}">
          <input type="radio" name="status" value="${key}" ${selected === key ? 'checked' : ''}>
          <span class="tpl-status-pill ${meta.pill}">${esc(meta.label)}</span>
          <span class="tpl-status-hint">${esc(meta.hint)}</span>
        </label>`;
      })
      .join('')}
  </div>`;
}

function templateWizardStart() {
  templateDraft = emptyTplDraft();
  templateEditingId = '';
  openModal({
    title: 'Créer un modèle',
    subtitle: 'Choisis ce que tu veux préparer : le contenu s’écrit juste après.',
    wide: true,
    hideFooter: true,
    body: `<div class="tpl-type-grid">
        ${TEMPLATE_TYPE_CARDS.map(
          (card) => `<button type="button" class="tpl-type" data-action="tpl-type" data-kind="${card.kind}">
            <span class="tpl-type-icon">${icon(card.glyph)}</span>
            <b>${esc(card.label)}</b>
            <span>${esc(card.hint)}</span>
          </button>`,
        ).join('')}
      </div>
      <p class="hint tpl-import-hint">Tu as déjà un bot, un flux ou une formation à réutiliser ?
        <button type="button" class="btn btn-ghost btn-sm" data-action="tpl-import">Importer depuis mon studio</button></p>`,
    onSubmit: () => false,
  });
}

function templateWizardDetails() {
  const draft = templateDraft;
  const type = TEMPLATE_TYPE_CARDS.find((card) => card.kind === draft.kind);
  openModal({
    title: `Nouveau modèle · ${type?.label || 'Modèle'}`,
    subtitle: 'Le nom, le prix et le statut. Le contenu vient à l’étape suivante.',
    wide: true,
    submitLabel: 'Continuer →',
    body: `<div class="field">
        <label for="tplName">Nom du modèle</label>
        <input class="input" id="tplName" name="name" maxlength="60" value="${esc(draft.name)}" placeholder="Ex. Pack accueil + tickets" autocomplete="off">
      </div>
      <div class="field">
        <label for="tplDesc">Description</label>
        <textarea class="textarea" id="tplDesc" name="description" rows="3" maxlength="240" placeholder="Ce que contient le modèle et à qui il sert.">${esc(draft.description)}</textarea>
        <div class="hint">10 caractères minimum pour passer en bêta ou en public.</div>
      </div>
      <div class="form-row">
        <div class="field">
          <label for="tplPrice">Prix en crédits</label>
          <input class="input" id="tplPrice" name="price" type="number" min="0" max="5000" step="1" value="${Number(draft.price) || 0}">
          <div class="hint">0 = gratuit. Tu reçois les crédits à chaque vente.</div>
        </div>
        <div class="field">
          <label>Statut</label>
          ${tplStatusChoices(draft.status)}
        </div>
      </div>`,
    onSubmit: (formData) => {
      draft.name = tplClean(formData.get('name'));
      draft.description = tplClean(formData.get('description'));
      draft.price = Math.max(0, Math.min(5000, Math.round(Number(formData.get('price')) || 0)));
      const status = String(formData.get('status') || 'test');
      draft.status = ['test', 'beta', 'public'].includes(status) ? status : 'test';
      if (draft.name.length < 2) {
        toast('Donne un nom au modèle (2 caractères minimum).', 'error');
        return false;
      }
      if (draft.status !== 'test' && draft.description.length < 10) {
        toast('Ajoute une description de 10 caractères minimum pour publier.', 'error');
        return false;
      }
      templateWizardEditor();
      return false;
    },
  });
}

function tplCommandRows(commands) {
  return commands
    .map(
      (command, index) => `<div class="tpl-row" data-cmd-row>
          <div class="form-row">
            <div class="field"><label>Nom de la commande</label><input class="input" data-f="name" maxlength="40" value="${esc(command.name)}" placeholder="bienvenue" autocomplete="off"></div>
            <div class="field"><label>Description</label><input class="input" data-f="description" maxlength="100" value="${esc(command.description)}" placeholder="Affiche le message d’accueil"></div>
          </div>
          <div class="field"><label>Réponse</label><textarea class="textarea" rows="2" data-f="response" placeholder="Bienvenue {{user.mention}} !">${esc(command.response)}</textarea></div>
          ${
            commands.length > 1
              ? `<button type="button" class="btn btn-ghost btn-sm danger-text tpl-row-remove" data-action="tpl-row-remove" data-list="commands" data-index="${index}">${icon('trash')} Retirer</button>`
              : ''
          }
        </div>`,
    )
    .join('');
}

function tplEditorBody(draft) {
  if (draft.kind === 'commands' || draft.kind === 'bot') {
    const botFields =
      draft.kind === 'bot'
        ? `<div class="form-row">
            <div class="field"><label>Nom du bot</label><input class="input" data-f="botName" maxlength="60" value="${esc(draft.bot.name)}" placeholder="Mon bot communautaire" autocomplete="off"></div>
            <div class="field"><label>Préfixe</label><input class="input" data-f="prefix" maxlength="4" value="${esc(draft.bot.prefix || '!')}" autocomplete="off"></div>
          </div>`
        : '';
    return `${botFields}
      <div class="tpl-editor-head">
        <b>Commandes du modèle</b>
        <span class="hint">Elles seront ajoutées au bot choisi au moment de l’installation.</span>
      </div>
      <div class="tpl-rows" data-cmd-list>${tplCommandRows(draft.commands)}</div>
      <button type="button" class="btn btn-ghost btn-sm" data-action="tpl-row-add" data-list="commands">${icon('plus')} Ajouter une commande</button>`;
  }
  if (draft.kind === 'flow') {
    return `<div class="form-row">
        <div class="field"><label>Nom du flux</label><input class="input" data-f="flowName" maxlength="60" value="${esc(draft.flow.name)}" placeholder="Accueil des nouveaux" autocomplete="off"></div>
        <div class="field"><label>Déclencheur</label>
          <select class="select" data-f="triggerType">
            <option value="slash" ${draft.flow.triggerType === 'slash' ? 'selected' : ''}>Commande slash</option>
            <option value="keyword" ${draft.flow.triggerType === 'keyword' ? 'selected' : ''}>Mot-clé dans un message</option>
            <option value="join" ${draft.flow.triggerType === 'join' ? 'selected' : ''}>Arrivée d’un membre</option>
            <option value="leave" ${draft.flow.triggerType === 'leave' ? 'selected' : ''}>Départ d’un membre</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="field"><label>Nom de la commande</label><input class="input" data-f="flowCommand" maxlength="40" value="${esc(draft.flow.command)}" placeholder="salut" autocomplete="off"><div class="hint">Pour un déclencheur « commande slash ».</div></div>
        <div class="field"><label>Mot-clé</label><input class="input" data-f="flowKeyword" maxlength="120" value="${esc(draft.flow.keyword)}" placeholder="salut"><div class="hint">Pour un déclencheur « mot-clé ».</div></div>
      </div>
      <div class="tpl-editor-head">
        <b>Messages envoyés</b>
        <span class="hint">Un message par bloc, dans l’ordre.</span>
      </div>
      <div class="tpl-rows" data-msg-list>${draft.flow.messages
        .map(
          (text, index) => `<div class="tpl-row" data-msg-row>
            <div class="field"><label>Message ${index + 1}</label><textarea class="textarea" rows="2" data-f="text" placeholder="Salut {{user.mention}} !">${esc(text)}</textarea></div>
            ${
              draft.flow.messages.length > 1
                ? `<button type="button" class="btn btn-ghost btn-sm danger-text tpl-row-remove" data-action="tpl-row-remove" data-list="flowMessages" data-index="${index}">${icon('trash')} Retirer</button>`
                : ''
            }
          </div>`,
        )
        .join('')}</div>
      <button type="button" class="btn btn-ghost btn-sm" data-action="tpl-row-add" data-list="flowMessages">${icon('plus')} Ajouter un message</button>`;
  }
  return `<div class="form-row">
      <div class="field"><label>Titre de la formation</label><input class="input" data-f="courseTitle" maxlength="100" value="${esc(draft.course.title)}" placeholder="Débuter avec Discord" autocomplete="off"></div>
      <div class="field"><label>Niveau</label>
        <select class="select" data-f="courseLevel">
          ${['Débutant', 'Intermédiaire', 'Avancé']
            .map(
              (level) => `<option value="${level}" ${draft.course.level === level ? 'selected' : ''}>${level}</option>`,
            )
            .join('')}
        </select>
      </div>
    </div>
    <div class="field"><label>Description de la formation</label><textarea class="textarea" data-f="courseDescription" rows="2" maxlength="400">${esc(draft.course.description)}</textarea></div>
    <div class="tpl-editor-head">
      <b>Modules et leçons</b>
      <span class="hint">Chaque module regroupe des leçons, dans l’ordre.</span>
    </div>
    ${draft.course.modules
      .map(
        (module, moduleIndex) => `<div class="tpl-row" data-module-row>
          <div class="field"><label>Module ${moduleIndex + 1}</label><input class="input" data-f="title" maxlength="100" value="${esc(module.title)}" placeholder="Module 1 — Les bases"></div>
          ${module.lessons
            .map(
              (lesson, lessonIndex) => `<div class="tpl-lesson" data-lesson-row>
                <input class="input" data-f="lessonTitle" maxlength="100" value="${esc(lesson.title)}" placeholder="Leçon ${lessonIndex + 1}">
                <textarea class="textarea" data-f="lessonContent" rows="2" placeholder="Ce que l’apprenant doit retenir.">${esc(lesson.content)}</textarea>
                ${
                  module.lessons.length > 1
                    ? `<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="tpl-row-remove" data-list="lessons" data-index="${moduleIndex}:${lessonIndex}">${icon('trash')} Retirer</button>`
                    : ''
                }
              </div>`,
            )
            .join('')}
          <div class="tpl-row-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-action="tpl-row-add" data-list="lessons" data-index="${moduleIndex}">${icon('plus')} Ajouter une leçon</button>
            ${
              draft.course.modules.length > 1
                ? `<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="tpl-row-remove" data-list="modules" data-index="${moduleIndex}">${icon('trash')} Retirer le module</button>`
                : ''
            }
          </div>
        </div>`,
      )
      .join('')}
    <button type="button" class="btn btn-ghost btn-sm" data-action="tpl-row-add" data-list="modules">${icon('plus')} Ajouter un module</button>`;
}

function syncTemplateEditor(form) {
  const draft = templateDraft;
  const read = (name) => form.querySelector(`[data-f="${name}"]`)?.value ?? '';
  if (draft.kind === 'bot') {
    draft.bot.name = tplClean(read('botName'));
    draft.bot.prefix = tplClean(read('prefix')) || '!';
  }
  if (draft.kind === 'commands' || draft.kind === 'bot') {
    draft.commands = [...form.querySelectorAll('[data-cmd-row]')].map((row) => ({
      name: tplClean(row.querySelector('[data-f="name"]').value)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, ''),
      description: tplClean(row.querySelector('[data-f="description"]').value),
      response: row.querySelector('[data-f="response"]').value,
    }));
    return;
  }
  if (draft.kind === 'flow') {
    draft.flow.name = tplClean(read('flowName'));
    draft.flow.triggerType = read('triggerType') || 'slash';
    draft.flow.command = tplClean(read('flowCommand'))
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    draft.flow.keyword = tplClean(read('flowKeyword'));
    draft.flow.messages = [...form.querySelectorAll('[data-msg-row]')].map(
      (row) => row.querySelector('[data-f="text"]').value,
    );
    return;
  }
  draft.course.title = tplClean(read('courseTitle'));
  draft.course.description = tplClean(read('courseDescription'));
  draft.course.level = read('courseLevel') || 'Débutant';
  draft.course.modules = [...form.querySelectorAll('[data-module-row]')].map((row) => ({
    title: tplClean(row.querySelector('[data-f="title"]').value),
    lessons: [...row.querySelectorAll('[data-lesson-row]')].map((lessonRow) => ({
      title: tplClean(lessonRow.querySelector('[data-f="lessonTitle"]').value),
      content: lessonRow.querySelector('[data-f="lessonContent"]').value,
    })),
  }));
}

function templateEditorPayload() {
  const draft = templateDraft;
  if (draft.kind === 'commands' || draft.kind === 'bot') {
    const commands = draft.commands.filter((command) => command.name);
    if (draft.kind === 'bot') {
      return {
        kind: 'bot',
        snapshot: {
          name: draft.bot.name || draft.name,
          description: draft.description,
          prefix: draft.bot.prefix || '!',
          commands,
        },
      };
    }
    return { kind: 'commands', snapshot: { commands } };
  }
  if (draft.kind === 'flow') {
    const messages = draft.flow.messages.map(tplClean).filter(Boolean);
    const trigger = { type: draft.flow.triggerType };
    if (trigger.type === 'slash') trigger.command = draft.flow.command;
    if (trigger.type === 'keyword') trigger.keyword = draft.flow.keyword;
    return {
      kind: 'flow',
      snapshot: {
        name: draft.flow.name || draft.name,
        description: draft.description,
        trigger,
        blocks: messages.map((text) => ({ type: 'message', text })),
      },
    };
  }
  return {
    kind: 'course',
    snapshot: {
      title: draft.course.title || draft.name,
      description: draft.course.description || draft.description,
      level: draft.course.level,
      modules: draft.course.modules
        .filter((module) => module.title)
        .map((module) => ({
          title: module.title,
          lessons: module.lessons.filter((lesson) => lesson.title || tplClean(lesson.content)),
        })),
    },
  };
}

function templateWizardEditor() {
  const draft = templateDraft;
  const type = TEMPLATE_TYPE_CARDS.find((card) => card.kind === draft.kind);
  const editing = Boolean(templateEditingId);
  const form = openModal({
    title: `${editing ? 'Modifier le contenu' : 'Nouveau modèle'} · ${type?.label || 'Modèle'}`,
    subtitle: 'Ce contenu est écrit dans le modèle, pas dans un de tes bots.',
    wide: true,
    fullscreen: draft.kind === 'course',
    submitLabel: editing ? 'Enregistrer le contenu' : 'Enregistrer le modèle',
    body: `${tplEditorBody(draft)}
      <div class="tpl-scan-row" style="margin-top:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <button type="button" class="btn btn-ghost btn-sm" data-action="tpl-scan">${icon('shield')} Vérifier ce modèle</button>
        <span class="hint" style="margin:0">Contrôle token, mot de passe, paiement réel, Nitro gratuit et contenu caché.</span>
      </div>
      <div id="tplTrustOut"></div>`,
    onSubmit: async (formData, formEl) => {
      syncTemplateEditor(formEl);
      const payload = templateEditorPayload();
      if (templateEditingId) {
        await api(`/api/templates/${templateEditingId}`, {
          method: 'PATCH',
          body: JSON.stringify({ snapshot: payload.snapshot }),
        });
        toast('Contenu du modèle mis à jour.', 'success');
      } else {
        await api('/api/templates', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            name: draft.name,
            description: draft.description,
            price: draft.price,
            status: draft.status,
          }),
        });
        toast('Modèle créé. Ouvre-le avec le crayon pour changer son statut ou son prix.', 'success');
      }
      templateEditingId = '';
      marketTemplates.loaded = false;
      templateTab = 'mine';
      await refresh();
    },
  });
  bindTemplateEditorRows(form);
  return form;
}

function bindTemplateEditorRows(form) {
  form.querySelectorAll('[data-action="tpl-row-add"]').forEach((button) => {
    button.addEventListener('click', () => {
      syncTemplateEditor(form);
      const index = Number(button.dataset.index);
      if (button.dataset.list === 'commands') templateDraft.commands.push(emptyCommand());
      if (button.dataset.list === 'flowMessages') templateDraft.flow.messages.push('');
      if (button.dataset.list === 'lessons') {
        templateDraft.course.modules[index]?.lessons.push({ title: '', content: '' });
      }
      if (button.dataset.list === 'modules') {
        templateDraft.course.modules.push({ title: '', lessons: [{ title: '', content: '' }] });
      }
      templateWizardEditor();
    });
  });
  form.querySelectorAll('[data-action="tpl-row-remove"]').forEach((button) => {
    button.addEventListener('click', () => {
      syncTemplateEditor(form);
      const [first, second] = String(button.dataset.index || '').split(':');
      if (button.dataset.list === 'commands' && templateDraft.commands.length > 1) {
        templateDraft.commands.splice(Number(first), 1);
      }
      if (button.dataset.list === 'flowMessages' && templateDraft.flow.messages.length > 1) {
        templateDraft.flow.messages.splice(Number(first), 1);
      }
      if (button.dataset.list === 'lessons') {
        const lessons = templateDraft.course.modules[Number(first)]?.lessons || [];
        if (lessons.length > 1) lessons.splice(Number(second), 1);
      }
      if (button.dataset.list === 'modules' && templateDraft.course.modules.length > 1) {
        templateDraft.course.modules.splice(Number(first), 1);
      }
      templateWizardEditor();
    });
  });
}

function draftFromTemplate(template) {
  const draft = emptyTplDraft();
  const snapshot = template.snapshot || {};
  draft.kind = template.kind;
  draft.name = template.name || '';
  draft.description = template.description || '';
  draft.price = Number(template.price) || 0;
  draft.status = TEMPLATE_STATUS_META[template.status] ? template.status : 'test';
  if (template.kind === 'commands' || template.kind === 'bot') {
    const commands = (snapshot.commands || []).map((command) => ({
      name: command.name || '',
      description: command.description || '',
      response: command.response || '',
    }));
    draft.commands = commands.length ? commands : [emptyCommand()];
    draft.bot = { name: snapshot.name || template.name || '', prefix: snapshot.prefix || '!' };
  }
  if (template.kind === 'flow') {
    const messages = (snapshot.blocks || [])
      .filter((block) => block.type === 'message')
      .map((block) => block.text || '');
    draft.flow = {
      name: snapshot.name || '',
      triggerType: snapshot.trigger?.type || 'slash',
      command: snapshot.trigger?.command || '',
      keyword: snapshot.trigger?.keyword || '',
      messages: messages.length ? messages : [''],
    };
  }
  if (template.kind === 'course') {
    const modules = (snapshot.modules || []).map((module) => ({
      title: module.title || '',
      lessons: (module.lessons || []).map((lesson) => ({ title: lesson.title || '', content: lesson.content || '' })),
    }));
    draft.course = {
      title: snapshot.title || template.name || '',
      description: snapshot.description || '',
      level: snapshot.level || 'Débutant',
      modules: modules.length ? modules : [{ title: '', lessons: [{ title: '', content: '' }] }],
    };
  }
  return draft;
}

function editTemplateContent(template) {
  templateDraft = draftFromTemplate(template);
  templateEditingId = template.id;
  templateWizardEditor();
}

function importTemplateModal() {
  const bots = state.ws?.bots || [];
  const courses = state.ws?.courses || [];
  if (!bots.length && !courses.length) {
    toast('Crée d’abord un bot ou une formation dans ton studio.', 'error');
    return;
  }
  const flowOptions = bots.flatMap((bot) =>
    (bot.flows || []).map(
      (flow) => `<option value="flow:${esc(bot.id)}:${esc(flow.id)}">${esc(bot.name)} → ${esc(flow.name)}</option>`,
    ),
  );
  openModal({
    title: 'Importer depuis mon studio',
    subtitle: 'Le modèle garde une copie figée : modifier le bot ensuite ne change pas le modèle.',
    wide: true,
    submitLabel: 'Importer',
    body: `<div class="field">
        <label for="tplSource">Ce que tu importes</label>
        <select class="select" id="tplSource" name="source">
          ${
            bots.length
              ? `<optgroup label="Bots complets">${bots
                  .map(
                    (bot) =>
                      `<option value="bot:${esc(bot.id)}">${esc(bot.name)} · ${(bot.commands || []).length} commande(s)</option>`,
                  )
                  .join('')}</optgroup>`
              : ''
          }
          ${flowOptions.length ? `<optgroup label="Flux">${flowOptions.join('')}</optgroup>` : ''}
          ${
            courses.length
              ? `<optgroup label="Formations">${courses
                  .map((course) => `<option value="course:${esc(course.id)}">${esc(course.title)}</option>`)
                  .join('')}</optgroup>`
              : ''
          }
        </select>
      </div>
      <div class="field"><label for="tplName">Nom du modèle</label><input class="input" id="tplName" name="name" maxlength="60" placeholder="Ex. Bot communauté complet" autocomplete="off"></div>
      <div class="field"><label for="tplDesc">Description</label><textarea class="textarea" id="tplDesc" name="description" rows="3" maxlength="240" placeholder="Ce que contient le modèle et à qui il sert."></textarea></div>
      <div class="form-row">
        <div class="field"><label for="tplPrice">Prix en crédits</label><input class="input" id="tplPrice" name="price" type="number" min="0" max="5000" step="1" value="0"></div>
        <div class="field"><label>Statut</label>${tplStatusChoices('test')}</div>
      </div>`,
    onSubmit: async (formData) => {
      const [kind, first, second] = String(formData.get('source') || '').split(':');
      const payload = {
        kind,
        name: String(formData.get('name') || ''),
        description: String(formData.get('description') || ''),
        price: Number(formData.get('price')) || 0,
        status: String(formData.get('status') || 'test'),
      };
      if (kind === 'flow') {
        payload.botId = first;
        payload.sourceId = second;
      } else {
        payload.sourceId = first;
      }
      await api('/api/templates', { method: 'POST', body: JSON.stringify(payload) });
      templateTab = 'mine';
      await refresh();
      toast('Modèle importé.', 'success');
    },
  });
}

function editTemplateModal(template) {
  const status = TEMPLATE_STATUS_META[template.status] ? template.status : 'test';
  openModal({
    title: 'Modifier le modèle',
    subtitle: 'Nom, description, prix et statut. Le contenu se modifie à part.',
    wide: true,
    submitLabel: 'Enregistrer',
    body: `<div class="field"><label for="tplName">Nom</label><input class="input" id="tplName" name="name" maxlength="60" value="${esc(template.name)}"></div>
      <div class="field">
        <label for="tplDesc">Description</label>
        <textarea class="textarea" id="tplDesc" name="description" rows="3" maxlength="240">${esc(template.description || '')}</textarea>
        <div class="hint">10 caractères minimum pour passer en bêta ou en public.</div>
      </div>
      <div class="form-row">
        <div class="field">
          <label for="tplPrice">Prix en crédits</label>
          <input class="input" id="tplPrice" name="price" type="number" min="0" max="5000" step="1" value="${Number(template.price) || 0}">
          <div class="hint">0 = gratuit. Tu reçois les crédits à chaque vente.</div>
        </div>
        <div class="field">
          <label>Statut</label>
          ${tplStatusChoices(status)}
        </div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" data-action="template-edit-content" data-id="${esc(template.id)}">${icon('edit')} Modifier le contenu</button>`,
    onSubmit: async (formData) => {
      await api(`/api/templates/${template.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: String(formData.get('name') || ''),
          description: String(formData.get('description') || ''),
          price: Number(formData.get('price')) || 0,
          status: String(formData.get('status') || 'test'),
        }),
      });
      marketTemplates.loaded = false;
      await refresh();
      toast('Modèle mis à jour.', 'success');
    },
  });
}

function askBotFor(kind) {
  const bots = state.ws?.bots || [];
  const subtitle = kind === 'flow' ? 'Le flux sera ajouté à ce bot.' : 'Les commandes seront ajoutées à ce bot.';
  if (!bots.length) {
    toast('Crée d’abord un bot pour recevoir ce modèle.', 'error');
    return Promise.resolve(null);
  }
  if (bots.length === 1) return Promise.resolve(bots[0].id);
  return new Promise((resolve) => {
    openModal({
      title: 'Choisir le bot',
      subtitle,
      submitLabel: 'Installer',
      body: `<div class="field"><label for="tplBot">Bot</label><select class="select" id="tplBot" name="botId">${bots
        .map((bot) => `<option value="${esc(bot.id)}">${esc(bot.name)}</option>`)
        .join('')}</select></div>`,
      onSubmit: (formData) => {
        resolve(String(formData.get('botId') || ''));
      },
    });
    document
      .getElementById('modalRoot')
      ?.querySelectorAll('[data-close]')
      .forEach((button) => button.addEventListener('click', () => resolve(null)));
  });
}

onAction('market-retry', () => {
  marketTemplates.error = null;
  void loadMarketTemplates(true);
});

onAction('create-template', () => templateWizardStart());

onAction('tpl-type', (el) => {
  const kind = el.dataset.kind;
  if (!TEMPLATE_TYPE_CARDS.some((card) => card.kind === kind)) return;
  templateDraft.kind = kind;
  templateEditingId = '';
  if (!templateDraft.name) {
    templateDraft.name =
      { commands: 'Pack de commandes', flow: 'Flux prêt à l’emploi', course: 'Formation express', bot: 'Bot complet' }[kind] ||
      'Mon modèle';
  }
  templateWizardDetails();
});

onAction('tpl-import', () => importTemplateModal());

onAction('template-edit-content', (el) => {
  const template = (state.ws?.templates || []).find((entry) => entry.id === el.dataset.id);
  if (!template) return;
  closeModal();
  editTemplateContent(template);
});

onAction('template-edit', (el) => {
  const template = (state.ws?.templates || []).find((entry) => entry.id === el.dataset.id);
  if (template) editTemplateModal(template);
});

onAction('template-delete', (el) => {
  const template = (state.ws?.templates || []).find((entry) => entry.id === el.dataset.id);
  if (!template) return;
  confirmDialog({
    title: `Supprimer « ${template.name} » ?`,
    message: 'Le modèle sera retiré de ta liste. Les copies déjà installées ne changent pas.',
    confirmLabel: 'Supprimer',
    onConfirm: async () => {
      await api(`/api/templates/${template.id}`, { method: 'DELETE' });
      marketTemplates.loaded = false;
      await refresh();
      toast('Modèle supprimé.');
    },
  });
});

onAction('template-favorite', async (el) => {
  const key = el.dataset.key || '';
  if (!key) return;
  const data = await api('/api/templates/favorite', { method: 'POST', body: JSON.stringify({ key }) });
  state.ws.templateFavorites = data.favorites || [];
  render();
  toast(data.favorite ? 'Ajouté aux favoris.' : 'Retiré des favoris.', 'info');
});

onAction('template-install', async (el) => {
  const template = (state.ws?.templates || []).find((entry) => entry.id === el.dataset.id);
  if (!template) return;
  const needsBot = template.kind === 'flow' || template.kind === 'commands';
  const botId = needsBot ? await askBotFor(template.kind) : '';
  if (needsBot && !botId) return;
  el.disabled = true;
  try {
    const result = await api(`/api/templates/${template.id}/install`, {
      method: 'POST',
      body: JSON.stringify({ botId }),
    });
    await refresh();
    toast(`Modèle « ${result.label} » installé.`);
    window.location.hash = result.hash;
  } finally {
    el.disabled = false;
  }
});

onAction('template-buy', async (el) => {
  const { owner, id, kind } = el.dataset;
  const price = Number(el.dataset.price) || 0;
  const name = el.dataset.name || 'ce modèle';
  if (!owner || !id) return;
  const needsBot = kind === 'flow' || kind === 'commands';
  const botId = needsBot ? await askBotFor(kind) : '';
  if (needsBot && !botId) return;
  const buy = async () => {
    const result = await api(`/api/market/templates/${owner}/${id}/buy`, {
      method: 'POST',
      body: JSON.stringify({ botId }),
    });
    marketTemplates.loaded = false;
    await refresh();
    toast(
      result.price > 0 ? `Modèle acheté (${result.price} crédits).` : `Modèle « ${result.label} » installé.`,
      'success',
    );
    window.location.hash = result.hash;
  };
  if (price > 0) {
    confirmDialog({
      title: `Acheter « ${name} » ?`,
      message: `${price} crédits seront retirés de ton compte et versés au créateur du modèle.`,
      confirmLabel: `Acheter (${price} cr.)`,
      onConfirm: buy,
    });
    return;
  }
  await buy();
});

/* ------------------------------------------------------------------ */
/* vue : équipe                                                        */
/* ------------------------------------------------------------------ */

function ownerAccessPanel() {
  const access = state.ws.ownerAccess || {};
  const limits = state.billing?.limits || {};
  const items = [
    ['bots', 'bots'],
    ['courses', 'formations'],
    ['learners', 'apprenants'],
    ['members', 'membres'],
    ['commandsPerBot', 'commandes / bot'],
    ['apiKeys', 'clés API'],
  ];
  return `<div class="owner-panel">
      <div class="owner-panel-head">
        <span class="owner-shield">${icon('shield')}</span>
        <div class="owner-panel-title">
          <h3>Accès créateur</h3>
          <p>Une seule place · limites maximales · code d’accès pour l’agent</p>
        </div>
        <span class="pill violet">1 place</span>
      </div>
      <div class="owner-limits">
        ${items.map(([key, label]) => `<div><b>${fmt(limits[key] || 0)}</b><span>${label}</span></div>`).join('')}
      </div>
      <div class="owner-code-row">
        <div class="owner-code-main">
          <span class="owner-code-label">${icon('key')} Code d’accès agent</span>
          <p>${access.enabled ? `Actif · créé ${timeAgo(access.createdAt)}${access.lastUsedAt ? ` · utilisé ${timeAgo(access.lastUsedAt)}` : ''}` : 'Aucun code actif. Générez-en un pour autoriser une mise à jour.'}</p>
        </div>
        <div class="owner-code-actions">
          ${access.enabled ? `<button class="btn btn-ghost btn-sm danger-text" data-action="owner-code-revoke">Révoquer</button>` : ''}
          <button class="btn btn-primary btn-sm" data-action="owner-code-generate">${icon('key')} ${access.enabled ? 'Régénérer' : 'Générer'} le code</button>
        </div>
      </div>
      <p class="hint">Le code n’est affiché qu’une fois et n’est jamais stocké en clair. Il permet à l’agent de se connecter au studio pour appliquer des mises à jour. Ne le partagez pas.</p>
    </div>`;
}

function viewTeam() {
  const owner = state.user;
  const members = state.ws.team;
  return `<div class="page-head">
      <div>
        <h1>Équipe</h1>
        <p class="sub">Invitez vos collaborateurs et définissez leurs permissions. Le studio vérifie si un compte existe vraiment.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="invite-member">${icon('plus')} Inviter un membre</button>
      </div>
    </div>

    ${state.ws.owner ? ownerAccessPanel() : ''}

    <div class="panel">
      <div class="panel-head"><h3>${members.length + 1} membre(s)</h3><div class="ph-actions"><span class="pill violet">Plan ${esc(state.ws.plan)}</span></div></div>
      <div class="table-wrap"><table class="table team-table">
        <thead><tr><th>Membre</th><th>Rôle</th><th>Statut</th><th>Depuis</th><th></th></tr></thead>
        <tbody>
          <tr>
            <td data-label="Membre"><div class="cell-user">
              ${avatarHtml(owner, 30, 9)}
              <div><b>${esc(owner.name)}</b><span>${esc(owner.email)}</span></div>
            </div></td>
            <td data-label="Rôle"><span class="pill violet">Créateur</span></td>
            <td data-label="Statut"><span class="pill green">Actif</span></td>
            <td data-label="Depuis" style="color:var(--muted-2);font-size:11.5px">${esc(timeAgo(owner.createdAt))}</td>
            <td></td>
          </tr>
          ${members
            .map(
              (member) => `<tr>
                <td data-label="Membre"><div class="cell-user">
                  <span class="avatar" style="width:30px;height:30px;border-radius:9px;font-size:10.5px">${esc(initials(member.name))}</span>
                  <div><b>${esc(member.name)}</b><span>${esc(member.email)}</span></div>
                </div></td>
                <td data-label="Rôle">
                  <select class="select" style="width:130px;padding:6px 28px 6px 10px;font-size:12px" data-change="member-role" data-id="${esc(member.id)}">
                    ${['Éditeur', 'Analyste', 'Lecteur']
                      .map((role) => `<option ${member.role === role ? 'selected' : ''}>${role}</option>`)
                      .join('')}
                  </select>
                </td>
                <td data-label="Statut"><div style="display:flex;gap:4px;flex-wrap:wrap">
                  <span class="pill ${member.status === 'active' ? 'green' : 'amber'}">${member.status === 'active' ? 'Actif' : 'Invité'}</span>
                  <span class="pill ${member.hasAccount ? 'cyan' : 'gray'}">${member.hasAccount ? 'Compte lié' : 'Pas encore de compte'}</span>
                </div></td>
                <td data-label="Depuis" style="color:var(--muted-2);font-size:11.5px">${esc(timeAgo(member.joinedAt))}</td>
                <td data-label="Actions"><div style="display:flex;gap:6px;justify-content:flex-end;align-items:center;flex-wrap:wrap">
                  <button class="btn btn-ghost btn-sm" data-action="check-member" data-id="${esc(member.id)}" title="Vérifier que ce compte existe vraiment">${icon('check')} Vérifier</button>
                  <button class="btn btn-ghost btn-sm danger-text" data-action="remove-member" data-id="${esc(member.id)}">${icon('trash')} Retirer</button>
                </div></td>
              </tr>`,
            )
            .join('')}
        </tbody>
      </table></div>
    </div>

    <div class="panel" style="margin-top:16px">
      <div class="panel-head"><h3>Rôles &amp; permissions</h3></div>
      <div class="panel-body">
        <div class="setting-row"><div class="sr-main"><h4>Éditeur</h4><p>Peut créer et modifier les bots, formations et quiz.</p></div><span class="pill violet">Écriture</span></div>
        <div class="setting-row"><div class="sr-main"><h4>Analyste</h4><p>Accès aux statistiques et aux exports, sans modification.</p></div><span class="pill cyan">Lecture+</span></div>
        <div class="setting-row" style="border-bottom:0"><div class="sr-main"><h4>Lecteur</h4><p>Consultation uniquement.</p></div><span class="pill gray">Lecture</span></div>
      </div>
    </div>`;
}

onAction('invite-member', () => {
  openModal({
    title: 'Inviter un membre',
    subtitle: 'Le studio vérifie si un compte existe vraiment avec cet email. Sinon, l’invitation reste en attente et tu peux la retirer à tout moment.',
    submitLabel: 'Vérifier et inviter',
    body: `
      <div class="form-row">
        <div class="field"><label for="imName">Nom</label><input class="input" id="imName" name="name" placeholder="Nom du membre"></div>
        <div class="field"><label for="imEmail">Email</label><input class="input" id="imEmail" name="email" type="email" placeholder="lea@exemple.com" required></div>
      </div>
      <div class="field"><label for="imRole">Rôle</label>
        <select class="select" id="imRole" name="role"><option>Éditeur</option><option>Analyste</option><option>Lecteur</option></select>
      </div>
    `,
    onSubmit: async (formData) => {
      const { member } = await api('/api/team', {
        method: 'POST',
        body: JSON.stringify({ name: formData.get('name'), email: formData.get('email'), role: formData.get('role') }),
      });
      await refresh();
      toast(
        member.hasAccount
          ? 'Compte trouvé : le membre a été ajouté à l’équipe.'
          : 'Invitation envoyée. Aucun compte n’existe encore avec cet email.',
        member.hasAccount ? 'success' : 'info',
      );
    },
  });
});

onAction('check-member', async (el) => {
  const member = state.ws.team.find((entry) => entry.id === el.dataset.id);
  if (!member) return;
  const result = await api(`/api/team/${member.id}/check`, { method: 'POST' });
  await refresh();
  toast(
    result.exists
      ? `Compte trouvé pour ${member.email}.`
      : `Aucun compte trouvé pour ${member.email}. L’invitation reste en attente.`,
    result.exists ? 'success' : 'info',
  );
});

document.addEventListener('change', async (event) => {
  const el = event.target.closest('[data-change]');
  if (!el) return;
  try {
    if (el.dataset.change === 'member-role') {
      await api(`/api/team/${el.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ role: el.value }) });
      toast('Rôle mis à jour.');
      await refresh();
    }
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('remove-member', (el) => {
  const member = state.ws.team.find((entry) => entry.id === el.dataset.id);
  if (!member) return;
  confirmDialog({
    title: `Retirer ${member.name} ?`,
    message: 'Ce membre perdra immédiatement l’accès au studio.',
    confirmLabel: 'Retirer',
    onConfirm: async () => {
      await api(`/api/team/${member.id}`, { method: 'DELETE' });
      await refresh();
      toast('Membre retiré.', 'info');
    },
  });
});

function revealOwnerCode(code) {
  openModal({
    title: 'Code d’accès créateur',
    subtitle: 'Copiez-le maintenant : il ne sera plus jamais affiché.',
    submitLabel: 'J’ai copié le code',
    body: `<div class="owner-code-reveal">
        <code id="ownerCodeValue">${esc(code)}</code>
        <button type="button" class="btn btn-ghost btn-sm" data-action="owner-code-copy" data-code="${esc(code)}">${icon('copy')} Copier</button>
      </div>
      <p class="hint">Écrivez ce code dans le prompt de l’agent pour qu’il puisse ouvrir une session créateur et appliquer des mises à jour. Ne le partagez pas et révoquez-le dès qu’il n’est plus utile.</p>`,
    onSubmit: async () => {},
  });
}

async function createOwnerCode() {
  const payload = await api('/api/owner/access-code', { method: 'POST' });
  state.ws.ownerAccess = payload.access;
  await refresh();
  return payload.code;
}

onAction('owner-code-generate', async () => {
  try {
    if (state.ws.ownerAccess?.enabled) {
      confirmDialog({
        title: 'Régénérer le code créateur ?',
        message: 'L’ancien code sera immédiatement révoqué. Le nouveau ne sera affiché qu’une fois.',
        confirmLabel: 'Régénérer',
        onConfirm: async () => {
          const code = await createOwnerCode();
          setTimeout(() => revealOwnerCode(code), 350);
        },
      });
      return;
    }
    revealOwnerCode(await createOwnerCode());
  } catch (error) {
    toast(error.message, 'error');
  }
});

onAction('owner-code-copy', async (el) => {
  try {
    await navigator.clipboard.writeText(el.dataset.code || '');
    toast('Code copié.');
  } catch {
    toast('Copie impossible. Sélectionnez le code à la main.', 'error');
  }
});

onAction('owner-code-revoke', () => {
  confirmDialog({
    title: 'Révoquer le code créateur ?',
    message: 'L’agent ne pourra plus ouvrir de session avec ce code. Vous pourrez en générer un nouveau plus tard.',
    confirmLabel: 'Révoquer',
    onConfirm: async () => {
      const payload = await api('/api/owner/access-code', { method: 'DELETE' });
      state.ws.ownerAccess = payload.access;
      await refresh();
      toast('Code créateur révoqué.', 'info');
    },
  });
});

/* ------------------------------------------------------------------ */
/* vue : API & webhooks                                                */
/* ------------------------------------------------------------------ */

async function loadFeedback() {
  const data = await api('/api/feedback');
  state.feedback = data.feedback || [];
  state.feedbackSummary = data.summary || {};
}

function feedbackPoll(item) {
  const total = item.options.reduce((sum, option) => sum + option.votes, 0);
  return `<div class="feedback-poll">
      ${item.options.map((option) => {
        const percent = total ? Math.round((option.votes / total) * 100) : 0;
        return `<button class="poll-option ${option.voted ? 'voted' : ''}" type="button" data-action="feedback-poll-vote" data-id="${item.id}" data-option="${option.id}" aria-pressed="${option.voted}">
          <span class="poll-fill" style="width:${percent}%"></span>
          <span class="poll-label">${esc(option.label)}</span>
          <span class="poll-count">${fmt(option.votes)} · ${percent}%</span>
        </button>`;
      }).join('')}
    </div>`;
}

function feedbackCard(item) {
  const stars = item.kind === 'review' ? `${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)}` : '';
  const badge = item.kind === 'poll' ? ['green', 'Sondage'] : item.kind === 'idea' ? ['cyan', 'Idée'] : ['violet', 'Avis'];
  return `<article class="feedback-card">
      ${item.kind === 'poll' ? '' : `<button class="feedback-vote ${item.voted ? 'active' : ''}" type="button" data-action="feedback-vote" data-id="${item.id}" aria-pressed="${item.voted}" title="Soutenir cette contribution">
        ${icon('up')}
        <b>${item.votes}</b>
        <span>${item.votes > 1 ? 'votes' : 'vote'}</span>
      </button>`}
      <div class="feedback-main">
        <div class="feedback-meta">
          <span class="pill ${badge[0]}">${badge[1]}</span>
          ${stars ? `<span class="feedback-stars" aria-label="${item.rating} sur 5">${stars}</span>` : ''}
          <span class="feedback-author">${esc(item.authorName)}</span>
          <time>${timeAgo(item.createdAt)}</time>
          ${item.canDelete ? `<button class="feedback-delete" type="button" data-action="feedback-delete" data-id="${item.id}">Supprimer</button>` : ''}
        </div>
        <h3>${esc(item.title)}</h3>
        ${item.message ? `<p>${esc(item.message).replace(/\n/g, '<br>')}</p>` : ''}
        ${item.kind === 'poll' ? feedbackPoll(item) : ''}
      </div>
    </article>`;
}

function viewFeedback() {
  if (!state.feedback) {
    if (!state.feedbackLoading) {
      state.feedbackLoading = true;
      loadFeedback()
        .then(() => {
          state.feedbackLoading = false;
          if (state.route.name === 'feedback') render();
        })
        .catch(() => {
          state.feedbackLoading = false;
          state.feedback = [];
          state.feedbackSummary = { total: 0, ideas: 0, reviews: 0, polls: 0, average: 0 };
          if (state.route.name === 'feedback') render();
        });
    }
    return `<div class="page-head">
        <div><h1>Avis &amp; idées</h1><p class="sub">Partagez votre expérience et proposez des améliorations. Ce n’est pas un support.</p></div>
      </div>
      <div class="empty"><div class="ic">${icon('message')}</div><h3>Chargement des contributions…</h3><p>Un instant.</p></div>`;
  }

  const items = state.feedback;
  const summary = state.feedbackSummary || {};
  const cooldown = summary.cooldown || {};
  const waitMs = Math.max(0, cooldown.nextAt ? new Date(cooldown.nextAt).getTime() - Date.now() : 0);
  const waitMinutes = Math.ceil(waitMs / 60000);
  const filter = state.feedbackFilter || 'all';
  const filtered = filter === 'all' ? items : items.filter((item) => item.kind === filter);
  return `<div class="page-head">
      <div>
        <h1>Avis &amp; idées</h1>
        <p class="sub">Partagez votre expérience et proposez des améliorations. Ce n’est pas un support.</p>
      </div>
      <span class="pill violet">${fmt(summary.total || 0)} contribution(s)</span>
    </div>

    <div class="feedback-stats">
      <div><b>${summary.average ? String(summary.average).replace('.', ',') : '—'}</b><span>Note moyenne</span></div>
      <div><b>${fmt(summary.reviews || 0)}</b><span>Avis</span></div>
      <div><b>${fmt(summary.ideas || 0)}</b><span>Idées</span></div>
      <div><b>${fmt(summary.polls || 0)}</b><span>Sondages</span></div>
    </div>

    <div class="feedback-layout">
      <form class="panel feedback-form" data-form="feedback-create">
        <div class="panel-head"><h3>Nouvelle contribution</h3><span class="pill gray">Public</span></div>
        <div class="panel-body">
        <div class="feedback-kind">
          <label><input type="radio" name="kind" value="idea" checked data-feedback-kind><span>Idée</span></label>
          <label><input type="radio" name="kind" value="review" data-feedback-kind><span>Avis</span></label>
          ${state.ws?.owner ? `<label><input type="radio" name="kind" value="poll" data-feedback-kind><span>Sondage</span></label>` : ''}
        </div>
        <div class="field">
          <label for="fbTitle">Titre</label>
          <input class="input" id="fbTitle" name="title" maxlength="80" required placeholder="Ex. Ajouter des sous-titres aux formations" />
        </div>
        <div class="field">
          <label for="fbMessage">Message</label>
          <textarea class="input" id="fbMessage" name="message" rows="5" maxlength="1000" required placeholder="Explique ton idée ou ton retour…"></textarea>
        </div>
        <div class="field" data-feedback-rating hidden>
          <label>Note</label>
          <div class="feedback-rating-input">
            ${[1, 2, 3, 4, 5].map((n) => `<label title="${n} étoile${n > 1 ? 's' : ''}"><input type="radio" name="rating" value="${n}" ${n === 5 ? 'checked' : ''}><span>★</span></label>`).join('')}
          </div>
        </div>
        <div class="field" data-feedback-poll hidden>
          <label>Options du sondage</label>
          <div class="feedback-poll-options">
            <input class="input" name="pollOption" maxlength="80" placeholder="Option 1" />
            <input class="input" name="pollOption" maxlength="80" placeholder="Option 2" />
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="feedback-poll-add">${icon('plus')} Ajouter une option</button>
          <p class="hint">Sondage réservé au créateur : les membres votent pour une seule option.</p>
        </div>
        <button class="btn btn-primary btn-block" type="submit" ${waitMs ? 'disabled' : ''}>${waitMs ? `Attends ${waitMinutes} min` : 'Publier'}</button>
        <p class="hint">Un seul message toutes les 15 minutes${waitMs ? ` — prochain possible dans <b>${waitMinutes} min</b>` : ''}. Les messages tapés au hasard (« hevdudbpzbsndk ») sont refusés. Les contributions sont visibles par les membres du studio. Pour un problème d’accès, utilise la page de connexion.</p>
        </div>
      </form>

      <div class="feedback-list">
        <div class="feedback-tabs">
          <button class="feedback-tab ${filter === 'all' ? 'active' : ''}" type="button" data-action="feedback-filter" data-filter="all">Tout <span>${fmt(summary.total || 0)}</span></button>
          <button class="feedback-tab ${filter === 'idea' ? 'active' : ''}" type="button" data-action="feedback-filter" data-filter="idea">Idées <span>${fmt(summary.ideas || 0)}</span></button>
          <button class="feedback-tab ${filter === 'review' ? 'active' : ''}" type="button" data-action="feedback-filter" data-filter="review">Avis <span>${fmt(summary.reviews || 0)}</span></button>
          <button class="feedback-tab ${filter === 'poll' ? 'active' : ''}" type="button" data-action="feedback-filter" data-filter="poll">Sondages <span>${fmt(summary.polls || 0)}</span></button>
        </div>
        ${filtered.length
          ? filtered.map(feedbackCard).join('')
          : `<div class="empty"><div class="ic">${icon('message')}</div><h3>Aucune contribution</h3><p>Sois le premier à proposer une idée ou à laisser un avis.</p></div>`}
      </div>
    </div>`;
}

document.addEventListener('change', (event) => {
  const input = event.target.closest('[data-feedback-kind]');
  if (!input) return;
  const form = input.closest('form');
  const rating = form?.querySelector('[data-feedback-rating]');
  if (rating) rating.hidden = input.value !== 'review';
  const poll = form?.querySelector('[data-feedback-poll]');
  if (poll) poll.hidden = input.value !== 'poll';
  const message = form?.querySelector('#fbMessage');
  if (message) message.required = input.value !== 'poll';
});

onAction('feedback-poll-add', (el) => {
  const list = el.closest('[data-feedback-poll]')?.querySelector('.feedback-poll-options');
  if (!list || list.children.length >= 10) return;
  const input = document.createElement('input');
  input.className = 'input';
  input.name = 'pollOption';
  input.maxLength = 80;
  input.placeholder = `Option ${list.children.length + 1}`;
  list.appendChild(input);
  input.focus();
});

onAction('feedback-poll-vote', async (el) => {
  el.disabled = true;
  try {
    await api(`/api/feedback/${el.dataset.id}/poll-vote`, {
      method: 'POST',
      body: JSON.stringify({ option: el.dataset.option }),
    });
    await loadFeedback();
    render();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    el.disabled = false;
  }
});

onAction('feedback-filter', (el) => {
  state.feedbackFilter = el.dataset.filter || 'all';
  render();
});

onAction('feedback-vote', async (el) => {
  el.disabled = true;
  try {
    await api(`/api/feedback/${el.dataset.id}/vote`, { method: 'POST' });
    await loadFeedback();
    render();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    el.disabled = false;
  }
});

onAction('feedback-delete', (el) => {
  confirmDialog({
    title: 'Supprimer cette contribution ?',
    message: 'Elle disparaîtra pour tout le monde.',
    confirmLabel: 'Supprimer',
    onConfirm: async () => {
      await api(`/api/feedback/${el.dataset.id}`, { method: 'DELETE' });
      await loadFeedback();
      render();
      toast('Contribution supprimée.', 'info');
    },
  });
});

onForm('feedback-create', async (form, formData) => {
  const kind = ['review', 'poll'].includes(formData.get('kind')) ? formData.get('kind') : 'idea';
  const options = kind === 'poll'
    ? formData.getAll('pollOption').map((value) => String(value || '').trim()).filter(Boolean)
    : [];
  await api('/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      kind,
      title: formData.get('title'),
      message: formData.get('message'),
      rating: Number(formData.get('rating') || 5),
      options,
    }),
  });
  state.feedbackFilter = 'all';
  await loadFeedback();
  render();
  toast(kind === 'review' ? 'Merci pour ton avis.' : kind === 'poll' ? 'Sondage publié !' : 'Idée publiée, merci !');
});

function viewApi() {
  const keys = state.ws.apiKeys;
  const origin = window.location.origin;
  return `<div class="page-head">
      <div>
        <h1>API &amp; webhooks</h1>
        <p class="sub">Branchez KyllBot Studio à vos propres outils.</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" data-action="create-key">${icon('plus')} Nouvelle clé</button>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Clés API</h3><div class="ph-actions"><span class="pill gray">${keys.length} / 10</span></div></div>
      ${
        keys.length
          ? keys
              .map(
                (key) => `<div class="key-row">
                  <span class="a-ic" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:rgba(124,92,255,.13);color:#c2b4ff">${icon('key')}</span>
                  <div style="flex:1;min-width:0">
                    <div style="font-size:12.5px;font-weight:600">${esc(key.label)}</div>
                    <div style="font-size:10.5px;color:var(--muted-2);margin-top:2px">Créée ${esc(timeAgo(key.createdAt))}${key.lastUsed ? ` · utilisée ${esc(timeAgo(key.lastUsed))}` : ' · jamais utilisée'}</div>
                  </div>
                  <span class="key-code">${esc(key.prefix)}••••${esc(key.hint)}</span>
                  <button class="mini-btn danger" data-action="delete-key" data-id="${esc(key.id)}" title="Révoquer">${icon('trash')}</button>
                </div>`,
              )
              .join('')
          : '<div class="empty" style="padding:36px 20px"><p>Aucune clé API. Créez-en une pour commencer.</p></div>'
      }
    </div>

    <div class="dash-grid">
      <div class="panel">
        <div class="panel-head"><h3>Exemple d'appel</h3></div>
        <div class="panel-body">
          <div class="code-block"><span class="c"># Lister vos bots</span>
<span class="k">curl</span> ${esc(origin)}/api/workspace \\
  -H <span class="s">"Authorization: Bearer kyll_live_…"</span></div>
          <p style="font-size:11.5px;color:var(--muted-2);margin-top:11px">Les clés se gèrent ici. En mode démo, l’API est locale à ce studio.</p>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>Webhook entrant</h3></div>
        <div class="panel-body">
          <div class="field" style="margin-bottom:0">
            <label for="webhookUrl">URL à appeler depuis vos outils</label>
            <div style="display:flex;gap:8px">
              <input class="input" id="webhookUrl" value="${esc(origin)}/api/workspace" readonly>
              <button class="btn btn-ghost btn-sm" data-action="copy-text" data-text="${esc(origin)}/api/workspace">${icon('copy')}</button>
            </div>
            <div class="hint">Authentification par clé API. Les événements disponibles : bot.command.executed, learner.completed, certificate.issued.</div>
          </div>
        </div>
      </div>
    </div>`;
}

onAction('create-key', () => {
  openModal({
    title: 'Nouvelle clé API',
    submitLabel: 'Générer la clé',
    body: `<div class="field"><label for="kLabel">Nom de la clé</label><input class="input" id="kLabel" name="label" placeholder="Intégration site vitrine" required></div>
      <p class="hint">La clé complète ne sera affichée qu’une seule fois.</p>`,
    onSubmit: async (formData) => {
      const data = await api('/api/keys', { method: 'POST', body: JSON.stringify({ label: formData.get('label') }) });
      await refresh();
      toast('Clé API générée.');
      openModal({
        title: 'Votre nouvelle clé API',
        subtitle: 'Copiez-la maintenant : elle ne sera plus affichée.',
        submitLabel: 'J’ai copié',
        body: `<div class="field"><label>Clé secrète</label>
            <div style="display:flex;gap:8px">
              <input class="input" id="secretValue" value="${esc(data.secret)}" readonly>
              <button class="btn btn-ghost btn-sm" data-action="copy-text" data-text="${esc(data.secret)}">${icon('copy')}</button>
            </div>
            <div class="hint">Conservez-la dans un gestionnaire de secrets.</div>
          </div>`,
        onSubmit: () => {},
      });
    },
  });
});

onAction('delete-key', (el) => {
  const key = state.ws.apiKeys.find((entry) => entry.id === el.dataset.id);
  if (!key) return;
  confirmDialog({
    title: 'Révoquer cette clé ?',
    message: 'Toute intégration utilisant cette clé cessera de fonctionner immédiatement.',
    confirmLabel: 'Révoquer',
    onConfirm: async () => {
      await api(`/api/keys/${key.id}`, { method: 'DELETE' });
      await refresh();
      toast('Clé révoquée.', 'info');
    },
  });
});

onAction('copy-text', async (el) => {
  const text = el.dataset.text || '';
  try {
    await navigator.clipboard.writeText(text);
    toast('Copié dans le presse-papiers.');
  } catch {
    toast('Copie impossible dans ce navigateur.', 'error');
  }
});

/* ------------------------------------------------------------------ */
/* vue : accès IA (page non listée, via #/ai)                          */
/* ------------------------------------------------------------------ */

const aiAccess = { manifest: null, token: undefined, secret: '', busy: false, error: null };

async function loadAIAccess() {
  try {
    const [manifest, token] = await Promise.all([
      api('/api/ai/manifest'),
      api('/api/ai/token'),
    ]);
    aiAccess.manifest = manifest;
    aiAccess.token = token.token || null;
    aiAccess.error = null;
  } catch (error) {
    aiAccess.error = error.message;
  }
  render();
}

function viewAI() {
  if (aiAccess.token === undefined && !aiAccess.error) {
    void loadAIAccess();
  }
  const manifest = aiAccess.manifest;
  const token = aiAccess.token;
  const origin = window.location.origin;
  return `<div class="page-head">
      <div>
        <h1>Accès IA</h1>
        <p class="sub">Page réservée : elle contient le manifeste exact des capacités du studio, lisible par un assistant qui t’aide à créer des bots.</p>
      </div>
      <div class="page-actions">
        <span class="pill violet">${icon('spark')} Hors navigation</span>
        <button class="btn btn-ghost" data-action="ai-reload">${icon('refresh')} Recharger</button>
      </div>
    </div>

    ${aiAccess.error ? `<div class="panel"><div class="panel-body"><p style="margin:0;color:var(--muted)">${esc(aiAccess.error)}</p></div></div>` : ''}

    <div class="panel">
      <div class="panel-head">
        <h3>Jeton d’accès</h3>
        <span class="pill ${token ? 'green' : 'gray'}">${token ? `actif ·••${esc(token.hint)}` : 'aucun jeton'}</span>
      </div>
      <div class="panel-body">
        <p class="hint">Le jeton permet à un assistant de lire <code>/api/ai/manifest</code> sans passer par ta session. Le serveur ne garde que son empreinte : il ne s’affiche qu’une seule fois.</p>
        ${
          aiAccess.secret
            ? `<div class="key-line" style="margin:12px 0"><code>${esc(aiAccess.secret)}</code>
                <button class="btn btn-ghost btn-sm" data-action="copy-text" data-text="${esc(aiAccess.secret)}">${icon('copy')} Copier</button></div>
                <p class="hint">Note-le maintenant : il ne sera plus jamais affiché.</p>`
            : ''
        }
        <div class="bot-actions" style="margin-top:12px">
          <button class="btn ${token ? 'btn-ghost' : 'btn-primary'}" data-action="ai-token-new" ${aiAccess.busy ? 'disabled' : ''}>${icon('key')} ${token ? 'Régénérer le jeton' : 'Créer un jeton'}</button>
          ${token ? `<button class="btn btn-ghost" data-action="ai-token-revoke">${icon('trash')} Révoquer</button>` : ''}
        </div>
        ${
          token
            ? `<p class="hint" style="margin-top:10px">Créé le ${esc(new Date(token.createdAt).toLocaleString('fr-FR'))}${
                token.lastUsed ? ` · dernier usage ${esc(timeAgo(token.lastUsed))}` : ' · jamais utilisé'
              }.</p>`
            : ''
        }
      </div>
    </div>

    <div class="panel" style="margin-top:16px">
      <div class="panel-head">
        <h3>Comment le brancher sur une IA</h3>
      </div>
      <div class="panel-body">
        <ol class="ai-steps" style="margin:0;padding-left:18px;font-size:12.5px;line-height:1.9;color:var(--muted)">
          <li>Crée un jeton ci-dessus et copie-le.</li>
          <li>Donne à ton assistant cette adresse : <code>${esc(origin)}/api/ai/manifest.txt</code></li>
          <li>Ajoute l’en-tête <code>Authorization: Bearer &lt;ton jeton&gt;</code>. Sans jeton, le serveur répond 401.</li>
          <li>L’assistant lit alors les blocs, déclencheurs, automatisations et limites réels : il n’invente plus de fonctions.</li>
        </ol>
        <div class="key-line" style="margin-top:12px"><code>curl -H "Authorization: Bearer $JETON" ${esc(origin)}/api/ai/manifest.txt</code>
          <button class="btn btn-ghost btn-sm" data-action="copy-text" data-text="curl -H &quot;Authorization: Bearer $JETON&quot; ${esc(origin)}/api/ai/manifest.txt">${icon('copy')} Copier</button>
        </div>
      </div>
    </div>

    <div class="panel" style="margin-top:16px">
      <div class="panel-head">
        <h3>Manifeste des capacités</h3>
        ${manifest ? `<span class="pill green">${icon('check')} v${esc(manifest.version || '')}</span>` : ''}
      </div>
      <div class="panel-body">
        ${
          manifest
            ? `<p class="hint" style="margin-top:0">${esc(String(manifest.bot.flows.blockCount))} blocs de flux, ${esc(
                String(manifest.bot.flows.triggers.length),
              )} déclencheurs, ${esc(String(manifest.bot.automations.length))} automatisations, ${
                manifest.studio.sections.length
              } sections documentées.</p>
              <pre class="code-block" style="max-height:420px;overflow:auto;font-size:11.5px">${esc(
                JSON.stringify(manifest, null, 2),
              )}</pre>`
            : `<p class="hint" style="margin:0">Chargement du manifeste…</p>`
        }
      </div>
    </div>`;
}

onAction('ai-reload', () => {
  aiAccess.token = undefined;
  aiAccess.manifest = null;
  aiAccess.error = null;
  void loadAIAccess();
});

onAction('ai-token-new', async (el) => {
  aiAccess.busy = true;
  el.disabled = true;
  try {
    const result = await api('/api/ai/token', { method: 'POST' });
    aiAccess.secret = result.token;
    await loadAIAccess();
    toast('Nouveau jeton créé. Copie-le tout de suite.', 'success');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    aiAccess.busy = false;
    el.disabled = false;
  }
});

onAction('ai-token-revoke', () => {
  confirmDialog({
    title: 'Révoquer le jeton IA ?',
    message: 'Les assistants qui l’utilisent perdront l’accès au manifeste jusqu’à la création d’un nouveau jeton.',
    confirmLabel: 'Révoquer',
    onConfirm: async () => {
      await api('/api/ai/token', { method: 'DELETE' });
      aiAccess.secret = '';
      await loadAIAccess();
      toast('Jeton révoqué.', 'info');
    },
  });
});
