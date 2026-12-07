const FALLBACK_POSTER =
  'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg';

function showToast(message, isWarn = false) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${isWarn ? 'warn' : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function updateHubBadge(sync) {
  const pill = document.getElementById('hub-status-pill');
  const dot = document.getElementById('hub-dot');
  const text = document.getElementById('hub-status-text');
  if (!sync) return;

  const isUp = Boolean(sync.synced || sync.online);
  pill.className = `hub-pill ${isUp ? 'online' : 'offline'}`;
  dot.className = `dot ${isUp ? 'online' : 'offline'}`;
  text.textContent = isUp ? 'Hub conectado' : 'Hub apagado';
}

function switchView(viewName) {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === viewName);
  });
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');

  if (viewName === 'catalog') loadMovies();
  if (viewName === 'logs') loadHubLogs();
}

async function loadMovies() {
  const search = document.getElementById('search-movies').value.trim();
  const roomFilter = document.getElementById('filter-room').value;
  const url = search ? `/api/movies?search=${encodeURIComponent(search)}` : '/api/movies';

  const res = await fetch(url);
  const data = await res.json();
  updateHubBadge(data.eventManager);

  let movies = data.movies || [];
  if (roomFilter) {
    movies = movies.filter((m) => m.room === roomFilter);
  }

  document.getElementById('hero-total-movies').textContent = movies.length;

  const grid = document.getElementById('movies-grid');
  if (movies.length === 0) {
    grid.innerHTML = `<p style="color: var(--muted);">No se encontraron películas en cartelera.</p>`;
    return;
  }

  grid.innerHTML = movies
    .map(
      (m) => `
    <article class="ticket-card">
      <div class="poster-wrap">
        <img
          class="poster-img"
          src="${m.imageUrl || FALLBACK_POSTER}"
          alt="${m.title}"
          onerror="this.onerror=null;this.src='${FALLBACK_POSTER}';"
        />
        <div class="poster-overlay">
          <span class="room-chip">${m.room}</span>
          <span class="showtime-chip">${m.showtime}</span>
        </div>
      </div>
      <div class="card-body">
        <div class="card-title-row">
          <h3>${m.title}</h3>
          <span class="card-price">$${Number(m.price).toFixed(2)}</span>
        </div>
        <p class="card-desc">
          ${m.genre} · ${m.duration}<br>
          Actores: ${m.actors}
        </p>
        <div class="card-meta">
          <span class="seat-pill">Asiento ${m.seat}</span>
          <span>Dir. ${m.director}</span>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-outline" onclick="viewMovie(${m.id})">Ver</button>
        <button class="btn btn-blue" onclick="openEditModal(${m.id})">Editar</button>
        <button class="btn btn-danger-outline" onclick="removeMovie(${m.id})">Eliminar</button>
      </div>
    </article>
  `,
    )
    .join('');
}

window.viewMovie = async function (id) {
  const res = await fetch(`/api/movies/${id}`);
  if (!res.ok) return;
  const { movie, eventManager } = await res.json();
  updateHubBadge(eventManager);

  document.getElementById('detail-title').textContent = movie.title;
  document.getElementById('detail-body').innerHTML = `
    <div class="detail-poster-box">
      <img
        class="detail-poster-full"
        src="${movie.imageUrl || FALLBACK_POSTER}"
        alt="${movie.title}"
        onerror="this.onerror=null;this.src='${FALLBACK_POSTER}';"
      />
    </div>
    <div class="detail-info">
      <p class="detail-synopsis">${movie.synopsis || 'Función especial en cartelera.'}</p>
      <div class="detail-row"><span>Género</span><strong>${movie.genre}</strong></div>
      <div class="detail-row"><span>Duración</span><strong>${movie.duration}</strong></div>
      <div class="detail-row"><span>Director</span><strong>${movie.director}</strong></div>
      <div class="detail-row"><span>Actores</span><strong>${movie.actors}</strong></div>
      <div class="detail-row"><span>Sala</span><strong>${movie.room}</strong></div>
      <div class="detail-row"><span>Horario</span><strong>${movie.showtime}</strong></div>
      <div class="detail-row"><span>Asiento</span><strong>${movie.seat}</strong></div>
      <div class="detail-row"><span>Entrada</span><strong>$${Number(movie.price).toFixed(2)}</strong></div>
    </div>
  `;
  document.getElementById('view-modal').classList.remove('hidden');

  if (eventManager && !eventManager.synced) {
    showToast('Película consultada. Aviso: EPN Event Manager está apagado.', true);
  } else {
    showToast(`Evento QUERY enviado al Hub para "${movie.title}".`);
  }
};

