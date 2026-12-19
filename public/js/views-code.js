/* ------------------------------------------------------------------ */
/* Codage : scripts écrits à la main                                   */
/* ------------------------------------------------------------------ */

const CODE_MODE_FALLBACK = [
  { key: 'slash', label: 'Commande slash', hint: 'Le code tourne quand un membre tape la commande.', triggerLabel: 'Nom de la commande', triggerPlaceholder: 'salut', context: 'interaction, client, guild, channel, config, log()' },
  { key: 'message', label: 'Message surveillé', hint: 'Le code tourne quand un message contient le mot-clé.', triggerLabel: 'Mot-clé à surveiller', triggerPlaceholder: 'bonjour', context: 'message, client, guild, channel, config, log()' },
  { key: 'event', label: 'Événement du serveur', hint: 'Le code tourne quand un événement Discord arrive.', triggerLabel: 'Événement', triggerPlaceholder: 'guildMemberAdd', context: 'member / message, client, guild, channel, config, log()' },
  { key: 'task', label: 'Tâche répétée', hint: 'Le code tourne tout seul, à intervalle régulier.', triggerLabel: 'Intervalle (minutes)', triggerPlaceholder: '30', context: 'client, guild, channel, config, log()' },
];

let CODE_MODES = CODE_MODE_FALLBACK;
let codeModesLoaded = false;
const CODE_STATE = new Map();

function codeModeList() {
  return CODE_MODES.length ? CODE_MODES : CODE_MODE_FALLBACK;
}

// Les modèles de départ viennent du serveur : on attend leur chargement avant
// de créer un script, sinon le code serait vide.
let codeModesPromise = null;
function codeEnsureModes() {
  if (codeModesLoaded) return Promise.resolve(CODE_MODES);
  if (!codeModesPromise) {
    codeModesPromise = api('/api/coding/modes', { quiet: true })
      .then((data) => {
        if (Array.isArray(data?.modes) && data.modes.length) CODE_MODES = data.modes;
        codeModesLoaded = true;
        return CODE_MODES;
      })
      .catch(() => CODE_MODES)
      .finally(() => {
        codeModesPromise = null;
      });
  }
  return codeModesPromise;
}

function codeMode(modeKey) {
  return codeModeList().find((mode) => mode.key === modeKey) || codeModeList()[0];
}

function codeState(bot) {
  let entry = CODE_STATE.get(bot.id);
  if (!entry) {
    entry = { scriptId: '', draft: null, chat: [], questions: [], answers: {}, check: null, aiBusy: false, saving: false, source: '' };
    CODE_STATE.set(bot.id, entry);
  }
  return entry;
}

function codeEmptyDraft(modeKey = 'slash') {
  const mode = codeMode(modeKey);
  return { name: '', mode: mode.key, trigger: '', description: '', enabled: true, code: mode.starter || '' };
}

function codeDraftFromScript(script) {
  return {
    name: script.name || '',
    mode: script.mode || 'slash',
    trigger: script.trigger || '',
    description: script.description || '',
    enabled: script.enabled !== false,
    code: script.code || codeMode(script.mode).starter || '',
  };
}

// Le rendu remplace le DOM : on relit le formulaire avant chaque action pour ne
// jamais perdre ce qui vient d'être tapé.
function codeCapture(botId) {
  const entry = CODE_STATE.get(botId);
  if (!entry?.draft) return null;
  const root = document.querySelector(`[data-code-editor="${botId}"]`);
  if (!root) return entry.draft;
  const value = (selector) => root.querySelector(selector)?.value ?? '';
  entry.draft.name = value('[data-code-name]').slice(0, 80);
  entry.draft.trigger = value('[data-code-trigger]').slice(0, 80);
  entry.draft.description = value('[data-code-description]').slice(0, 240);
  entry.draft.code = value('[data-code-source]');
  const enabled = root.querySelector('[data-code-enabled]');
  if (enabled) entry.draft.enabled = enabled.checked;
  return entry.draft;
}

