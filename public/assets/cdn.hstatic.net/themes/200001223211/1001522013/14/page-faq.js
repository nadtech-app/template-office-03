(function() {
  'use strict';

  function normalize(str) {
    return (str || '')
      .toString()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  const HEADER_OFFSET = 120;

  class FaqPage extends HTMLElement {
    connectedCallback() {
      this.searchInput = this.querySelector('#faq-search');
      this.groups = Array.from(this.querySelectorAll('.rb-faq-group'));
      this.items = Array.from(this.querySelectorAll('.rb-faq-item'));
      this.navLinks = Array.from(this.querySelectorAll('.rb-faq-nav__link'));
      this.emptyEl = this.querySelector('.rb-faq-empty');
      this.statusEl = this.querySelector('.rb-faq-search-status');

      if (!this.items.length) return;

      this.buildData();
      this.bindEvents();
      this.initScrollSpy();
    }

    buildData() {
      this.itemsData = this.items.map(function(item) {
        const question = item.getAttribute('data-faq-question') || '';
        const answer = item.querySelector('.rb-faq-item__answer')?.textContent || '';
        return {
          el: item,
          group: item.closest('.rb-faq-group'),
          text: normalize(question + ' ' + answer)
        };
      });
    }

    bindEvents() {
      const self = this;

      if (this.searchInput) {
        this.searchInput.addEventListener('input', function() {
          self.filter();
        });
      }

      this.navLinks.forEach(function(link) {
        link.addEventListener('click', function(e) {
          const targetId = this.getAttribute('href');
          if (targetId && targetId.startsWith('#')) {
            const targetEl = document.querySelector(targetId);
            if (targetEl) {
              e.preventDefault();
              const top = targetEl.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
              window.scrollTo({ top: top, behavior: 'smooth' });
              self.setActive(this.getAttribute('data-faq-nav'));
            }
          }
        });
      });
    }

    initScrollSpy() {
      const self = this;
      this._scrollSpyHandler = function() {
        const scrollPos = window.scrollY + HEADER_OFFSET + 20;
        let currentGroup = null;

        for (let i = 0; i < self.groups.length; i++) {
          const group = self.groups[i];
          if (group.offsetTop <= scrollPos) {
            currentGroup = group.getAttribute('data-faq-group');
          }
        }

        if (currentGroup) {
          self.setActive(currentGroup);
        }
      };

      window.addEventListener('scroll', this._scrollSpyHandler, { passive: true });
    }

    disconnectedCallback() {
      if (this._scrollSpyHandler) {
        window.removeEventListener('scroll', this._scrollSpyHandler);
      }
    }

    setActive(groupNum) {
      this.navLinks.forEach(function(link) {
        if (link.getAttribute('data-faq-nav') === groupNum) {
          link.classList.add('is-active');
        } else {
          link.classList.remove('is-active');
        }
      });
    }

    filter() {
      const q = normalize(this.searchInput.value);
      let matchCount = 0;

      if (!q) {
        this.items.forEach((item) => {
          item.hidden = false;
        });
        this.groups.forEach((group) => {
          group.hidden = false;
        });
        if (this.emptyEl) this.emptyEl.hidden = true;
        if (this.statusEl) this.statusEl.textContent = '';
        return;
      }

      const activeGroups = new Set();

      this.itemsData.forEach(function(data) {
        const match = data.text.includes(q);
        data.el.hidden = !match;
        if (match) {
          matchCount++;
          if (data.group) activeGroups.add(data.group);
          data.el.open = true;
        }
      });

      this.groups.forEach(function(group) {
        group.hidden = !activeGroups.has(group);
      });

      if (this.emptyEl) {
        this.emptyEl.hidden = matchCount > 0;
      }

      if (this.statusEl) {
        this.statusEl.textContent = matchCount > 0 ? ThemeUtils.t('faq_search_found_count').replace('[count]', matchCount) : ThemeUtils.t('faq_search_not_found');
      }
    }
  }

  if (!customElements.get('faq-page')) {
    customElements.define('faq-page', FaqPage);
  }
})();
