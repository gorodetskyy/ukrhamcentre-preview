/* ==========================================================================
   Ukrainian HAM (Cambridge, UK) - Core Interactive Module
   EN / UK Switcher Persistence, Accessibility (A-/A+, High Contrast),
   Mobile Navigation, UTM Attribution, and Accessible Form Handling
   ========================================================================== */

(function () {
  'use strict';

  var SCALE_STEPS = [0.9, 1, 1.125, 1.25];
  var STORAGE_SCALE = 'ham_font_scale_idx';
  var STORAGE_CONTRAST = 'ham_high_contrast';
  var STORAGE_LANG = 'ham_lang';
  var STORAGE_UTM = 'ham_utm_attribution';

  function getScaleIndex() {
    var saved = parseInt(localStorage.getItem(STORAGE_SCALE) || '1', 10);
    if (isNaN(saved) || saved < 0 || saved >= SCALE_STEPS.length) return 1;
    return saved;
  }

  function applyScale(idx) {
    var clamped = Math.max(0, Math.min(SCALE_STEPS.length - 1, idx));
    document.documentElement.style.setProperty('--font-scale', String(SCALE_STEPS[clamped]));
    try {
      localStorage.setItem(STORAGE_SCALE, String(clamped));
    } catch (e) {}
    var dec = document.querySelector('[data-a11y="font-dec"]');
    var inc = document.querySelector('[data-a11y="font-inc"]');
    if (dec) dec.disabled = clamped === 0;
    if (inc) inc.disabled = clamped === SCALE_STEPS.length - 1;
  }

  function applyContrast(enabled) {
    if (enabled) {
      document.documentElement.setAttribute('data-contrast', 'high');
    } else {
      document.documentElement.removeAttribute('data-contrast');
    }
    try {
      localStorage.setItem(STORAGE_CONTRAST, enabled ? '1' : '0');
    } catch (e) {}
    var btn = document.querySelector('[data-a11y="contrast"]');
    if (btn) btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }

  function initAccessibility() {
    applyScale(getScaleIndex());
    var savedContrast = false;
    try {
      savedContrast = localStorage.getItem(STORAGE_CONTRAST) === '1';
    } catch (e) {}
    applyContrast(savedContrast);

    var dec = document.querySelector('[data-a11y="font-dec"]');
    var inc = document.querySelector('[data-a11y="font-inc"]');
    var contrast = document.querySelector('[data-a11y="contrast"]');

    if (dec) {
      dec.addEventListener('click', function () {
        applyScale(getScaleIndex() - 1);
      });
    }
    if (inc) {
      inc.addEventListener('click', function () {
        applyScale(getScaleIndex() + 1);
      });
    }
    if (contrast) {
      contrast.addEventListener('click', function () {
        var active = document.documentElement.getAttribute('data-contrast') === 'high';
        applyContrast(!active);
      });
    }
  }

  function initLanguageSwitcher() {
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var switchers = document.querySelectorAll('[data-lang-switch]');
    switchers.forEach(function (link) {
      link.addEventListener('click', function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
        var targetLang = link.getAttribute('data-lang-switch');
        try {
          if (targetLang) localStorage.setItem(STORAGE_LANG, targetLang);
        } catch (e) {}

        var baseHref = link.getAttribute('href').split('#')[0];
        var nextUrl = window.location.hash ? baseHref + window.location.hash : baseHref;

        if (reduceMotion) {
          if (window.location.hash) {
            ev.preventDefault();
            window.location.href = nextUrl;
          }
          return;
        }

        ev.preventDefault();
        if (targetLang) {
          link.setAttribute('data-active-lang', targetLang);
        }
        document.documentElement.classList.add('is-switching-lang');
        window.setTimeout(function () {
          window.location.href = nextUrl;
        }, 190);
      });
    });
  }

  function initMobileMenu() {
    var toggle = document.querySelector('[data-menu-toggle]');
    var drawer = document.getElementById('mobile-drawer');
    if (!toggle || !drawer) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      if ('inert' in drawer) {
        drawer.inert = !open;
      }
    }

    setOpen(false);

    toggle.addEventListener('click', function () {
      var isOpen = drawer.classList.contains('is-open');
      setOpen(!isOpen);
    });

    document.addEventListener('click', function (ev) {
      if (!drawer.classList.contains('is-open')) return;
      if (!drawer.contains(ev.target) && !toggle.contains(ev.target)) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && drawer.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  function captureUtmAttribution() {
    try {
      var params = new URLSearchParams(window.location.search);
      var keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
      var current = {};
      var found = false;
      keys.forEach(function (k) {
        var v = params.get(k);
        if (v) {
          current[k] = v;
          found = true;
        }
      });

      var existingRaw = sessionStorage.getItem(STORAGE_UTM);
      if (found || !existingRaw) {
        var record = {
          landing_page: window.location.pathname,
          referrer: document.referrer || '',
          params: current
        };
        sessionStorage.setItem(STORAGE_UTM, JSON.stringify(record));
      }

      var payload = sessionStorage.getItem(STORAGE_UTM) || '{}';
      document.querySelectorAll('input[name="utm_attribution"]').forEach(function (input) {
        input.value = payload;
      });
    } catch (e) {}
  }

  function initForms() {
    var forms = document.querySelectorAll('[data-ham-form]');
    forms.forEach(function (form) {
      var feedback = form.querySelector('[data-form-feedback]');
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var lang = document.documentElement.lang.indexOf('uk') === 0 ? 'uk' : 'en';
        var hp = form.querySelector('input[name="website_url"]');
        if (hp && hp.value.trim() !== '') {
          return;
        }

        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }

        var formData = new FormData(form);
        var endpoint = (form.getAttribute('data-form-endpoint') || '').trim();
        var subjectPrefix = form.getAttribute('data-subject-prefix') || 'Ukrainian HAM Inquiry';
        var routeType = formData.get('route_type') || 'General';
        var name = String(formData.get('full_name') || '').trim();
        var email = String(formData.get('email') || '').trim();
        var message = String(formData.get('message') || '').trim();

        if (endpoint !== '') {
          fetch(endpoint, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: formData
          })
            .then(function (res) {
              if (!res.ok) throw new Error('Request failed');
              showFeedback(
                feedback,
                'success',
                lang === 'uk'
                  ? 'Дякуємо! Ваше звернення надіслано команді Ukrainian HAM.'
                  : 'Thank you. Your message has been sent to the Ukrainian HAM team.'
              );
              form.reset();
            })
            .catch(function () {
              openMailtoFallback(subjectPrefix, routeType, name, email, message, feedback, lang);
            });
        } else {
          openMailtoFallback(subjectPrefix, routeType, name, email, message, feedback, lang);
        }
      });
    });
  }

  function showFeedback(el, type, text) {
    if (!el) return;
    el.hidden = false;
    el.className = 'form-feedback form-feedback--' + type;
    el.textContent = text;
    el.focus();
  }

  function openMailtoFallback(subjectPrefix, routeType, name, email, message, feedback, lang) {
    var subject = encodeURIComponent(subjectPrefix + ' [' + routeType + '] - ' + name);
    var bodyLines = [
      'Topic: ' + routeType,
      'Name: ' + name,
      'Reply email: ' + email,
      '',
      message
    ];
    var mailtoUrl = 'mailto:ukrhamcentre@gmail.com?subject=' + subject + '&body=' + encodeURIComponent(bodyLines.join('\n'));
    window.location.href = mailtoUrl;

    showFeedback(
      feedback,
      'success',
      lang === 'uk'
        ? 'Ваш поштовий клієнт відкрито із заповненим листом на ukrhamcentre@gmail.com. Якщо програма не відкрилася автоматично, напишіть нам напряму на ukrhamcentre@gmail.com.'
        : 'Your email app has been opened with a pre-filled message to ukrhamcentre@gmail.com. If it did not open automatically, please email ukrhamcentre@gmail.com directly.'
    );
  }

  document.addEventListener('DOMContentLoaded', function () {
    initAccessibility();
    initLanguageSwitcher();
    initMobileMenu();
    captureUtmAttribution();
    initForms();
  });
})();
