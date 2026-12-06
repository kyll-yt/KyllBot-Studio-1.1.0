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
        card.classList.toggle('ok', active);
        card.classList.toggle('off', !active);
        const badge = card.querySelector('.badge');
        if (badge) {
          badge.textContent = active ? 'inscrit' : 'désinscrit';
          badge.classList.toggle('ok', active);
        }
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

  document.querySelectorAll('.item').forEach((item) => {
    const row = item.querySelector('.row');
    const note = item.querySelector('.note');
    item.querySelectorAll('button[data-action]').forEach((button) => {
      button.addEventListener('click', async () => {
        const action = button.dataset.action;
        item.querySelectorAll('button').forEach((entry) => { entry.disabled = true; });
        if (note) note.textContent = 'Envoi…';
        const label = (button.textContent || '').trim() || 'Fait';
        try {
          const data = await post('mark', { row: item.dataset.row, action });
          const tone = { success: 'ok', danger: 'no', primary: 'primary', secondary: 'secondary' }[data.entry?.stateStyle] || '';
          row.className = tone ? `row ${tone}` : 'row';
          item.querySelectorAll('.chip').forEach((chip) => chip.classList.toggle('selected', chip === button));
          if (note) {
            const parts = [label];
            if (data.delivered?.ok) parts.push('message privé envoyé');
            else if (data.delivered?.reason) parts.push(data.delivered.reason);
            if (data.continued && data.continued.ok === false && data.continued.reason) parts.push(data.continued.reason);
            note.textContent = parts.join(' · ');
          }
        } catch (error) {
          if (note) note.textContent = `⚠️ ${error.message}`;
        } finally {
          item.querySelectorAll('button').forEach((entry) => { entry.disabled = false; });
        }
      });
    });
  });
})();
