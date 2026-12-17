/* =====================================================================
   API client (FUTURE USE). Not called while APP_CONFIG.USE_MOCK_DATA is true.
   When the PHP/MySQL backend is ready, each method in services.js should be
   replaced with a call to apiRequest(). Authentication must be done with
   server-side sessions or tokens — the browser never decides permissions.
   ===================================================================== */
(function () {
  async function apiRequest(path, { method = 'GET', body, params, headers = {} } = {}) {
    const url = new URL(APP_CONFIG.API_BASE_URL.replace(/\/$/, '') + '/' + path.replace(/^\//, ''), window.location.origin);
    if (params) Object.entries(params).forEach(([k, v]) => v != null && url.searchParams.set(k, v));
    const res = await fetch(url, {
      method,
      credentials: 'include',                       // session cookie issued by PHP
      headers: Object.assign({ 'Accept': 'application/json', 'Content-Type': 'application/json' }, headers),
      body: body ? JSON.stringify(body) : undefined
    });
    if (res.status === 401) { window.location.href = (document.body.dataset.root || '') + 'login.html'; return; }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || ('Request failed (' + res.status + ')'));
    return data;
  }
  window.Api = {
    get: (p, params) => apiRequest(p, { params }),
    post: (p, body) => apiRequest(p, { method: 'POST', body }),
    put: (p, body) => apiRequest(p, { method: 'PUT', body }),
    del: (p) => apiRequest(p, { method: 'DELETE' })
  };
})();
