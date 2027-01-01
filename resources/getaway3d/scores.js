(() => {
  const $ = (id) => document.getElementById(id),
    trigger = $("ranksButton"),
    panel = $("ranks"),
    form = $("publishRun"),
    nickname = $("nickname"),
    msg = $("runMessage"),
    updated = $("updated");
  const endpoint = "https://wkalzjuyvqxrpdabkyhe.supabase.co/rest/v1/rpc/kg3_";
  const apikey = "sb_publishable_UBPv7OGk-1VFWA_xWv68Hg_2-rKTW2T";
  async function call(method, args = {}) {
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint + method, {
        method: "POST",
        headers: { apikey, "Content-Type": "application/json" },
        body: JSON.stringify(args),
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw Error("Unavailable");
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }
  const posting = $("posting"),
    home = $("top3"),
    post = $("postScore");
  const riding = () => $("ride").getAttribute("aria-pressed") === "true";
  const key = (mode) => "kg3.pending." + mode;
  const pending = new Map();
  let active,
    shown,
    device,
    version = 0;
  const save = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };
  const read = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  };
  for (const mode of [true, false]) {
    const saved = read(key(mode));
    if (saved?.ticket && saved.points > 0 && Date.now() - saved.time < 7200000)
      pending.set(mode, saved);
  }
  function remember(r) {
    if (!r.ticket || !r.points || r.done || Date.now() - r.time >= 7200000)
      return;
    const old = pending.get(r.mode);
    if (!old || old.points <= r.points || Date.now() - old.time >= 7200000) {
      pending.set(r.mode, r);
      save(key(r.mode), {
        ticket: r.ticket,
        points: r.points,
        mode: r.mode,
        time: r.time,
      });
    }
  }
  async function connect(r) {
    if (r.loading) return;
    r.loading = true;
    display();
    try {
      if (!device) {
        try {
          device = localStorage.getItem("kg3Device");
        } catch {}
        if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(device)) {
          device = crypto.randomUUID();
          try {
            localStorage.setItem("kg3Device", device);
          } catch {}
        }
      }
      for (let i = 0; i < 2; i++) {
        try {
          r.ticket = await call("start", { p_device: device, p_ride: r.mode });
        } catch {}
        if (r.ticket) break;
        if (!i) await new Promise((resolve) => setTimeout(resolve, 2150));
      }
      remember(r);
    } finally {
      r.loading = false;
      display();
    }
  }
  function display() {
    const r = shown;
    if (!r) {
      msg.textContent =
        "Finish a chase to post your score. Each browser keeps its highest posted score.";
      form.hidden = $("terms").hidden = true;
      return;
    }
    form.hidden = $("terms").hidden = !!r.done;
    nickname.required = !!r.ticket;
    post.disabled = !!(r.busy || r.loading);
    post.textContent = r.busy
      ? "Posting…"
      : r.loading
        ? "Connecting…"
        : r.ticket
          ? "Post score"
          : "Reconnect";
    msg.textContent =
      r.points.toLocaleString() +
      " pts · " +
      (r.notice ||
        (r.ticket
          ? "Post to the global Top 10"
          : r.loading
            ? "Connecting to Top 10…"
            : "Offline. Reconnect to post."));
  }
  async function refresh() {
    const id = ++version;
    $("scores").replaceChildren();
    updated.textContent = "Loading scores…";
    try {
      const rows = await call("top", { p_ride: riding() });
      if (id !== version) return;
      for (const [i, row] of rows.entries()) {
        const li = document.createElement("li"),
          name = document.createElement("span"),
          points = document.createElement("b");
        name.textContent = row.nickname;
        points.textContent = row.score.toLocaleString();
        li.append(String(i + 1).padStart(2, "0"), name, points);
        $("scores").append(li);
      }
      updated.textContent = rows.length
        ? "Best score per browser"
        : "No scores yet. Be the first!";
    } catch {
      if (id === version)
        updated.textContent = "Couldn’t load scores. Tap Refresh.";
    }
  }
  function open() {
    shown = active?.points ? active : pending.get(riding());
    $("ranksTitle").textContent =
      (riding() ? "Scooter" : "On foot") + " · Global Top 10";
    $("scores").before(posting);
    display();
    panel.showModal();
    refresh();
  }
  home.onclick = trigger.onclick = open;
  $("backGame").onclick = () => panel.close();
  panel.onclose = () => {
    if (active?.points) trigger.before(posting);
  };
  $("refresh").onclick = refresh;
  nickname.onkeydown = (e) => e.stopPropagation();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const r = shown,
      name = nickname.value.trim();
    if (!r || r.busy || r.done || r.loading) return;
    if (!r.ticket) {
      r.notice = "";
      connect(r);
      return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9_ -]{0,15}$/.test(name)) {
      r.notice = "Check the nickname rules below.";
      display();
      nickname.focus();
      return;
    }
    r.busy = true;
    r.notice = "Posting…";
    display();
    try {
      const accepted = await call("submit", {
        p_ticket: r.ticket,
        p_name: name,
        p_score: r.points,
      });
      r.done = true;
      if (pending.get(r.mode) === r) {
        pending.delete(r.mode);
        if (read(key(r.mode))?.ticket === r.ticket) save(key(r.mode), null);
      }
      r.notice = accepted
        ? "Score posted! Your highest score counts."
        : "Run expired, already posted or outside score limits. Check the board or play again.";
      if (shown === r) {
        if (panel.open) refresh();
        else if (active === r && $("panel").open) open();
      }
    } catch {
      r.notice = "Couldn’t confirm. Check Top 10 or retry.";
    } finally {
      r.busy = false;
      display();
    }
  };
  window.kgBoard = {
    reset() {
      active = shown = null;
      home.hidden = false;
      trigger.hidden = true;
      $("scores").before(posting);
    },
    start() {
      home.hidden = trigger.hidden = true;
      $("scores").before(posting);
      shown = null;
      active = { mode: riding(), time: Date.now(), points: 0 };
      connect(active);
    },
    finish(points) {
      if (!active || !points) return;
      shown = active;
      active.points = points;
      remember(active);
      trigger.before(posting);
      trigger.hidden = false;
      trigger.textContent = "View global Top 10";
      display();
    },
  };
  window.kgBoard.reset();
})();
