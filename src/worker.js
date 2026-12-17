const ADMIN_PW = "1234";

const BRIDGE_SCRIPT = [
  "<script>",
  "(function () {",
  "  if (window.__NENTTO_D1_BRIDGE__) return;",
  "  window.__NENTTO_D1_BRIDGE__ = true;",
  "  function findGuestbookBox() {",
  "    const all = Array.from(document.querySelectorAll('div, section, article, table, td'));",
  "    return all.find((el) => {",
  "      const t = (el.textContent || '').replace(/\\s+/g, ' ').trim();",
  "      return t.includes('TALK! TALK!') && t.includes('쓰기') && el.children.length > 0 && t.length < 1500;",
  "    }) || null;",
  "  }",
  "  async function deleteEntry(id) {",
  "    const pw = prompt('삭제 비밀번호를 입력하세요:');",
  "    if (!pw) return;",
  "    try {",
  "      const res = await fetch('/api/guestbook?id=' + encodeURIComponent(id), {",
  "        method: 'DELETE',",
  "        headers: { 'x-admin-pw': pw },",
  "      });",
  "      if (res.status === 401) {",
  "        alert('비밀번호가 틀렸어요!');",
  "        return;",
  "      }",
  "      if (res.ok) {",
  "        pullFromD1();",
  "      } else {",
  "        alert('삭제에 실패했어요.');",
  "      }",
  "    } catch (_) {}",
  "  }",
  "  function renderRemoteEntries(entries) {",
  "    if (!Array.isArray(entries)) return;",
  "    const box = findGuestbookBox();",
  "    const existing = document.querySelector(\"[data-d1-guestbook-list='1']\");",
  "    if (!box) {",
  "      if (existing) existing.remove();",
  "      return;",
  "    }",
  "    let listEl = existing;",
  "    if (!listEl || !box.contains(listEl)) {",
  "      if (listEl) listEl.remove();",
  "      listEl = document.createElement('div');",
  "      listEl.dataset.d1GuestbookList = '1';",
  "      listEl.style.cssText = 'margin-top:6px;padding:6px;background:rgba(255,255,255,0.92);border-top:1px dashed #999;font-size:12px;max-height:150px;overflow-y:auto;color:#222;';",
  "      const input = box.querySelector('input, textarea');",
  "      if (input && input.parentElement) {",
  "        input.parentElement.insertAdjacentElement('afterend', listEl);",
  "      } else {",
  "        box.appendChild(listEl);",
  "      }",
  "    }",
  "    listEl.innerHTML = '';",
  "    if (entries.length === 0) {",
  "      listEl.textContent = '아직 등록된 공용 방명록이 없어요.';",
  "      return;",
  "    }",
  "    entries.forEach((row) => {",
  "      const rowEl = document.createElement('div');",
  "      rowEl.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;padding:3px 2px;border-bottom:1px solid #eee;word-break:break-word;';",
  "      const textWrap = document.createElement('div');",
  "      const nick = document.createElement('strong');",
  "      nick.textContent = row.nickname || '방문자';",
  "      const msg = document.createElement('span');",
  "      msg.textContent = ': ' + (row.message || '');",
  "      textWrap.appendChild(nick);",
  "      textWrap.appendChild(msg);",
  "      const delBtn = document.createElement('button');",
  "      delBtn.type = 'button';",
  "      delBtn.textContent = '×';",
  "      delBtn.title = '삭제';",
  "      delBtn.style.cssText = 'border:0;background:transparent;color:#999;cursor:pointer;font-size:12px;padding:0 4px;flex-shrink:0;';",
  "      delBtn.addEventListener('click', (e) => {",
  "        e.stopPropagation();",
  "        deleteEntry(row.id);",
  "      });",
  "      rowEl.appendChild(textWrap);",
  "      rowEl.appendChild(delBtn);",
  "      listEl.appendChild(rowEl);",
  "    });",
  "  }",
  "  async function pullFromD1() {",
  "    try {",
  "      const res = await fetch('/api/guestbook', { cache: 'no-store' });",
  "      if (!res.ok) return;",
  "      const data = await res.json();",
  "      if (Array.isArray(data.entries)) {",
  "        renderRemoteEntries(data.entries);",
  "      }",
  "    } catch (_) {}",
  "  }",
  "  async function sendToD1(rawText) {",
  "    const text = String(rawText || '').trim();",
  "    if (!text) return;",
  "    let nickname = '방문자';",
  "    let message = text;",
  "    if (text.includes(':')) {",
  "      const parts = text.split(':');",
  "      const first = parts[0].trim();",
  "      const rest = parts.slice(1).join(':').trim();",
  "      if (first && rest) {",
  "        nickname = first.slice(0, 20);",
  "        message = rest.slice(0, 300);",
  "      }",
  "    }",
  "    try {",
  "      await fetch('/api/guestbook', {",
  "        method: 'POST',",
  "        headers: { 'Content-Type': 'application/json' },",
  "        body: JSON.stringify({ nickname, message }),",
  "      });",
  "      setTimeout(pullFromD1, 200);",
  "    } catch (_) {}",
  "  }",
  "  document.addEventListener('keydown', (e) => {",
  "    if (e.key !== 'Enter' || e.shiftKey) return;",
  "    const target = e.target;",
  "    if (!target) return;",
  "    const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;",
  "    if (!isInput) return;",
  "    if (!findGuestbookBox()) return;",
  "    const val = (target.value !== undefined ? target.value : target.innerText || '').trim();",
  "    if (!val) return;",
  "    sendToD1(val);",
  "  }, true);",
  "  window.addEventListener('DOMContentLoaded', () => {",
  "    pullFromD1();",
  "    setInterval(pullFromD1, 5000);",
  "  });",
  "})();",
  "</script>"
].join("\n");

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
          "INSERT INTO guestbook_entries (nickname, message, created_at) VALUES (?, ?, datetime('now', '+9 hours')) RETURNING id, nickname, message, created_at"
        )
          .bind(nickname, message)
          .first();

        return Response.json({ entry: inserted }, { status: 201 });
      }

      if (request.method === "DELETE") {
        const pw = request.headers.get("x-admin-pw") || "";
        if (pw !== ADMIN_PW) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const id = Number(url.searchParams.get("id"));
        if (!id) {
          return Response.json({ error: "Invalid id" }, { status: 400 });
        }
        await env.DB.prepare("DELETE FROM guestbook_entries WHERE id = ?")
          .bind(id)
          .run();
        return Response.json({ ok: true });
      }
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      const contentType = assetRes.headers.get("content-type") || "";
      if (contentType.includes("text/html")) {
        const html = await assetRes.text();
        const injected = html.includes("</body>")
          ? html.replace("</body>", `${BRIDGE_SCRIPT}</body>`)
          : html + BRIDGE_SCRIPT;
        const headers = new Headers(assetRes.headers);
        headers.set("cache-control", "no-store");
        return new Response(injected, {
          status: assetRes.status,
          statusText: assetRes.statusText,
          headers,
        });
      }
      return assetRes;
    }

    return new Response("Not Found", { status: 404 });
  },
};
