(() => {
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#mobile-menu');

  if (!header || !toggle || !menu) return;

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
    if (window.innerWidth > 760) closeMenu();
  });

  const contactForm = document.querySelector('.contact-form');
  if (!contactForm) return;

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
})();
