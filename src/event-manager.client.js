const EVENT_MANAGER_URL = process.env.EVENT_MANAGER_URL || 'http://localhost:3000';
const SOURCE_NAME = 'crud-polimovie';
const ENTITY_NAME = 'movie';
const TIMEOUT_MS = 2500;

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Envía un evento de forma desacoplada al EPN Event Manager.
 * Si el hub está apagado o inaccesible, no interrumpe la operación del CRUD.
 */
async function emitEvent({ action, title, description, payload }) {
  const body = {
    source: SOURCE_NAME,
    entity: ENTITY_NAME,
    action,
    title,
    description,
    payload,
  };

  try {
    const res = await fetchWithTimeout(`${EVENT_MANAGER_URL}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      return {
        synced: false,
        status: res.status,
        error: `EPN Event Manager respondió con estado HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    return {
      synced: Boolean(data.ok !== false),
      data,
    };
  } catch (err) {
    return {
      synced: false,
      offline: true,
      error: `EPN Event Manager está apagado o inaccesible en ${EVENT_MANAGER_URL} (${err.name === 'AbortError' ? 'tiempo de espera agotado' : err.message})`,
    };
  }
}

async function fetchLogsAndStats(filterSource = '') {
  try {
    const eventsUrl = filterSource
      ? `${EVENT_MANAGER_URL}/events/source/${encodeURIComponent(filterSource)}`
      : `${EVENT_MANAGER_URL}/events`;

    const [healthRes, eventsRes, statsRes] = await Promise.all([
      fetchWithTimeout(`${EVENT_MANAGER_URL}/health`),
      fetchWithTimeout(eventsUrl),
      fetchWithTimeout(`${EVENT_MANAGER_URL}/stats`),
    ]);

    if (!healthRes.ok || !eventsRes.ok || !statsRes.ok) {
      return {
        online: false,
        url: EVENT_MANAGER_URL,
        error: `Error al consultar EPN Event Manager (HTTP ${healthRes.status}/${eventsRes.status}/${statsRes.status})`,
      };
    }

    const [health, events, stats] = await Promise.all([
      healthRes.json(),
      eventsRes.json(),
      statsRes.json(),
    ]);

    return {
      online: true,
      url: EVENT_MANAGER_URL,
      health,
      stats,
      events: Array.isArray(events) ? events : [],
    };
  } catch (err) {
    return {
      online: false,
      url: EVENT_MANAGER_URL,
      error: `No se pudo conectar con EPN Event Manager en ${EVENT_MANAGER_URL}. Verifica que el servidor esté encendido.`,
      detail: err.name === 'AbortError' ? 'Timeout' : err.message,
    };
  }
}

module.exports = {
  EVENT_MANAGER_URL,
  SOURCE_NAME,
  emitEvent,
  fetchLogsAndStats,
};
