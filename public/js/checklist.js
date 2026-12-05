(() => {
  const token = document.body.dataset.token || '';
  document.querySelectorAll('.item').forEach((item) => {
    const row = item.querySelector('.row');
    const note = item.querySelector('.note');
    item.querySelectorAll('button[data-action]').forEach((button) => {
      button.addEventListener('click', async () => {
        const action = button.dataset.action;
        item.querySelectorAll('button').forEach((entry) => { entry.disabled = true; });
        if (note) note.textContent = 'Envoi…';
        try {
          const response = await fetch(`/c/${encodeURIComponent(token)}/mark`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ row: item.dataset.row, action }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok || !data.ok) throw new Error(data.error || 'Action impossible.');
          row.classList.toggle('ok', action === 'ok');
          row.classList.toggle('no', action === 'no');
          if (note) {
            const label = action === 'ok' ? 'Validé' : 'Refusé';
            note.textContent = data.delivered && data.delivered.ok
              ? `${label} · message privé envoyé`
              : `${label} · ${(data.delivered && data.delivered.reason) || 'aucun message envoyé'}`;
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
