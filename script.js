document.getElementById("year").textContent = new Date().getFullYear();

function setDeliveryMode(mode) {
  const btnNormal = document.getElementById("btnNormalVisit");
  const btnDirect = document.getElementById("btnDirectS3");
  const packetNormal = document.getElementById("packetNormal");
  const badge200 = document.getElementById("badge200");
  const badge403 = document.getElementById("badge403");
  const pathDirectBlocked = document.getElementById("pathDirectBlocked");
  const nodeS3 = document.getElementById("nodeS3");
  const statusText = document.getElementById("deliveryStatusText");
  const statusPill = document.getElementById("deliveryStatusPill");

  if (mode === "normal") {
    btnNormal.classList.add("active");
    btnDirect.classList.remove("active");
    packetNormal.style.opacity = "1";
    badge200.style.opacity = "1";
    badge403.style.opacity = "0";
    pathDirectBlocked.style.opacity = "0";
    statusText.innerHTML =
      '<strong class="text-olive">Normal Visit:</strong> Requests arrive over HTTPS at CloudFront, which serves cached content when available. On a cache miss, CloudFront signs a request to private S3 using OAC.';
    statusPill.textContent = "Status: 200 OK";
    statusPill.className =
      "px-3 py-1 rounded-full bg-pastel-mintBadge text-olive font-semibold whitespace-nowrap self-start sm:self-auto";
  } else {
    btnDirect.classList.add("active");
    btnNormal.classList.remove("active");
    packetNormal.style.opacity = "0.2";
    badge200.style.opacity = "0";
    badge403.style.opacity = "1";
    pathDirectBlocked.style.opacity = "1";

    nodeS3.classList.remove("shake-blocked");
    void nodeS3.offsetWidth; // Restart the shake on each click.
    nodeS3.classList.add("shake-blocked");

    statusText.innerHTML =
      '<strong class="text-[#B42318]">Direct S3 Access Blocked:</strong> Someone tries to bypass CloudFront and hit the S3 bucket directly. Block Public Access + OAC policy immediately return 403 Forbidden.';
    statusPill.textContent = "Status: 403 Forbidden";
    statusPill.className =
      "px-3 py-1 rounded-full bg-[#FEE4E2] text-[#B42318] font-semibold whitespace-nowrap self-start sm:self-auto";
  }
}

// The demo shows sample logs and never sends a message.
let isSimulating = false;
const simSteps = [
  {
    id: "stepCard1",
    log: "[Step 1/5] Browser validates fields, confirms empty honeypot, attaches Cloudflare Turnstile token.",
  },
  {
    id: "stepCard2",
    log: "[Step 2/5] API Gateway (ca-central-1) checks throttle: within 1 req/s & burst 5 limit. Forwarding...",
  },
  {
    id: "stepCard3",
    log: "[Step 3/5] AWS Lambda checks UTF-8 payload size: 412 bytes (under 16 KB cap). Valid JSON.",
  },
  {
    id: "stepCard4",
    log: '[Step 4/5] Lambda calls Cloudflare Siteverify API server-side → { "success": true }.',
  },
  {
    id: "stepCard5",
    log: '[Step 5/5] DynamoDB PutItem succeeded: id="8f9a-41c2", timestamp="UTC". Returning 200 OK.',
  },
];

function simulateContactFlow() {
  if (isSimulating) return;
  isSimulating = true;

  const btn = document.getElementById("simulateBtn");
  const logEl = document.getElementById("simLog");
  const statusLabel = document.getElementById("simStatusLabel");

  btn.disabled = true;
  btn.classList.add("opacity-70", "cursor-not-allowed");
  logEl.innerHTML = "";
  statusLabel.textContent = "Running...";
  statusLabel.className = "text-[11px] px-2.5 py-0.5 rounded-full bg-[#E8832E]/30 text-[#FDE68A]";

  document.querySelectorAll(".step-card").forEach((c) => {
    c.classList.remove("border-olive", "bg-pastel-mintBadge/30", "node-active");
    c.classList.add("border-olive-border");
  });

  simSteps.forEach((step, idx) => {
    setTimeout(() => {
      const card = document.getElementById(step.id);
      card.classList.remove("border-olive-border");
      card.classList.add("border-olive", "bg-pastel-mintBadge/30", "node-active");

      const p = document.createElement("p");
      p.className = "log-entry text-[#CFE4D7]";
      p.textContent = "> " + step.log;
      logEl.appendChild(p);

      if (idx === simSteps.length - 1) {
        statusLabel.textContent = "200 OK — Stored";
        statusLabel.className = "text-[11px] px-2.5 py-0.5 rounded-full bg-[#CFE4D7]/25 text-[#CFE4D7]";
        btn.disabled = false;
        btn.classList.remove("opacity-70", "cursor-not-allowed");
        isSimulating = false;
      }
    }, idx * 850);
  });
}

