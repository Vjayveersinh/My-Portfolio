const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const script = fs.readFileSync(
  path.resolve(__dirname, "../script.js"),
  "utf8"
);

function createTestEnvironment(token, status = 200, protocol = "https:") {
  const calls = [];
  const scripts = [];

  let submit;
  let resets = 0;

  const tokenField = {
    value: token
  };

  const form = {
    addEventListener(type, callback) {
      if (type === "submit") {
        submit = callback;
      }
    },

    querySelector(selector) {
      if (selector === ".cf-turnstile") {
        return {};
      }

      if (selector === '[name="cf-turnstile-response"]') {
        return tokenField;
      }

      return null;
    },

    reset() {
      resets++;
    }
  };

  const home = { querySelector: () => ({ textContent: "Jayveersinh Vihol" }) };
  const elements = {
    year: {},
    home: { closest: () => null },
    result: {},
    "contact-form": form,
    "form-status": { textContent: "" },
    "submit-btn": {
      disabled: true
    },
    name: {
      value: "QA User"
    },
    email: {
      value: "qa@example.com"
    },
    message: {
      value: "Test submission"
    },
    website: {
      value: ""
    }
  };

  for (const id of ["btnNormalVisit", "btnDirectS3", "simulateBtn", "errBtn200", "errBtn403", "errBtn429", "errBtn504"]) {
    elements[id] = { addEventListener() {} };
  }

  vm.runInNewContext(script, {
    location: { protocol, hash: "" },
    matchMedia: () => ({ matches: false }),
    document: {
      head: { append: (element) => scripts.push(element) },
      createElement: (tagName) => ({ tagName }),
      querySelector: (selector) => selector === "#discount" ? { value: "40" } : null,
      querySelectorAll: (selector) => selector === "main" ? [home] : [],
      getElementById: (id) => elements[id]
    },

    window: {
      addEventListener() {},
      turnstile: {
        reset() {
          tokenField.value = "";
        }
      }
    },

    AbortController,
    setTimeout,
    clearTimeout,

    fetch: async (url, options) => {
      calls.push({
        url,
        method: options.method,
        body: JSON.parse(options.body)
      });

      return {
        status,
        ok: status === 200,
        json: async () => ({
          ok: status === 200
        })
      };
    }
  });

  return {
    calls,
    scripts,
    elements,
    tokenField,
    resets: () => resets,

    send: () => submit({
      preventDefault() {}
    })
  };
}

test("HTTPS loads Turnstile without showing a contact notice", () => {
  const env = createTestEnvironment("");
  assert.equal(env.elements["form-status"].textContent, "");
  assert.equal(env.elements["submit-btn"].disabled, false);
  assert.ok(env.scripts.some((element) =>
    element.tagName === "script" &&
    element.src === "https://challenges.cloudflare.com/turnstile/v0/api.js"
  ));
});

test("Offline and HTTP previews direct visitors to email", () => {
  for (const protocol of ["file:", "http:"]) {
    const env = createTestEnvironment("", 200, protocol);
    assert.equal(env.elements["submit-btn"].disabled, true);
    assert.match(env.elements["form-status"].textContent, /email/i);
    assert.doesNotMatch(env.elements["form-status"].textContent, /https/i);
    assert.equal(env.scripts.length, 0);
  }
});

test("Missing token prevents submission", async () => {
  const env = createTestEnvironment("");

  await env.send();

  assert.equal(env.calls.length, 0);

  assert.match(
    env.elements["form-status"].textContent,
    /verification/i
  );
});

test("Honeypot prevents spam submission", async () => {
  const env = createTestEnvironment("mock-token");

  env.elements.website.value = "spam";

  await env.send();

  assert.equal(env.calls.length, 0);
});

test("Valid submission sends correct payload", async () => {
  const env = createTestEnvironment("mock-token");

  await env.send();

  assert.equal(env.calls.length, 1);
  assert.equal(env.calls[0].method, "POST");

  assert.deepEqual(env.calls[0].body, {
    name: "QA User",
    email: "qa@example.com",
    message: "Test submission",
    turnstileToken: "mock-token"
  });

  assert.equal(env.resets(), 1);
  assert.equal(env.tokenField.value, "");

  assert.match(
    env.elements["form-status"].textContent,
    /successfully/i
  );
});

test("Duplicate submission is prevented", async () => {
  const env = createTestEnvironment("mock-token");

  await Promise.all([
    env.send(),
    env.send()
  ]);

  assert.equal(env.calls.length, 1);
});

test("HTTP 403 displays verification error", async () => {
  const env = createTestEnvironment("mock-token", 403);

  await env.send();

  assert.match(
    env.elements["form-status"].textContent,
    /verification failed/i
  );

  assert.equal(env.resets(), 0);
  assert.equal(env.elements["submit-btn"].disabled, false);
  assert.equal(env.tokenField.value, "");
});

test("HTTP 429 displays rate limit error", async () => {
  const env = createTestEnvironment("mock-token", 429);

  await env.send();

  assert.match(
    env.elements["form-status"].textContent,
    /too many requests/i
  );

  assert.equal(env.resets(), 0);
  assert.equal(env.elements["submit-btn"].disabled, false);
  assert.equal(env.tokenField.value, "");
});

test("HTTP 503 preserves user message", async () => {
  const env = createTestEnvironment("mock-token", 503);

  await env.send();

  assert.match(
    env.elements["form-status"].textContent,
    /something went wrong/i
  );

  assert.equal(
    env.elements.message.value,
    "Test submission"
  );

  assert.equal(env.resets(), 0);
  assert.equal(env.elements["submit-btn"].disabled, false);
  assert.equal(env.tokenField.value, "");
});
