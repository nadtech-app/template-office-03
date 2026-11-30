(function() {
  'use strict';
  const ThemeUtils = window.ThemeUtils;
  const ProductVariantPicker = window.ProductVariantPicker;
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  // ── Confirm modal (replaces native window.confirm with branded popup) ──
  class ConfirmModal extends HTMLElement {
    constructor() { super(); this._resolver = null; this._lastTrigger = null; }
    connectedCallback() {
      var self = this;
      this.titleEl = this.querySelector('.confirm-modal-title');
      this.messageEl = this.querySelector('.confirm-modal-message');
      this.okBtn = this.querySelector('[data-action="confirm-ok"]');
      this.cancelBtn = this.querySelector('[data-action="confirm-cancel"]');
      this.overlay = this.querySelector('.confirm-modal-overlay');

      this.querySelectorAll('[data-action="confirm-ok"]').forEach(function(el) {
        el.addEventListener('click', function() { self._resolve(true); });
      });
      this.querySelectorAll('[data-action="confirm-cancel"]').forEach(function(el) {
        el.addEventListener('click', function() { self._resolve(false); });
      });

      this._keyHandler = function(e) {
        if (self.classList.contains('hidden')) return;
        if (e.key === 'Escape') { e.preventDefault(); self._resolve(false); }
        if (e.key === 'Enter' && document.activeElement !== self.cancelBtn) { e.preventDefault(); self._resolve(true); }
      };
      document.addEventListener('keydown', this._keyHandler);
    }
    disconnectedCallback() {
      if (this._keyHandler) document.removeEventListener('keydown', this._keyHandler);
    }
    open(opts) {
      opts = opts || {};
      this._lastTrigger = document.activeElement;
      if (this.titleEl) this.titleEl.textContent = opts.title || (ThemeUtils && typeof ThemeUtils.t === 'function' ? ThemeUtils.t('confirm_modal_title') : '');
      if (this.messageEl) this.messageEl.textContent = opts.message || '';
      if (this.okBtn) this.okBtn.textContent = opts.okLabel || (ThemeUtils && typeof ThemeUtils.t === 'function' ? ThemeUtils.t('confirm_modal_ok') : '');
      if (this.cancelBtn) this.cancelBtn.textContent = opts.cancelLabel || (ThemeUtils && typeof ThemeUtils.t === 'function' ? ThemeUtils.t('confirm_modal_cancel') : '');
      this.classList.toggle('confirm-modal-wrapper--danger', !!opts.danger);
      this.classList.remove('hidden');
      if (typeof ThemeUtils !== 'undefined' && ThemeUtils.trapFocus) ThemeUtils.trapFocus(this, this._lastTrigger);
      // double-rAF to apply enter transition
      requestAnimationFrame(function() {
        requestAnimationFrame(() => this.classList.add('show'));
      }.bind(this));
      if (typeof ThemeUtils !== 'undefined' && ThemeUtils.lockScroll) ThemeUtils.lockScroll();
      var self = this;
      var focusBtn = opts.danger ? this.cancelBtn : this.okBtn;
      setTimeout(function() { if (focusBtn) focusBtn.focus(); }, 60);
      return new Promise(function(res) { self._resolver = res; });
    }
    _resolve(value) {
      this.classList.remove('show');
      var self = this;
      setTimeout(function() {
        self.classList.add('hidden');
        if (typeof ThemeUtils !== 'undefined' && ThemeUtils.releaseFocus) ThemeUtils.releaseFocus(self);
        if (typeof ThemeUtils !== 'undefined' && ThemeUtils.unlockScroll) ThemeUtils.unlockScroll();
        if (self._lastTrigger && typeof self._lastTrigger.focus === 'function') {
          try { self._lastTrigger.focus(); } catch(e) {}
        }
      }, 220);
      if (this._resolver) { this._resolver(value); this._resolver = null; }
    }
  }
  customElements.define('confirm-modal', ConfirmModal);

  // Public API: ThemeUtils.confirm(opts) → Promise<boolean>
  ThemeUtils.confirm = function(opts) {
    if (typeof opts === 'string') opts = { message: opts };
    var modal = document.querySelector('confirm-modal');
    if (!modal || typeof modal.open !== 'function') {
      // graceful fallback
      return Promise.resolve(window.confirm(opts && opts.message || ''));
    }
    return modal.open(opts || {});
  };

  
  
  

  class CartModal extends HTMLElement {
    constructor() {
      super();
      this.isOpen = false;
      this.isLoading = false;
      this.quantityTimers = {};
    }

    connectedCallback() {
      var self = this;
      this.overlay = ThemeUtils.qs(this, '.cart-modal-overlay');
      this.panel = ThemeUtils.qs(this, '.cart-modal-panel');
      this.closeBtn = ThemeUtils.qs(this, '.cart-modal-close');
      this.itemsContainer = ThemeUtils.qs(this, '.cart-modal-items-list');
      this.itemsLoading = ThemeUtils.qs(this, '.cart-modal-items-loading');
      this.itemsEmpty = ThemeUtils.qs(this, '.cart-modal-items-empty');
      this.countEl = ThemeUtils.qs(this, '.cart-modal-count');
      this.totalEl = ThemeUtils.qs(this, '.cart-modal-total');

      this.querySelectorAll('[data-action="close-cart-modal"]').forEach(function(el) {
        el.addEventListener('click', function() {
          self.close();
        });
      });

      if (this.overlay) {
        this.overlay.addEventListener('click', function(e) {
          if (e.target === self.overlay) self.close();
        });
      }

      this._escapeHandler = function(e) {
        if (e.key === 'Escape' && self.isOpen) self.close();
      };
      document.addEventListener('keydown', this._escapeHandler);

      var cartEvents = (typeof themeConfig !== 'undefined' && themeConfig.cart && themeConfig.cart.events) || {};
      var qtyEvent = cartEvents.quantity_changed || 'cart-quantity-changed';

      if (this.itemsContainer) {
        this.itemsContainer.addEventListener('click', function(e) {
          var btn = e.target.closest('[data-action="remove-cart-item"]');
          if (btn) {
            e.preventDefault();
            self.removeItem(parseInt(btn.dataset.line));
          }
        });
      }

      document.addEventListener(qtyEvent, function(e) {
        if (e.target.closest('cart-modal') === self && e.detail && e.detail.line && e.detail.quantity !== undefined) {
          self.updateQuantity(e.detail.line, e.detail.quantity);
        }
      });
    }

    open(cart) {
      if (this.isOpen) {
        if (!this.isLoading && this.loadedVersion !== (ThemeUtils.cartVersion || 0)) this.loadCart(cart);
        return;
      }
      this.isOpen = true;
      this.classList.add('show');
      ThemeUtils.lockScroll();
      var cartTrigger = document.querySelector('header [data-action="open-cart-modal"], header [data-action="open-cart-sidebar"], .header__cart, [class*="cart-icon"], [data-cart-toggle]');
      ThemeUtils.trapFocus(this, cartTrigger || undefined);
      ThemeUtils.focusWhenVisible(this.closeBtn, this, function() { return this.isOpen; }.bind(this));
      this.loadCart(cart);
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.classList.remove('show');
      ThemeUtils.unlockScroll();
      ThemeUtils.releaseFocus(this);
    }

    async loadCart(cart) {
      if (this.isLoading) return;
      this.isLoading = true;
      var version = ThemeUtils.cartVersion || 0;
      this.loadedVersion = version;
      this.toggleLoading(true);

      try {
        if (!cart || (!cart.item_count && cart.item_count !== 0)) {
          cart = await ThemeUtils.request({
            url: '/cart.js',
            method: 'GET'
          });
        }
        this.updateTotals(cart);

        if (this.itemsContainer) {
          const itemHtml = await ThemeUtils.request({
            url: '/cart?view=item',
            method: 'GET',
            parser: 'text'
          });
          this.itemsContainer.innerHTML = itemHtml;
          const isEmpty = cart.item_count === 0;
          ThemeUtils.toggleClass(this.itemsContainer, 'hidden', isEmpty);
          ThemeUtils.toggleClass(this, 'is-empty', isEmpty);
          if (this.itemsEmpty) ThemeUtils.toggleClass(this.itemsEmpty, 'hidden', !isEmpty);
        }

        if (typeof updateCartData === 'function') await updateCartData(cart);
      } catch (e) {
        if (this.itemsContainer) {
          var loadErr = ThemeUtils && typeof ThemeUtils.t === 'function' ? ThemeUtils.t('cart_modal_load_error') : '';
          ThemeUtils.setHTML(this.itemsContainer, '<div class="cart-modal-error">' + escapeHtml(loadErr) + '</div>');
          this.itemsContainer.classList.remove('hidden');
        }
      } finally {
        this.isLoading = false;
        this.toggleLoading(false);
        if ((ThemeUtils.cartVersion || 0) !== version) this.loadCart();
      }
    }

    updateQuantity(line, quantity) {
      if (!line) return;
      if (quantity < 1) return this.removeItem(line);
      if (ThemeUtils.cartRemovalQueued) return;
      this.cancelQuantityTimer(line);
      var self = this;
      this.quantityTimers[line] = setTimeout(function() {
        delete self.quantityTimers[line];
        if (ThemeUtils.cartRemovalQueued) return;
        ThemeUtils.enqueueCartMutation(function() {
          return self._updateQuantity(line, quantity);
        });
      }, 300);
    }

    cancelQuantityTimer(line) {
      if (!this.quantityTimers[line]) return;
      clearTimeout(this.quantityTimers[line]);
      delete this.quantityTimers[line];
    }

    cancelQuantityTimers() {
      var self = this;
      Object.keys(this.quantityTimers).forEach(function(line) {
        self.cancelQuantityTimer(line);
      });
    }

    reindexItems(excludedItem) {
      if (!this.itemsContainer) return;
      var nextLine = 1;
      this.itemsContainer.querySelectorAll('[data-line-item]').forEach(function(item) {
        if (item === excludedItem) return;
        var line = String(nextLine++);
        item.dataset.lineItem = line;
        item.querySelectorAll('[data-action="remove-cart-item"]').forEach(function(button) {
          button.dataset.line = line;
        });
      });
    }

    async _updateQuantity(line, quantity) {
      const item = this.itemsContainer ? this.itemsContainer.querySelector('[data-line-item="' + line + '"]') : null;
      if (item) item.style.opacity = '0.5';

      try {
        const cart = await ThemeUtils.request({
          url: '/cart/change.js',
          method: 'POST',
          body: {
            line: line,
            quantity: quantity
          }
        });
        this.updateTotals(cart);

        if (item) {
          const updatedItem = cart.items[line - 1];
          if (updatedItem) {
            const priceEl = item.querySelector('.price-regular');
            if (priceEl && typeof formatMoney === 'function') {
              priceEl.textContent = formatMoney(updatedItem.price);
            }
          }
          item.style.opacity = '1';
        }

        if (typeof updateCartData === 'function') await updateCartData(cart);
      } catch (e) {
        if (item) item.style.opacity = '1';
        console.error('Cart update error:', e);
        if (typeof showToast === 'function') {
          showToast(ThemeUtils.t('cart_update_error'), 'error', 3000);
        } else {
          console.warn('Cart update error — showToast not available');
        }
      }
    }

    async removeItem(line) {
      var self = this;
      if (!line || ThemeUtils.cartRemovalQueued) return;
      ThemeUtils.cartRemovalQueued = true;
      this.cancelQuantityTimers();
      return ThemeUtils.enqueueCartMutation(function() {
        return self._removeItem(line);
      }).finally(function() {
        ThemeUtils.cartRemovalQueued = false;
      });
    }

    async _removeItem(line) {
      const item = this.itemsContainer ? this.itemsContainer.querySelector('[data-line-item="' + line + '"]') : null;
      if (item) item.style.opacity = '0.5';

      try {
        const cart = await ThemeUtils.request({
          url: '/cart/change.js',
          method: 'POST',
          body: {
            line: line,
            quantity: 0
          }
        });
        this.updateTotals(cart);

        await this.loadCart();
        this.reindexItems();
        if (typeof showToast === 'function') {
          showToast(ThemeUtils.t('cart_item_removed'), 'success', 2000);
        }
      } catch (e) {
        if (item) item.style.opacity = '1';
        console.error('Cart remove error:', e);
        if (typeof showToast === 'function') {
          showToast(ThemeUtils.t('cart_remove_error'), 'error', 3000);
        } else {
          console.warn('Cart remove error — showToast not available');
        }
      }
    }

    updateTotals(cart) {
      ThemeUtils.setText(this.countEl, cart.item_count || 0);
      if (this.totalEl) this.totalEl.textContent = ThemeUtils.formatMoney(cart.total_price);
      document.querySelectorAll('.cart-count').forEach(function(el) {
        el.textContent = cart.item_count || 0;
      });
      this.updateShipping(cart);
    }

    updateShipping(cart) {
      var shipping = ThemeUtils.qs(this, '.cart-modal-shipping');
      if (!shipping) return;
      var threshold = parseInt(shipping.dataset.freeshipThreshold, 10);
      if (!(threshold > 0)) return;
      var total = cart.total_price || 0;
      var remaining = Math.max(threshold - total, 0);
      var percent = Math.min(100, Math.floor(total * 100 / threshold));
      var bar = shipping.querySelector('.cart-modal-shipping__bar');
      var track = shipping.querySelector('[role="progressbar"]');
      var success = shipping.querySelector('[data-freeship-success]');
      var pending = shipping.querySelector('[data-freeship-pending]');
      var remainingEl = shipping.querySelector('[data-freeship-remaining]');
      if (bar) bar.style.width = percent + '%';
      if (track) track.setAttribute('aria-valuenow', percent);
      if (remainingEl) remainingEl.textContent = ThemeUtils.formatMoney(remaining);
      if (success) success.hidden = remaining > 0;
      if (pending) pending.hidden = remaining === 0;
    }

    toggleLoading(show) {
      ThemeUtils.toggleClass(this.itemsLoading, 'hidden', !show);
      if (show) {
        if (this.itemsContainer) this.itemsContainer.classList.add('hidden');
        if (this.itemsEmpty) this.itemsEmpty.classList.add('hidden');
      }
    }

    disconnectedCallback() {
      if (this._escapeHandler) {
        document.removeEventListener('keydown', this._escapeHandler);
      }
      this.cancelQuantityTimers();
    }
  }
  customElements.define('cart-modal', CartModal);

  function openCartModal(cart) {
    const modal = document.querySelector('cart-modal');
    if (modal) modal.open(cart);
  }
  window.openCartModal = openCartModal;

  document.addEventListener('cart:item_added', function(e) {
    var config = typeof themeConfig !== 'undefined' ? themeConfig.cart : {};
    var openModal = config && config.auto_open_modal;
    var openSidebar = config && config.auto_open_sidebar;
    if (e && e.detail && e.detail.added === 0) return;
    ThemeUtils.cartVersion = (ThemeUtils.cartVersion || 0) + 1;
    if (openModal || openSidebar) openCartModal(e && e.detail && e.detail.cart);
  });

  document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('[data-action="open-cart-modal"]:not(.rb-mobile-dock *), [data-action="open-cart-sidebar"]:not(.rb-mobile-dock *)').forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        openCartModal();
      });
    });
  });

  
  
  
  class NewsletterModal extends HTMLElement {
    constructor() {
      super();
      this.storageKey = 'rb_newsletter_seen';
      this.timeToShow = 3000;
      this.cooldownMs = 7 * 24 * 60 * 60 * 1000;
      this.scrollThreshold = 320;
      this.pendingAfterDelay = false;
      this.hasShown = false;
    }

    connectedCallback() {
      var delay = parseFloat(this.dataset.delay || '5');
      this.timeToShow = Number.isFinite(delay) && delay >= 0 ? delay * 1000 : 3000;
      this.popup = this.querySelector('#newsletter-popup');
      this.wrapper = this.querySelector('.newsletter-popup-wrapper');
      this.closeButton = this.querySelector('[data-action="close-newsletter-popup"]');
      this.form = this.querySelector('form');
      this.emailInput = this.querySelector('input[name="contact[email]"]');
      this.handleBackdropClick = this.handleBackdropClick.bind(this);
      this.handleKeydown = this.handleKeydown.bind(this);
      this.handleScroll = this.handleScroll.bind(this);

      if (this.popup) {
        this.bindEvents();
        this.checkPopupStatus();
      }
    }

    disconnectedCallback() {
      window.removeEventListener('scroll', this.handleScroll);
      document.removeEventListener('keydown', this.handleKeydown);
    }

    bindEvents() {
      var self = this;
      if (this.closeButton) {
        this.closeButton.addEventListener('click', function() {
          self.closePopup();
        });
      }
      if (this.form) {
        this.form.addEventListener('submit', function(e) {
          self.handleFormSubmit(e);
        });
      }
      if (this.popup) {
        this.popup.addEventListener('click', this.handleBackdropClick);
      }
    }

    shouldSkipCurrentPage() {
      var bodyClass = document.body ? document.body.className : '';
      var blockedTemplates = ['template-product', 'template-collection', 'template-article', 'template-blog', 'template-cart', 'template-search'];
      return blockedTemplates.some(function(token) {
        return bodyClass.indexOf(token) !== -1;
      });
    }

    readPopupState() {
      var rawValue = localStorage.getItem(this.storageKey);
      if (!rawValue) return null;
      try {
        return JSON.parse(rawValue);
      } catch (error) {
        return null;
      }
    }

    isInCooldown(state) {
      if (!state) return false;
      if (state.permanent) return true;
      if (!state.dismissedAt) return false;
      return Date.now() - state.dismissedAt < this.cooldownMs;
    }

    checkPopupStatus() {
      var self = this;
      if (this.shouldSkipCurrentPage()) return;

      var popupState = this.readPopupState();
      if (this.isInCooldown(popupState)) return;

      setTimeout(function() {
        self.prepareToShow();
      }, this.timeToShow);
    }

    prepareToShow() {
      if (this.hasShown || this.shouldSkipCurrentPage()) return;

      if (window.scrollY >= this.scrollThreshold) {
        this.showPopup();
        return;
      }

      this.pendingAfterDelay = true;
      window.addEventListener('scroll', this.handleScroll, { passive: true });
    }

    handleScroll() {
      if (!this.pendingAfterDelay || this.hasShown) return;
      if (window.scrollY >= this.scrollThreshold) {
        this.showPopup();
      }
    }

    handleBackdropClick(event) {
      if (event.target === this.popup) {
        this.closePopup();
      }
    }

    handleKeydown(event) {
      if (event.key === 'Escape') {
        this.closePopup();
      }
    }

    showPopup() {
      if (!this.popup || this.hasShown) return;

      this.pendingAfterDelay = false;
      this.hasShown = true;
      window.removeEventListener('scroll', this.handleScroll);
      this.popup.classList.add('active');
      ThemeUtils.lockScroll();
      ThemeUtils.trapFocus(this.popup);
      ThemeUtils.focusWhenVisible(this.closeButton, this.popup, function() { return this.popup.classList.contains('active'); }.bind(this));
      document.addEventListener('keydown', this.handleKeydown);
    }

    persistDismissal() {
      localStorage.setItem(this.storageKey, JSON.stringify({ dismissedAt: Date.now() }));
    }

    closePopup() {
      if (this.popup) {
        this.popup.classList.remove('active');
        ThemeUtils.unlockScroll();
        ThemeUtils.releaseFocus(this.popup);
      }
      this.pendingAfterDelay = false;
      window.removeEventListener('scroll', this.handleScroll);
      document.removeEventListener('keydown', this.handleKeydown);
      this.persistDismissal();
    }

    handleFormSubmit(event) {
      var email = this.emailInput ? this.emailInput.value.trim() : '';
      if (this.validateEmail(email)) {
        this.closePopup();
      } else {
        event.preventDefault();
        if (typeof showToast === 'function') {
          showToast(ThemeUtils.t('newsletter_invalid_email'), 'warning');
        }
      }
    }

    validateEmail(email) {
      var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailPattern.test(email);
    }
  }
  customElements.define('newsletter-modal', NewsletterModal);

  
  
  
  class QuickviewModal extends HTMLElement {
    constructor() {
      super();
      this.isOpen = false;
      this.isLoading = false;
      this.loadRequestId = 0;
      this.hasCapturedProductData = false;
      this.currentProduct = null;
      this.currentProductHandle = null;
      this.currentVariantId = null;
    }

    connectedCallback() {
      var self = this;
      this.overlay = this.querySelector('.quickview-modal-overlay');
      this.panel = this.querySelector('.quickview-modal-panel');
      this.content = this.querySelector('.quickview-modal-body');
      this.loading = this.querySelector('.quickview-modal-loading');

      
      this.querySelectorAll('[data-action="close-quickview"]').forEach(function(el) {
        el.addEventListener('click', function() {
          self.close();
        });
      });

      
      if (this.overlay) {
        this.overlay.addEventListener('click', function(e) {
          if (e.target === self.overlay) {
            self.close();
          }
        });
      }

      
      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && self.isOpen) {
          self.close();
        }
      });

      
      if (this.content) {
        this.content.addEventListener('click', function(e) {
          const thumbnail = e.target.closest('.quickview-thumbnail');
          if (thumbnail) {
            e.preventDefault();
            const imageSrc = thumbnail.dataset.imageSrc;
            const imageAlt = thumbnail.dataset.imageAlt;
            if (imageSrc) {
              self.updateFeaturedImage(imageSrc, imageAlt);
              
              document.querySelectorAll('.quickview-thumbnail').forEach(function(thumb) {
                thumb.classList.remove('is-active');
              });
              thumbnail.classList.add('is-active');
            }
          }
        });

        
        this.content.addEventListener('change', function(e) {
          if (e.target.closest('product-variant-picker')) {
            
            setTimeout(function() {
              self.handleVariantChange();
            }, 50);
          }
        });

        
        this.content.addEventListener('click', function(e) {
          const addBtn = e.target.closest('[data-product-add]');
          if (addBtn && !addBtn.disabled) {
            e.preventDefault();
            self.handleAddToCart();
          }
        });

        
        this.content.addEventListener('quickview:variant_change', function(e) {
          self.handleQuickviewVariantChange(e.detail);
        });
      }
    }

    handleQuickviewVariantChange(variant) {
      if (!this.content) return;

      
      var priceEl = this.content.querySelector('[data-product-price]');
      var compareEl = this.content.querySelector('[data-product-compare]');
      var saleEl = this.content.querySelector('[data-product-sale]');

      if (variant && variant.price !== undefined) {
        if (priceEl) {
          if (variant.price === 0) {
            priceEl.textContent = ThemeUtils.t('contact');
          } else {
            priceEl.textContent = typeof formatMoney === 'function' ? formatMoney(variant.price) : variant.price;
          }
        }

        var qvPercent = variant.price > 0 && variant.compare_at_price > variant.price
          ? Math.round((variant.compare_at_price - variant.price) * 100 / variant.compare_at_price)
          : 0;
        if (qvPercent > 0) {
          if (compareEl) {
            compareEl.style.display = 'block';
            compareEl.textContent = typeof formatMoney === 'function' ? formatMoney(variant.compare_at_price) : variant.compare_at_price;
          }
          if (saleEl) {
            saleEl.style.display = 'block';
            saleEl.textContent = '-' + qvPercent + '%';
          }
        } else {
          if (compareEl) compareEl.style.display = 'none';
          if (saleEl) saleEl.style.display = 'none';
        }
      }

      
      var availableEl = this.content.querySelector('[data-product-available]');
      var addBtn = this.content.querySelector('[data-product-add]');
      var addText = this.content.querySelector('[data-add-text]');

      if (variant) {
        if (availableEl) {
          availableEl.textContent = variant.available ? ThemeUtils.t('in_stock') : ThemeUtils.t('sold_out');
          availableEl.className = variant.available ? 'quickview-product__status--available' : 'quickview-product__status--unavailable';
        }
        var qvContact = variant.available && variant.price === 0;
        if (addBtn) {
          addBtn.disabled = !variant.available;
          addBtn.hidden = qvContact;
        }
        if (addText) {
          addText.textContent = variant.available ? ThemeUtils.t('add_to_cart') : ThemeUtils.t('sold_out');
        }

        
        this.currentVariantId = variant.id;
      }

      
      var skuItem = this.content.querySelector('[data-product-sku-item]');
      var skuSeparator = this.content.querySelector('[data-product-sku-separator]');
      var skuEl = this.content.querySelector('[data-product-sku]');
      if (skuEl) {
        var nextSku = variant && variant.sku ? String(variant.sku).trim() : '';
        skuEl.textContent = nextSku;
        if (skuItem) skuItem.hidden = nextSku === '';
        if (skuSeparator) skuSeparator.hidden = nextSku === '';
      }

      
      var variantImg = variant ? (variant.image || variant.featured_image) : null;
      if (variant && variantImg && this.quickviewSwiper) {
        var imageSrc = typeof variantImg === 'string' ? variantImg : (variantImg.src || variantImg.url || '');
        if (imageSrc) {
          var norm = function(u) { return u.replace(/^https?:/, '').split('?')[0]; };
          var target = norm(imageSrc);
          var slides = this.content.querySelectorAll('.quickview-product__slider .swiper-slide[data-image]');
          for (var i = 0; i < slides.length; i++) {
            if (norm(slides[i].dataset.image || '') === target) {
              this.quickviewSwiper.slideTo(i);
              break;
            }
          }
        }
      }
    }

    async open(productHandle) {
      var self = this;
      if (this.isOpen && this.currentProductHandle === productHandle) return;
      
      var viewedModal = document.querySelector('viewed-modal');
      if (viewedModal && viewedModal.close && typeof viewedModal.close === 'function') {
        viewedModal.close();
      }

      this.currentProductHandle = productHandle;
      this.isOpen = true;
      this.captureProductData();
      this.classList.remove('hidden');
      if (!this.holdsScrollLock) {
        ThemeUtils.lockScroll();
        this.holdsScrollLock = true;
      }
      ThemeUtils.trapFocus(this);

      
      setTimeout(function() {
        if (self.panel) {
          self.panel.classList.remove('scale-95', 'opacity-0');
          self.panel.classList.add('scale-100', 'opacity-100');
        }
      }, 10);

      
      await this.loadProduct(productHandle);
    }

    close() {
      var self = this;
      if (!this.isOpen) return;

      this.isOpen = false;
      this.loadRequestId += 1;
      var closeRequestId = this.loadRequestId;
      this.restoreProductData();
      if (this.panel) {
        this.panel.classList.remove('scale-100', 'opacity-100');
        this.panel.classList.add('scale-95', 'opacity-0');
      }
      var cartModalOpen = (function() { var m = document.querySelector('cart-modal'); return m && m.isOpen; })();
      if (!cartModalOpen) ThemeUtils.releaseFocus(this);

      
      if (this.documentVariantChangeHandler) {
        document.removeEventListener('variant:change', this.documentVariantChangeHandler, true);
        this.documentVariantChangeHandler = null;
      }

      setTimeout(function() {
        if (self.isOpen || closeRequestId !== self.loadRequestId) return;
        
        if (self.holdsScrollLock) {
          ThemeUtils.unlockScroll();
          self.holdsScrollLock = false;
        }
        self.classList.add('hidden');
        if (self.content) self.content.innerHTML = '';
        self.currentProductHandle = null;
        self.currentVariantId = null;
        self.currentProduct = null;
      }, 300);
    }

    async loadProduct(handle) {
      var requestId = ++this.loadRequestId;
      this.isLoading = true;
      this.showLoading();

      try {
        const html = await ThemeUtils.request({
          url: '/search?q=filter=(handle:product=' + encodeURIComponent(handle) + ')&view=quickview',
          method: 'GET',
          parser: 'text'
        });
        if (requestId !== this.loadRequestId || !this.isOpen) return;
        if (this.content) this.content.innerHTML = html;

        var scriptTag = this.content ? (this.content.querySelector('script[type="application/json"][id="quickview-product-json"]') || this.content.querySelector('script[type="application/json"][id="quickview-variant-json"]')) : null;
        if (!scriptTag) {
          scriptTag = this.content ? this.content.querySelector('script[type="application/json"]') : null;
        }
        if (scriptTag && scriptTag.textContent) {
          try {
            this.currentProduct = JSON.parse(scriptTag.textContent.trim());
            if (typeof themeConfig !== 'undefined' && themeConfig.quickview && themeConfig.quickview.data) {
              themeConfig.quickview.data = this.currentProduct;
            }
          } catch (e) {
            console.warn('ProductVariantPicker: Failed to parse JSON from script tag', e);
          }
        }

        await new Promise(function(resolve) {
          setTimeout(resolve, 200);
        });
        if (requestId !== this.loadRequestId || !this.isOpen) return;

        if (this.currentProduct && this.currentProduct.variants && this.currentProduct.variants.length > 1) {
          await this.initializeVariantPicker(requestId);
        } else if (this.currentProduct && this.currentProduct.variants && this.currentProduct.variants.length === 1) {
          this.currentVariantId = this.currentProduct.variants[0].id;
        }

        if (requestId !== this.loadRequestId || !this.isOpen) return;
        this.initializeQuantitySelector();
        this.initializeSwiper();
      } catch (error) {
        if (requestId !== this.loadRequestId || !this.isOpen) return;
        console.error('Error loading product:', error);
        if (this.content) {
          var qvErr = ThemeUtils && typeof ThemeUtils.t === 'function' ? ThemeUtils.t('quickview_load_error') : '';
          this.content.innerHTML = '<div class="quickview-modal-error">' + escapeHtml(qvErr) + '</div>';
        }
      } finally {
        if (requestId !== this.loadRequestId) return;
        this.isLoading = false;
        this.hideLoading();
      }
    }

    captureProductData() {
      if (this.hasCapturedProductData || typeof themeConfig === 'undefined') return;
      this.hadProductConfig = !!themeConfig.product;
      this.originalProductData = themeConfig.product ? themeConfig.product.data : undefined;
      this.hasCapturedProductData = true;
    }

    restoreProductData() {
      if (!this.hasCapturedProductData || typeof themeConfig === 'undefined') return;
      if (this.hadProductConfig) {
        themeConfig.product = themeConfig.product || {};
        themeConfig.product.data = this.originalProductData;
      } else if (themeConfig.product) {
        delete themeConfig.product.data;
      }
      this.hasCapturedProductData = false;
    }

    isCurrentQuickviewRequest(requestId) {
      return requestId === this.loadRequestId && this.isOpen;
    }

    async initializeVariantPicker(requestId) {
      var self = this;
      if (!this.isCurrentQuickviewRequest(requestId)) return;
      if (!this.content) return;
      const variantPicker = this.content.querySelector('product-variant-picker, quickview-variant-picker');
      if (!variantPicker) {
        console.warn('Quickview: Variant picker not found');
        return;
      }
      if (variantPicker && typeof variantPicker.init === 'function') variantPicker.init(this.currentProduct);
      if (!variantPicker.variants || variantPicker.variants.length === 0) {
        if (typeof variantPicker.connectedCallback === 'function') {
          variantPicker.connectedCallback();
        }
        
        await new Promise(function(resolve) {
          setTimeout(resolve, 200);
        });
        if (!this.isCurrentQuickviewRequest(requestId)) return;

        
        if (!variantPicker.variants || variantPicker.variants.length === 0) {
          console.warn('Quickview: Variant picker variants not set after initialization');
          
          if (themeConfig.quickview.data && themeConfig.quickview.data.variants) {
            variantPicker.variants = themeConfig.quickview.data.variants;
            variantPicker.optionsCount = themeConfig.quickview.data.options ? themeConfig.quickview.data.options.length : 0;
          }
        }

        
        if (typeof variantPicker.selectFirstAvailableVariant === 'function') {
          variantPicker.selectFirstAvailableVariant();
        }
      } else {
        
        if (typeof variantPicker.selectFirstAvailableVariant === 'function') {
          variantPicker.selectFirstAvailableVariant();
        }
      }

      
      await new Promise(function(resolve) {
        setTimeout(resolve, 100);
      });
      if (!this.isCurrentQuickviewRequest(requestId)) return;

      if (this.currentProduct && typeof themeConfig !== 'undefined') {
        themeConfig.product = themeConfig.product || {};
        themeConfig.product.data = this.currentProduct;
      }

      
      this.ensureFirstVariantSelected();

      
      await new Promise(function(resolve) {
        setTimeout(resolve, 100);
      });
      if (!this.isCurrentQuickviewRequest(requestId)) return;

      
      
      if (typeof variantPicker.updateAvailability === 'function' && variantPicker.selects && variantPicker.variants) {
        const selectedValues = Array.from(variantPicker.selects).map(function(select) {
          const checkedInput = select.querySelector('input[type="radio"]:checked');
          return checkedInput ? checkedInput.value : null;
        });
        
        variantPicker.updateAvailability(selectedValues);
      }

      
      const quickviewProduct = themeConfig.quickview.data;
      const firstVariant = variantPicker.getSelectedVariant ? variantPicker.getSelectedVariant() : null;
      if (firstVariant) {
        this.currentVariantId = firstVariant.id;
        
        this.updatePrice(firstVariant.price, firstVariant.compare_at_price);
        this.updateAvailability(firstVariant.available);
        this.updateAddToCartButton(firstVariant.available, firstVariant.price);
      } else if (quickviewProduct.variants && quickviewProduct.variants.length > 0) {
        this.currentVariantId = quickviewProduct.variants[0].id;
      }

      
      const variantChangeHandler = function(e) {
        
        if (e.detail) {
          self.handleVariantChange(e.detail);
        } else {
          
          self.handleVariantChange();
        }
      };

      if (this.variantChangeHandler) {
        variantPicker.removeEventListener('variant:change', this.variantChangeHandler);
      }

      this.variantChangeHandler = variantChangeHandler;
      variantPicker.addEventListener('variant:change', variantChangeHandler);

      const documentVariantChangeHandler = function(e) {
        if (e.target && self.content && self.content.contains(e.target)) {
          if (e.detail) {
            self.handleVariantChange(e.detail);
          } else {
            self.handleVariantChange();
          }
        }
      };

      if (this.documentVariantChangeHandler) {
        document.removeEventListener('variant:change', this.documentVariantChangeHandler);
      }
      this.documentVariantChangeHandler = documentVariantChangeHandler;
      document.addEventListener('variant:change', documentVariantChangeHandler, true);
    }

    


    handleVariantChange(variantFromEvent = null) {
      if (typeof themeConfig === 'undefined' || !themeConfig.quickview || !themeConfig.quickview.data) return;

      const variantPicker = this.content ? this.content.querySelector('product-variant-picker') : null;
      if (!variantPicker) return;

      
      let selectedVariant = variantFromEvent;
      if (!selectedVariant && variantPicker.getSelectedVariant) {
        selectedVariant = variantPicker.getSelectedVariant();
      }

      if (!selectedVariant) {
        console.warn('Quickview: No variant selected');
        return;
      }

      this.currentVariantId = selectedVariant.id;

      
      this.updatePrice(selectedVariant.price, selectedVariant.compare_at_price);

      
      this.updateAvailability(selectedVariant.available);

      
      if (selectedVariant.featured_image) {
        const imageSrc = typeof selectedVariant.featured_image === 'string' ?
          selectedVariant.featured_image :
          (selectedVariant.featured_image.src || selectedVariant.featured_image);
        const quickviewProduct = themeConfig.quickview.data;
        const imageAlt = typeof selectedVariant.featured_image === 'object' && selectedVariant.featured_image.alt ?
          selectedVariant.featured_image.alt :
          (quickviewProduct.title || '');
        this.updateFeaturedImage(imageSrc, imageAlt);
      }

      
      this.updateAddToCartButton(selectedVariant.available, selectedVariant.price);
    }

    


    updatePrice(price, comparePrice) {
      if (!this.content) return;
      const priceCurrent = this.content.querySelector('.quickview-price-current');
      const priceCompare = this.content.querySelector('.quickview-price-compare');
      const priceBadge = this.content.querySelector('.quickview-price-badge');

      if (priceCurrent) {
        if (price === 0) {
          priceCurrent.textContent = ThemeUtils.t('contact');
          priceCurrent.className = 'quickview-price-current quickview-price-current--contact';
        } else {
          priceCurrent.textContent = ThemeUtils.formatMoney(price);
          priceCurrent.className = 'quickview-price-current';
        }
      }

      if (comparePrice && comparePrice > price) {
        if (priceCompare) {
          priceCompare.textContent = ThemeUtils.formatMoney(comparePrice);
          priceCompare.classList.remove('hidden');
        }

        if (priceBadge) {
          const discount = Math.round((comparePrice - price) * 100 / comparePrice);
          priceBadge.textContent = '-' + discount + '%';
          priceBadge.classList.remove('hidden');
        }
      } else {
        if (priceCompare) priceCompare.classList.add('hidden');
        if (priceBadge) priceBadge.classList.add('hidden');
      }
    }

    


    updateAvailability(available) {
      if (!this.content) return;
      const availabilityEl = this.content.querySelector('.quickview-product-availability');
      if (!availabilityEl) return;

      if (available) {
        var inStockText = ThemeUtils && typeof ThemeUtils.t === 'function' ? ThemeUtils.t('in_stock') : '';
        availabilityEl.innerHTML = '<span class="quickview-availability quickview-availability--available">' +
          '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" width="20" height="20" aria-hidden="true">' +
          '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />' +
          '</svg>' +
          escapeHtml(inStockText) +
          '</span>';
      } else {
        var soldOutText = ThemeUtils && typeof ThemeUtils.t === 'function' ? ThemeUtils.t('temporarily_sold_out') : '';
        availabilityEl.innerHTML = '<span class="quickview-availability quickview-availability--soldout">' +
          '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" width="20" height="20" aria-hidden="true">' +
          '<path stroke-linecap="round" stroke-linejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />' +
          '</svg>' +
          escapeHtml(soldOutText) +
          '</span>';
      }
    }

    


    updateFeaturedImage(src, alt) {
      if (!this.content) return;
      const featuredImage = this.content.querySelector('#quickview-featured-image');
      if (featuredImage) {
        featuredImage.src = src;
        featuredImage.alt = alt || '';
      }
    }

    


    updateAddToCartButton(available, price) {
      if (!this.content) return;
      const addBtn = this.content.querySelector('[data-action="quickview-add-to-cart"]');
      const addBtnText = this.content.querySelector('.quickview-add-to-cart-text');

      if (!addBtn) return;

      addBtn.hidden = price === 0 && available;
      if (price === 0 && available) {
        addBtn.disabled = true;
      } else if (available) {
        addBtn.disabled = false;
        if (addBtnText) addBtnText.textContent = ThemeUtils.t('add_to_cart');
      } else {
        addBtn.disabled = true;
        if (addBtnText) addBtnText.textContent = ThemeUtils.t('temporarily_sold_out');
      }
    }

    



    


    ensureFirstVariantSelected() {
      if (!this.content) return;
      const variantPicker = this.content.querySelector('product-variant-picker');
      if (!variantPicker) return;

      
      if (typeof variantPicker.selectFirstAvailableVariant === 'function') {
        variantPicker.selectFirstAvailableVariant();
      } else {
        
        const pickerItems = variantPicker.querySelectorAll('product-variant-picker-item');
        pickerItems.forEach(function(item) {
          
          const checkedRadio = item.querySelector('input[type="radio"]:checked');
          if (!checkedRadio) {
            
            const radios = item.querySelectorAll('input[type="radio"]');
            for (let radio of radios) {
              const itemEl = radio.closest('.variant-picker__item');
              if (itemEl && !itemEl.classList.contains('sold_out')) {
                radio.checked = true;
                
                radio.dispatchEvent(new Event('change', { bubbles: true }));
                break;
              }
            }
            
            if (radios.length > 0 && !item.querySelector('input[type="radio"]:checked')) {
              radios[0].checked = true;
              radios[0].dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
        });
      }
    }

    


    initializeQuantitySelector() {
      if (!this.content) return;
      const quantitySelector = this.content.querySelector('quantity-selector');
      if (quantitySelector && quantitySelector.connectedCallback) {
        quantitySelector.connectedCallback();
      }
    }

    


    async handleAddToCart() {
      
      if (!this.currentVariantId) {
        
        const quickviewProduct = themeConfig.quickview ? themeConfig.quickview.data : null;
        if (quickviewProduct && quickviewProduct.variants && quickviewProduct.variants.length > 0) {
          const firstAvailable = quickviewProduct.variants.find(function(v) {
            return v.available;
          });
          const selectedVariant = firstAvailable || quickviewProduct.variants[0];
          this.currentVariantId = selectedVariant.id;
        }
      }

      if (!this.currentVariantId) {
        if (typeof showToast === 'function') showToast(ThemeUtils.t('select_options'), 'error');
        return;
      }

      
      const quantityInput = this.content ? this.content.querySelector('quantity-selector input') : null;
      const quantity = quantityInput ? parseInt(quantityInput.value) || 1 : 1;

      
      const addBtn = this.content ? this.content.querySelector('[data-product-add]') : null;
      const addBtnText = this.content ? this.content.querySelector('[data-add-text]') : null;
      const originalText = addBtnText ? addBtnText.textContent : '';

      
      if (addBtn) {
        addBtn.disabled = true;
        if (addBtnText) addBtnText.textContent = ThemeUtils.t('cart_adding');
      }

      try {
        await ThemeUtils.addToCart({
          id: this.currentVariantId,
          quantity: quantity
        });

        
        this.close();

      } catch (error) {
        console.error('Add to cart error:', error);
        if (typeof showToast === 'function') showToast(ThemeUtils.t('cart_add_error'), 'error');
      } finally {
        
        if (addBtn) {
          addBtn.disabled = false;
          if (addBtnText) addBtnText.textContent = originalText;
        }
      }
    }

    


    showLoading() {
      if (this.loading) {
        this.loading.classList.remove('hidden');
      }
      if (this.content) {
        this.content.classList.add('hidden');
      }
    }

    


    hideLoading() {
      if (this.loading) {
        this.loading.classList.add('hidden');
      }
      if (this.content) {
        this.content.classList.remove('hidden');
      }
    }

    initializeSwiper() {
      if (!this.content || typeof Swiper === 'undefined') return;

      var self = this;
      var mainEl = this.content.querySelector('.quickview-product__slider');
      var thumbsEl = this.content.querySelector('.quickview-product__thumbs');

      if (!mainEl) return;

      
      var thumbsSwiper = null;
      if (thumbsEl) {
        thumbsSwiper = new Swiper(thumbsEl, {
          spaceBetween: 8,
          slidesPerView: 4.5,
          freeMode: true,
          watchSlidesProgress: true,
          slideToClickedSlide: true,
          breakpoints: {
            768: {
              slidesPerView: 4.5,
              spaceBetween: 10
            }
          }
        });
      }

      
      this.quickviewSwiper = new Swiper(mainEl, {
        slidesPerView: 1,
        spaceBetween: 10,
        loop: false,
        navigation: {
          nextEl: mainEl.querySelector('.swiper-button-next'),
          prevEl: mainEl.querySelector('.swiper-button-prev')
        },
        thumbs: { swiper: thumbsSwiper }
      });
    }
  }
  customElements.define('quickview-modal', QuickviewModal);

  
  function openQuickview(productHandle) {
    const quickviewModal = document.querySelector('quickview-modal');
    if (quickviewModal) {
      quickviewModal.open(productHandle);
    }
  }
  window.openQuickview = openQuickview;

  
  document.addEventListener('DOMContentLoaded', function() {
    document.addEventListener('click', function(e) {
      const quickviewBtn = e.target.closest('[data-action="open-quickview"]');
      if (quickviewBtn) {
        e.preventDefault();
        var productHandleEl = quickviewBtn.closest('[data-product-handle]');
        const productHandle = quickviewBtn.dataset.productHandle || (productHandleEl ? productHandleEl.dataset.productHandle : null);
        if (productHandle) {
          openQuickview(productHandle);
        }
      }
    });
  });

  
  
  

  class ProductCard extends HTMLElement {
    connectedCallback() {}
  }
  customElements.define('product-card', ProductCard);
  class QuickviewVariantPicker extends ProductVariantPicker {
    constructor() {
      super();
    }

    init(productData) {
      if (this._quickviewInitialized) return;

      var product = productData || null;
      var modal = this.closest('quickview-modal');
      var scriptTag = this.querySelector('script[type="application/json"]') || (modal ? modal.querySelector('#quickview-product-json') : null);
      if (scriptTag && scriptTag.textContent) {
        try {
          product = JSON.parse(scriptTag.textContent.trim());
        } catch (e) {
          console.warn('QuickviewVariantPicker: Failed to parse JSON', e);
        }
      }
      if (!product) return;

      
      this.selects = this.querySelectorAll('quickview-variant-picker-item');
      if (this.selects.length == 0) return;
      if (!product.variants || !Array.isArray(product.variants) || product.variants.length === 0) return;
      if (!product.options || !Array.isArray(product.options) || product.options.length === 0) return;

      this.variants = product.variants;
      this.optionsCount = product.options.length;
      this._quickviewInitialized = true;

      var self = this;
      this.querySelectorAll('input[type="radio"]').forEach(function(input) {
        input.addEventListener('change', function() {
          self.handleChange();
          self.updateSelectedValueDisplay();
        });
      });

      var emptySelectedValues = Array(this.optionsCount).fill(null);
      this.updateAvailability(emptySelectedValues);

      setTimeout(function() {
        self.selectFirstAvailableVariant();
        setTimeout(function() {
          var selectedValues = Array.from(self.selects).map(function(select) {
            var checkedInput = select.querySelector('input[type="radio"]:checked');
            return checkedInput ? checkedInput.value : null;
          });
          self.updateAvailability(selectedValues);
          self.updateSelectedValueDisplay();
        }, 50);
      }, 100);
    }

    
    handleChange() {
      if (!this.selects || this.selects.length === 0) return;
      if (!this.variants || !Array.isArray(this.variants)) return;

      var selectedValues = Array.from(this.selects).map(function(select) {
        var checkedInput = select.querySelector('input[type="radio"]:checked');
        return checkedInput ? checkedInput.value : null;
      });

      this.updateAvailability(selectedValues);
      if (selectedValues.includes(null)) return;

      var matched = this.variants.find(function(variant) {
        if (!variant) return false;
        return selectedValues.every(function(val, idx) {
          return val == variant['option' + (idx + 1)];
        });
      });

      this.dispatchEvent(new CustomEvent('quickview:variant_change', {
        detail: matched || null,
        bubbles: true,
      }));
    }
  }
  customElements.define('quickview-variant-picker', QuickviewVariantPicker);

  class QuickviewVariantPickerItem extends HTMLElement {
    constructor() {
      super();
    }
  }
  customElements.define('quickview-variant-picker-item', QuickviewVariantPickerItem);

  class QuantitySelector extends HTMLElement {
    constructor() {
      super();
    }

    connectedCallback() {
      
      if (this._initialized) return;
      this._initialized = true;

      this.input = this.querySelector('input');
      if (!this.input) return;

      this.min = parseInt(this.input.min) || 1;
      this.step = parseInt(this.input.step) || 1;

      var self = this;
      this.input.addEventListener('change', function() {
        self.handleInputChange();
      });
      this.querySelectorAll('[data-action]').forEach(function(button) {
        button.addEventListener('click', function(e) {
          self.handleButtonClick(e);
        });
      });
      this.onButtonUpdates();
    }

    handleButtonClick(event) {
      event.preventDefault();
      var previousValue = parseInt(this.input.value);
      var action = event.currentTarget.dataset.action;

      if (action === 'increase') {
        this.input.stepUp();
      } else if (action === 'decrease') {
        var currentValue = parseInt(this.input.value) || this.min;
        if (currentValue < this.min) this.input.value = this.min;
        else this.input.stepDown();
      }
      var current = parseInt(this.input.value);
      if (previousValue !== current) this.handleInputChange();
    }

    handleInputChange(event) {
      var currentValue = parseInt(this.input.value);
      if (isNaN(currentValue) || currentValue < this.min) {
        this.input.value = this.min;
      }
      this.onButtonUpdates();

      var lineItemEl = this.closest('[data-line-item]');
      var lineItem = lineItemEl ? parseInt(lineItemEl.dataset.lineItem) : null;

      this.dispatchEvent(new CustomEvent(themeConfig.cart.events.quantity_changed, {
        bubbles: true,
        detail: {
          line: lineItem,
          quantity: parseInt(this.input.value)
        }
      }));
    }

    onButtonUpdates() {
      var decreaseBtn = this.querySelector('[data-action="decrease"]');
      if (decreaseBtn) {
        var currentValue = parseInt(this.input.value) || this.min;
        decreaseBtn.disabled = currentValue <= this.min;
      }
    }
  }
  customElements.define('quantity-selector', QuantitySelector);

})();
