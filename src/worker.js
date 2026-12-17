const ADMIN_PW = "1234"; // 원하는 비밀번호로 꼭 바꿔줘!

const BRIDGE_SCRIPT = `
<script>
(function () {
  if (window.__NENTTO_D1_BRIDGE__) return;
  window.__NENTTO_D1_BRIDGE__ = true;

  function findGuestbookBox() {
    const all = Array.from(document.querySelectorAll("div, section, article, table, td"));
    return all.find((el) => {
      const t = (el.textContent || "").replace(/\\s+/g, " ").trim();
      return t.includes("TALK! TALK!") && t.includes("쓰기") && el.children.length > 0 && t.length < 1500;
    }) || null;
  }

  async function deleteEntry(id) {
    const pw = prompt("삭제 비밀번호를 입력하세요:");
    if (!pw) return;
    try {
      const res = await fetch("/api/guestbook?id=" + encodeURIComponent(id), {
        method: "DELETE",
        headers: { "x-admin-pw": pw },
      });
      if (res.status === 401) {
        alert("비밀번호가 틀렸어요!");
        return;
      }
      if (res.ok) {
        pullFromD1();
      } else {
        alert("삭제에 실패했어요.");
      }
    } catch (_) {}
  }

  function renderRemoteEntries(entries) {
    if (!Array.isArray(entries)) return;
    const box = findGuestbookBox();
    const existing = document.querySelector("[data-d1-guestbook-list='1']");

    if (!box) {
      if (existing) existing.remove();
      return;
    }

    let listEl = existing;
    if (!listEl || !box.contains(listEl)) {
      if (listEl) listEl.remove();
      listEl = document.createElement("div");
      listEl.dataset.d1GuestbookList = "1";
      listEl.style.cssText = "margin-top:6px;padding:6px;background:rgba(255,255,255,0.92);border-top:1px dashed #999;font-size:12px;max-height:150px;overflow-y:auto;color:#222;";
      const input = box.querySelector("input, textarea");
      if (input && input.parentElement) {
        input.parentElement.insertAdjacentElement("afterend", listEl);
      } else {
        box.appendChild(listEl);
      }
    }

    listEl.innerHTML = "";
    if (entries.length === 0) {
      listEl.textContent = "아직 등록된 공용 방명록이 없어요.";
      return;
    }
    entries.forEach((row) => {
      const rowEl = document.createElement("div");
      rowEl.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:6px;padding:3px 2px;border-bottom:1px solid #eee;word-break:break-word;";

      const textWrap = document.createElement("div");
      const nick = document.createElement("strong");
      nick.textContent = row.nickname || "방문자";
      const msg = document.createElement("span");
      msg.textContent = ": " + (row.message || "");
      textWrap.appendChild(nick);
      textWrap.appendChild(msg);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "×";
      delBtn.title = "삭제";
      delBtn.style.cssText = "border:0;background:transparent;color:#999;cursor:pointer;font-size:12px;padding:0 4px;flex-shrink:0;";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteEntry(row.id);
      });

      rowEl.appendChild(textWrap);
      rowEl.appendChild(delBtn);
      listEl.appendChild(rowEl);
    });
  }

  async function pullFromD1() {
    try {
      const res = await fetch("/api/guestbook", { cache: "no-store" });
      if (!