function codeErrorList(check) {
  if (!check) return '';
  const errors = check.errors || [];
  const warnings = check.warnings || [];
  if (!errors.length && !warnings.length) {
    return `<div class="code-check ok">${icon('check')} Aucune erreur : le script peut être enregistré.</div>`;
  }
  const row = (entry, kind) => `<li class="code-check-row ${kind}">
      <span class="code-check-line">${entry.line ? `Ligne ${esc(String(entry.line))}` : 'Général'}</span>
      <div><b>${esc(entry.message)}</b>${entry.hint ? `<small>${esc(entry.hint)}</small>` : ''}</div>
    </li>`;
  return `<div class="code-check ${errors.length ? 'ko' : 'warn'}">
    <div class="code-check-head">${icon(errors.length ? 'x' : 'shield')} ${errors.length ? `${errors.length} erreur(s)` : 'Aucune erreur'}${
      warnings.length ? ` · ${warnings.length} avertissement(s)` : ''
    }</div>
    <ul>${errors.map((entry) => row(entry, 'error')).join('')}${warnings.map((entry) => row(entry, 'warning')).join('')}</ul>
  </div>`;
}

function codeChatBubble(entry) {
  return `<div class="code-msg ${entry.role === 'assistant' ? 'bot' : 'me'}">
    <span class="code-msg-role">${entry.role === 'assistant' ? 'Assistant codage' : 'Toi'}</span>
    <p>${esc(entry.text)}</p>
  </div>`;
}

function codeQuestionsForm(botId, entry) {
  if (!entry.questions?.length) return '';
  return `<div class="code-questions">
    <b>${icon('quiz')} L’assistant a besoin de ${entry.questions.length > 1 ? 'ces informations' : 'cette information'}</b>
    ${entry.questions
      .map(
        (question) => `<label class="field">
          <span>${esc(question.label)}</span>
          <input class="input" data-code-answer="${esc(question.key)}" placeholder="${esc(question.placeholder || '')}" value="${esc(entry.answers[question.key] || '')}">
        </label>`,
      )
      .join('')}
    <small class="hint">Remplis les champs puis clique sur « Envoyer » : l’assistant les réutilise pour finir le script.</small>
  </div>`;
}

function codeScriptCard(bot, script, active) {
  const mode = codeMode(script.mode);
  const updated = script.updatedAt ? new Date(script.updatedAt) : null;
  const when = updated && !Number.isNaN(updated.getTime())
    ? updated.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
    : '';
  return `<div class="auto-card code-card ${active ? 'active' : ''}">
    <span class="a-ic">${icon('code')}</span>
    <div class="a-main">
      <h4>${esc(script.name || 'Sans nom')} ${script.enabled === false ? '<span class="pill gray">Désactivé</span>' : ''}</h4>
      <p><b>${esc(mode.label)}</b>${script.trigger ? ` · ${esc(script.trigger)}` : ''}${when ? ` · modifié le ${esc(when)}` : ''}</p>
      ${script.description ? `<div class="auto-config"><span class="auto-detail">${esc(script.description)}</span></div>` : ''}
    </div>
    <button class="btn btn-ghost btn-sm" data-action="code-open" data-id="${esc(bot.id)}" data-script="${esc(script.id)}">${icon('edit')} Ouvrir</button>
    <button class="mini-btn danger" data-action="code-delete" data-id="${esc(bot.id)}" data-script="${esc(script.id)}" title="Supprimer">${icon('trash')}</button>
  </div>`;
}

function codeModePicker(bot) {
  return `<div class="code-modes">
    ${codeModeList()
      .map(
        (mode) => `<button class="code-mode" data-action="code-new" data-id="${esc(bot.id)}" data-mode="${esc(mode.key)}">
          <span class="a-ic">${icon('code')}</span>
          <b>${esc(mode.label)}</b>
          <small>${esc(mode.hint)}</small>
          <em>Contexte : ${esc(mode.context)}</em>
        </button>`,
      )
      .join('')}
  </div>`;
}

