const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const store = require('./src/movies.store');
const eventManager = require('./src/event-manager.client');

const PORT = Number(process.env.PORT || 5000);
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        reject(new Error('Payload demasiado grande'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const fullPath = path.join(PUBLIC_DIR, path.normalize(safePath));

  if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
    return;
  }

  const ext = path.extname(fullPath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  try {
    // --- Módulo desacoplado de consulta al EPN Event Manager ---
    if (req.method === 'GET' && pathname === '/api/event-manager/logs') {
      const source = url.searchParams.get('source') || '';
      const result = await eventManager.fetchLogsAndStats(source);
      sendJson(res, result.online ? 200 : 503, result);
      return;
    }

    // --- CRUD REST de Películas PoliMovie ---
    if (req.method === 'GET' && pathname === '/api/movies') {
      const search = url.searchParams.get('search') || '';
      const movies = store.listMovies(search);
      const eventSync = await eventManager.emitEvent({
        action: 'QUERY',
        title: 'Consulta de cartelera PoliMovie',
        description: search
          ? `Se consultaron películas con el filtro "${search}"`
          : 'Se consultó la cartelera completa de películas',
        payload: { search: search || null, count: movies.length },
      });
      sendJson(res, 200, { movies, eventManager: eventSync });
      return;
    }

    const movieIdMatch = pathname.match(/^\/api\/movies\/(\d+)$/);

    if (req.method === 'GET' && movieIdMatch) {
      const movie = store.getMovieById(movieIdMatch[1]);
      if (!movie) {
        sendJson(res, 404, { error: 'Película no encontrada' });
        return;
      }
      const eventSync = await eventManager.emitEvent({
        action: 'QUERY',
        title: 'Detalle de película consultado',
        description: `Se consultó "${movie.title}" (${movie.room}, ${movie.showtime})`,
        payload: { id: movie.id, title: movie.title, room: movie.room, seat: movie.seat },
      });
      sendJson(res, 200, { movie, eventManager: eventSync });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/movies') {
      const body = await readBody(req);
      if (!body.title) {
        sendJson(res, 400, { error: 'El campo title es obligatorio' });
        return;
      }
      const movie = store.createMovie(body);
      const eventSync = await eventManager.emitEvent({
        action: 'CREATE',
        title: 'Película agregada a cartelera PoliMovie',
        description: `Se agregó "${movie.title}" en ${movie.room} (${movie.showtime}, asiento ${movie.seat})`,
        payload: movie,
      });
      sendJson(res, 201, { movie, eventManager: eventSync });
      return;
    }

    if ((req.method === 'PATCH' || req.method === 'PUT') && movieIdMatch) {
      const body = await readBody(req);
      const updated = store.updateMovie(movieIdMatch[1], body);
      if (!updated) {
        sendJson(res, 404, { error: 'Película no encontrada' });
        return;
      }
      const eventSync = await eventManager.emitEvent({
        action: 'UPDATE',
        title: 'Película actualizada en PoliMovie',
        description: `Se actualizó "${updated.title}" (${updated.room}, ${updated.showtime}, asiento ${updated.seat})`,
        payload: updated,
      });
      sendJson(res, 200, { movie: updated, eventManager: eventSync });
      return;
    }

    if (req.method === 'DELETE' && movieIdMatch) {
      const removed = store.deleteMovie(movieIdMatch[1]);
      if (!removed) {
        sendJson(res, 404, { error: 'Película no encontrada' });
        return;
      }
      const eventSync = await eventManager.emitEvent({
        action: 'DELETE',
        title: 'Película eliminada de cartelera PoliMovie',
        description: `Se eliminó "${removed.title}" (${removed.room}) de la cartelera`,
        payload: { id: removed.id, title: removed.title, room: removed.room },
      });
      sendJson(res, 200, { deleted: removed, eventManager: eventSync });
      return;
    }

    serveStatic(pathname, res);
  } catch (err) {
    sendJson(res, 400, { error: err.message || 'Error en la solicitud' });
  }
});

server.listen(PORT, () => {
  console.log(`PoliMovie Portal corriendo en http://localhost:${PORT}`);
  console.log(`Conectado de forma desacoplada a EPN Event Manager en ${eventManager.EVENT_MANAGER_URL}`);
});
