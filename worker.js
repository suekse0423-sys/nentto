const ROOMS = ['hp1v2', 'hp2v2'];
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/guestbook') return env.ASSETS.fetch(request);

    if (request.method === 'GET') {
      const room = url.searchParams.get('room');
      if (!ROOMS.includes(room)) return json({ error: 'room' }, 400);
      const after = Number(url.searchParams.get('after')) || 0;
      const { results } = await env.DB.prepare(
        'SELECT id, t, time, ts FROM messages WHERE room = ? AND id > ? ORDER BY id LIMIT 1000'
      ).bind(room, after).all();
      return json(results);
    }

    if (request.method === 'POST') {
      const body = await request.json().catch(() => null);
      if (!body || !ROOMS.includes(body.room) || !Array.isArray(body.items))
        return json({ error: 'body' }, 400);
      const stmt = env.DB.prepare(
        'INSERT OR IGNORE INTO messages (room, t, time, ts) VALUES (?, ?, ?, ?)'
      );
      const batch = body.items.slice(0, 100)
        .filter(m => m && typeof m.t === 'string' && m.t.trim() && m.t.length <= 24 &&
          typeof m.time === 'string' && m.time.length <= 16 && Number.isSafeInteger(m.ts))
        .map(m => stmt.bind(body.room, m.t, m.time, m.ts));
      if (batch.length) await env.DB.batch(batch);
      return json({ ok: true });
    }

    return json({ error: 'method' }, 405);
  }
};