// Un script ne tourne que si le bot est connecté ; les messages ont besoin
// de l'intent privilégié « Message Content ».
function codeScriptWarnings(bot, mode) {
  const runtime = bot?.runtime || {};
  const notes = [];
  if (runtime.status !== 'online') {
    notes.push('Le bot n’est pas connecté : le script ne tournera pas tant que tu n’as pas cliqué sur Connecter.');
  }
  const intents = Array.isArray(runtime.intents) ? runtime.intents : [];
  if (mode === 'message' && intents.length && !intents.includes('MessageContent')) {
    notes.push('Pour lire les messages, active l’intent « Message Content » sur le portail Discord, puis reconnecte le bot.');
  }
  if (!notes.length) return '';
  return `<div class="code-warnings">${notes.map((note) => `<p>⚠️ ${esc(note)}</p>`).join('')}</div>`;
}

function codeAssistantEnabled() {
  try {
    return localStorage.getItem('kyllbot.code.assistant') !== 'off';
  } catch {
    return true;
  }
}

function codeSetAssistantEnabled(on) {
  try {
    localStorage.setItem('kyllbot.code.assistant', on ? 'on' : 'off');
  } catch {
    // Mode navigation privée : la préférence ne sera pas retenue.
  }
}

function codeEditorPanel(bot, entry) {
  const draft = entry.draft;
  const mode = codeMode(draft.mode);
  const existing = (bot.scripts || []).find((script) => script.id === entry.scriptId);
  const triggers = Array.isArray(mode.triggers) && mode.triggers.length
    ? `<datalist id="codeTriggerOptions">${mode.triggers.map((name) => `<option value="${esc(name)}"></option>`).join('')}</datalist>`
    : '';
  const assistant = codeAssistantEnabled();
  return `<div class="code-fs${assistant ? '' : ' no-ai'}" data-code-editor="${esc(bot.id)}" role="dialog" aria-modal="true" aria-label="Éditeur de script">
    <header class="code-fs-head">
      <div class="code-fs-title">
        <span class="code-fs-ic">${icon('code')}</span>
        <div>
          <b>${existing ? 'Modifier le script' : 'Nouveau script'}</b>
          <small>${esc(bot.name)} · ${esc(mode.label)}</small>
        </div>
      </div>
      <div class="code-fs-actions">
        <button class="btn btn-ghost btn-sm ai-toggle${assistant ? ' is-on' : ''}" data-action="code-toggle-ai" aria-pressed="${assistant ? 'true' : 'false'}" title="${assistant ? 'Masquer' : 'Afficher'} l’assistant IA">${icon('spark')} <span>Assistant IA</span></button>
        <button class="btn btn-ghost btn-sm" data-action="code-check" data-id="${esc(bot.id)}">${icon('shield')} Vérifier</button>
        <button class="btn btn-primary btn-sm" data-action="code-save" data-id="${esc(bot.id)}">${icon('check')} Enregistrer</button>
        <button class="code-fs-close" data-action="code-back" data-id="${esc(bot.id)}" aria-label="Fermer l’éditeur" title="Fermer (Échap)">✕</button>
      </div>
    </header>
    <div class="code-fs-body">
      <section class="code-fs-main">
        <div class="code-fields">
          <label class="field">
            <span>Nom du script</span>
            <input class="input" data-code-name maxlength="80" placeholder="Bienvenue automatique" value="${esc(draft.name)}">
          </label>
          <label class="field">
            <span>Façon</span>
            <select class="select" data-code-mode data-bot="${esc(bot.id)}">
              ${codeModeList().map((item) => `<option value="${esc(item.key)}" ${item.key === draft.mode ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>${esc(mode.triggerLabel)}</span>
            <input class="input" data-code-trigger maxlength="80" list="${triggers ? 'codeTriggerOptions' : ''}" placeholder="${esc(mode.triggerPlaceholder)}" value="${esc(draft.trigger)}">
          </label>
          <label class="field">
            <span>À quoi ça sert (facultatif)</span>
            <input class="input" data-code-description maxlength="240" placeholder="Prévenir les nouveaux membres" value="${esc(draft.description)}">
          </label>
        </div>
        ${triggers}
        <div class="code-context">
          <b>Disponible dans execute() :</b> <code>${esc(mode.context)}</code>
          <span>Le studio vérifie la syntaxe et garde le script : il tourne sur ton bot, jamais sur le site.</span>
        </div>
        ${codeScriptWarnings(bot, draft.mode)}
        <textarea class="code-editor" data-code-source spellcheck="false" autocomplete="off" wrap="off">${esc(draft.code)}</textarea>
        <div class="code-toolbar">
          <button class="btn btn-ghost btn-sm" data-action="code-copy" data-id="${esc(bot.id)}">${icon('copy')} Copier</button>
          <button class="btn btn-ghost btn-sm" data-action="code-download" data-id="${esc(bot.id)}">${icon('download')} Télécharger .js</button>
          <label class="switch-row"><input type="checkbox" data-code-enabled ${draft.enabled ? 'checked' : ''}> Script actif</label>
        </div>
        ${codeErrorList(entry.check)}
      </section>
      ${assistant ? `<aside class="code-fs-side">
        <div class="code-chat">
          <div class="code-chat-head">
            <b>${icon('spark')} Assistant codage</b>
            <small>Écris ce que le bot doit faire : il écrit le code, et pose des questions s’il manque un nom de salon, un rôle ou un identifiant de serveur.</small>
          </div>
          <div class="code-chat-log">
            ${
              entry.chat.length
                ? entry.chat.map(codeChatBubble).join('')
                : `<p class="hint">Exemples : « préviens le serveur quand quelqu’un arrive », « commande /sondage avec oui ou non », « ajoute le rôle VIP avec la commande /vip ».</p>`
            }
          </div>
          ${codeQuestionsForm(bot.id, entry)}
          <form data-form="code-ai" data-bot="${esc(bot.id)}" class="code-chat-form">
            <textarea class="textarea" name="message" data-code-ai-input rows="4" maxlength="1500" placeholder="Décris le script ou la modification… (Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne)" ${entry.aiBusy ? 'disabled' : ''}></textarea>
            <button class="btn btn-primary btn-sm" type="submit" ${entry.aiBusy ? 'disabled' : ''}>${entry.aiBusy ? 'L’assistant écrit…' : 'Envoyer'}</button>
          </form>
        </div>
      </aside>` : ''}
    </div>
  </div>`;
}

function viewBotCode(bot) {
  if (!codeModesLoaded) {
    codeEnsureModes().then(() => {
      if (state.botTab === 'code') render();
    });
  }
  const entry = codeState(bot);
  const scripts = bot.scripts || [];
  const head = `<div class="panel">
    <div class="panel-head">
      <h3 class="code-head">${icon('code')} Codage · ${esc(bot.name)}</h3>
      <div class="ph-actions">
        <span class="pill violet">${scripts.length} script(s)</span>
        <button class="btn btn-primary btn-sm" data-action="code-new" data-id="${esc(bot.id)}" data-mode="slash">${icon('plus')} Nouveau script</button>
      </div>
    </div>
    <div class="panel-body">
      <p class="hint">Pour celles et ceux qui préfèrent le code aux automatisations et à l’éditeur visuel : ouvre l’éditeur en plein écran, écris du JavaScript, choisis comment il se déclenche, laisse l’assistant l’écrire avec toi et vérifie les erreurs avant d’enregistrer. Un script enregistré tourne sur ton bot Discord, pas sur le site.</p>
      ${
        scripts.length
          ? `<div class="sched-list">${scripts.map((script) => codeScriptCard(bot, script, script.id === entry.scriptId)).join('')}</div>`
          : entry.draft
            ? ''
            : codeModePicker(bot)
      }
    </div>
  </div>`;
  if (!entry.draft) return head;
  return `${head}${codeEditorPanel(bot, entry)}`;
}

function codeDownload(name, code) {
  const blob = new Blob([code], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${(name || 'script').toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'script'}.js`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

onAction('code-new', async (el) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  await codeEnsureModes();
  const entry = codeState(bot);
  entry.scriptId = '';
  entry.draft = codeEmptyDraft(el.dataset.mode || 'slash');
  entry.check = null;
  entry.chat = [];
  entry.questions = [];
  entry.answers = {};
  render();
});

onAction('code-open', (el) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === el.dataset.id);
  const script = bot?.scripts?.find((item) => item.id === el.dataset.script);
  if (!bot || !script) return;
  const entry = codeState(bot);
  entry.scriptId = script.id;
  entry.draft = codeDraftFromScript(script);
  entry.check = null;
  entry.chat = [];
  entry.questions = [];
  entry.answers = {};
  render();
});