window.openEditModal = async function (id) {
  const res = await fetch(`/api/movies/${id}`);
  if (!res.ok) return;
  const { movie, eventManager } = await res.json();
  updateHubBadge(eventManager);

  document.getElementById('edit-id').value = movie.id;
  document.getElementById('edit-id-label').textContent = movie.id;
  document.getElementById('edit-title').value = movie.title;
  document.getElementById('edit-genre').value = movie.genre;
  document.getElementById('edit-duration').value = movie.duration;
  document.getElementById('edit-director').value = movie.director;
  document.getElementById('edit-actors').value = movie.actors;
  document.getElementById('edit-room').value = movie.room;
  document.getElementById('edit-showtime').value = movie.showtime;
  document.getElementById('edit-seat').value = movie.seat;
  document.getElementById('edit-image').value = movie.imageUrl || '';
  document.getElementById('edit-synopsis').value = movie.synopsis || '';
  document.getElementById('edit-modal').classList.remove('hidden');
};

window.removeMovie = async function (id) {
  if (!confirm(`¿Eliminar la película #${id} de la cartelera?`)) return;
  const res = await fetch(`/api/movies/${id}`, { method: 'DELETE' });
  const data = await res.json();
  updateHubBadge(data.eventManager);

  if (data.eventManager && !data.eventManager.synced) {
    showToast(`Película #${id} eliminada localmente. Hub apagado.`, true);
  } else {
    showToast(`Película #${id} eliminada y evento DELETE enviado al Hub.`);
  }
  loadMovies();
};

async function loadHubLogs() {
  const onlyPoli = document.getElementById('filter-only-polimovie').checked;
  const url = onlyPoli
    ? '/api/event-manager/logs?source=crud-polimovie'
    : '/api/event-manager/logs';

  const banner = document.getElementById('hub-offline-banner');
  const tbody = document.getElementById('logs-tbody');

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (!res.ok || !data.online) {
      updateHubBadge({ online: false });
      banner.classList.remove('hidden');
      document.getElementById('hub-error-detail').textContent =
        data.error || 'EPN Event Manager no responde en http://localhost:3000.';
      document.getElementById('stat-create').textContent = '-';
      document.getElementById('stat-update').textContent = '-';
      document.getElementById('stat-delete').textContent = '-';
      document.getElementById('stat-total').textContent = '-';
      tbody.innerHTML = `<tr><td colspan="6">Sin conexión con EPN Event Manager.</td></tr>`;
      return;
    }

    updateHubBadge({ online: true });
    banner.classList.add('hidden');
    document.getElementById('stat-create').textContent = data.stats.create ?? 0;
    document.getElementById('stat-update').textContent = data.stats.update ?? 0;
    document.getElementById('stat-delete').textContent = data.stats.delete ?? 0;
    document.getElementById('stat-total').textContent = data.stats.total ?? 0;

    if (!data.events || data.events.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6">No hay eventos registrados aún.</td></tr>`;
      return;
    }

    tbody.innerHTML = data.events
      .slice()
      .reverse()
      .map((ev) => {
        const action = (ev.action || '').toUpperCase();
        const badgeClass =
          action === 'CREATE'
            ? 'badge-create'
            : action === 'UPDATE'
              ? 'badge-update'
              : action === 'DELETE'
                ? 'badge-delete'
                : 'badge-query';
        const dateVal =
          ev.recorded_at || ev.timestamp || ev.createdAt || ev.event_date || 'N/A';
        return `
        <tr>
          <td><span class="badge ${badgeClass}">${action || ev._table}</span></td>
          <td><code>${ev.source || '-'}</code></td>
          <td>${ev.entity || '-'}</td>
          <td>${ev.title || '-'}</td>
          <td>${ev.description || '-'}</td>
          <td><code>${dateVal}</code></td>
        </tr>
      `;
      })
      .join('');
  } catch (err) {
    updateHubBadge({ online: false });
    banner.classList.remove('hidden');
    document.getElementById('hub-error-detail').textContent =
      `Error de red consultando el módulo: ${err.message}`;
  }
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.getElementById('brand-home').addEventListener('click', () => switchView('catalog'));
document.getElementById('hub-status-pill').addEventListener('click', () => switchView('logs'));
document.getElementById('btn-open-create').addEventListener('click', () => {
  document.getElementById('create-modal').classList.remove('hidden');
});

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).classList.add('hidden');
  });
});

