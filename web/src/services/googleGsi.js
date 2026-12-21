const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

let scriptPromise = null;
let initializedClientId = null;
let activeCredentialCallback = null;

function dispatchCredentialResponse(response) {
  if (typeof activeCredentialCallback === "function") {
    return activeCredentialCallback(response);
  }
  return undefined;
}

/**
 * Loads the Google Identity Services SDK once per page session, deduplicating
 * concurrent requests and reusing any existing GIS script element.
 */
export function loadGoogleGsiScript(doc = globalThis.document, win = globalThis.window) {
  if (win?.google?.accounts?.id) {
    return Promise.resolve(win.google.accounts.id);
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise((resolve, reject) => {
    if (!doc) {
      scriptPromise = null;
      reject(new Error("Document is unavailable for loading Google Identity Services"));
      return;
    }

    const existing = doc.querySelector?.(`script[src="${GIS_SCRIPT_SRC}"]`);
    if (existing) {
      const onReady = () => {
        if (win?.google?.accounts?.id) {
          resolve(win.google.accounts.id);
        } else {
          scriptPromise = null;
          reject(new Error("Google Identity Services failed to initialize"));
        }
      };
      if (existing.dataset?.gisLoaded === "true" || win?.google?.accounts?.id) {
        onReady();
        return;
      }
      existing.addEventListener("load", onReady, { once: true });
      existing.addEventListener(
        "error",
        () => {
          scriptPromise = null;
          reject(new Error("Failed to load Google Sign-In SDK"));
        },
        { once: true }
      );
      return;
    }

    const script = doc.createElement("script");
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener(
      "load",
      () => {
        if (script.dataset) {
          script.dataset.gisLoaded = "true";
        }
        resolve(win?.google?.accounts?.id);
      },
      { once: true }
    );
    script.addEventListener(
      "error",
      () => {
        scriptPromise = null;
        reject(new Error("Failed to load Google Sign-In SDK"));
      },
      { once: true }
    );
    (doc.body || doc.head).appendChild(script);
  });

  return scriptPromise;
}

/**
 * Updates the active credential callback and ensures `google.accounts.id.initialize()`
 * runs only once per client ID during the page lifecycle.
 */
export function ensureGoogleIdentityInitialized(
  clientId,
  onCredential,
  win = globalThis.window
) {
  activeCredentialCallback = onCredential;
  const gsiId = win?.google?.accounts?.id;
  if (!gsiId || !clientId) {
    return false;
  }

  if (initializedClientId !== clientId) {
    gsiId.initialize({
      client_id: clientId,
      callback: dispatchCredentialResponse,
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    initializedClientId = clientId;
  }

  return true;
}

export function clearGoogleCredentialHandler(expectedHandler) {
  if (!expectedHandler || activeCredentialCallback === expectedHandler) {
    activeCredentialCallback = null;
  }
}

export function resetGoogleGsiStateForTests() {
  scriptPromise = null;
  initializedClientId = null;
  activeCredentialCallback = null;
}