onAction('code-toggle-ai', () => {
  codeSetAssistantEnabled(!codeAssistantEnabled());
  render();
});

onAction('code-back', (el) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const entry = codeState(bot);
  entry.draft = null;
  entry.scriptId = '';
  entry.check = null;
  render();
});

onAction('code-check', async (el) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const entry = codeState(bot);
  const draft = codeCapture(bot.id);
  if (!draft) return;
  const result = await api(`/api/bots/${bot.id}/scripts/check`, {
    method: 'POST',
    body: JSON.stringify({ code: draft.code, mode: draft.mode }),
  });
  entry.check = result.check;
  render();
});

onAction('code-save', async (el) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const entry = codeState(bot);
  const draft = codeCapture(bot.id);
  if (!draft) return;
  if (!draft.name.trim()) {
    toast('Donne un nom au script.', 'error');
    return;
  }
  const payload = { ...draft, name: draft.name.trim(), trigger: draft.trigger.trim() };
  const path = entry.scriptId ? `/api/bots/${bot.id}/scripts/${entry.scriptId}` : `/api/bots/${bot.id}/scripts`;
  try {
    const result = await api(path, { method: entry.scriptId ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
    entry.scriptId = result.script?.id || entry.scriptId;
    entry.check = result.check || null;
    toast(entry.scriptId ? 'Script enregistré.' : 'Script créé.');
    await refresh();
  } catch (error) {
    if (error.data?.check) {
      entry.check = error.data.check;
      render();
    }
    throw error;
  }
});

onAction('code-delete', (el) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === el.dataset.id);
  const script = bot?.scripts?.find((item) => item.id === el.dataset.script);
  if (!bot || !script) return;
  confirmDialog({
    title: `Supprimer « ${script.name || 'ce script'} » ?`,
    message: 'Le script sera définitivement supprimé du studio. Le code peut être retrouvé dans tes sauvegardes.',
    confirmLabel: 'Supprimer',
    onConfirm: async () => {
      await api(`/api/bots/${bot.id}/scripts/${script.id}`, { method: 'DELETE' });
      const entry = codeState(bot);
      if (entry.scriptId === script.id) {
        entry.scriptId = '';
        entry.draft = null;
        entry.check = null;
      }
      await refresh();
      toast('Script supprimé.', 'info');
    },
  });
});

