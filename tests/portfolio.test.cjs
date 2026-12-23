const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Portfolio root directory
const root = path.resolve(__dirname, "..");

// TEST 1 - Verify required website files exist
test("Required website files exist", () => {
  const requiredFiles = [
    "myportfolio.html",
    "style.css",
    "script.js",
    "revenue-leak.html",
    "revenue-leak.png"
  ];

  for (const file of requiredFiles) {
    const filePath = path.join(root, file);

    assert.ok(
      fs.existsSync(filePath),
      `Missing required file: ${file}`
    );
  }
});

// TEST 2 - Verify website files are not empty
test("Website files are not empty", () => {
  const requiredFiles = [
    "myportfolio.html",
    "style.css",
    "script.js",
    "revenue-leak.html",
    "revenue-leak.png"
  ];

  for (const file of requiredFiles) {
    const filePath = path.join(root, file);

    assert.ok(
      fs.statSync(filePath).size > 0,
      `Empty file detected: ${file}`
    );
  }
});

// TEST 3 - Verify homepage references CSS
test("Homepage references stylesheet", () => {
  const html = fs.readFileSync(
    path.join(root, "myportfolio.html"),
    "utf8"
  );

  assert.match(html, /href="style\.css"/);
});

// TEST 4 - Verify homepage references JavaScript
test("Homepage references JavaScript", () => {
  const html = fs.readFileSync(
    path.join(root, "myportfolio.html"),
    "utf8"
  );

  assert.match(html, /src="script\.js"/);
});

// TEST 5 - Verify contact form exists
test("Contact form exists", () => {
  const html = fs.readFileSync(
    path.join(root, "myportfolio.html"),
    "utf8"
  );

  assert.match(html, /id="contact-form"/);
});

// TEST 6 - Verify Cloudflare Turnstile integration
test("Cloudflare Turnstile is configured", () => {
  const html = fs.readFileSync(
    path.join(root, "myportfolio.html"),
    "utf8"
  );

  assert.match(
    html,
    /https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/
  );

  assert.match(html, /class="cf-turnstile"/);
  assert.match(html, /data-sitekey="[^"]+"/);
  assert.match(html, /data-action="contact"/);
});
// Temporary CI failure simulation
test("CI failure simulation", () => {
  assert.equal(2 + 2, 5);
});