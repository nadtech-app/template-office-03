(function() {
  'use strict';

  /* --------------------------------------------------------------------------
     1. SWIPER ACCESSIBILITY DEFAULTS
     -------------------------------------------------------------------------- */
  if (window.Swiper && typeof window.Swiper.extendDefaults === 'function') {
    var swiperStrings = (window.themeConfig && window.themeConfig.strings) || {};
    window.Swiper.extendDefaults({
      a11y: {
        prevSlideMessage: swiperStrings.swiper_prev_slide || '',
        nextSlideMessage: swiperStrings.swiper_next_slide || '',
        firstSlideMessage: swiperStrings.swiper_first_slide || '',
        lastSlideMessage: swiperStrings.swiper_last_slide || '',
        paginationBulletMessage: swiperStrings.swiper_pagination_bullet || ''
      }
    });
  }

  /* --------------------------------------------------------------------------
     2. THEME UTILITIES (window.ThemeUtils)
     -------------------------------------------------------------------------- */
  const ThemeUtils = {
    cartMutationQueue: Promise.resolve(),

    enqueueCartMutation: function(operation) {
      var next = ThemeUtils.cartMutationQueue.then(operation, operation);
      ThemeUtils.cartMutationQueue = next.catch(function() {});
      return next;
    },

    qs: function(root, selector) {
      return root ? root.querySelector(selector) : null;
    },

    qsa: function(root, selector) {
      return root ? Array.from(root.querySelectorAll(selector)) : [];
    },

    toggleClass: function(el, className, state) {
      if (el) el.classList.toggle(className, state);
    },

    setText: function(el, text) {
      if (el) el.textContent = text;
    },

    setHTML: function(el, html) {
      if (el) el.innerHTML = html;
    },

    request: async function(input, options) {
      var url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      var method = options && options.method ? options.method : (input && input.method ? input.method : 'GET');
      var body = options && options.body ? options.body : (input && input.body ? input.body : undefined);
      var parser = options && options.parser ? options.parser : (input && input.parser ? input.parser : 'json');

      var config = {
        method: method || 'GET',
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }
      };

      if (typeof body !== 'undefined') {
        if (typeof body === 'string') {
          config.headers['Content-Type'] = 'application/json';
          config.body = body;
        } else if (body instanceof FormData) {
          delete config.headers['Content-Type'];
          config.body = body;
        } else {
          config.headers['Content-Type'] = 'application/x-www-form-urlencoded';
          config.body = new URLSearchParams(body).toString();
        }
      }

      const res = await fetch(url, config);
      if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
      if (parser === 'text') return res.text();
      return res.json();
    },

    remToPx: function(rem) {
      return rem * parseFloat(getComputedStyle(document.documentElement).fontSize);
    },

    getParameter: function(url, name) {
      name = name.replace(/[\[]/, '\\[').replace(/[\]]/, '\\]');
      var regex = new RegExp('[\\?&]' + name + '=([^&#]*)');
      var results = regex.exec(url);
      return results === null ? '' : decodeURIComponent(results[1].replace(/\+/g, ' '));
    },

    debounce: function(fn, wait) {
      var t;
      return function() {
        var args = arguments;
        var self = this;
        clearTimeout(t);
        t = setTimeout(function() {
          fn.apply(self, args);
        }, wait);
      };
    },

    formatMoney: function(cents, format) {
      if (typeof cents === 'string') cents = cents.replace(/[^0-9]/g, '');
      cents = parseInt(cents, 10);
      if (isNaN(cents)) return '0₫';

      var shopFormat = format || (window.themeConfig && window.themeConfig.formatMoney) || '{{amount}}₫';
      var amount = Math.round(cents / 100).toString().replace(/(\d)(?=(\d\d\d)+(?!\d))/g, '$1,');

      var token = /\{\{\s*\w+\s*\}\}/;
      if (token.test(shopFormat)) return shopFormat.replace(token, amount);
      return amount + '₫';
    },

    t: function(key) {
      var strings = window.themeConfig && window.themeConfig.strings;
      return (strings && strings[key] != null) ? strings[key] : '';
    },

    getScrollbarWidth: function() {
      return window.innerWidth - document.documentElement.clientWidth;
    },

    lockScroll: function() {
      ThemeUtils._scrollLockCount = (ThemeUtils._scrollLockCount || 0) + 1;
      if (ThemeUtils._scrollLockCount > 1) return;

      var scrollbarWidth = ThemeUtils.getScrollbarWidth();
      var docEl = document.documentElement;
      docEl.dataset.prevOverflow = docEl.style.overflow || '';
      docEl.style.overflow = 'hidden';

      document.body.dataset.prevOverflow = document.body.style.overflow || '';
      document.body.dataset.prevPaddingRight = document.body.style.paddingRight || '';
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = scrollbarWidth + 'px';
      }
      document.body.style.overflow = 'hidden';
      document.body.classList.add('scroll-locked');
    },

    unlockScroll: function() {
      if (!ThemeUtils._scrollLockCount || ThemeUtils._scrollLockCount <= 0) return;
      ThemeUtils._scrollLockCount -= 1;
      if (ThemeUtils._scrollLockCount > 0) return;

      var docEl = document.documentElement;
      docEl.style.overflow = docEl.dataset.prevOverflow || '';
      delete docEl.dataset.prevOverflow;

      document.body.style.overflow = document.body.dataset.prevOverflow || '';
      delete document.body.dataset.prevOverflow;
      document.body.style.paddingRight = document.body.dataset.prevPaddingRight || '';
      delete document.body.dataset.prevPaddingRight;
      document.body.classList.remove('scroll-locked');
    },

    trapFocus: function(container, triggerEl, filterFn) {
      if (!container) return;
      var focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      var getFocusables = function() {
        return Array.from(container.querySelectorAll(focusableSelector)).filter(function(el) {
          return el.offsetParent !== null && el.getAttribute('tabindex') !== '-1' && (!filterFn || filterFn(el));
        });
      };
      if (container._focusTrapHandler) container.removeEventListener('keydown', container._focusTrapHandler);
      var handler = function(e) {
        if (e.key !== 'Tab') return;
        var focusables = getFocusables();
        if (focusables.length === 0) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      };
      container.addEventListener('keydown', handler);
      container._focusTrapHandler = handler;
      container._focusTrapTrigger = triggerEl || container._focusTrapTrigger || document.activeElement;
      var firstFocusable = getFocusables()[0];
      if (firstFocusable) firstFocusable.focus();
    },

    releaseFocus: function(container) {
      if (!container) return;
      if (container._focusTrapHandler) {
        container.removeEventListener('keydown', container._focusTrapHandler);
        delete container._focusTrapHandler;
      }
      if (container._focusTrapTrigger) {
        if (typeof container._focusTrapTrigger.focus === 'function') container._focusTrapTrigger.focus();
        delete container._focusTrapTrigger;
      }
    },

    focusWhenVisible: function(el, container, isActive) {
      var frames = 0;
      var attempt = function() {
        if (!el || typeof isActive !== 'function' || !isActive() || container.contains(document.activeElement)) return;
        if (getComputedStyle(el).visibility === 'visible') {
          el.focus();
          return;
        }
        if (++frames < 120) requestAnimationFrame(attempt);
      };
      requestAnimationFrame(attempt);
    },

    storage: {
      get: function(key, defaultVal) {
        try {
          var val = localStorage.getItem(key);
          return val ? JSON.parse(val) : defaultVal;
        } catch (e) {
          return defaultVal;
        }
      },
      set: function(key, val) {
        try {
          localStorage.setItem(key, JSON.stringify(val));
        } catch (e) {}
      },
      remove: function(key) {
        try {
          localStorage.removeItem(key);
        } catch (e) {}
      }
    },

    addToCart: async function(items) {
      return ThemeUtils.enqueueCartMutation(async function() {
        var isList = Array.isArray(items);
        var list = isList ? items : [items];
        var url = (window.themeConfig && window.themeConfig.routes && window.themeConfig.routes.add_cart_url) || '/cart/add.js';
        var added = [];

        try {
          for (var i = 0; i < list.length; i++) {
            added.push(await ThemeUtils.request({
              url: url,
              method: 'POST',
              body: JSON.stringify(list[i])
            }));
          }
        } finally {
          if (added.length) {
            document.dispatchEvent(new CustomEvent('cart:item_added', { detail: { item: isList ? { items: added } : added[0] } }));

            if (typeof window.openCartModal === 'function') {
              window.openCartModal();
            }
          }
        }

        return isList ? { items: added } : added[0];
      });
    },

    getCart: async function() {
      return ThemeUtils.request({
        url: (window.themeConfig && window.themeConfig.routes && window.themeConfig.routes.get_cart_url) || '/cart.js',
        method: 'GET'
      });
    }
  };

  window.ThemeUtils = ThemeUtils;
  window.formatMoney = ThemeUtils.formatMoney;

  /* --------------------------------------------------------------------------
     3. TOAST NOTIFICATIONS (window.showToast)
     -------------------------------------------------------------------------- */
  function showToast(message, type, duration) {
    if (!message) return;
    type = type || 'success';
    duration = duration || 3500;

    var container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      container.setAttribute('role', 'status');
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    var toast = document.createElement('div');
    toast.className = 'toast-message toast-message--' + type;
    toast.textContent = message;

    container.appendChild(toast);

    requestAnimationFrame(function() {
      toast.classList.add('is-visible');
    });

    setTimeout(function() {
      toast.classList.remove('is-visible');
      setTimeout(function() {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, duration);
  }

  window.showToast = showToast;

  /* --------------------------------------------------------------------------
     4. CUSTOM ELEMENT: <mega-menu>
     -------------------------------------------------------------------------- */
  class MegaMenu extends HTMLElement {
    connectedCallback() {
      this.triggers = Array.from(this.querySelectorAll('.rb-megamenu__trigger[aria-controls]'));
      this.dropdowns = Array.from(this.querySelectorAll('.rb-megamenu__dropdown'));
      this.overlay = this.querySelector('.rb-megamenu__overlay');

      this.initEvents();
    }

    initEvents() {
      var self = this;

      this.triggers.forEach(function(trigger) {
        var controlsId = trigger.getAttribute('aria-controls');
        var dropdown = self.querySelector('#' + controlsId);
        var item = trigger.closest('.rb-megamenu__item');

        if (!dropdown || !item) return;

        var openMenu = function() {
          self.closeAll();
          trigger.setAttribute('aria-expanded', 'true');
          dropdown.classList.add('is-open');
          dropdown.setAttribute('aria-hidden', 'false');
          if (self.overlay) self.overlay.classList.add('is-visible');
        };

        var closeMenu = function() {
          trigger.setAttribute('aria-expanded', 'false');
          dropdown.classList.remove('is-open');
          dropdown.setAttribute('aria-hidden', 'true');
          if (self.overlay) self.overlay.classList.remove('is-visible');
        };

        item.addEventListener('mouseenter', openMenu);
        item.addEventListener('mouseleave', closeMenu);

        trigger.addEventListener('click', function(e) {
          if (window.matchMedia('(hover: none)').matches) {
            e.preventDefault();
            var isOpen = trigger.getAttribute('aria-expanded') === 'true';
            if (isOpen) {
              closeMenu();
            } else {
              openMenu();
            }
          }
        });
      });

      this.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
          self.closeAll();
        }
      });
    }

    closeAll() {
      this.triggers.forEach(function(t) {
        t.setAttribute('aria-expanded', 'false');
      });
      this.dropdowns.forEach(function(d) {
        d.classList.remove('is-open');
        d.setAttribute('aria-hidden', 'true');
      });
      if (this.overlay) this.overlay.classList.remove('is-visible');
    }
  }

  if (!customElements.get('mega-menu')) {
    customElements.define('mega-menu', MegaMenu);
  }

  /* --------------------------------------------------------------------------
     5. CUSTOM ELEMENT: <mobile-menu>
     -------------------------------------------------------------------------- */
  class MobileMenu extends HTMLElement {
    connectedCallback() {
      var self = this;
      this.overlay = this.querySelector('.rb-mobile-menu__overlay');
      this.closeBtns = Array.from(this.querySelectorAll('[data-action="close-mobile-menu"]'));
      this.subTriggers = Array.from(this.querySelectorAll('[data-action="open-submenu"]'));
      this.backBtns = Array.from(this.querySelectorAll('[data-action="close-submenu"]'));

      this.closeBtns.forEach(function(btn) {
        btn.addEventListener('click', function() {
          self.close();
        });
      });

      this.subTriggers.forEach(function(trigger) {
        trigger.addEventListener('click', function() {
          var item = trigger.closest('.rb-mobile-menu__item');
          var submenu = item ? item.querySelector(':scope > .rb-mobile-menu__submenu') : null;
          if (submenu) {
            submenu.classList.add('is-open');
            trigger.setAttribute('aria-expanded', 'true');
          }
        });
      });

      this.backBtns.forEach(function(backBtn) {
        backBtn.addEventListener('click', function() {
          var submenu = backBtn.closest('.rb-mobile-menu__submenu');
          if (submenu) {
            submenu.classList.remove('is-open');
            var parentItem = submenu.closest('.rb-mobile-menu__item');
            var trigger = parentItem ? parentItem.querySelector(':scope > .rb-mobile-menu__row > .rb-mobile-menu__trigger') : null;
            if (trigger) trigger.setAttribute('aria-expanded', 'false');
          }
        });
      });

      document.addEventListener('click', function(e) {
        var openBtn = e.target.closest('[data-action="open-mobile-menu"]');
        if (openBtn) {
          e.preventDefault();
          self.open();
        }
      });

      this.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') self.close();
      });
    }

    open() {
      if (this.classList.contains('is-open')) return;
      this.classList.add('is-open');
      this.setAttribute('aria-hidden', 'false');
      ThemeUtils.lockScroll();
      ThemeUtils.trapFocus(this, document.activeElement);
    }

    close() {
      if (!this.classList.contains('is-open')) return;
      this.classList.remove('is-open');
      this.setAttribute('aria-hidden', 'true');
      ThemeUtils.unlockScroll();
      ThemeUtils.releaseFocus(this);
      this.querySelectorAll('.rb-mobile-menu__submenu.is-open').forEach(function(sm) {
        sm.classList.remove('is-open');
      });
    }
  }

  if (!customElements.get('mobile-menu')) {
    customElements.define('mobile-menu', MobileMenu);
  }

  /* --------------------------------------------------------------------------
     6. CUSTOM ELEMENT: <search-modal>
     -------------------------------------------------------------------------- */
  class SearchModal extends HTMLElement {
    constructor() {
      super();
      this.searchTimeout = null;
    }

    connectedCallback() {
      var self = this;
      this.input = this.querySelector('input[name="q"]');
      this.resultsContainer = this.querySelector('.search-modal-results-content');
      this.loadingEl = this.querySelector('.search-modal-loading');
      this.closeBtns = Array.from(this.querySelectorAll('[data-action="close-search-modal"]'));

      this.closeBtns.forEach(function(btn) {
        btn.addEventListener('click', function(e) {
          e.preventDefault();
          self.close();
        });
      });

      document.addEventListener('click', function(e) {
        var trigger = e.target.closest('[data-action="open-search-modal"]');
        if (trigger) {
          e.preventDefault();
          self.open();
        }
      });

      if (this.input) {
        this.input.addEventListener('input', function() {
          var query = self.input.value.trim();
          clearTimeout(self.searchTimeout);

          if (query.length < 2) {
            return;
          }

          self.searchTimeout = setTimeout(function() {
            self.performSearch(query);
          }, 300);
        });
      }

      this.addEventListener('click', function(e) {
        var chip = e.target.closest('[data-search-keyword]');
        if (chip && self.input) {
          var kw = chip.getAttribute('data-search-keyword');
          self.input.value = kw;
          self.performSearch(kw);
        }
      });

      this.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') self.close();
      });
    }

    open() {
      if (this.classList.contains('is-open')) return;
      this.classList.add('is-open');
      this.setAttribute('aria-hidden', 'false');
      ThemeUtils.lockScroll();
      ThemeUtils.trapFocus(this, document.activeElement);
      if (this.input) {
        var self = this;
        ThemeUtils.focusWhenVisible(this.input, this, function() { return self.classList.contains('is-open'); });
      }
    }

    close() {
      if (!this.classList.contains('is-open')) return;
      this.classList.remove('is-open');
      this.setAttribute('aria-hidden', 'true');
      ThemeUtils.unlockScroll();
      ThemeUtils.releaseFocus(this);
    }

    async performSearch(query) {
      if (!this.resultsContainer) return;

      if (this.loadingEl) this.loadingEl.classList.remove('hidden');

      try {
        var endpoints = [
          '/search?type=product&q=' + encodeURIComponent(query) + '&view=smart',
          '/search?type=article&q=' + encodeURIComponent(query) + '&view=smart',
          '/search?type=page&q=' + encodeURIComponent(query) + '&view=smart'
        ];

        var responses = await Promise.all(
          endpoints.map(function(url) {
            return fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
              .then(function(r) { return r.ok ? r.text() : ''; })
              .catch(function() { return ''; });
          })
        );

        var combinedHTML = responses.join('').trim();

        if (combinedHTML.length > 0) {
          this.resultsContainer.innerHTML = combinedHTML;
        } else {
          var safeQuery = '<strong>' + query.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;') + '</strong>';
          var noResultsMsg = ThemeUtils.t('search_no_results').replace('[terms]', safeQuery);
          this.resultsContainer.innerHTML = '<div style="text-align: center; padding: 2rem 0; color: var(--rb-color-muted);"><p>' + noResultsMsg + '</p></div>';
        }
      } catch (err) {
        this.resultsContainer.innerHTML = '<div style="text-align: center; padding: 2rem 0; color: var(--rb-color-accent);"><p>' + ThemeUtils.t('search_error') + '</p></div>';
      } finally {
        if (this.loadingEl) this.loadingEl.classList.add('hidden');
      }
    }
  }

  if (!customElements.get('search-modal')) {
    customElements.define('search-modal', SearchModal);
  }

  /* --------------------------------------------------------------------------
     7. CUSTOM ELEMENT: <float-social>
     -------------------------------------------------------------------------- */
  class FloatSocial extends HTMLElement {
    connectedCallback() {
      var toggle = this.querySelector('#floatSocialToggle');
      var panel = this.querySelector('#floatSocialPanel');
      var self = this;

      if (!toggle || !panel) return;

      toggle.addEventListener('click', function(e) {
        e.stopPropagation();
        var isOpen = self.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        panel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      });

      document.addEventListener('click', function(e) {
        if (!self.contains(e.target)) {
          self.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
          panel.setAttribute('aria-hidden', 'true');
        }
      });

      this.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
          self.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
          panel.setAttribute('aria-hidden', 'true');
        }
      });
    }
  }

  if (!customElements.get('float-social')) {
    customElements.define('float-social', FloatSocial);
  }

  /* --------------------------------------------------------------------------
     8. DOCUMENT INITIALIZATIONS (Header scroll, Back-to-top, Newsletter, Accordion)
     -------------------------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', function() {
    // Sticky header shadow
    var header = document.querySelector('header[data-header]');
    if (header && header.dataset.sticky !== 'false') {
      window.addEventListener('scroll', function() {
        if (window.scrollY > 20) {
          header.classList.add('is-scrolled');
        } else {
          header.classList.remove('is-scrolled');
        }
      }, { passive: true });
    }

    // Back to top button
    var backToTop = document.getElementById('backToTop');
    if (backToTop) {
      window.addEventListener('scroll', function() {
        if (window.scrollY > 300) {
          backToTop.classList.add('is-visible');
        } else {
          backToTop.classList.remove('is-visible');
        }
      }, { passive: true });

      backToTop.addEventListener('click', function() {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Footer accordion toggles on mobile (collapsed by default via CSS)
    var footerToggles = document.querySelectorAll('[data-footer-toggle]');
    var footerMq = window.matchMedia('(max-width: 767px)');
    function setFooterToggle(toggle, isOpen) {
      toggle.classList.toggle('is-open', isOpen);
      toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    }
    function syncFooterToggles() {
      footerToggles.forEach(function(toggle) {
        if (footerMq.matches) {
          toggle.setAttribute('role', 'button');
          toggle.setAttribute('tabindex', '0');
          setFooterToggle(toggle, toggle.classList.contains('is-open'));
        } else {
          toggle.removeAttribute('role');
          toggle.removeAttribute('tabindex');
          toggle.removeAttribute('aria-expanded');
        }
      });
    }
    footerToggles.forEach(function(toggle) {
      function flip() {
        if (footerMq.matches) setFooterToggle(toggle, !toggle.classList.contains('is-open'));
      }
      toggle.addEventListener('click', flip);
      toggle.addEventListener('keydown', function(e) {
        if (!footerMq.matches) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          flip();
        }
      });
    });
    syncFooterToggles();
    footerMq.addEventListener('change', syncFooterToggles);

    // Global newsletter AJAX submission
    var nlForms = document.querySelectorAll('.rb-newsletter-form, [data-newsletter-form]');
    nlForms.forEach(function(form) {
      form.addEventListener('submit', async function(e) {
        var emailInput = form.querySelector('input[type="email"]');
        if (!emailInput || !emailInput.value) return;

        var email = emailInput.value.trim();
        var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
          e.preventDefault();
          showToast(ThemeUtils.t('newsletter_invalid_email'), 'warning');
          return;
        }

        var btn = form.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;

        try {
          var formData = new FormData(form);
          await fetch('/contact', {
            method: 'POST',
            body: formData,
            headers: { 'X-Requested-With': 'XMLHttpRequest' }
          });
          showToast(ThemeUtils.t('newsletter_success'), 'success');
          emailInput.value = '';
        } catch (err) {
          // Allow default form submission if ajax endpoint fails
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    });
  });
})();
