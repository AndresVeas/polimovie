# PoliMovie · Portal de Cartelera de Cine

Aplicación web de escritorio y API REST CRUD para la gestión de películas en cartelera (salas IMAX, VIP, 3D y General), conectada de forma desacoplada al **EPN Event Manager**.

## Requisitos
- Node.js (v18 o superior; sin dependencias externas de npm)

## Cómo ejecutar
```bash
npm start
```
El servidor inicia en `http://localhost:5000`.

## Endpoints REST (`/api/movies`)
- `GET /api/movies` — Lista las películas en cartelera (soporta `?search=`). Emite evento `QUERY`.
- `GET /api/movies/:id` — Obtiene el detalle de una película. Emite evento `QUERY`.
- `POST /api/movies` — Agrega una nueva película a la cartelera. Emite evento `CREATE`.
- `PATCH /api/movies/:id` — Actualiza los datos de una película. Emite evento `UPDATE`.
- `DELETE /api/movies/:id` — Elimina una película de la cartelera. Emite evento `DELETE`.
- `GET /api/event-manager/logs` — Módulo desacoplado que consulta `/health`, `/events` y `/stats` de `http://localhost:3000`.

## Integración desacoplada con EPN Event Manager
Cada operación CRUD envía un evento `POST http://localhost:3000/events` con `source: "crud-polimovie"` y `entity: "movie"`. Si el `epn-event-manager` está apagado, PoliMovie continúa operando localmente y muestra una alerta de estado en la interfaz.