// The HTML shows the 200 response before the first click.
const errorScenarios = {
  200: {
    badge: "200",
    badgeClass: "bg-pastel-mint border-olive text-olive",
    title: "Valid Request Stored in DynamoDB",
    desc: "The browser passes validation, API Gateway accepts the request under the 1 req/s rate limit, Lambda verifies the 16 KB UTF-8 cap and Cloudflare Turnstile token, and writes the message to DynamoDB with a unique UUID and UTC timestamp.",
  },
  403: {
    badge: "403",
    badgeClass: "bg-[#FEE4E2] border-[#B42318] text-[#B42318]",
    title: "Direct S3 Access Blocked by OAC",
    desc: "When a visitor or scanner attempts to access the S3 bucket endpoint directly instead of going through CloudFront, S3 Block Public Access and the OAC bucket policy reject the request with 403 Forbidden.",
  },
  429: {
    badge: "429",
    badgeClass: "bg-pastel-peach border-olive text-olive",
    title: "Too Many Requests — API Gateway Throttled",
    desc: "If automated scripts or rapid clicks exceed the steady rate of 1 request/second and burst of 5, API Gateway sheds excess load at the edge with 429 Too Many Requests before Lambda is even invoked.",
  },
  504: {
    badge: "504",
    badgeClass: "bg-pastel-lavender border-olive text-olive",
    title: "Gateway timeout",
    desc: "A gateway returns 504 when its upstream service takes too long. Separately, the contact form stops waiting after 15 seconds. That browser timeout does not confirm whether a message was stored.",
  },
};

function selectErrorScenario(code) {
  const data = errorScenarios[code];
  if (!data) return;

  document.querySelectorAll(".err-btn").forEach((btn) => {
    btn.classList.remove("border-olive", "bg-pastel-mintBadge");
    btn.classList.add("border-olive-border", "bg-white");
  });

  const activeBtn = document.getElementById("errBtn" + code);
  activeBtn.classList.remove("border-olive-border", "bg-white");
  activeBtn.classList.add("border-olive", "bg-pastel-mintBadge");

  const badgeEl = document.getElementById("errCodeBadge");
  badgeEl.textContent = data.badge;
  badgeEl.className = `w-20 h-20 rounded-2xl border-2 flex items-center justify-center text-2xl font-bold shrink-0 ${data.badgeClass}`;

  document.getElementById("errTitle").textContent = data.title;
  document.getElementById("errDesc").textContent = data.desc;
}

// A link can point to a section inside a hidden page.
const pages = [...document.querySelectorAll("main")];
function route() {
  const dest = document.getElementById(location.hash.slice(1)) || document.getElementById("home");
  const page = dest.closest("main") || pages[0];
  pages.forEach((p) => (p.hidden = p !== page));
  document.title =
    page.querySelector("h1").textContent.trim() +
    " | " +
    (page === pages[0] ? "Shopify Engineer | AWS Cloud & DevOps" : "Jayveersinh Vihol");
  // Give the destination focus without adding it to the tab order.
  if (location.hash) {
    dest.tabIndex = -1;
    dest.focus({ preventScroll: true });
    dest.scrollIntoView();
  }
}

window.addEventListener("hashchange", route);
route();

const skillFilters = document.getElementById("skill-filters");
if (skillFilters) {
  const filters = skillFilters.querySelectorAll("button");
  const grid = document.querySelector(".skill-grid");
  const cards = grid.querySelectorAll(".skill-card");
  skillFilters.hidden = false;

  filters.forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter;
      filters.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));

      let count = 0;
      cards.forEach((card) => {
        card.querySelectorAll("[data-experience]").forEach((group) => {
          group.hidden = filter !== "all" && group.dataset.experience !== filter;
        });
        card.hidden = !card.querySelector("div[data-experience]:not([hidden])");
        if (!card.hidden) count++;
      });
      grid.dataset.count = count;
      document.getElementById("skill-status").textContent =
        count === 1 ? "Showing 1 skill category." : `Showing ${count} skill categories.`;
    });
  });
}

// The demo uses a $100 order, so each percentage point takes off $1.
const slider = document.querySelector("#discount");
slider.oninput = () => {
  const n = Number(slider.value);
  document.getElementById("result").value =
    n +
    "% off · $" +
    (100 - n) +
    " after discount · " +
    (n > 50 ? "High priority" : n > 30 ? "Medium priority" : "No flag");
};
slider.oninput();

if (matchMedia("(prefers-reduced-motion: reduce)").matches)
  document.querySelector("#deliverySvg").pauseAnimations();

