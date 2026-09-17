(() => {
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#mobile-menu');

  if (header && toggle && menu) {

  const closeMenu = () => {
    toggle.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
    header.classList.remove('menu-open');
  };

  const openMenu = () => {
    toggle.setAttribute('aria-expanded', 'true');
    menu.hidden = false;
    header.classList.add('menu-open');
  };

  toggle.addEventListener('click', () => {
    toggle.getAttribute('aria-expanded') === 'true' ? closeMenu() : openMenu();
  });

  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) closeMenu();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeMenu();
      toggle.focus();
    }
  });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 980) closeMenu();
    });
  }

  const contactForm = document.querySelector('.contact-form');
  if (contactForm) {

  const submitButton = contactForm.querySelector('button[type="submit"]');
  const status = contactForm.querySelector('#contact-status');
  const turnstileSlot = contactForm.querySelector('[data-turnstile-slot]');
  const startedAt = contactForm.elements.startedAt;
  let turnstileWidgetId = null;
  let contactReady = false;

  const setStatus = (state, message, focus = false) => {
    status.dataset.state = state;
    status.textContent = message;
    status.hidden = false;
    if (focus) status.focus();
  };

  const clearStatus = () => {
    status.hidden = true;
    status.textContent = '';
    delete status.dataset.state;
  };

  const loadTurnstile = (siteKey) => new Promise((resolve, reject) => {
    const loadTimeout = window.setTimeout(() => {
      reject(new Error('Turnstile loading timed out.'));
    }, 12000);

    const renderWidget = () => {
      window.clearTimeout(loadTimeout);
      try {
        turnstileSlot.textContent = '';
        turnstileWidgetId = window.turnstile.render(turnstileSlot, {
          sitekey: siteKey,
          theme: 'dark',
          size: 'flexible',
          callback: () => {
            contactReady = true;
            submitButton.disabled = false;
            clearStatus();
          },
          'expired-callback': () => {
            contactReady = false;
            submitButton.disabled = true;
            setStatus('error', 'Message verification expired. Please complete it again.');
          },
          'error-callback': () => {
            contactReady = false;
            submitButton.disabled = true;
            setStatus('error', 'Secure message verification could not load. Please refresh the page or email info@colivingblueprint.com.');
          },
        });
        resolve();
      } catch (error) {
        reject(error);
      }
    };

    if (window.turnstile) {
      renderWidget();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.addEventListener('load', renderWidget, { once: true });
    script.addEventListener('error', () => {
      window.clearTimeout(loadTimeout);
      reject(new Error('Turnstile script could not be loaded.'));
    }, { once: true });
    document.head.append(script);
  });

  const initializeContact = async () => {
    startedAt.value = String(Date.now());
    try {
      const response = await fetch('/api/contact', { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Contact service is not configured.');
      const config = await response.json();
      if (!config.turnstileSiteKey) throw new Error('Message verification is not configured.');
      await loadTurnstile(config.turnstileSiteKey);
    } catch (error) {
      turnstileSlot.textContent = '';
      setStatus('error', 'The secure contact form is not available in this preview. You can email info@colivingblueprint.com directly.');
    }
  };

  contactForm.addEventListener('input', (event) => {
    if (event.target.matches('input, textarea')) event.target.removeAttribute('aria-invalid');
  });

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatus();

    if (!contactForm.checkValidity()) {
      const invalid = contactForm.querySelector(':invalid');
      if (invalid) {
        invalid.setAttribute('aria-invalid', 'true');
        invalid.focus();
      }
      setStatus('error', 'Please complete each required field with a valid email address.');
      return;
    }

    if (!contactReady) {
      setStatus('error', 'Please complete the secure message verification.');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Sending…';

    try {
      const formData = new FormData(contactForm);
      const payload = Object.fromEntries(formData.entries());
      const response = await fetch(contactForm.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) throw new Error(result.message || 'Message delivery failed.');

      contactForm.reset();
      startedAt.value = String(Date.now());
      contactReady = false;
      if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId);
      setStatus('success', 'Thank you. Your message has been sent to Coliving Blueprint.', true);
    } catch (error) {
      setStatus('error', 'Your message could not be sent. Please try again or email info@colivingblueprint.com.', true);
      contactReady = true;
    } finally {
      submitButton.textContent = 'Send Message';
      submitButton.disabled = !contactReady;
    }
  });

    initializeContact();
  }

  document.querySelectorAll('.field-note-signup').forEach((signupForm) => {
    const submitButton = signupForm.querySelector('button[type="submit"]');
    const status = signupForm.querySelector('.form-status');
    const turnstileSlot = signupForm.querySelector('[data-turnstile-slot]');
    const startedAt = signupForm.elements.startedAt;
    let widgetId = null;
    let ready = false;

    const setStatus = (state, message, focus = false) => {
      status.dataset.state = state;
      status.textContent = message;
      status.hidden = false;
      if (focus) status.focus();
    };
    const clearStatus = () => {
      status.hidden = true;
      status.textContent = '';
      delete status.dataset.state;
    };
    const renderTurnstile = (siteKey) => new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Turnstile timed out.')), 12000);
      const render = () => {
        window.clearTimeout(timeout);
        try {
          turnstileSlot.textContent = '';
          widgetId = window.turnstile.render(turnstileSlot, {
            sitekey: siteKey,
            theme: 'dark',
            size: 'flexible',
            callback: () => { ready = true; submitButton.disabled = false; if (status.dataset.state !== 'success') clearStatus(); },
            'expired-callback': () => { ready = false; submitButton.disabled = true; setStatus('error', 'Verification expired. Please complete it again.'); },
            'error-callback': () => { ready = false; submitButton.disabled = true; setStatus('error', 'Secure verification could not load. Please refresh and try again.'); },
          });
          resolve();
        } catch (error) { reject(error); }
      };
      if (window.turnstile) return render();
      const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
      if (existing) {
        existing.addEventListener('load', render, { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', render, { once: true });
      script.addEventListener('error', reject, { once: true });
      document.head.append(script);
    });

    startedAt.value = String(Date.now());
    fetch('/api/field-notes-subscribe', { headers: { Accept: 'application/json' } })
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((config) => { if (!config.turnstileSiteKey) throw new Error(); return renderTurnstile(config.turnstileSiteKey); })
      .catch(() => {
        turnstileSlot.textContent = '';
        setStatus('error', 'Operator Insights signup is unavailable in this preview. Please try again later.');
      });

    signupForm.addEventListener('input', (event) => {
      if (event.target.matches('input')) event.target.removeAttribute('aria-invalid');
    });
    signupForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearStatus();
      if (!signupForm.checkValidity()) {
        const invalid = signupForm.querySelector(':invalid');
        if (invalid) { invalid.setAttribute('aria-invalid', 'true'); invalid.focus(); }
        setStatus('error', 'Enter a valid email address and confirm your subscription.');
        return;
      }
      if (!ready) { setStatus('error', 'Please complete the secure verification.'); return; }
      submitButton.disabled = true;
      submitButton.textContent = 'Joining…';
      try {
        const payload = Object.fromEntries(new FormData(signupForm).entries());
        const response = await fetch(signupForm.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) throw new Error();
        signupForm.reset();
        startedAt.value = String(Date.now());
        ready = false;
        if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId);
        setStatus('success', 'You’re subscribed. The next Operator Insight will arrive by email.', true);
      } catch (error) {
        ready = true;
        setStatus('error', 'Your subscription could not be saved. Please try again.', true);
      } finally {
        submitButton.textContent = 'Get the Next Operator Insight';
        submitButton.disabled = !ready;
      }
    });
  });
})();
