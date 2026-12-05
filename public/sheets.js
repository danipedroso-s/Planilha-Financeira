// Login Google e leitura da planilha, direto do navegador (somente leitura).
// Nenhum token ou lançamento é salvo no navegador: tudo fica só na memória da aba.
window.Sheets = (() => {
  "use strict";
  const cfg = window.PLANILHA_CONFIG;
  const SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
  let token = "", expires = 0, client = null, pending = null;

  function ensureClient() {
    if (client) return;
    if (!cfg?.clientId) throw new Error("A conexão com o Google ainda não foi configurada (config.js).");
    if (!window.google?.accounts?.oauth2) throw new Error("O login do Google ainda não carregou. Confira a internet e tente de novo.");
    client = google.accounts.oauth2.initTokenClient({
      client_id: cfg.clientId,
      scope: SCOPE,
      include_granted_scopes: false,
      callback: (r) => {
        const p = pending; pending = null;
        if (!p) return;
        if (r.error || !r.access_token) return p.reject(new Error("O acesso não foi autorizado."));
        token = r.access_token;
        expires = Date.now() + Math.max(0, Number(r.expires_in) - 30) * 1000;
        p.resolve();
      },
      error_callback: () => { const p = pending; pending = null; p?.reject(new Error("Login cancelado ou janela bloqueada pelo navegador.")); },
    });
  }

  // prompt "select_account" no primeiro login; "" para renovar sem perguntar de novo.
  function connect(prompt = "select_account") {
    return new Promise((resolve, reject) => {
      try { ensureClient(); } catch (e) { return reject(e); }
      pending = { resolve, reject };
      client.requestAccessToken({ prompt });
    });
  }

  function disconnect() {
    if (token && window.google?.accounts?.oauth2) try { google.accounts.oauth2.revoke(token, () => {}); } catch (_) {}
    token = ""; expires = 0;
  }

  const connected = () => !!token && Date.now() < expires;

  async function get(url, signal) {
    const res = await fetch(url, { headers: { Authorization: "Bearer " + token }, signal, cache: "no-store" });
    if (res.status === 401) { token = ""; throw new Error("A autorização expirou. Entre de novo."); }
    if (res.status === 403 || res.status === 404) throw new Error("Esta conta Google não tem acesso à planilha. Entre com a conta com quem a planilha foi compartilhada.");
    if (!res.ok) throw new Error("O Google não respondeu. Tente novamente em instantes.");
    return res.json();
  }

  async function load() {
    if (!connected()) await connect("");
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const base = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(cfg.spreadsheetId);
      const meta = await get(base + "?fields=sheets(properties(sheetId,title))", ctrl.signal);
      const sheet = (meta.sheets || []).find((s) => s.properties.sheetId === cfg.sheetId);
      if (!sheet) throw new Error("A aba Base financeira não foi encontrada na planilha.");
      const title = "'" + sheet.properties.title.replace(/'/g, "''") + "'";
      const range = encodeURIComponent(title + "!A" + cfg.firstRow + ":M");
      const result = await get(base + "/values/" + range + "?valueRenderOption=UNFORMATTED_VALUE", ctrl.signal);
      return result.values || [];
    } catch (e) {
      if (e.name === "AbortError") throw new Error("A leitura demorou demais. Tente novamente.");
      throw e;
    } finally { clearTimeout(timer); }
  }

  return { connect, disconnect, connected, load };
})();