onAction('code-copy', async (el) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const draft = codeCapture(bot.id);
  if (!draft) return;
  try {
    await navigator.clipboard.writeText(draft.code);
    toast('Code copié dans le presse-papiers.');
  } catch {
    toast('Copie impossible : sélectionne le code et utilise Ctrl+C.', 'error');
  }
});

onAction('code-download', (el) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === el.dataset.id);
  if (!bot) return;
  const draft = codeCapture(bot.id);
  if (!draft) return;
  codeDownload(draft.name, draft.code);
  toast('Fichier .js téléchargé.');
});

onForm('code-ai', async (form, formData) => {
  const bot = state.ws?.bots?.find((entry) => entry.id === form.dataset.bot);
  if (!bot) return;
  const entry = codeState(bot);
  const draft = codeCapture(bot.id);
  if (!draft) return;
  const root = form.closest('[data-code-editor]');
  const answers = { ...entry.answers };
  root?.querySelectorAll('[data-code-answer]').forEach((input) => {
    answers[input.dataset.codeAnswer] = input.value.trim();
  });
  entry.answers = answers;
  const message = String(formData.get('message') || '').trim();
  const answered = Object.values(answers).filter(Boolean).length;
  if (!message && !answered) return;
  const asked = message || 'Voici les informations demandées.';
  entry.chat.push({ role: 'user', text: asked });
  entry.aiBusy = true;
  render();
  try {
    const result = await api(`/api/bots/${bot.id}/scripts/assist`, {
      method: 'POST',
      body: JSON.stringify({ message: asked, answers, script: draft, history: entry.chat.slice(-6) }),
    });
    entry.chat.push({ role: 'assistant', text: result.reply || 'Voici le script.' });
    const previousMode = entry.draft.mode;
    if (result.mode && result.mode !== entry.draft.mode) {
      entry.draft.mode = result.mode;
      toast(`Façon passée à « ${codeMode(result.mode).label} ».`, 'info');
    }
    if (result.code) {
      entry.draft.code = result.code;
      if (!entry.draft.name.trim()) entry.draft.name = result.name || asked.slice(0, 60);
      const placeholder = codeMode(previousMode).triggerPlaceholder;
      if (result.trigger && (!entry.draft.trigger.trim() || entry.draft.trigger === placeholder)) {
        entry.draft.trigger = result.trigger;
      }
      const textarea = document.querySelector(`[data-code-editor="${bot.id}"] [data-code-source]`);
      if (textarea) textarea.value = result.code;
    }
    entry.questions = Array.isArray(result.questions) ? result.questions : [];
    entry.check = result.check || null;
    entry.source = result.source || '';
    if (result.source === 'local') {
      entry.chat.push({ role: 'assistant', text: 'Écrit sans IA (mode local). Une clé IA dans les réglages permet des scripts encore plus personnalisés.' });
    }
  } catch (error) {
    entry.chat.push({ role: 'assistant', text: `Je n’ai pas pu répondre : ${error.message}` });
  } finally {
    entry.aiBusy = false;
    render();
  }
});

