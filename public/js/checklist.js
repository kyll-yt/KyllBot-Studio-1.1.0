(() => {
  const token = document.body.dataset.token || '';
  const mode = document.body.dataset.mode || '';

  const post = async (path, body) => {
    const response = await fetch(`/c/${encodeURIComponent(token)}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || 'Action impossible.');
    return data;
  };

  if (mode === 'register') {
    const card = document.querySelector('.card');
    if (!card) return;
    const note = card.querySelector('.note');
    const button = card.querySelector('button[data-action]');
    if (!button) return;
    button.addEventListener('click', async () => {
      button.disabled = true;
      if (note) note.textContent = 'Envoi…';
      try {
        const data = await post('join', { action: button.dataset.action });
        const active = data.entry.active;
        card.classList.toggle('off', !active);
        const badge = card.querySelector('.badge');
        if (badge) badge.textContent = active ? 'inscrit' : 'désinscrit';
        button.dataset.action = active ? 'out' : 'in';
        button.textContent = active ? 'Me désinscrire' : 'Je m’inscris';
        if (note) note.textContent = active ? 'Inscription enregistrée.' : 'Désinscription enregistrée.';
      } catch (error) {
        if (note) note.textContent = `⚠️ ${error.message}`;
      } finally {
        button.disabled = false;
      }
    });
    return;
  }

  const listEl = document.querySelector('.list');
  if (!listEl) return;
  const statusEl = document.querySelector('[data-status]');
  const emptyEl = document.querySelector('[data-empty]');
  const noResultEl = document.querySelector('[data-no-result]');
  const countEl = document.querySelector('[data-count]');
  const searchInput = document.querySelector('[data-search-input]');
  let query = '';

  const allItems = () => [...listEl.querySelectorAll('.item')];

  const applySearch = () => {
    let shown = 0;
    allItems().forEach((item) => {
      const match = !query || String(item.dataset.search || '').includes(query);
      item.hidden = !match;
      if (match) shown += 1;
    });
    if (noResultEl) noResultEl.hidden = shown > 0 || !query;
  };

  const refresh = () => {
    const remaining = allItems();
    remaining.forEach((item, index) => {
      const num = item.querySelector('.num');
      if (num) num.textContent = index + 1;
    });
    if (countEl) countEl.textContent = `${remaining.length} personne(s) à traiter.`;
    if (emptyEl) emptyEl.hidden = remaining.length > 0;
    applySearch();
  };

  searchInput?.addEventListener('input', () => {
    query = searchInput.value.trim().toLowerCase();
    applySearch();
  });

  allItems().forEach((item) => {
    item.querySelectorAll('button[data-action]').forEach((button) => {
      button.addEventListener('click', async () => {
        const action = button.dataset.action;
        const label = (button.textContent || '').trim() || 'Fait';
        const handle = item.querySelector('.handle')?.textContent || '';
        item.querySelectorAll('button').forEach((entry) => { entry.disabled = true; });
        try {
          const data = await post('mark', { row: item.dataset.row, action });
          const parts = [label, `${item.dataset.name || ''}${handle ? ` ${handle}` : ''}`.trim()];
          if (data.delivered?.ok) parts.push('message privé envoyé');
          else if (data.delivered?.reason) parts.push(data.delivered.reason);
          if (data.continued && data.continued.ok === false && data.continued.reason) parts.push(data.continued.reason);
          if (statusEl) statusEl.textContent = parts.filter(Boolean).join(' · ');
          item.remove();
          refresh();
        } catch (error) {
          item.querySelectorAll('button').forEach((entry) => { entry.disabled = false; });
          if (statusEl) statusEl.textContent = `⚠️ ${error.message}`;
        }
      });
    });
  });

  refresh();
})();
