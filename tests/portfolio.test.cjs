const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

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

test("Homepage references stylesheet", () => {
  const html = fs.readFileSync(
    path.join(root, "myportfolio.html"),
    "utf8"
  );

  assert.match(html, /href="style\.css"/);
});

test("Homepage references JavaScript", () => {
  const html = fs.readFileSync(
    path.join(root, "myportfolio.html"),
    "utf8"
  );

  assert.match(html, /src="script\.js"/);
});

test("Contact form exists", () => {
  const html = fs.readFileSync(
    path.join(root, "myportfolio.html"),
    "utf8"
  );

  assert.match(html, /id="contact-form"/);
});

test("Cloudflare Turnstile widget is configured for contact", () => {
  const html = fs.readFileSync(
    path.join(root, "myportfolio.html"),
    "utf8"
  );

  assert.match(html, /class="cf-turnstile"/);
  assert.match(html, /data-sitekey="[^"]+"/);
  assert.match(html, /data-action="contact"/);
});
