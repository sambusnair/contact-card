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
  let run = null,
    device;
  function getDevice() {
    if (!device) {
      device = crypto.randomUUID();
      try {
        device = localStorage.getItem("kg3Device") || device;
        localStorage.setItem("kg3Device", device);
      } catch {}
    }
    return device;
  }
  const ride = () => $("ride").getAttribute("aria-pressed")==="true";
  async function refresh() {
    if ($("refresh").disabled) return;
    $("refresh").disabled = true;
    updated.textContent = "Loading scores…";
    try {
      const rows = await call("top",{p_ride:ride()});
      $("scores").replaceChildren(
        ...rows.map(({ nickname, score }, i) => {
          const li = document.createElement("li"),
            name = document.createElement("span"),
            points = document.createElement("b");
          name.textContent = nickname;
          points.textContent = score.toLocaleString();
          li.append(String(i + 1).padStart(2, "0"), name, points);
          return li;
        }),
      );
      updated.textContent = rows.length
        ? "Updated " + new Date().toLocaleTimeString()
        : "No scores yet. Be the first!";
    } catch {
      updated.textContent = "Couldn’t refresh. You can still play offline.";
    } finally {
      $("refresh").disabled = false;
    }
  }
  function display() {
    const ready = run?.ticket && run.points && !run.done;
    form.hidden = $("terms").hidden = !ready;
    $("postScore").disabled = !!run?.busy;
    msg.textContent = run?.points
      ? "Your run · " + run.points + " pts  " + (run.notice || "")
      : "Best posted score per browser. Earlier scores win ties.";
  }
  $("top3").onclick = trigger.onclick = () => {
    $("ranksTitle").textContent=(ride()?"Scooter":"On foot")+" · Global Top 10";
    display();
    panel.showModal();
    refresh();
  };
  $("backGame").onclick = () => panel.close();
  panel.onclose = () => trigger.blur();
  $("refresh").onclick = refresh;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const current = run,
      name = nickname.value.trim();
    if (!current?.ticket || !current.points || current.busy || current.done)
      return;
    if (!/^[A-Za-z0-9][A-Za-z0-9_ -]{0,15}$/.test(name)) {
      nickname.focus();
      msg.textContent = "Check the nickname rules below.";
      return;
    }
    current.busy = true;
    current.notice = "Posting…";
    display();
    try {
      const accepted = await call("submit", {
        p_ticket: current.ticket,
        p_name: name,
        p_score: current.points,
      });
      current.done = true;
      current.notice = accepted
        ? "Posted! Your highest score counts."
        : "Already used or expired. Try a new run.";
      if (current === run) {
        trigger.textContent = "★ Global Top 10";
        await refresh();
      }
    } catch {
      current.notice = "Couldn’t confirm. Refresh or retry.";
    } finally {
      current.busy = false;
      if (current === run) display();
    }
  };
  window.kgBoard = {
    reset(){run=null;$("top3").hidden=false;trigger.hidden=true},
    start() {
      $("top3").hidden=true;
      trigger.hidden = true;
      const current = (run = { points: 0, notice: "Connecting…" });
      Promise.resolve()
        .then(() => call("start", { p_device: getDevice(), p_ride:ride() }))
        .catch(() => null)
        .then((ticket) => {
          current.ticket = ticket;
          current.notice = ticket ? "" : "Local only. Play again to compete.";
          if (run === current && current.points) {
            trigger.textContent = ticket
              ? "★ Post " + current.points + " · Top 10"
              : "★ Global Top 10";
            display();
          }
        });
    },
    finish(points) {
      if (run) run.points = points;
      trigger.textContent =
        run?.ticket && points
          ? "★ Post " + points + " · Top 10"
          : "★ Global Top 10";
      trigger.hidden = false;
    },
  };
  window.kgBoard.reset();
})();
