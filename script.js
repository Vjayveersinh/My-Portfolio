const navToggle = document.querySelector(".nav-toggle");
const navMenu = document.querySelector(".nav-menu");
const navLinks = document.querySelectorAll(".nav-menu a");
const yearEl = document.getElementById("year");
const reveals = document.querySelectorAll(".reveal");
const counters = document.querySelectorAll("[data-target]");
const contactForm = document.getElementById("contact-form");
const formStatus = document.getElementById("form-status");
const submitBtn = document.getElementById("submit-btn");

// Automatically update footer year
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// Mobile navigation
if (navToggle && navMenu) {
  navToggle.addEventListener("click", () => {
    const isOpen = navMenu.classList.toggle("open");

    navToggle.setAttribute("aria-expanded", String(isOpen));
    document.body.classList.toggle("menu-open", isOpen);
  });

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      navMenu.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
      document.body.classList.remove("menu-open");
    });
  });
}

// Reveal animations
if (reveals.length) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.14 }
  );

  reveals.forEach((el) => revealObserver.observe(el));
}

// Animated counters
if (counters.length) {
  const counterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        const el = entry.target;
        const target = parseInt(el.dataset.target, 10);
        const duration = 1300;
        const start = performance.now();

        function animate(now) {
          const progress = Math.min((now - start) / duration, 1);
          const value = Math.floor(progress * target);

          el.textContent = value;

          if (progress < 1) {
            requestAnimationFrame(animate);
          } else {
            el.textContent = target;
          }
        }

        requestAnimationFrame(animate);
        counterObserver.unobserve(el);
      });
    },
    { threshold: 0.55 }
  );

  counters.forEach((counter) => counterObserver.observe(counter));
}

// AWS API Gateway endpoint
const API_ENDPOINT =
  "https://uqlhji7m76.execute-api.ca-central-1.amazonaws.com/contact";

// Contact form submission
if (contactForm) {
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    // Prevent duplicate submissions
    if (submitBtn.disabled) {
      return;
    }

    // Honeypot spam protection
    const websiteField = document.getElementById("website");

    if (websiteField && websiteField.value.trim() !== "") {
      return;
    }

    // Retrieve form values
    const name =
      document.getElementById("name")?.value.trim() || "";

    const email =
      document.getElementById("email")?.value.trim() || "";

    const message =
      document.getElementById("message")?.value.trim() || "";

    // Validate name
    if (name.length < 2 || name.length > 80) {
      formStatus.textContent =
        "Name must be between 2 and 80 characters.";
      return;
    }

    // Validate email
    if (
      !email ||
      email.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      formStatus.textContent =
        "Please enter a valid email address (maximum 120 characters).";
      return;
    }

    // Validate message
    if (message.length < 10 || message.length > 2000) {
      formStatus.textContent =
        "Message must be between 10 and 2000 characters.";
      return;
    }

    // Check API endpoint availability
    if (!API_ENDPOINT) {
      formStatus.textContent =
        "Contact form is temporarily unavailable.";
      return;
    }

    // Cloudflare Turnstile verification
    const widget = contactForm.querySelector(".cf-turnstile");

    const tokenField = contactForm.querySelector(
      '[name="cf-turnstile-response"]'
    );

    const turnstileToken = tokenField?.value.trim() || "";

    // Check whether Turnstile has loaded
    if (!widget || !window.turnstile || !tokenField) {
      formStatus.textContent =
        "Verification is loading. If it stays unavailable, refresh the page or use the email link.";
      return;
    }

    // Require a verification token
    if (!turnstileToken) {
      formStatus.textContent =
        "Please complete the verification before sending.";
      return;
    }

    // Disable submission button
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";
    formStatus.textContent = "Sending your message...";

    // API request timeout protection
    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 15000);

    try {
      // Send contact form data and Turnstile token
      const response = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name,
          email,
          message,
          turnstileToken
        }),
        signal: controller.signal
      });

      // Handle API Gateway rate limiting
      if (response.status === 429) {
        formStatus.textContent =
          "Too many requests. Please wait a moment and try again.";
        return;
      }

      // Handle verification failure
      if (response.status === 403) {
        formStatus.textContent =
          "Verification failed. Please verify again and resend.";
        return;
      }

      // Handle unsuccessful HTTP responses
      if (!response.ok) {
        throw new Error("Request failed");
      }

      // Validate Lambda response
      const result = await response.json();

      if (result?.ok !== true) {
        throw new Error("Submission failed");
      }

      // Preserve edits made while sending
      const changed =
        document.getElementById("name").value.trim() !== name ||
        document.getElementById("email").value.trim() !== email ||
        document.getElementById("message").value.trim() !== message;

      if (changed) {
        formStatus.textContent =
          "Original message sent. Your edits are still here and haven't been sent.";
        return;
      }

      // Successful submission
      contactForm.reset();

      formStatus.textContent =
        "Message sent successfully.";

    } catch (error) {
      // Handle timeout and network errors
      if (error.name === "AbortError") {
        formStatus.textContent =
          "Request timed out. We couldn't confirm delivery.";
      } else {
        formStatus.textContent =
          "Something went wrong. Please try again.";
      }

    } finally {
      // Clear timeout
      clearTimeout(timeoutId);

      // Restore submission button
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Message";

      // Clear the previous verification token
      if (tokenField.value === turnstileToken) {
        tokenField.value = "";
      }

      // Reset Turnstile for the next submission
      try {
        window.turnstile.reset(widget);
      } catch {
        formStatus.textContent +=
          " Refresh the page before sending another message.";
      }
    }
  });
}