document.addEventListener('keydown', (event) => {
  const field = event.target;
  if (field?.matches?.('[data-code-ai-input]') && event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    field.closest('form')?.requestSubmit?.();
    return;
  }
  if (event.key !== 'Escape') return;
  const overlay = document.querySelector('.code-fs');
  if (!overlay) return;
  if (document.querySelector('#modalRoot .modal-backdrop')) return;
  event.preventDefault();
  ACTIONS['code-back']?.({ dataset: { id: overlay.dataset.codeEditor } });
});

// Le studio se redessine quand le serveur envoie une mise à jour : on garde la
// saisie dans le brouillon pour ne pas perdre le nom ou le code en cours.
document.addEventListener('input', (event) => {
  const root = event.target.closest('[data-code-editor]');
  if (!root) return;
  const bot = state.ws?.bots?.find((entry) => entry.id === root.dataset.codeEditor);
  const draft = bot ? CODE_STATE.get(bot.id)?.draft : null;
  if (!draft) return;
  const field = event.target;
  if (field.matches('[data-code-name]')) draft.name = field.value.slice(0, 80);
  else if (field.matches('[data-code-trigger]')) draft.trigger = field.value.slice(0, 80);
  else if (field.matches('[data-code-description]')) draft.description = field.value.slice(0, 240);
  else if (field.matches('[data-code-source]')) draft.code = field.value;
});

document.addEventListener('change', (event) => {
  const select = event.target.closest('[data-code-mode]');
  if (!select) return;
  const bot = state.ws?.bots?.find((entry) => entry.id === select.dataset.bot);
  if (!bot) return;
  const entry = codeState(bot);
  const draft = codeCapture(bot.id);
  if (!entry.draft || !draft) return;
  const previousStarter = codeMode(draft.mode).starter;
  entry.draft.mode = select.value;
  const mode = codeMode(select.value);
  if (!draft.code.trim() || draft.code.trim() === String(previousStarter || '').trim()) {
    entry.draft.code = mode.starter || '';
  } else {
    toast(`Façon « ${mode.label} » : pense à adapter le code (execute, données de départ).`, 'info');
  }
  entry.check = null;
  render();
});
