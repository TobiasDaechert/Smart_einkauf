/* Smart Einkauf – eigenständige Offline-App (PWA)
 *
 * Öffnet die Einkaufsliste ohne Companion App. Die App-Dateien liegen auf dem
 * Handy (Service Worker), die Liste im Offline-Speicher der Einkaufsliste.
 * Ohne Empfang wird weiter abgehakt; sobald wieder Netz da ist, wird alles
 * an Home Assistant übertragen.
 */
(() => {
  "use strict";
  const BASE = "/smart_einkauf_app/";
  const CLIENT_ID = location.origin + BASE;
  const REDIRECT = location.origin + BASE;
  const LS_AUTH = "se_app_auth", LS_USER = "se_app_user", LS_HIDE_INSTALL = "se_app_hide_install";
  const VERSION = "2.0.0";
  const DE = (navigator.language || "de").toLowerCase().startsWith("de");
  const T = (de, en) => (DE ? de : en);

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* */ } },
  };
  const root = document.getElementById("root");

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE }).catch(() => {});
  }

  // ------------------------------------------------------------------ Anmeldung
  const NEED_LOGIN = { needLogin: true };

  async function tokenRequest(params) {
    const r = await fetch("/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(Object.assign({ client_id: CLIENT_ID }, params)),
    });
    if (!r.ok) { const e = new Error("auth"); e.status = r.status; throw e; }
    return r.json();
  }
  function saveTokens(t, prev) {
    const a = {
      access_token: t.access_token,
      expires: Date.now() + (t.expires_in || 1800) * 1000 - 60000,
      refresh_token: t.refresh_token || (prev && prev.refresh_token),
    };
    store.set(LS_AUTH, a);
    return a;
  }
  function login() {
    const state = Math.random().toString(36).slice(2);
    try { sessionStorage.setItem("se_state", state); } catch (e) { /* */ }
    location.href = `/auth/authorize?response_type=code&client_id=${encodeURIComponent(CLIENT_ID)}`
      + `&redirect_uri=${encodeURIComponent(REDIRECT)}&state=${state}`;
  }
  function logout() {
    const a = store.get(LS_AUTH);
    if (a && a.refresh_token && navigator.onLine !== false) {
      fetch("/auth/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: a.refresh_token }) }).catch(() => {});
    }
    store.del(LS_AUTH); store.del(LS_USER);
    location.replace(BASE);
  }
  async function handleCallback() {
    const q = new URLSearchParams(location.search);
    const code = q.get("code");
    if (!code) return false;
    history.replaceState(null, "", BASE);
    const t = await tokenRequest({ grant_type: "authorization_code", code });
    saveTokens(t);
    return true;
  }
  let refreshing = null;
  async function accessToken() {
    const a = store.get(LS_AUTH);
    if (!a || !a.refresh_token) throw NEED_LOGIN;
    if (Date.now() < a.expires) return a.access_token;
    if (!refreshing) {
      refreshing = tokenRequest({ grant_type: "refresh_token", refresh_token: a.refresh_token })
        .then((t) => saveTokens(t, a))
        .finally(() => { refreshing = null; });
    }
    return (await refreshing).access_token;
  }

  // ------------------------------------------------------------------ Verbindung
  /* Kleine Verbindung zu Home Assistant, die sich wie die der Companion App
   * verhält: callWS / subscribeMessage. Hängt die Leitung (Funkloch), wird sie
   * nach spätestens 8 s als getrennt erkannt – die Einkaufsliste arbeitet dann
   * offline weiter und überträgt später. */
  class Conn {
    constructor(onState) {
      this.onState = onState;
      this.subs = new Map();
      this.pending = new Map();
      this.nextId = 1;
      this.ws = null;
      this.connected = false;
      this.backoff = 1000;
      this.listeners = {};
    }
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
    removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((x) => x !== f); }
    _emit(t) { for (const f of this.listeners[t] || []) { try { f(); } catch (e) { /* */ } } }

    async open() {
      if (this.ws || this.opening) return;
      if (navigator.onLine === false) { this._retry(); return; }
      this.opening = true;
      let token;
      try { token = await accessToken(); } catch (e) {
        this.opening = false;
        if (e === NEED_LOGIN || (e && [400, 401, 403].includes(e.status))) { this.onState("login"); return; }
        this._retry(); return;                                   // kein Netz
      }
      let ws;
      try { ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/websocket"); }
      catch (e) { this.opening = false; this._retry(); return; }
      this.ws = ws;
      let authed = false;
      const killer = setTimeout(() => { if (!authed) this._drop(ws); }, 10000);
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.type === "auth_required") ws.send(JSON.stringify({ type: "auth", access_token: token }));
        else if (m.type === "auth_ok") {
          authed = true; clearTimeout(killer);
          this.opening = false; this.connected = true; this.backoff = 1000;
          this._startPing();
          this.onState("online");
          for (const s of this.subs.values()) this._sendSub(s);
          this._emit("ready");
        } else if (m.type === "auth_invalid") {
          clearTimeout(killer);
          const a = store.get(LS_AUTH); if (a) { a.expires = 0; store.set(LS_AUTH, a); }
          this._drop(ws);
        } else this._handle(m);
      };
      ws.onclose = () => { clearTimeout(killer); this._cleanup(ws); };
      ws.onerror = () => {};
    }
    _handle(m) {
      if (m.type === "result" || m.type === "pong") {
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        if (m.type === "pong" || m.success) p.resolve(m.result); else p.reject(m.error);
      } else if (m.type === "event") {
        for (const s of this.subs.values()) if (s.id === m.id) { try { s.cb(m.event); } catch (e) { console.error(e); } }
      }
    }
    _cleanup(ws) {
      if (this.ws !== ws) return;
      this.ws = null; this.opening = false;
      const was = this.connected;
      this.connected = false;
      this._stopPing();
      for (const s of this.subs.values()) s.id = null;
      this.onState("offline");                 // erst „offline“ melden, dann offene Anfragen abbrechen
      const pend = [...this.pending.values()]; this.pending.clear();
      for (const p of pend) p.reject({ code: 3, message: "Connection lost" });
      if (was) this._emit("disconnected");
      this._retry();
    }
    _drop(ws) { ws = ws || this.ws; if (!ws) return; try { ws.close(); } catch (e) { /* */ } this._cleanup(ws); }
    _retry() {
      clearTimeout(this.rt);
      this.rt = setTimeout(() => this.open(), this.backoff);
      this.backoff = Math.min(this.backoff * 1.6, 15000);
    }
    kick() {                                    // sofort prüfen bzw. neu verbinden
      if (this.connected) { this.ping(); return; }
      clearTimeout(this.rt); this.backoff = 1000; this.open();
    }
    goneOffline() { if (this.ws) this._drop(this.ws); }
    _startPing() { this._stopPing(); this.pt = setInterval(() => this.ping(), 20000); }
    _stopPing() { clearInterval(this.pt); }
    ping() { this.sendMessagePromise({ type: "ping" }, 8000).catch(() => {}); }

    sendMessagePromise(msg, timeout = 10000) {
      if (!this.connected || !this.ws) return Promise.reject({ code: 3, message: "Offline" });
      return new Promise((resolve, reject) => {
        const id = this.nextId++;
        const to = setTimeout(() => {
          if (!this.pending.has(id)) return;
          this.pending.delete(id);
          this._drop(this.ws);                  // Leitung hängt: als getrennt behandeln
          reject({ code: 3, message: "Timeout" });
        }, timeout);
        this.pending.set(id, { resolve: (r) => { clearTimeout(to); resolve(r); }, reject: (e) => { clearTimeout(to); reject(e); } });
        try { this.ws.send(JSON.stringify(Object.assign({}, msg, { id }))); }
        catch (e) { this.pending.delete(id); clearTimeout(to); reject({ code: 3, message: "Offline" }); }
      });
    }
    _sendSub(s) {
      s.id = this.nextId;
      return this.sendMessagePromise(s.msg, 15000);
    }
    subscribeMessage(cb, msg) {
      const key = {};
      const s = { cb, msg, id: null };
      this.subs.set(key, s);
      const unsub = () => {
        this.subs.delete(key);
        if (this.connected && s.id) this.sendMessagePromise({ type: "unsubscribe_events", subscription: s.id }).catch(() => {});
      };
      if (!this.connected) return Promise.resolve(unsub);   // wird beim Verbinden nachgeholt
      return this._sendSub(s).then(() => unsub, (e) => {
        if (e && e.code === 3) return unsub;                // Funkloch: später erneut
        this.subs.delete(key); throw e;
      });
    }
  }

  // ------------------------------------------------------------------ Oberfläche
  let conn = null, panel = null, mode = null;

  function hassObject() {
    const u = store.get(LS_USER);
    const lang = (navigator.language || "de").slice(0, 2);
    return {
      connected: !!(conn && conn.connected),
      connection: conn,
      callWS: (m) => conn.sendMessagePromise(m),
      user: u ? { id: u.id, name: u.name } : null,
      language: lang,
      locale: { language: lang },
    };
  }

  function screen(html) {
    mode = "screen";
    root.innerHTML = `<div class="screen"><img src="${BASE}icon-192.png" alt="">${html}</div>`;
  }
  function showLogin(err) {
    screen(`<h1>Einkauf</h1>
      <p>${T("Melde dich einmal mit deinem Home-Assistant-Benutzer an. Danach funktioniert die Liste auch ohne Empfang.",
             "Sign in once with your Home Assistant user. After that the list also works without reception.")}</p>
      ${err ? `<p style="color:#a33">${err}</p>` : ""}
      <button class="btn" id="login">${T("Mit Home Assistant anmelden", "Sign in with Home Assistant")}</button>`);
    root.querySelector("#login").addEventListener("click", () => {
      if (navigator.onLine === false) { alert(T("Für die Anmeldung wird einmal eine Verbindung benötigt.", "Signing in needs a connection once.")); return; }
      login();
    });
  }

  async function loadCard() {
    if (customElements.get("smart-einkauf-panel")) return;
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `/smart_einkauf/smart-einkauf-card.js?v=${VERSION}`;
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function showApp() {
    if (mode !== "app") {
      try { await loadCard(); } catch (e) {
        screen(`<h1>Einkauf</h1><p>${T("Die App konnte nicht geladen werden. Bitte einmal mit Empfang öffnen.", "The app could not be loaded. Please open it once with reception.")}</p>
          <button class="btn" onclick="location.reload()">${T("Erneut versuchen", "Try again")}</button>`);
        return;
      }
      mode = "app";
      root.innerHTML = "";
      panel = document.createElement("smart-einkauf-panel");
      panel.narrow = false;
      root.appendChild(panel);
      addLogout();
      maybeInstallHint();
    }
    panel.hass = hassObject();
  }

  function addLogout() {
    // Abmelden: Titel oben 2 s gedrückt halten
    const top = panel.shadowRoot && panel.shadowRoot.querySelector(".top");
    if (!top) return;
    let timer = null;
    top.addEventListener("pointerdown", () => { timer = setTimeout(() => {
      if (confirm(T("Von dieser Einkaufs-App abmelden?", "Sign out of this shopping app?"))) logout();
    }, 2000); });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => top.addEventListener(ev, () => clearTimeout(timer)));
  }

  // ------------------------------------------------------------------ Installations-Hinweis
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; maybeInstallHint(); });
  const standalone = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  function maybeInstallHint() {
    if (standalone() || store.get(LS_HIDE_INSTALL) || mode !== "app" || document.querySelector(".install")) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const box = document.createElement("div");
    box.className = "install";
    const share = `<svg viewBox="0 0 24 24" width="17" height="17" style="vertical-align:-3px" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`;
    box.innerHTML = `<div>${ios
      ? T(`<b>Als App installieren:</b> unten auf ${share} <b>Teilen</b> tippen und dann <b>„Zum Home-Bildschirm“</b>. Danach die App über das neue Symbol öffnen und einmal anmelden.`,
          `<b>Install as app:</b> tap ${share} <b>Share</b> and then <b>“Add to Home Screen”</b>. Then open the app from the new icon and sign in once.`)
      : deferredPrompt
        ? T(`<b>Als App installieren</b> – dann öffnet die Liste auch ohne Empfang.<br><button class="btn" id="inst">App installieren</button>`,
            `<b>Install as app</b> – then the list also opens without reception.<br><button class="btn" id="inst">Install app</button>`)
        : T(`<b>Als App installieren:</b> oben rechts im Browser-Menü <b>⋮</b> auf <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b> tippen.`,
            `<b>Install as app:</b> in the browser menu <b>⋮</b> tap <b>“Install app”</b> or <b>“Add to Home screen”</b>.`)}</div>
      <button class="x" aria-label="${T("Schließen", "Close")}">×</button>`;
    document.body.appendChild(box);
    box.querySelector(".x").addEventListener("click", () => { store.set(LS_HIDE_INSTALL, true); box.remove(); });
    const inst = box.querySelector("#inst");
    if (inst) inst.addEventListener("click", async () => {
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) { /* */ }
      deferredPrompt = null; box.remove();
    });
  }

  // ------------------------------------------------------------------ Start
  async function fetchUser() {
    try {
      const u = await conn.sendMessagePromise({ type: "auth/current_user" });
      const old = store.get(LS_USER);
      store.set(LS_USER, { id: u.id, name: u.name });
      if (!old || old.id !== u.id || old.name !== u.name) showApp();
    } catch (e) { /* später */ }
  }

  function onState(state) {
    if (state === "login") {
      if (store.get(LS_AUTH)) { store.del(LS_AUTH); }
      showLogin(T("Die Anmeldung ist abgelaufen – bitte neu anmelden.", "Your sign-in has expired – please sign in again."));
      return;
    }
    if (state === "online") fetchUser();
    if (mode === "app") showApp();
  }

  async function start() {
    try {
      if (await handleCallback()) { /* frisch angemeldet */ }
    } catch (e) {
      showLogin(T("Die Anmeldung hat nicht geklappt. Bitte noch einmal versuchen.", "Sign-in failed. Please try again."));
      return;
    }
    if (!store.get(LS_AUTH)) { showLogin(); return; }
    conn = new Conn(onState);
    await showApp();
    conn.open();
    window.addEventListener("online", () => conn.kick());
    window.addEventListener("offline", () => conn.goneOffline());
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") conn.kick(); });
    window.addEventListener("pageshow", () => conn.kick());
  }
  start();
})();
