const fs = require('node:fs');
const path = require('node:path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'tickets.json');

function ensureDataFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]', 'utf8');
  }
}

function readTickets() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(raw);
}

function writeTickets(tickets) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(tickets, null, 2), 'utf8');
}

function listTickets(search = '') {
  const tickets = readTickets();
  const q = search.trim().toLowerCase();
  if (!q) return tickets;
  return tickets.filter(
    (t) =>
      String(t.movieTitle).toLowerCase().includes(q) ||
      String(t.customerName).toLowerCase().includes(q) ||
      String(t.seat).toLowerCase().includes(q) ||
      String(t.room).toLowerCase().includes(q),
  );
}

function getTicketById(id) {
  const tickets = readTickets();
  return tickets.find((t) => t.id === Number(id)) || null;
}

function createTicket(input) {
  const tickets = readTickets();
  const nextId = tickets.length > 0 ? Math.max(...tickets.map((t) => t.id)) + 1 : 1;
  const quantity = Math.max(1, Number(input.quantity) || 1);
  const unitPrice = Math.max(1, Number(input.unitPrice) || 6.5);

  const DEFAULT_POSTER =
    'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg';

  const ticket = {
    id: nextId,
    movieTitle: String(input.movieTitle || '').trim(),
    room: String(input.room || 'Sala 1 - General').trim(),
    showtime: String(input.showtime || '19:00').trim(),
    seat: String(input.seat || 'A-01').trim().toUpperCase(),
    customerName: String(input.customerName || '').trim(),
    quantity,
    unitPrice,
    totalPrice: Number((quantity * unitPrice).toFixed(2)),
    status: String(input.status || 'CONFIRMADO').trim().toUpperCase(),
    imageUrl: String(input.imageUrl || DEFAULT_POSTER).trim() || DEFAULT_POSTER,
    createdAt: new Date().toISOString(),
  };

  tickets.push(ticket);
  writeTickets(tickets);
  return ticket;
}

function updateTicket(id, patch) {
  const tickets = readTickets();
  const idx = tickets.findIndex((t) => t.id === Number(id));
  if (idx === -1) return null;

  const current = tickets[idx];
  const quantity =
    patch.quantity !== undefined ? Math.max(1, Number(patch.quantity) || 1) : current.quantity;
  const unitPrice =
    patch.unitPrice !== undefined ? Math.max(1, Number(patch.unitPrice) || 1) : current.unitPrice;

  const updated = {
    ...current,
    ...(patch.movieTitle !== undefined ? { movieTitle: String(patch.movieTitle).trim() } : {}),
    ...(patch.room !== undefined ? { room: String(patch.room).trim() } : {}),
    ...(patch.showtime !== undefined ? { showtime: String(patch.showtime).trim() } : {}),
    ...(patch.seat !== undefined ? { seat: String(patch.seat).trim().toUpperCase() } : {}),
    ...(patch.customerName !== undefined ? { customerName: String(patch.customerName).trim() } : {}),
    ...(patch.status !== undefined ? { status: String(patch.status).trim().toUpperCase() } : {}),
    ...(patch.imageUrl !== undefined ? { imageUrl: String(patch.imageUrl).trim() } : {}),
    quantity,
    unitPrice,
    totalPrice: Number((quantity * unitPrice).toFixed(2)),
    updatedAt: new Date().toISOString(),
  };

  tickets[idx] = updated;
  writeTickets(tickets);
  return updated;
}

function deleteTicket(id) {
  const tickets = readTickets();
  const idx = tickets.findIndex((t) => t.id === Number(id));
  if (idx === -1) return null;

  const [removed] = tickets.splice(idx, 1);
  writeTickets(tickets);
  return removed;
}

module.exports = {
  listTickets,
  getTicketById,
  createTicket,
  updateTicket,
  deleteTicket,
};
