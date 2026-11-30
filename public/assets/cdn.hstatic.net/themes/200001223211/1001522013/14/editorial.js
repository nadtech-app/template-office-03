(function() {
  'use strict';

  const ThemeUtils = window.ThemeUtils;

  function legacyCopy(text) {
    return new Promise(function(resolve, reject) {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        const successful = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (successful) resolve();
        else reject(new Error('Copy failed'));
      } catch (err) {
        document.body.removeChild(textarea);
        reject(err);
      }
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function() {
        return legacyCopy(text);
      });
    }
    return legacyCopy(text);
  }

  class ShareButtons extends HTMLElement {
    connectedCallback() {
      this.bindEvents();
    }

    bindEvents() {
      const self = this;
      this.querySelectorAll('.rb-share-buttons__copy').forEach(function(btn) {
        btn.addEventListener('click', function(e) {
          e.preventDefault();
          const url = this.dataset.url || window.location.href;
          self.copyToClipboard(url, this);
        });
      });
    }

    copyToClipboard(text, button) {
      const self = this;
      copyText(text).then(function() {
        self.showCopiedState(button);
      }).catch(function() {
        if (typeof window.showToast === 'function') {
          window.showToast(ThemeUtils.t('copy_failed'), 'error');
        }
      });
    }

    showCopiedState(button) {
      button.classList.add('is-copied');
      const originalLabel = button.getAttribute('aria-label');
      button.setAttribute('aria-label', ThemeUtils.t('share_copied'));

      if (typeof window.showToast === 'function') {
        window.showToast(ThemeUtils.t('share_copied'), 'success');
      }

      clearTimeout(button._copiedTimer);
      button._copiedTimer = setTimeout(function() {
        button.classList.remove('is-copied');
        if (originalLabel) {
          button.setAttribute('aria-label', originalLabel);
        }
      }, 2000);
    }
  }

  if (!customElements.get('share-buttons')) {
    customElements.define('share-buttons', ShareButtons);
  }

  class ContentToc extends HTMLElement {
    connectedCallback() {
      this.contentSelector = this.getAttribute('content-selector') || '.rb-article__content';
      this.headingLevels = this.getAttribute('data-heading-levels') || 'h2h3';
      this.showNumbers = this.hasAttribute('data-show-numbers');
      this.headings = [];
      this.buildToc();
      this.bindEvents();
    }

    getHeadingSelector() {
      if (this.headingLevels === 'h2') return 'h2';
      if (this.headingLevels === 'h2h3h4') return 'h2, h3, h4';
      return 'h2, h3';
    }

    buildToc() {
      const self = this;
      const content = document.querySelector(this.contentSelector);
      if (!content) return;

      const headings = content.querySelectorAll(this.getHeadingSelector());
      if (headings.length === 0) {
        this.style.display = 'none';
        return;
      }

      const tocList = document.createElement('ul');
      tocList.className = 'rb-toc__list';

      let h2Count = 0;
      let h3Count = 0;
      let h4Count = 0;

      headings.forEach(function(heading, index) {
        const id = heading.id || 'toc-section-' + (index + 1);
        heading.id = id;
        self.headings.push(heading);

        const li = document.createElement('li');
        const link = document.createElement('a');
        link.href = '#' + id;
        link.className = 'rb-toc__link';

        let text = (heading.textContent || '').trim();
        if (self.showNumbers) {
          text = text.replace(/^\s*([0-9]+(\.[0-9]+)*|[IVXLCDM]+|[A-Za-z])(\.|\:|\)|\s*[-–—])\s*/i, '').trim();
          let num = '';
          if (heading.tagName === 'H2') {
            h2Count++;
            h3Count = 0;
            h4Count = 0;
            num = (h2Count < 10 ? '0' : '') + h2Count + '. ';
          } else if (heading.tagName === 'H3') {
            h3Count++;
            h4Count = 0;
            num = (h2Count > 0 ? (h2Count < 10 ? '0' : '') + h2Count + '.' : '') + h3Count + '. ';
          } else {
            h4Count++;
            num = (h2Count > 0 ? h2Count + '.' : '') + (h3Count > 0 ? h3Count + '.' : '') + h4Count + '. ';
          }
          text = num + text;
        }
        link.textContent = text;

        if (heading.tagName === 'H2') {
          li.className = 'rb-toc__item rb-toc__item--h2';
        } else if (heading.tagName === 'H3') {
          li.className = 'rb-toc__item rb-toc__item--h3';
        } else {
          li.className = 'rb-toc__item rb-toc__item--h4';
        }

        li.appendChild(link);
        tocList.appendChild(li);
      });

      this.appendChild(tocList);
    }

    bindEvents() {
      const self = this;
      this.addEventListener('click', function(e) {
        const link = e.target.closest('.rb-toc__link');
        if (!link) return;
        const targetId = link.getAttribute('href');
        if (targetId && targetId.startsWith('#')) {
          const targetEl = document.querySelector(targetId);
          if (targetEl) {
            e.preventDefault();
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            history.pushState(null, '', targetId);
          }
        }
      });

      this._scrollHandler = function() {
        self.updateActiveState();
      };
      window.addEventListener('scroll', this._scrollHandler, { passive: true });
    }

    disconnectedCallback() {
      if (this._scrollHandler) {
        window.removeEventListener('scroll', this._scrollHandler);
      }
    }

    updateActiveState() {
      if (!this.headings || this.headings.length === 0) return;
      const scrollPos = window.scrollY + 120;
      let activeId = null;

      for (let i = 0; i < this.headings.length; i++) {
        const heading = this.headings[i];
        if (heading.offsetTop <= scrollPos) {
          activeId = heading.id;
        } else {
          break;
        }
      }

      this.querySelectorAll('.rb-toc__link').forEach(function(link) {
        if (activeId && link.getAttribute('href') === '#' + activeId) {
          link.classList.add('is-active');
        } else {
          link.classList.remove('is-active');
        }
      });
    }
  }

  if (!customElements.get('content-toc')) {
    customElements.define('content-toc', ContentToc);
  }

  class TocFloating extends HTMLElement {
    connectedCallback() {
      if (this._tocInit) return;
      this._tocInit = true;
      const self = this;

      this._mountTimer = setTimeout(function() {
        self.inlineToc = document.querySelector('content-toc');
        self.isOpen = false;
        self.buildFloating();
        self.bindEvents();
      }, 150);
    }

    disconnectedCallback() {
      clearTimeout(this._mountTimer);
      if (this._keyHandler) document.removeEventListener('keydown', this._keyHandler);
      if (this._scrollCheck) window.removeEventListener('scroll', this._scrollCheck);
      this._tocInit = false;
    }

    buildFloating() {
      if (!this.inlineToc) {
        this.style.display = 'none';
        return;
      }

      this.trigger = this.querySelector('.rb-toc-floating__trigger');
      this.panel = this.querySelector('.rb-toc-floating__panel');
      this.overlay = this.querySelector('.rb-toc-floating__overlay');

      if (!this.trigger || !this.panel) return;

      const tocContent = this.inlineToc.querySelector('.rb-toc__list');
      if (tocContent && !this._tocCloned) {
        this._tocCloned = true;
        const clonedList = tocContent.cloneNode(true);
        this.panel.appendChild(clonedList);
      }
    }

    bindEvents() {
      const self = this;
      if (this.trigger) {
        this.trigger.addEventListener('click', function(e) {
          e.preventDefault();
          self.toggle();
        });
      }

      const closeBtn = this.querySelector('.rb-toc-floating__close');
      if (closeBtn) {
        closeBtn.addEventListener('click', function(e) {
          e.preventDefault();
          self.close();
        });
      }

      if (this.overlay) {
        this.overlay.addEventListener('click', function() {
          self.close();
        });
      }

      this.addEventListener('click', function(e) {
        const link = e.target.closest('.rb-toc__link');
        if (link) {
          self.close();
        }
      });

      this._keyHandler = function(e) {
        if (e.key === 'Escape' && self.isOpen) {
          self.close();
        }
      };
      document.addEventListener('keydown', this._keyHandler);

      this._scrollCheck = function() {
        if (window.scrollY > 400) {
          self.classList.add('is-visible');
        } else {
          self.classList.remove('is-visible');
          if (self.isOpen) self.close();
        }
      };
      window.addEventListener('scroll', this._scrollCheck, { passive: true });
    }

    toggle() {
      if (this.isOpen) this.close();
      else this.open();
    }

    open() {
      this.isOpen = true;
      this.classList.add('is-open');
    }

    close() {
      this.isOpen = false;
      this.classList.remove('is-open');
    }
  }

  if (!customElements.get('toc-floating')) {
    customElements.define('toc-floating', TocFloating);
  }
})();