document.getElementById('create-movie-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    title: document.getElementById('create-title').value,
    genre: document.getElementById('create-genre').value,
    duration: document.getElementById('create-duration').value,
    director: document.getElementById('create-director').value,
    actors: document.getElementById('create-actors').value,
    room: document.getElementById('create-room').value,
    showtime: document.getElementById('create-showtime').value,
    seat: document.getElementById('create-seat').value,
    imageUrl: document.getElementById('create-image').value.trim() || FALLBACK_POSTER,
    synopsis: document.getElementById('create-synopsis').value,
  };

  const res = await fetch('/api/movies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  updateHubBadge(data.eventManager);
  document.getElementById('create-modal').classList.add('hidden');
  e.target.reset();

  if (data.eventManager && !data.eventManager.synced) {
    showToast(`Película "${data.movie.title}" agregada localmente. Hub apagado.`, true);
  } else {
    showToast(`Película "${data.movie.title}" agregada y registrada en EPN Event Manager.`);
  }
  loadMovies();
});

document.getElementById('edit-movie-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('edit-id').value;
  const body = {
    title: document.getElementById('edit-title').value,
    genre: document.getElementById('edit-genre').value,
    duration: document.getElementById('edit-duration').value,
    director: document.getElementById('edit-director').value,
    actors: document.getElementById('edit-actors').value,
    room: document.getElementById('edit-room').value,
    showtime: document.getElementById('edit-showtime').value,
    seat: document.getElementById('edit-seat').value,
    imageUrl: document.getElementById('edit-image').value.trim() || FALLBACK_POSTER,
    synopsis: document.getElementById('edit-synopsis').value,
  };

  const res = await fetch(`/api/movies/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  updateHubBadge(data.eventManager);
  document.getElementById('edit-modal').classList.add('hidden');

  if (data.eventManager && !data.eventManager.synced) {
    showToast(`Película #${id} actualizada localmente. Hub apagado.`, true);
  } else {
    showToast(`Película #${id} actualizada y evento UPDATE enviado al Hub.`);
  }
  loadMovies();
});

document.getElementById('btn-search').addEventListener('click', loadMovies);
document.getElementById('btn-refresh-movies').addEventListener('click', loadMovies);
document.getElementById('filter-room').addEventListener('change', loadMovies);
document.getElementById('search-movies').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadMovies();
});

document.getElementById('btn-refresh-logs').addEventListener('click', loadHubLogs);
document.getElementById('btn-retry-hub').addEventListener('click', loadHubLogs);
document.getElementById('filter-only-polimovie').addEventListener('change', loadHubLogs);

loadMovies();