const backdrop = document.getElementById("backdrop");
const motion = document.getElementById("motion");
if (backdrop && motion) {
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      backdrop.classList.toggle("expanded", entry.intersectionRatio >= 0.75);
    }, { threshold: 0.75, rootMargin: "0px 0px 400px" });
    observer.observe(document.querySelector(".intro"));
  }

  function setMotion(running) {
    backdrop.classList.toggle("running", running);
    const label = running ? "Pause background animation" : "Play background animation";
    motion.setAttribute("aria-label", label);
    motion.title = label;
  }

  setMotion(true);
  motion.hidden = false;
  motion.addEventListener("click", () => setMotion(!backdrop.classList.contains("running")));
}

// Contact form
const contactForm = document.getElementById("contact-form");
const formStatus = document.getElementById("form-status");
const submitBtn = document.getElementById("submit-btn");

const API_ENDPOINT = "https://uqlhji7m76.execute-api.ca-central-1.amazonaws.com/contact";

if (contactForm) {
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (submitBtn.disabled) {
      return;
    }

    const websiteField = document.getElementById("website");

    if (websiteField && websiteField.value.trim() !== "") {
      return;
    }

    const name = document.getElementById("name")?.value.trim() || "";

    const email = document.getElementById("email")?.value.trim() || "";

    const message = document.getElementById("message")?.value.trim() || "";

    if (name.length < 2 || name.length > 80) {
      formStatus.textContent = "Name must be between 2 and 80 characters.";
      return;
    }

    if (!email || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      formStatus.textContent = "Please enter a valid email address (maximum 120 characters).";
      return;
    }

    if (message.length < 10 || message.length > 2000) {
      formStatus.textContent = "Message must be between 10 and 2000 characters.";
      return;
    }

    if (!API_ENDPOINT) {
      formStatus.textContent = "Contact form is temporarily unavailable.";
      return;
    }

    const widget = contactForm.querySelector(".cf-turnstile");

    const tokenField = contactForm.querySelector('[name="cf-turnstile-response"]');

    const turnstileToken = tokenField?.value.trim() || "";

    if (!widget || !window.turnstile || !tokenField) {
      formStatus.textContent =
        "Verification is loading. If it stays unavailable, refresh the page or use the email link.";
      return;
    }

    if (!turnstileToken) {
      formStatus.textContent = "Please complete the verification before sending.";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";
    formStatus.textContent = "Sending your message...";

    // The server may still save the message after the browser times out.
    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 15000);

    try {
      const response = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          message,
          turnstileToken,
        }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        formStatus.textContent = "Too many requests. Please wait a moment and try again.";
        return;
      }

      if (response.status === 403) {
        formStatus.textContent = "Verification failed. Please verify again and resend.";
        return;
      }

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const result = await response.json();

      if (result?.ok !== true) {
        throw new Error("Submission failed");
      }

      // Keep any edits the visitor made while the message was sending.
      const changed =
        document.getElementById("name").value.trim() !== name ||
        document.getElementById("email").value.trim() !== email ||
        document.getElementById("message").value.trim() !== message;

      if (changed) {
        formStatus.textContent = "Original message sent. Your edits are still here and haven't been sent.";
        return;
      }

      contactForm.reset();

      formStatus.textContent = "Message sent successfully.";
    } catch (error) {
      if (error.name === "AbortError") {
        formStatus.textContent = "Request timed out. We couldn't confirm delivery.";
      } else {
        formStatus.textContent = "Something went wrong. Please try again.";
      }
    } finally {
      clearTimeout(timeoutId);

      submitBtn.disabled = false;
      submitBtn.textContent = "Send Message";

      if (tokenField.value === turnstileToken) {
        tokenField.value = "";
      }

      // Each submission needs a fresh Turnstile token.
      try {
        window.turnstile.reset(widget);
      } catch {
        formStatus.textContent += " Refresh the page before sending another message.";
      }
    }
  });
}

if (location.protocol === "https:") {
  submitBtn.disabled = false;
  const cf = document.createElement("script");
  cf.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
  cf.onerror = () => (formStatus.textContent = "Verification unavailable. Please email me directly.");
  document.head.append(cf);
} else {
  formStatus.textContent = "Please use the email link to get in touch.";
}

document.getElementById("btnNormalVisit").addEventListener("click", () => setDeliveryMode("normal"));
document.getElementById("btnDirectS3").addEventListener("click", () => setDeliveryMode("blocked"));
document.getElementById("simulateBtn").addEventListener("click", () => simulateContactFlow());
document.getElementById("errBtn200").addEventListener("click", () => selectErrorScenario("200"));
document.getElementById("errBtn403").addEventListener("click", () => selectErrorScenario("403"));
document.getElementById("errBtn429").addEventListener("click", () => selectErrorScenario("429"));
document.getElementById("errBtn504").addEventListener("click", () => selectErrorScenario("504"));
