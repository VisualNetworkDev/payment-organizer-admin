(function () {
  "use strict";

  const config = window.PAYMENT_ORGANIZER_ADMIN_CONFIG || {};
  const SESSION_KEY = "paymentOrganizer.adminSession";

  class AdminApiError extends Error {
    constructor(code, message, correlationId) {
      super(message);
      this.name = "AdminApiError";
      this.code = code;
      this.correlationId = correlationId || "";
    }
  }

  function hasEndpoint() {
    if (typeof config.apiUrl !== "string") return false;
    if (/^https:\/\//i.test(config.apiUrl)) return true;
    return /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i.test(config.apiUrl);
  }

  async function request(action, payload = {}, options = {}) {
    if (!hasEndpoint()) throw new AdminApiError("CLIENT_NOT_CONFIGURED", "El servicio administrativo no está configurado.");
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20000);
    const body = { version: "v1", action, payload, requestId: requestId() };
    if (options.token) body.token = options.token;
    try {
      const response = await fetch(config.apiUrl, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
        referrerPolicy: "no-referrer"
      });
      const result = await response.json();
      if (!result || typeof result.ok !== "boolean" || !("data" in result) || !("error" in result) || typeof result.correlationId !== "string") {
        throw new AdminApiError("INVALID_API_RESPONSE", "El servicio respondió de forma inesperada.");
      }
      if (!result.ok) {
        throw new AdminApiError(result.error?.code || "REQUEST_FAILED", result.error?.message || "No fue posible completar la solicitud.", result.correlationId);
      }
      return result.data;
    } catch (error) {
      if (error instanceof AdminApiError) throw error;
      if (error && error.name === "AbortError") throw new AdminApiError("NETWORK_TIMEOUT", "La solicitud tardó demasiado.");
      throw new AdminApiError("NETWORK_ERROR", "No fue posible conectar con el servicio administrativo.");
    } finally {
      window.clearTimeout(timer);
    }
  }

  function saveSession(session, profile) {
    if (!session || typeof session.token !== "string" || session.sessionType !== "ADMIN") {
      throw new AdminApiError("INVALID_SESSION", "No se recibió una sesión administrativa válida.");
    }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      token: session.token,
      expiresAt: session.expiresAt,
      identity: profile && (profile.email || profile.name) || "Administrador"
    }));
  }

  function getSession() {
    try {
      const stored = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (!stored || typeof stored.token !== "string" || new Date(stored.expiresAt).getTime() <= Date.now()) {
        clearSession();
        return null;
      }
      return stored;
    } catch (error) {
      clearSession();
      return null;
    }
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function requestId() {
    if (typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  window.AdminApi = Object.freeze({ AdminApiError, hasEndpoint, request, saveSession, getSession, clearSession });
})();
