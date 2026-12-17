export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/guestbook") {
      if (request.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT id, nickname, message, created_at FROM guestbook_entries ORDER BY id DESC LIMIT 100"
        ).all();

        return Response.json({ entries: results });
      }

      if (request.method === "POST") {
        const body = await request.json().catch(() => null);
        const nickname = String(body?.nickname || "").trim().slice(0, 20);
        const message = String(body?.message || "").trim().slice(0, 300);

        if (!nickname || !message) {
          return Response.json(
            { error: "닉네임과 방명록 내용을 모두 입력해 주세요." },
            { status: 400 }
          );
        }

        const inserted = await env.DB.prepare(
          "INSERT INTO guestbook_entries (nickname, message) VALUES (?, ?) RETURNING id, nickname, message, created_at"
        )
          .bind(nickname, message)
          .first();

        return Response.json({ entry: inserted }, { status: 201 });
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },
};
