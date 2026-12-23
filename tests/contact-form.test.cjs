const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Load actual portfolio JavaScript
const script = fs.readFileSync(
  path.resolve(__dirname, "../script.js"),
  "utf8"
);

// Create simulated browser environment
function createTestEnvironment(token, status = 200) {
  const calls = [];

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

  // Simulated form fields
  const elements = {
    "contact-form": form,
    "form-status": {},
    "submit-btn": {
      disabled: false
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

  // Execute the real frontend script with mocked services
  vm.runInNewContext(script, {
    document: {
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: (id) => elements[id]
    },

    window: {
      turnstile: {
        reset() {
          tokenField.value = "";
        }
      }
    },

    AbortController,
    setTimeout,
    clearTimeout,

    // Simulate API Gateway responses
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
    elements,
    tokenField,
    resets: () => resets,

    send: () => submit({
      preventDefault() {}
    })
  };
}


// TEST 1 - Missing Turnstile token
test("Missing token prevents submission", async () => {
  const env = createTestEnvironment("");

  await env.send();

  assert.equal(env.calls.length, 0);

  assert.match(
    env.elements["form-status"].textContent,
    /verification/i
  );
});


// TEST 2 - Honeypot spam protection
test("Honeypot prevents spam submission", async () => {
  const env = createTestEnvironment("mock-token");

  env.elements.website.value = "spam";

  await env.send();

  assert.equal(env.calls.length, 0);
});


// TEST 3 - Valid submission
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


// TEST 4 - Duplicate submission prevention
test("Duplicate submission is prevented", async () => {
  const env = createTestEnvironment("mock-token");

  await Promise.all([
    env.send(),
    env.send()
  ]);

  assert.equal(env.calls.length, 1);
});


// TEST 5 - HTTP 403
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


// TEST 6 - HTTP 429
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


// TEST 7 - HTTP 503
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