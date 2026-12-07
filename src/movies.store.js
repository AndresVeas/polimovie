const fs = require('node:fs');
const path = require('node:path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'movies.json');
const DEFAULT_POSTER =
  'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg';

const ROOM_PRICES = {
  'Sala 1 - IMAX': 8.5,
  'Sala 2 - VIP': 11.0,
  'Sala 3 - 3D': 7.0,
  'Sala 4 - General': 5.5,
};

function ensureDataFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]', 'utf8');
  }
}

function readMovies() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(raw);
}

function writeMovies(movies) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(movies, null, 2), 'utf8');
}

function listMovies(search = '') {
  const movies = readMovies();
  const q = search.trim().toLowerCase();
  if (!q) return movies;
  return movies.filter(
    (m) =>
      String(m.title).toLowerCase().includes(q) ||
      String(m.genre).toLowerCase().includes(q) ||
      String(m.actors).toLowerCase().includes(q) ||
      String(m.room).toLowerCase().includes(q) ||
      String(m.seat).toLowerCase().includes(q),
  );
}

function getMovieById(id) {
  const movies = readMovies();
  return movies.find((m) => m.id === Number(id)) || null;
}

function createMovie(input) {
  const movies = readMovies();
  const nextId = movies.length > 0 ? Math.max(...movies.map((m) => m.id)) + 1 : 1;
  const room = String(input.room || 'Sala 4 - General').trim();
  const price =
    input.price !== undefined && input.price !== ''
      ? Number(input.price)
      : ROOM_PRICES[room] || 5.5;

  const movie = {
    id: nextId,
    title: String(input.title || '').trim(),
    genre: String(input.genre || 'Drama / Estreno').trim(),
    duration: String(input.duration || '120 min').trim(),
    director: String(input.director || 'Por confirmar').trim(),
    actors: String(input.actors || 'Elenco principal').trim(),
    synopsis: String(input.synopsis || 'Función especial en cartelera de hoy.').trim(),
    room,
    showtime: String(input.showtime || '19:30').trim(),
    seat: String(input.seat || 'A-01').trim().toUpperCase(),
    price: Number(price.toFixed(2)),
    imageUrl: String(input.imageUrl || DEFAULT_POSTER).trim() || DEFAULT_POSTER,
    createdAt: new Date().toISOString(),
  };

  movies.push(movie);
  writeMovies(movies);
  return movie;
}

function updateMovie(id, patch) {
  const movies = readMovies();
  const idx = movies.findIndex((m) => m.id === Number(id));
  if (idx === -1) return null;

  const current = movies[idx];
  const room = patch.room !== undefined ? String(patch.room).trim() : current.room;
  const price =
    patch.price !== undefined && patch.price !== ''
      ? Number(patch.price)
      : patch.room !== undefined
        ? ROOM_PRICES[room] || current.price
        : current.price;

  const updated = {
    ...current,
    ...(patch.title !== undefined ? { title: String(patch.title).trim() } : {}),
    ...(patch.genre !== undefined ? { genre: String(patch.genre).trim() } : {}),
    ...(patch.duration !== undefined ? { duration: String(patch.duration).trim() } : {}),
    ...(patch.director !== undefined ? { director: String(patch.director).trim() } : {}),
    ...(patch.actors !== undefined ? { actors: String(patch.actors).trim() } : {}),
    ...(patch.synopsis !== undefined ? { synopsis: String(patch.synopsis).trim() } : {}),
    ...(patch.showtime !== undefined ? { showtime: String(patch.showtime).trim() } : {}),
    ...(patch.seat !== undefined ? { seat: String(patch.seat).trim().toUpperCase() } : {}),
    ...(patch.imageUrl !== undefined
      ? { imageUrl: String(patch.imageUrl).trim() || DEFAULT_POSTER }
      : {}),
    room,
    price: Number(price.toFixed(2)),
    updatedAt: new Date().toISOString(),
  };

  movies[idx] = updated;
  writeMovies(movies);
  return updated;
}

function deleteMovie(id) {
  const movies = readMovies();
  const idx = movies.findIndex((m) => m.id === Number(id));
  if (idx === -1) return null;

  const [removed] = movies.splice(idx, 1);
  writeMovies(movies);
  return removed;
}

module.exports = {
  listMovies,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie,
};
