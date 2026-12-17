const BRIDGE_SCRIPT = `
<script>
(function () {
  if (window.__NENTTO_D1_BRIDGE__) return;
  window.__NENTTO_D1_BRIDGE__ = true;

  let suppressSync = false;
  let lastSeenSig = "";

  function findGuestbookBox() {
    const all = Array.from(document.querySelectorAll("div, section, article, table, td"));
    const header = all.find((el) => {
      const t = (el.textContent || "").replace(/\\s+/g, " ").trim();
      return t.includes("TALK! TALK!") && t.includes("쓰기") && el.children.length > 0 && t.length < 1500;
    });
    return header || document.body;
  }

  function extractEntries() {
    const box = findGuestbookBox();
    const items = [];
    const candidates = box.querySelectorAll("li, tr, p, div");
    for (const el of candidates) {
      if (el.children.length > 3) continue;
      const raw = (el.innerText || "").trim();
      if (!raw || raw.length > 320) continue;
      if (raw.includes("TALK! TALK!") || raw.includes("쓰기 버튼을 눌러 방명록을 작성해보세요")) continue;
      if (raw === "쓰기" || raw === "✎ 쓰기") continue;
      const lines = raw.split("\\n").map((s) => s.trim()).filter(Boolean);
      if (lines.length >= 2) {
        items.push({ nickname: lines[0].slice(0, 20), message: lines.slice(1).join(" ").slice(0, 300) });
      } else if (lines.length === 1 && lines[0].length >= 2) {
        items.push({ nickname: "방문자", message: lines[0].slice(0, 300) });
      }
    }
    const seen = new Set();
    return items.filter((it) => {
      const k = it.nickname + "||" + it.message;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  function renderRemoteEntries(entries) {
    if (!Array.isArray(entries) || entries.length === 0) return;
    const box = findGuestbookBox();
    let listEl = box.querySelector("[data-d1-guestbook-list='1']");
    if (!listEl) {
      listEl = document.createElement("div");
      listEl.dataset.d1GuestbookList = "1";
      listEl.style.cssText = "margin-top:6px;padding:6px;background:rgba(255,255,255,0.85);border-top:1px dashed #999;font-size:12px;max-height:140px;overflow-y:auto;";
      const input = box.querySelector("input, textarea");
      if (input && input.parentElement) {
        input.parentElement.insertAdjacentElement("afterend", listEl);
      } else {
        box.appendChild(listEl);
      }
    }
    listEl.innerHTML = "";
    entries.forEach((row) => {
      const rowEl = document.createElement("div");
      rowEl.style.cssText = "padding:3px 2px;border-bottom:1px solid #eee;word-break:break-word;";
      const nick = document.createElement("strong");
      nick.textContent = row.nickname || "방문자";
      const msg = document.createElement("span");
      msg.textContent = ": " + (row.message || "");
      rowEl.appendChild(nick);
      rowEl.appendChild(msg);
      listEl.appendChild(rowEl);
    });
  }

  async function pullFromD1() {
    try {
      const res = await fetch("/api/guestbook", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.entries)) {
        suppressSync = true;
        renderRemoteEntries(data.entries);
        lastSeenSig = JSON.stringify(data.entries.map((e) => e.nickname + "||" + e.message));
        setTimeout(() => { suppressSync = false; }, 300);
      }
    } catch (_) {}
  }

  async function pushNewEntries() {
    if (suppressSync) return;
    const current = extractEntries();
    const sig = JSON.stringify(current.map((e) => e.nickname + "||" + e.message));
    if (!current.length || sig === lastSeenSig) return;
    lastSeenSig = sig;
    const latest = current[0];
    try {
      await fetch("/api/guestbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: latest.nickname, message: latest.message }),
      });
      await pullFromD1();
    } catch (_) {}
  }

  window.addEventListener("DOMContentLoaded", () => {
    pullFromD1();
    const observer = new MutationObserver(() => {
      clearTimeout(window.__NENTTO_PUSH_TIMER__);
      window.__NENTTO_PUSH_TIMER__ = setTimeout(pushNewEntries, 250);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(pullFromD1, 8000);
  });
})();
</script>
`;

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
