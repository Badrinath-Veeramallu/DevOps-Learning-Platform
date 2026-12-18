import assert from "node:assert/strict";
import {
  clearGoogleCredentialHandler,
  ensureGoogleIdentityInitialized,
  loadGoogleGsiScript,
  resetGoogleGsiStateForTests,
} from "../src/services/googleGsi.js";

function createFakeDom(onAppend) {
  const appendedScripts = [];
  const doc = {
    querySelector() {
      return appendedScripts[0] || null;
    },
    createElement(tag) {
      assert.equal(tag, "script");
      const listeners = {};
      return {
        src: "",
        async: false,
        defer: false,
        dataset: {},
        addEventListener(event, handler) {
          listeners[event] = listeners[event] || [];
          listeners[event].push(handler);
        },
        emit(event) {
          for (const handler of listeners[event] || []) {
            handler();
          }
        },
      };
    },
    body: {
      appendChild(el) {
        appendedScripts.push(el);
        if (onAppend) onAppend(el);
      },
    },
  };
  return { doc, appendedScripts };
}

async function runTests() {
  resetGoogleGsiStateForTests();

  const initCalls = [];
  let registeredCallback = null;
  const win = {
    google: null,
  };

  const { doc, appendedScripts } = createFakeDom();

  // 1. Concurrent loadGoogleGsiScript calls inject only a single <script> tag
  const p1 = loadGoogleGsiScript(doc, win);
  const p2 = loadGoogleGsiScript(doc, win);
  assert.equal(appendedScripts.length, 1, "Expected only one GIS script tag");

  win.google = {
    accounts: {
      id: {
        initialize(cfg) {
          initCalls.push(cfg);
          registeredCallback = cfg.callback;
        },
      },
    },
  };
  appendedScripts[0].emit("load");
  await Promise.all([p1, p2]);

  // 2. Repeated mounts/re-renders call google.accounts.id.initialize() only once
  const receivedA = [];
  const receivedB = [];
  const handlerA = (res) => receivedA.push(res.credential);
  const handlerB = (res) => receivedB.push(res.credential);

  assert.equal(
    ensureGoogleIdentityInitialized("client-123.apps.googleusercontent.com", handlerA, win),
    true
  );
  assert.equal(
    ensureGoogleIdentityInitialized("client-123.apps.googleusercontent.com", handlerB, win),
    true
  );
  assert.equal(initCalls.length, 1, "GIS initialize must only run once per client ID");

  // 3. Credentials always dispatch to the currently active mounted handler
  registeredCallback({ credential: "jwt-from-google" });
  assert.deepEqual(receivedA, []);
  assert.deepEqual(receivedB, ["jwt-from-google"]);

  // 4. Clearing an inactive handler must not clobber the active handler
  clearGoogleCredentialHandler(handlerA);
  registeredCallback({ credential: "jwt-2" });
  assert.deepEqual(receivedB, ["jwt-from-google", "jwt-2"]);

  clearGoogleCredentialHandler(handlerB);
  registeredCallback({ credential: "ignored-after-unmount" });
  assert.deepEqual(receivedB, ["jwt-from-google", "jwt-2"]);

  console.log("=== ALL GOOGLE GIS TESTS PASSED! ===");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});

