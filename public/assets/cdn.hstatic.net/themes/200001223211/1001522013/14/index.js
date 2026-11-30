/**
 * Rog Bikes - Home Page Interactive Scripts
 * Manages Product Rails (Swiper), Accessible Category Tabs,
 * Countdown Timer, and Technical Size & Fit Calculator.
 */
(function() {
  'use strict';

  /* --------------------------------------------------------------------------
     1. Accessible Product Tabs
     -------------------------------------------------------------------------- */
  function initProductTabs() {
    var sections = document.querySelectorAll('[data-rb-tabs-section]');
    if (!sections.length) return;

    sections.forEach(function(section) {
      var tablist = section.querySelector('[role="tablist"]');
      if (!tablist || tablist.dataset.tabsReady) return;

      var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[data-rb-tab]'));
      if (tabs.length < 2) return;
      tablist.dataset.tabsReady = 'true';

      function activate(selectedTab, setFocus) {
        tabs.forEach(function(tab) {
          var isCurrent = tab === selectedTab;
          var panelId = tab.getAttribute('aria-controls');
          var panel = panelId ? document.getElementById(panelId) : null;

          tab.classList.toggle('is-active', isCurrent);
          tab.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
          tab.tabIndex = isCurrent ? 0 : -1;

          if (panel) {
            panel.hidden = !isCurrent;
            panel.classList.toggle('is-active', isCurrent);

            // If panel contains a swiper slider, update it upon reveal
            if (isCurrent && panel.querySelector('.swiper')) {
              var swiperEl = panel.querySelector('.swiper');
              if (swiperEl.swiper && typeof swiperEl.swiper.update === 'function') {
                swiperEl.swiper.update();
              }
            }
          }
        });

        if (setFocus) selectedTab.focus();
      }

      tablist.addEventListener('click', function(e) {
        var clickedTab = e.target.closest('[data-rb-tab]');
        if (clickedTab && tabs.indexOf(clickedTab) !== -1) {
          activate(clickedTab, false);
        }
      });

      tablist.addEventListener('keydown', function(e) {
        var activeIndex = tabs.indexOf(document.activeElement);
        if (activeIndex === -1) return;

        var targetTab = null;
        if (e.key === 'ArrowRight') {
          targetTab = tabs[(activeIndex + 1) % tabs.length];
        } else if (e.key === 'ArrowLeft') {
          targetTab = tabs[(activeIndex - 1 + tabs.length) % tabs.length];
        } else if (e.key === 'Home') {
          targetTab = tabs[0];
        } else if (e.key === 'End') {
          targetTab = tabs[tabs.length - 1];
        }

        if (targetTab) {
          e.preventDefault();
          activate(targetTab, true);
        }
      });

      if (!tabs.some(function(tab) { return tab.classList.contains('is-active'); })) {
        activate(tabs[0], false);
      }
    });
  }

  /* --------------------------------------------------------------------------
     2. Swiper Product Rails
     -------------------------------------------------------------------------- */
  function initProductSliders() {
    var SwiperClass = window.Swiper || (typeof Swiper !== 'undefined' ? Swiper : null);
    if (!SwiperClass) return;

    var sliders = document.querySelectorAll('[data-rb-product-slider]');
    if (!sliders.length) return;

    sliders.forEach(function(slider) {
      if (slider.swiper) return;

      var parentWrap = slider.closest('.rb-home-rails__slider-wrap, .rb-home-deal__slider-wrap') || slider.parentElement;
      var prevBtn = parentWrap.querySelector('[data-rail-prev], [data-deal-prev]');
      var nextBtn = parentWrap.querySelector('[data-rail-next], [data-deal-next]');

      var swiperInstance = new SwiperClass(slider, {
        slidesPerView: 1.25,
        spaceBetween: 16,
        speed: 400,
        grabCursor: true,
        watchOverflow: true,
        navigation: {
          prevEl: prevBtn,
          nextEl: nextBtn
        },
        breakpoints: {
          480: {
            slidesPerView: 2.1,
            spaceBetween: 16
          },
          768: {
            slidesPerView: 3.1,
            spaceBetween: 20
          },
          1200: {
            slidesPerView: 4,
            spaceBetween: 24
          }
        }
      });

      // Keep slider instance attached
      slider.swiper = swiperInstance;
    });
  }

  /* --------------------------------------------------------------------------
     3. Countdown Timer Custom Element (<rb-countdown>)
     -------------------------------------------------------------------------- */
  var DAY_MS = 86400000;
  var HOUR_MS = 3600000;
  var MIN_MS = 60000;

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function parseDateString(str) {
    if (!str) return NaN;
    var trimmed = str.trim();
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(trimmed)) {
      return Date.parse(trimmed);
    }
    var dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(trimmed);
    if (dmyMatch) {
      var d = +dmyMatch[1];
      var m = +dmyMatch[2] - 1;
      var y = +dmyMatch[3];
      var hh = dmyMatch[4] ? +dmyMatch[4] : 23;
      var mm = dmyMatch[5] ? +dmyMatch[5] : 59;
      var ss = dmyMatch[6] ? +dmyMatch[6] : 59;
      return new Date(y, m, d, hh, mm, ss).getTime();
    }
    var parsed = Date.parse(trimmed);
    if (isNaN(parsed)) parsed = Date.parse(trimmed.replace(' ', 'T'));
    return parsed;
  }

  if (!customElements.get('rb-countdown')) {
    customElements.define('rb-countdown', class extends HTMLElement {
      connectedCallback() {
        var dateAttr = this.getAttribute('data-date') || '';
        this.targetTime = parseDateString(dateAttr);

        this.section = this.closest('[data-rb-deal-section]');
        if (isNaN(this.targetTime)) {
          var timerWrap = this.closest('[data-rb-deal-timer]');
          if (timerWrap) timerWrap.hidden = true;
          return;
        }

        this.els = {
          d: this.querySelector('[data-days]'),
          h: this.querySelector('[data-hours]'),
          m: this.querySelector('[data-minutes]'),
          s: this.querySelector('[data-seconds]')
        };

        this.tick();
        this.timer = window.setInterval(this.tick.bind(this), 1000);
      }

      disconnectedCallback() {
        if (this.timer) {
          window.clearInterval(this.timer);
          this.timer = null;
        }
      }

      tick() {
        var diff = this.targetTime - Date.now();
        if (diff <= 0) {
          this.disconnectedCallback();
          if (this.section) this.section.hidden = true;
          return;
        }

        var days = Math.floor(diff / DAY_MS);
        var hours = Math.floor((diff % DAY_MS) / HOUR_MS);
        var mins = Math.floor((diff % HOUR_MS) / MIN_MS);
        var secs = Math.floor((diff % MIN_MS) / 1000);

        if (this.els.d) this.els.d.textContent = pad2(days);
        if (this.els.h) this.els.h.textContent = pad2(hours);
        if (this.els.m) this.els.m.textContent = pad2(mins);
        if (this.els.s) this.els.s.textContent = pad2(secs);
      }
    });
  }

  /* --------------------------------------------------------------------------
     4. Size & Fit Technical Geometry Calculator
     -------------------------------------------------------------------------- */
  function initSizeCalculator() {
    var container = document.querySelector('[data-rb-size-calculator]');
    if (!container || container.dataset.calcReady) return;
    container.dataset.calcReady = 'true';

    var heightInput = container.querySelector('[data-fit-height]');
    var inseamInput = container.querySelector('[data-fit-inseam]');
    var postureBtns = container.querySelectorAll('[data-fit-style]');

    var heightDisplay = container.querySelector('#rb-fit-height-text');
    var inseamDisplay = container.querySelector('#rb-fit-inseam-text');

    var sizeDisplay = container.querySelector('#rb-fit-size-val');
    var reachDisplay = container.querySelector('#rb-fit-reach-val');
    var stackDisplay = container.querySelector('#rb-fit-stack-val');
    var stemDisplay = container.querySelector('#rb-fit-stem-val');
    var saddleDisplay = container.querySelector('#rb-fit-saddle-val');
    var ratioDisplay = container.querySelector('#rb-fit-ratio-text');

    var currentStyle = 'race';

    function recalculate() {
      var height = parseInt(heightInput ? heightInput.value : '175', 10);
      var inseam = parseInt(inseamInput ? inseamInput.value : '81', 10);

      if (heightDisplay) heightDisplay.textContent = height;
      if (inseamDisplay) inseamDisplay.textContent = inseam;

      // Frame size calculation
      var sizeText = 'SIZE 54 / M';
      var reach = 387;
      var stack = 544;
      var stem = '100 MM';

      if (height < 160) {
        sizeText = 'SIZE 47 / XS';
        reach = 368;
        stack = 505;
        stem = '80 MM';
      } else if (height < 170) {
        sizeText = 'SIZE 50 / S';
        reach = 378;
        stack = 525;
        stem = '90 MM';
      } else if (height < 178) {
        sizeText = 'SIZE 54 / M';
        reach = 387;
        stack = 544;
        stem = '100 MM';
      } else if (height < 186) {
        sizeText = 'SIZE 56 / L';
        reach = 398;
        stack = 568;
        stem = '110 MM';
      } else {
        sizeText = 'SIZE 58 / XL';
        reach = 408;
        stack = 590;
        stem = '120 MM';
      }

      // Riding style adjustments
      if (currentStyle === 'endurance') {
        stack += 15;
        reach -= 8;
      } else if (currentStyle === 'climb') {
        stack += 6;
        reach -= 4;
      }

      // Saddle height (Lemond formula: inseam * 0.883 in mm)
      var saddleHeight = Math.round(inseam * 10 * 0.883);
      var ratio = (stack / reach).toFixed(3);

      if (sizeDisplay) sizeDisplay.textContent = sizeText;
      if (reachDisplay) reachDisplay.textContent = reach + ' MM';
      if (stackDisplay) stackDisplay.textContent = stack + ' MM';
      if (stemDisplay) stemDisplay.textContent = stem;
      if (saddleDisplay) saddleDisplay.textContent = saddleHeight + ' MM';

      if (ratioDisplay) {
        var styleName = currentStyle === 'race' ? ThemeUtils.t('size_style_race') : (currentStyle === 'endurance' ? ThemeUtils.t('size_style_endurance') : ThemeUtils.t('size_style_climb'));
        var ratioTemplate = ThemeUtils.t('size_ratio_template');
        ratioDisplay.textContent = ratioTemplate.replace('[ratio]', ratio).replace('[style]', styleName);
      }
    }

    if (heightInput) {
      heightInput.addEventListener('input', recalculate);
    }

    if (inseamInput) {
      inseamInput.addEventListener('input', recalculate);
    }

    postureBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        postureBtns.forEach(function(b) {
          b.classList.remove('is-active');
          b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-checked', 'true');
        currentStyle = btn.getAttribute('data-fit-style') || 'race';
        recalculate();
      });
    });

    recalculate();
  }

  /* --------------------------------------------------------------------------
     4b. Hero Slider (vanilla: crossfade/slide, autoplay with hover pause, swipe)
     -------------------------------------------------------------------------- */
  function initHeroSlider() {
    var hero = document.querySelector('[data-rb-hero]');
    if (!hero || hero.dataset.heroReady) return;

    var slides = Array.prototype.slice.call(hero.querySelectorAll('[data-hero-slide]'));
    if (slides.length < 2) return;
    hero.dataset.heroReady = 'true';

    var bars = Array.prototype.slice.call(hero.querySelectorAll('[data-hero-bar]'));
    var delay = parseInt(hero.getAttribute('data-delay'), 10) || 6000;
    var autoplay = hero.getAttribute('data-autoplay') !== 'false';
    var current = 0;
    var timer = null;
    var remaining = delay;
    var startedAt = 0;
    var hovered = false;
    var focused = false;

    hero.style.setProperty('--rb-hero-delay', delay + 'ms');

    function clearTimer() {
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
    }

    function isPaused() {
      return hovered || focused || document.hidden;
    }

    function schedule() {
      clearTimer();
      if (!autoplay || isPaused()) return;
      startedAt = Date.now();
      timer = window.setTimeout(function() {
        show(current + 1);
      }, remaining);
    }

    function show(index) {
      index = (index + slides.length) % slides.length;

      slides.forEach(function(slide, i) {
        var active = i === index;
        slide.classList.toggle('is-active', active);
        if (active) {
          slide.removeAttribute('aria-hidden');
          slide.removeAttribute('inert');
        } else {
          slide.setAttribute('aria-hidden', 'true');
          slide.setAttribute('inert', '');
        }
      });

      bars.forEach(function(bar, i) {
        bar.classList.toggle('is-active', i === index);
        bar.classList.toggle('is-done', i < index);
        if (i === index) {
          bar.setAttribute('aria-current', 'true');
        } else {
          bar.removeAttribute('aria-current');
        }
      });

      current = index;
      remaining = delay;
      schedule();
    }

    function syncPause() {
      if (isPaused()) {
        if (timer) {
          clearTimer();
          remaining = Math.max(300, remaining - (Date.now() - startedAt));
        }
        hero.classList.add('is-paused');
      } else {
        hero.classList.remove('is-paused');
        if (!timer) schedule();
      }
    }

    hero.addEventListener('mouseenter', function() { hovered = true; syncPause(); });
    hero.addEventListener('mouseleave', function() { hovered = false; syncPause(); });
    hero.addEventListener('focusin', function() { focused = true; syncPause(); });
    hero.addEventListener('focusout', function() { focused = false; syncPause(); });
    document.addEventListener('visibilitychange', syncPause);

    var prev = hero.querySelector('[data-hero-prev]');
    var next = hero.querySelector('[data-hero-next]');
    if (prev) prev.addEventListener('click', function() { show(current - 1); });
    if (next) next.addEventListener('click', function() { show(current + 1); });
    bars.forEach(function(bar) {
      bar.addEventListener('click', function() {
        show(parseInt(bar.getAttribute('data-hero-bar'), 10) || 0);
      });
    });

    hero.addEventListener('keydown', function(e) {
      if (e.key === 'ArrowLeft') show(current - 1);
      else if (e.key === 'ArrowRight') show(current + 1);
    });

    var touchX = null;
    hero.addEventListener('touchstart', function(e) {
      touchX = e.touches[0].clientX;
    }, { passive: true });
    hero.addEventListener('touchend', function(e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    }, { passive: true });

    schedule();
  }

  /* --------------------------------------------------------------------------
     4c. Card tilt (fine pointers only) and Flash Sale discount count-up
     -------------------------------------------------------------------------- */
  function motionAllowed() {
    var home = document.querySelector('[data-rb-home]');
    return !!home && home.getAttribute('data-motion') !== 'off';
  }

  function initCardTilt() {
    if (!motionAllowed() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    var cards = document.querySelectorAll('.rb-home-categories__card, .rb-home-promos__card');
    cards.forEach(function(card) {
      if (card.dataset.tiltReady) return;
      card.dataset.tiltReady = 'true';

      card.addEventListener('pointermove', function(e) {
        var rect = card.getBoundingClientRect();
        var px = (e.clientX - rect.left) / rect.width - 0.5;
        var py = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transition = 'transform 90ms linear';
        card.style.transform = 'perspective(900px) rotateX(' + (-py * 6).toFixed(2) + 'deg) rotateY(' + (px * 8).toFixed(2) + 'deg) translateY(-0.25rem)';
      });

      card.addEventListener('pointerleave', function() {
        card.style.transition = 'transform 420ms cubic-bezier(0.2, 0.7, 0.2, 1)';
        card.style.transform = '';
      });
    });
  }

  function initCountUp() {
    var els = document.querySelectorAll('[data-rb-countup]:not([data-countup-ready])');
    if (!els.length || !motionAllowed() || !('IntersectionObserver' in window)) return;

    var observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);

        var el = entry.target;
        var target = parseInt(el.getAttribute('data-rb-countup'), 10);
        if (isNaN(target)) return;

        var duration = 1100;
        var start = null;
        function step(ts) {
          if (start === null) start = ts;
          var t = Math.min(1, (ts - start) / duration);
          var eased = 1 - Math.pow(1 - t, 3);
          el.textContent = String(Math.round(target * eased));
          if (t < 1) window.requestAnimationFrame(step);
        }
        el.textContent = '0';
        window.requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });

    els.forEach(function(el) {
      el.setAttribute('data-countup-ready', 'true');
      observer.observe(el);
    });
  }

  /* --------------------------------------------------------------------------
     5. Initialization & DOM Ready
     -------------------------------------------------------------------------- */
  var retryCount = 0;

  function initHome() {
    initProductTabs();
    initSizeCalculator();
    initHeroSlider();
    initCardTilt();
    initCountUp();

    var SwiperClass = window.Swiper || (typeof Swiper !== 'undefined' ? Swiper : null);
    if (!SwiperClass) {
      if (retryCount < 40) {
        retryCount += 1;
        window.setTimeout(initHome, 100);
      }
      return;
    }

    initProductSliders();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHome);
  } else {
    initHome();
  }
})();
