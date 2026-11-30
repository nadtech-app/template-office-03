(function() {
  'use strict';

  var ThemeUtils = window.ThemeUtils || {
    formatMoney: function(cents) {
      if (typeof formatMoney === 'function') return formatMoney(cents);
      return (cents || 0).toLocaleString('vi-VN') + '₫';
    },
    t: function(key, fallback) {
      if (window.themeConfig && window.themeConfig.strings && window.themeConfig.strings[key]) {
        return window.themeConfig.strings[key];
      }
      return fallback;
    },
    addToCart: function(items) {
      return fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Array.isArray(items) ? { items: items } : items)
      }).then(function(r) { return r.json(); });
    },
    lockScroll: function() {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    },
    unlockScroll: function() {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
  };

  function debounce(fn, wait) {
    var timeout;
    return function() {
      var context = this, args = arguments;
      clearTimeout(timeout);
      timeout = setTimeout(function() {
        fn.apply(context, args);
      }, wait);
    };
  }

  /* =========================================================================
     1. PRODUCT TEMPLATE CUSTOM ELEMENT
     ========================================================================= */
  class ProductTemplate extends HTMLElement {
    constructor() {
      super();
      this.currentVariant = null;
      this.mainSwiper = null;
    }

    connectedCallback() {
      this.cacheElements();
      this.bindEvents();
      this.initTabs();
      this.initCurrentVariant();
      this.initVariantFromURL();
      this.initMedia();
      this.initVideoSlides();
    }

    cacheElements() {
      this.imageEl = this.querySelector('[data-product-featured]');
      this.mediaSliderEl = this.querySelector('.product-template__media-slider, .rb-pdp-gallery__slider');
      this.mediaThumbsEl = this.querySelector('.product-template__media-thumbs, .rb-pdp-gallery__thumbs');
      this.skuItemEl = this.querySelector('[data-product-sku-item]');
      this.skuEl = this.querySelector('[data-product-sku]');
      this.availableEl = this.querySelector('[data-product-available]');
      this.addButtons = this.querySelector('[data-product-add]');
      this.buyButtons = this.querySelector('[data-product-buy]');
      this.notifyButton = this.querySelector('[data-product-notify]');
      this.priceEl = this.querySelector('[data-product-price]');
      this.compareEl = this.querySelector('[data-product-compare]');
      this.saleEl = this.querySelector('[data-product-sale]');
      this.quantitySelector = this.querySelector('quantity-selector, .rb-qty-selector');
      this.quantityInput = this.quantitySelector ? this.quantitySelector.querySelector('input') : null;
    }

    bindEvents() {
      var self = this;
      if (this.addButtons) {
        this.addButtons.addEventListener('click', function(e) { self.handleAddToCart(e); });
      }
      if (this.buyButtons) {
        this.buyButtons.addEventListener('click', function(e) { self.handleBuyNow(e); });
      }

      var zoomBtn = this.querySelector('[data-action="open-lightbox"]');
      if (zoomBtn) {
        zoomBtn.addEventListener('click', function() {
          var lightbox = document.querySelector('product-lightbox');
          if (lightbox && self.mediaSliderEl) {
            var images = self.mediaSliderEl.querySelectorAll('.product-template__media-image, .rb-pdp-gallery__image');
            var imageUrls = Array.from(images).map(function(img) { return img.src; });
            var activeIdx = self.mainSwiper ? self.mainSwiper.activeIndex : 0;
            lightbox.open(imageUrls, activeIdx, zoomBtn);
          }
        });
      }

      if (typeof themeConfig !== 'undefined' && themeConfig.product && themeConfig.product.events) {
        this.addEventListener(themeConfig.product.events.variant_change, function(e) {
          if (e.target.closest('[data-quickview-product]') || e.target.closest('quickview-modal')) {
            return;
          }
          self.currentVariant = e.detail;
          self.refreshUI(e.detail);
          self.updateURLWithVariant(e.detail);
        });
      }
    }

    initCurrentVariant() {
      if (typeof themeConfig !== 'undefined' && themeConfig.product && themeConfig.product.data) {
        var product = themeConfig.product.data;
        if (product && product.variants && product.variants.length > 0) {
          this.currentVariant = product.variants.find(function(v) { return v.selected; }) ||
            product.variants.find(function(v) { return v.available; }) ||
            product.variants[0];

          if (this.currentVariant) {
            this.updatePurchaseButtons(this.currentVariant.available, this.currentVariant.price);
          }
        }
      }
    }

    initVariantFromURL() {
      var self = this;
      try {
        var url = new URL(window.location.href);
        var variantId = url.searchParams.get('variant');
        if (!variantId) return;

        var product = (typeof themeConfig !== 'undefined' && themeConfig.product) ? themeConfig.product.data : null;
        if (!product || !product.variants) return;

        var variant = product.variants.find(function(v) {
          return String(v.id) === String(variantId);
        });

        if (variant) {
          this.currentVariant = variant;
          setTimeout(function() {
            self.selectVariantOptions(variant);
            self.refreshUI(variant);
          }, 100);
        }
      } catch (e) {
        console.warn('Error reading variant from URL:', e);
      }
    }

    selectVariantOptions(variant) {
      var picker = this.querySelector('product-variant-picker');
      if (!picker) return;

      var optionKeys = ['option1', 'option2', 'option3'];
      optionKeys.forEach(function(optionKey) {
        var value = variant[optionKey];
        if (!value) return;

        var inputs = picker.querySelectorAll('input[type="radio"]');
        inputs.forEach(function(input) {
          if (input.value === value && !input.checked) {
            input.checked = true;
            input.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
      });
    }

    updateURLWithVariant(variant) {
      if (!variant || !variant.id) return;
      try {
        var url = new URL(window.location.href);
        url.searchParams.set('variant', variant.id);
        window.history.replaceState({}, '', url.toString());
      } catch (e) {
        // history API fallback
      }
    }

    initTabs() {
      var tabButtons = this.querySelectorAll('.rb-pdp-tabs__btn, .product-template__tab-btn');
      var tabPanels = this.querySelectorAll('.rb-pdp-tabs__panel, .product-template__tab-panel');
      if (tabButtons.length === 0) return;

      var self = this;
      tabButtons.forEach(function(btn) {
        btn.addEventListener('click', function() {
          var targetTab = btn.getAttribute('data-tab');

          tabButtons.forEach(function(b) {
            b.classList.remove('active');
            b.setAttribute('aria-selected', 'false');
          });
          tabPanels.forEach(function(p) { p.classList.remove('active'); });

          btn.classList.add('active');
          btn.setAttribute('aria-selected', 'true');
          var targetPanel = self.querySelector('[data-panel="' + targetTab + '"]');
          if (targetPanel) targetPanel.classList.add('active');
          self.refreshActiveDescriptionToggle();
        });
      });

      this.initDescriptionToggle();
    }

    initDescriptionToggle() {
      var self = this;
      var initToggle = function(wrapper) {
        if (!wrapper) return;
        var toggleBtn = wrapper.querySelector('[data-description-toggle]');
        var descContent = wrapper.querySelector('[data-description-content]');
        if (!toggleBtn || !descContent) return;

        var readmoreEnabled = toggleBtn.getAttribute('data-readmore-enabled') !== 'false';
        var maxHeight = parseInt(toggleBtn.getAttribute('data-max-height'), 10) || 320;
        var moreText = toggleBtn.querySelector('[data-toggle-text-more]');
        var lessText = toggleBtn.querySelector('[data-toggle-text-less]');

        if (!readmoreEnabled) {
          descContent.classList.remove('is-collapsed');
          wrapper.classList.remove('is-collapsed');
          toggleBtn.classList.add('hidden');
          return;
        }

        descContent.style.setProperty('--rb-desc-max-h', maxHeight + 'px');

        var checkHeight = function() {
          if (descContent.scrollHeight > maxHeight + 40) {
            descContent.classList.add('is-collapsed');
            wrapper.classList.add('is-collapsed');
            toggleBtn.classList.remove('hidden');
            toggleBtn.setAttribute('aria-expanded', 'false');
          } else {
            descContent.classList.remove('is-collapsed');
            wrapper.classList.remove('is-collapsed');
            toggleBtn.classList.add('hidden');
          }
        };

        checkHeight();

        toggleBtn.onclick = function() {
          var isCollapsed = descContent.classList.contains('is-collapsed');
          if (isCollapsed) {
            descContent.classList.remove('is-collapsed');
            wrapper.classList.remove('is-collapsed');
            toggleBtn.classList.add('is-expanded');
            toggleBtn.setAttribute('aria-expanded', 'true');
            if (moreText) moreText.classList.add('hidden');
            if (lessText) lessText.classList.remove('hidden');
          } else {
            descContent.classList.add('is-collapsed');
            wrapper.classList.add('is-collapsed');
            toggleBtn.classList.remove('is-expanded');
            toggleBtn.setAttribute('aria-expanded', 'false');
            if (moreText) moreText.classList.remove('hidden');
            if (lessText) lessText.classList.add('hidden');
          }
        };
      };

      this._initDescriptionToggle = initToggle;
      var wrappers = this.querySelectorAll('[data-description-wrapper]');
      for (var i = 0; i < wrappers.length; i++) {
        initToggle(wrappers[i]);
      }
    }

    refreshActiveDescriptionToggle() {
      var self = this;
      if (typeof this._initDescriptionToggle !== 'function') return;
      setTimeout(function() {
        var activePanel = self.querySelector('.rb-pdp-tabs__panel.active, .product-template__tab-panel.active');
        if (activePanel) {
          var wrapper = activePanel.querySelector('[data-description-wrapper]');
          if (wrapper) self._initDescriptionToggle(wrapper);
        }
      }, 100);
    }

    initMedia() {
      if (!this.mediaSliderEl) return;
      var self = this;

      var initSwiper = function() {
        if (typeof Swiper === 'undefined') return;

        var thumbsSwiper = null;
        if (self.mediaThumbsEl) {
          thumbsSwiper = new Swiper(self.mediaThumbsEl, {
            spaceBetween: 10,
            slidesPerView: 4,
            freeMode: true,
            watchSlidesProgress: true,
            slideToClickedSlide: true,
            direction: 'horizontal',
            breakpoints: {
              640: { slidesPerView: 4, spaceBetween: 10 },
              768: { slidesPerView: 5, spaceBetween: 12 },
              1024: { slidesPerView: 4, spaceBetween: 12 }
            }
          });
        }

        self.mainSwiper = new Swiper(self.mediaSliderEl, {
          spaceBetween: 10,
          speed: 300,
          loop: false,
          autoHeight: false,
          navigation: {
            nextEl: self.mediaSliderEl.querySelector('.swiper-button-next'),
            prevEl: self.mediaSliderEl.querySelector('.swiper-button-prev')
          },
          thumbs: {
            swiper: thumbsSwiper
          }
        });

        var counterCurrent = self.mediaSliderEl.querySelector('.rb-pdp-gallery__counter-curr');
        var counterTotal = self.mediaSliderEl.querySelector('.rb-pdp-gallery__counter-total');
        if (counterCurrent) {
          var padCounter = function(n) { return n < 10 ? '0' + n : String(n); };
          var syncCounter = function() {
            counterCurrent.textContent = padCounter(self.mainSwiper.activeIndex + 1);
            if (counterTotal) counterTotal.textContent = padCounter(self.mainSwiper.slides.length);
          };
          syncCounter();
          self.mainSwiper.on('slideChange', syncCounter);
        }
      };

      if (typeof Swiper !== 'undefined') {
        initSwiper();
      } else {
        window.addEventListener('DOMContentLoaded', initSwiper);
      }
    }

    initVideoSlides() {
      var videoSlides = this.querySelectorAll('.rb-pdp-gallery__slide--video, .product-template__media-slide--video');
      videoSlides.forEach(function(slide) {
        var iframe = slide.querySelector('iframe');
        if (!iframe) return;
        var host = slide.getAttribute('data-video-host');
        if (host === 'youtube') {
          var src = iframe.getAttribute('src');
          if (src && !src.includes('enablejsapi=1')) {
            iframe.src = src + (src.includes('?') ? '&' : '?') + 'enablejsapi=1&mute=1';
          }
        }
      });
    }

    refreshUI(variant) {
      if (!variant) return;

      if (this.skuEl) {
        this.skuEl.textContent = variant.sku || '';
      }
      if (this.skuItemEl) {
        this.skuItemEl.hidden = !variant.sku;
      }

      this.updateAvailabilityText(variant.available);
      this.updatePriceDisplay(variant);
      this.updatePurchaseButtons(variant.available, variant.price);
      this.syncGalleryWithVariant(variant);
    }

    updateAvailabilityText(isAvailable) {
      if (!this.availableEl) return;
      if (isAvailable) {
        this.availableEl.className = 'rb-badge rb-badge--stock';
        this.availableEl.innerHTML = '<span class="rb-badge__dot"></span>' + (ThemeUtils.t('product_stock_lab') || '');
      } else {
        this.availableEl.className = 'rb-badge rb-badge--soldout';
        this.availableEl.textContent = ThemeUtils.t('product_sold_out') || '';
      }
    }

    updatePriceDisplay(variant) {
      if (!this.priceEl) return;

      var isContact = (variant.price == 0 || variant.price == null);
      if (isContact) {
        this.priceEl.textContent = ThemeUtils.t('product_contact') || '';
        this.priceEl.classList.add('price-current--contact');
      } else {
        this.priceEl.textContent = ThemeUtils.formatMoney(variant.price);
        this.priceEl.classList.remove('price-current--contact');
      }

      var hasSale = !isContact && variant.compare_at_price && variant.compare_at_price > variant.price;
      if (this.compareEl) {
        if (hasSale) {
          this.compareEl.textContent = ThemeUtils.formatMoney(variant.compare_at_price);
          this.compareEl.classList.add('is-visible');
        } else {
          this.compareEl.textContent = '';
          this.compareEl.classList.remove('is-visible');
        }
      }

      if (this.saleEl) {
        if (hasSale) {
          var ratio = Math.round(((variant.compare_at_price - variant.price) * 100) / variant.compare_at_price);
          var savingAmount = variant.compare_at_price - variant.price;
          this.saleEl.textContent = (ThemeUtils.t('product_sale_saving') || '').replace('[ratio]', ratio).replace('[saving]', ThemeUtils.formatMoney(savingAmount));
          this.saleEl.classList.add('is-visible');
        } else {
          this.saleEl.textContent = '';
          this.saleEl.classList.remove('is-visible');
        }
      }
    }

    updatePurchaseButtons(isAvailable, price) {
      var isContact = (price == 0 || price == null);

      if (this.addButtons) {
        this.addButtons.hidden = !isAvailable || isContact;
        this.addButtons.disabled = !isAvailable;
      }

      if (this.buyButtons) {
        this.buyButtons.hidden = !isAvailable;
        var btnContent = this.buyButtons.querySelector('span:not(.button-spinner)');
        if (isContact) {
          this.buyButtons.classList.add('contact-link');
          if (btnContent) btnContent.textContent = ThemeUtils.t('product_btn_contact') || '';
        } else {
          this.buyButtons.classList.remove('contact-link');
          if (btnContent) btnContent.textContent = ThemeUtils.t('product_btn_buynow') || '';
        }
      }

      if (this.notifyButton) {
        this.notifyButton.hidden = isAvailable;
      }
    }

    syncGalleryWithVariant(variant) {
      if (!variant || !variant.image || !this.mainSwiper) return;
      var imgSrc = typeof variant.image === 'string' ? variant.image : (variant.image.src || variant.image.url);
      if (!imgSrc) return;

      var cleanSrc = imgSrc.split('?')[0].split('/').pop();
      var slides = this.mediaSliderEl.querySelectorAll('.swiper-slide');
      for (var i = 0; i < slides.length; i++) {
        var slideImg = slides[i].querySelector('img');
        if (slideImg && slideImg.src.includes(cleanSrc)) {
          this.mainSwiper.slideTo(i);
          break;
        }
      }
    }

    async handleAddToCart(e) {
      e.preventDefault();
      var variant = this.currentVariant;
      if (!variant || !variant.available) return;

      var qty = this.quantityInput ? parseInt(this.quantityInput.value, 10) : 1;
      if (isNaN(qty) || qty < 1) qty = 1;

      var btn = this.addButtons;
      var spinner = btn ? btn.querySelector('.button-spinner') : null;
      if (spinner) spinner.classList.remove('hidden');
      if (btn) btn.disabled = true;

      try {
        var cartRes = await ThemeUtils.addToCart({ id: variant.id, quantity: qty });
        if (typeof window.showToast === 'function') {
          window.showToast(ThemeUtils.t('product_added_to_cart'), 'success', 3000);
        }
        if (typeof window.openCartModal === 'function') {
          window.openCartModal(cartRes);
        } else {
          var cartModal = document.querySelector('cart-modal');
          if (cartModal && typeof cartModal.open === 'function') {
            cartModal.open();
          }
        }
      } catch (err) {
        console.error('Add to cart error:', err);
        if (typeof window.showToast === 'function') {
          window.showToast(ThemeUtils.t('product_add_error'), 'error', 3500);
        }
      } finally {
        if (spinner) spinner.classList.add('hidden');
        if (btn) btn.disabled = false;
      }
    }

    async handleBuyNow(e) {
      e.preventDefault();
      var variant = this.currentVariant;
      if (!variant || !variant.available) return;

      var isContact = (variant.price == 0 || variant.price == null);
      if (isContact) {
        var contactLink = this.buyButtons.getAttribute('data-contact-link') || '/pages/lien-he';
        window.location.href = contactLink;
        return;
      }

      var qty = this.quantityInput ? parseInt(this.quantityInput.value, 10) : 1;
      if (isNaN(qty) || qty < 1) qty = 1;

      var btn = this.buyButtons;
      var spinner = btn ? btn.querySelector('.button-spinner') : null;
      if (spinner) spinner.classList.remove('hidden');
      if (btn) btn.disabled = true;

      try {
        await ThemeUtils.addToCart({ id: variant.id, quantity: qty });
        window.location.href = '/checkout';
      } catch (err) {
        console.error('Buy now error:', err);
        window.location.href = '/cart';
      } finally {
        if (spinner) spinner.classList.add('hidden');
        if (btn) btn.disabled = false;
      }
    }
  }
  customElements.define('product-template', ProductTemplate);

  /* =========================================================================
     2. PRODUCT STICKY ADD TO CART
     ========================================================================= */
  class ProductStickyAdd extends HTMLElement {
    constructor() {
      super();
      this.triggerElement = null;
      this.isVisible = false;
      this.scrollThreshold = 0;
    }

    connectedCallback() {
      this.init();
      this.bindScrollEvents();
      this.listenToVariantChanges();
    }

    init() {
      this.triggerElement = document.querySelector('[data-product-buy]');
      if (!this.triggerElement) return;
      this.calculateThreshold();
      this.bindEvents();
    }

    bindScrollEvents() {
      var self = this;
      this._scrollHandler = debounce(function() { self.handleScroll(); }, 15);
      this._resizeHandler = debounce(function() { self.calculateThreshold(); }, 150);

      window.addEventListener('scroll', this._scrollHandler);
      window.addEventListener('resize', this._resizeHandler);
    }

    disconnectedCallback() {
      if (this._scrollHandler) window.removeEventListener('scroll', this._scrollHandler);
      if (this._resizeHandler) window.removeEventListener('resize', this._resizeHandler);
      document.body.classList.remove('rb-sticky-visible');
    }

    listenToVariantChanges() {
      var self = this;
      var productTemplate = document.querySelector('product-template');
      if (productTemplate && typeof themeConfig !== 'undefined' && themeConfig.product && themeConfig.product.events) {
        productTemplate.addEventListener(themeConfig.product.events.variant_change, function(e) {
          self.updateVariant(e.detail);
        });
      }
    }

    calculateThreshold() {
      if (!this.triggerElement) return;
      var rect = this.triggerElement.getBoundingClientRect();
      var scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      this.scrollThreshold = rect.bottom + scrollTop;
    }

    handleScroll() {
      var scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      var shouldShow = scrollTop > this.scrollThreshold + 100;

      if (shouldShow && !this.isVisible) this.show();
      else if (!shouldShow && this.isVisible) this.hide();
    }

    show() {
      this.isVisible = true;
      this.classList.add('is-visible');
      document.body.classList.add('rb-sticky-visible');
    }

    hide() {
      this.isVisible = false;
      this.classList.remove('is-visible');
      document.body.classList.remove('rb-sticky-visible');
    }

    bindEvents() {
      var addBtn = this.querySelector('[data-action="sticky-add-to-cart"]');
      var buyBtn = this.querySelector('[data-action="sticky-buy-now"]');
      var productInfo = this.querySelector('[data-sticky-product-info]');

      if (addBtn) {
        addBtn.addEventListener('click', function() {
          var mainAddBtn = document.querySelector('[data-product-add]');
          if (mainAddBtn) mainAddBtn.click();
        });
      }

      if (buyBtn) {
        buyBtn.addEventListener('click', function() {
          var mainBuyBtn = document.querySelector('[data-product-buy]');
          if (mainBuyBtn) mainBuyBtn.click();
        });
      }

      if (productInfo) {
        productInfo.addEventListener('click', function() {
          var picker = document.querySelector('product-variant-picker');
          if (picker) {
            picker.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
      }
    }

    updateVariant(variant) {
      if (!variant) return;

      var imageEl = this.querySelector('[data-sticky-image]');
      var variantEl = this.querySelector('[data-sticky-variant]');
      var priceEl = this.querySelector('[data-sticky-price] .price-current');
      var compareEl = this.querySelector('[data-sticky-price] .price-compare');
      var addBtn = this.querySelector('[data-action="sticky-add-to-cart"]');
      var buyBtn = this.querySelector('[data-action="sticky-buy-now"]');
      var notifyBtn = this.querySelector('[data-action="open-notify-modal"]');
      var isContact = (variant.price == 0 || variant.price == null);

      if (imageEl && variant.image) {
        var imageSrc = typeof variant.image === 'string' ? variant.image : (variant.image.src || variant.image.url);
        if (imageSrc) imageEl.src = imageSrc;
      }

      if (variantEl) {
        variantEl.textContent = variant.title || '';
      }

      if (priceEl) {
        priceEl.textContent = isContact ? (ThemeUtils.t('product_contact') || '') : ThemeUtils.formatMoney(variant.price);
        priceEl.classList.toggle('price-current--contact', isContact);
      }

      if (compareEl) {
        if (!isContact && variant.compare_at_price && variant.compare_at_price > variant.price) {
          compareEl.textContent = ThemeUtils.formatMoney(variant.compare_at_price);
          compareEl.classList.remove('hidden');
        } else {
          compareEl.classList.add('hidden');
        }
      }

      var isAvailable = variant.available === true;
      if (notifyBtn) notifyBtn.hidden = isAvailable;
      if (addBtn) addBtn.hidden = !isAvailable || isContact;
      if (buyBtn) buyBtn.hidden = !isAvailable;
    }
  }
  customElements.define('product-sticky-add', ProductStickyAdd);

  /* =========================================================================
     3. PRODUCT LIGHTBOX (FULLSCREEN ZOOM)
     ========================================================================= */
  class ProductLightbox extends HTMLElement {
    constructor() {
      super();
      this.images = [];
      this.currentIndex = 0;
    }

    connectedCallback() {
      this.setAttribute('role', 'dialog');
      this.setAttribute('aria-modal', 'true');
      this.setAttribute('aria-label', ThemeUtils.t('product_lightbox_aria') || '');
      this.render();
      this.bindEvents();
      this.bindKeyboardEvents();
    }

    render() {
      this.innerHTML = '<div class="rb-lightbox__overlay" data-action="close"></div>' +
        '<div class="rb-lightbox__content">' +
        '<button class="rb-lightbox__close" data-action="close" aria-label="' + (ThemeUtils.t('product_lightbox_close') || '') + '">' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' +
        '</button>' +
        '<div class="rb-lightbox__view">' +
        '<button class="rb-lightbox__nav rb-lightbox__nav--prev" aria-label="' + (ThemeUtils.t('product_lightbox_prev') || '') + '">' +
        '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>' +
        '</button>' +
        '<img class="rb-lightbox__img" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" alt="' + (ThemeUtils.t('product_lightbox_alt') || '') + '" width="1200" height="1200">' +
        '<button class="rb-lightbox__nav rb-lightbox__nav--next" aria-label="' + (ThemeUtils.t('product_lightbox_next') || '') + '">' +
        '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>' +
        '</button>' +
        '</div>' +
        '</div>';
    }

    bindEvents() {
      var self = this;
      var closeBtns = this.querySelectorAll('[data-action="close"]');
      var prevBtn = this.querySelector('.rb-lightbox__nav--prev');
      var nextBtn = this.querySelector('.rb-lightbox__nav--next');

      closeBtns.forEach(function(b) {
        b.addEventListener('click', function() { self.close(); });
      });

      if (prevBtn) prevBtn.addEventListener('click', function() { self.showImage(self.currentIndex - 1); });
      if (nextBtn) nextBtn.addEventListener('click', function() { self.showImage(self.currentIndex + 1); });
    }

    bindKeyboardEvents() {
      var self = this;
      this._keydownHandler = function(e) {
        if (!self.classList.contains('is-active')) return;
        if (e.key === 'Escape') self.close();
        else if (e.key === 'ArrowLeft') self.showImage(self.currentIndex - 1);
        else if (e.key === 'ArrowRight') self.showImage(self.currentIndex + 1);
      };
      document.addEventListener('keydown', this._keydownHandler);
    }

    disconnectedCallback() {
      if (this._keydownHandler) {
        document.removeEventListener('keydown', this._keydownHandler);
      }
    }

    open(images, index, trigger) {
      this.images = images || [];
      this.currentIndex = index || 0;
      this.showImage(this.currentIndex);
      this.classList.add('is-active');
      ThemeUtils.lockScroll();
      this._trigger = trigger;
      var closeBtn = this.querySelector('.rb-lightbox__close');
      if (closeBtn) closeBtn.focus();
    }

    close() {
      this.classList.remove('is-active');
      ThemeUtils.unlockScroll();
      if (this._trigger && typeof this._trigger.focus === 'function') {
        this._trigger.focus();
      }
    }

    showImage(index) {
      if (!this.images || !this.images.length) return;
      if (index < 0) index = this.images.length - 1;
      if (index >= this.images.length) index = 0;
      this.currentIndex = index;

      var imgEl = this.querySelector('.rb-lightbox__img');
      if (imgEl && this.images[index]) {
        imgEl.src = this.images[index];
      }
    }
  }
  customElements.define('product-lightbox', ProductLightbox);

  /* =========================================================================
     4. PRODUCT FLASH DEAL COUNTDOWN
     ========================================================================= */
  class ProductFlashDeal extends HTMLElement {
    connectedCallback() {
      this.dateStr = this.getAttribute('data-date');
      if (!this.dateStr) {
        this.style.display = 'none';
        return;
      }

      var parsedTime = Date.parse(this.dateStr);
      if (isNaN(parsedTime)) {
        parsedTime = Date.parse(this.dateStr.replace(' ', 'T'));
      }

      if (isNaN(parsedTime)) {
        this.style.display = 'none';
        return;
      }

      this.targetTime = parsedTime;
      this.daysEl = this.querySelector('[data-days]');
      this.hoursEl = this.querySelector('[data-hours]');
      this.minutesEl = this.querySelector('[data-minutes]');
      this.secondsEl = this.querySelector('[data-seconds]');

      this.tick();
      this.timer = setInterval(this.tick.bind(this), 1000);
    }

    disconnectedCallback() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }

    tick() {
      var now = Date.now();
      var diff = this.targetTime - now;

      if (diff <= 0) {
        this.style.display = 'none';
        if (this.timer) {
          clearInterval(this.timer);
          this.timer = null;
        }
        return;
      }

      var days = Math.floor(diff / (1000 * 60 * 60 * 24));
      var hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      var minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      var seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (this.daysEl) this.daysEl.textContent = String(days).padStart(2, '0');
      if (this.hoursEl) this.hoursEl.textContent = String(hours).padStart(2, '0');
      if (this.minutesEl) this.minutesEl.textContent = String(minutes).padStart(2, '0');
      if (this.secondsEl) this.secondsEl.textContent = String(seconds).padStart(2, '0');
    }
  }
  if (!customElements.get('product-flash-deal')) {
    customElements.define('product-flash-deal', ProductFlashDeal);
  }

  /* =========================================================================
     5. BOUGHT TOGETHER BUNDLE
     ========================================================================= */
  class ProductBoughtTogether extends HTMLElement {
    connectedCallback() {
      this.checkboxes = this.querySelectorAll('.rb-pdp-bundle__checkbox');
      this.totalEl = this.querySelector('[data-bundle-total]');
      this.submitBtn = this.querySelector('[data-bundle-submit]');
      this.spinner = this.submitBtn ? this.submitBtn.querySelector('.button-spinner') : null;
      this.content = this.submitBtn ? this.submitBtn.querySelector('.button-content') : null;

      if (!this.checkboxes.length || !this.submitBtn) return;

      this.bindEvents();
      this.updateTotal();
    }

    bindEvents() {
      var self = this;
      this.checkboxes.forEach(function(cb) {
        cb.addEventListener('change', function() { self.updateTotal(); });
      });

      this.submitBtn.addEventListener('click', function(e) {
        e.preventDefault();
        self.handleSubmit();
      });
    }

    updateTotal() {
      var total = 0;
      var checkedCount = 0;
      this.checkboxes.forEach(function(cb) {
        if (cb.checked) {
          var price = parseInt(cb.getAttribute('data-price') || '0', 10);
          total += price;
          checkedCount++;
        }
      });

      if (this.totalEl) {
        this.totalEl.textContent = ThemeUtils.formatMoney(total);
      }

      if (this.submitBtn) {
        this.submitBtn.disabled = (checkedCount === 0);
      }
    }

    async handleSubmit() {
      var checkedBoxes = Array.from(this.checkboxes).filter(function(cb) { return cb.checked; });
      if (!checkedBoxes.length) return;

      var items = checkedBoxes.map(function(cb) {
        return {
          id: parseInt(cb.getAttribute('data-variant-id'), 10),
          quantity: 1
        };
      }).filter(function(item) {
        return !isNaN(item.id) && item.id > 0;
      });

      if (!items.length) return;

      this.setLoading(true);

      try {
        var res = await ThemeUtils.addToCart(items);
        if (typeof window.showToast === 'function') {
          window.showToast(ThemeUtils.t('product_combo_added'), 'success', 3000);
        }
        if (typeof window.openCartModal === 'function') {
          window.openCartModal(res);
        } else {
          var cartModal = document.querySelector('cart-modal');
          if (cartModal && typeof cartModal.open === 'function') cartModal.open();
        }
      } catch (error) {
        console.error('Bought Together error:', error);
        if (typeof window.showToast === 'function') {
          window.showToast(ThemeUtils.t('product_combo_error'), 'error', 3000);
        }
      } finally {
        this.setLoading(false);
      }
    }

    setLoading(isLoading) {
      if (!this.submitBtn) return;
      this.submitBtn.disabled = isLoading;
      if (isLoading) {
        this.submitBtn.classList.add('loading');
        if (this.spinner) this.spinner.classList.remove('hidden');
        if (this.content) this.content.style.opacity = '0';
      } else {
        this.submitBtn.classList.remove('loading');
        if (this.spinner) this.spinner.classList.add('hidden');
        if (this.content) this.content.style.opacity = '';
      }
    }
  }
  if (!customElements.get('product-bought-together')) {
    customElements.define('product-bought-together', ProductBoughtTogether);
  }

  /* =========================================================================
     6. SIZE GUIDE MODAL
     ========================================================================= */
  class SizeGuideModal extends HTMLElement {
    connectedCallback() {
      if (this.hasAttribute('data-initialized')) return;
      this.setAttribute('data-initialized', 'true');
      this.bindEvents();
    }

    bindEvents() {
      var self = this;
      var triggers = document.querySelectorAll('[data-size-guide-trigger]');
      var closeBtns = this.querySelectorAll('[data-action="close"]');

      triggers.forEach(function(btn) {
        btn.addEventListener('click', function(e) {
          e.preventDefault();
          self.open(btn);
        });
      });

      closeBtns.forEach(function(btn) {
        btn.addEventListener('click', function(e) {
          e.preventDefault();
          self.close();
        });
      });

      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && !self.classList.contains('hidden')) {
          self.close();
        }
      });
    }

    open(trigger) {
      this.classList.remove('hidden');
      ThemeUtils.lockScroll();
      this._trigger = trigger;
      var closeBtn = this.querySelector('.rb-modal__close, [data-action="close"]');
      if (closeBtn) closeBtn.focus();
    }

    close() {
      this.classList.add('hidden');
      ThemeUtils.unlockScroll();
      if (this._trigger && typeof this._trigger.focus === 'function') {
        this._trigger.focus();
      }
    }
  }
  if (!customElements.get('size-guide-modal')) {
    customElements.define('size-guide-modal', SizeGuideModal);
  }

  /* =========================================================================
     7. RELATED PRODUCTS CAROUSEL
     ========================================================================= */
  class ProductTemplateRelate extends HTMLElement {
    connectedCallback() {
      this.sliderEl = this.querySelector('.rb-pdp-carousel__slider, .product-template__relate-wrap');
      if (!this.sliderEl) return;
      this.initSwiper();
    }

    initSwiper() {
      var slider = this.sliderEl;
      var slides = slider.querySelectorAll('.swiper-slide');
      if (slides.length === 0) return;

      if (typeof Swiper === 'undefined') {
        setTimeout(this.initSwiper.bind(this), 100);
        return;
      }

      new Swiper(slider, {
        slidesPerView: 2,
        spaceBetween: 12,
        speed: 300,
        navigation: {
          nextEl: this.querySelector('.swiper-button-next'),
          prevEl: this.querySelector('.swiper-button-prev')
        },
        breakpoints: {
          640: { slidesPerView: 2, spaceBetween: 16 },
          768: { slidesPerView: 3, spaceBetween: 16 },
          1024: { slidesPerView: 4, spaceBetween: 20 }
        }
      });
    }
  }
  if (!customElements.get('product-template-relate')) {
    customElements.define('product-template-relate', ProductTemplateRelate);
  }

  /* =========================================================================
     8. RECENTLY VIEWED PRODUCTS (rb_viewed)
     ========================================================================= */
  class ProductViewed extends HTMLElement {
    constructor() {
      super();
      this.storageKey = 'rb_viewed';
      this.limit = parseInt(this.getAttribute('data-limit'), 10) || 12;
    }

    connectedCallback() {
      this.listEl = this.querySelector('.product-viewed__grids, .rb-pdp-carousel__track');
      this.swiperWrap = this.querySelector('.product-viewed__wrap, .rb-pdp-carousel__slider');

      if (typeof themeConfig !== 'undefined' && themeConfig.product && themeConfig.product.data) {
        this.saveCurrentProduct();
      }

      this.loadProducts();
    }

    loadProducts() {
      var self = this;
      if (!this.listEl) return;

      try {
        var viewedProducts = JSON.parse(localStorage.getItem(this.storageKey)) || [];
        var currentHandle = (typeof themeConfig !== 'undefined' && themeConfig.product && themeConfig.product.data)
          ? themeConfig.product.data.handle
          : null;

        var filteredProducts = viewedProducts.filter(function(p) {
          return p && p.handle && p.handle !== currentHandle;
        }).slice(0, this.limit);

        if (filteredProducts.length === 0) {
          this.style.display = 'none';
          return;
        }

        var productPromises = filteredProducts.map(function(p) {
          return self.fetchProductHTML(p.handle);
        });

        Promise.all(productPromises)
          .then(function(productHTMLs) {
            var validHTMLs = productHTMLs.filter(function(html) {
              return html && html.trim();
            });

            if (validHTMLs.length === 0) {
              self.style.display = 'none';
              return;
            }

            self.listEl.innerHTML = validHTMLs.map(function(html) {
              return '<li class="rb-pdp-carousel__slide swiper-slide">' + html + '</li>';
            }).join('');

            self.style.display = '';
            self.initSwiper();
          })
          .catch(function() {
            self.style.display = 'none';
          });
      } catch (error) {
        this.style.display = 'none';
      }
    }

    fetchProductHTML(handle) {
      return fetch('/search?q=filter=(handle:product=' + encodeURIComponent(handle) + ')&view=product')
        .then(function(response) {
          if (!response.ok) return null;
          return response.text();
        })
        .then(function(html) {
          if (html && (html.includes('rb-card') || html.includes('product-card'))) {
            return html.trim();
          }
          return null;
        })
        .catch(function() { return null; });
    }

    saveCurrentProduct() {
      if (typeof themeConfig === 'undefined' || !themeConfig.product || !themeConfig.product.data) return;
      var product = themeConfig.product.data;
      if (!product || !product.handle) return;

      try {
        var viewedProducts = JSON.parse(localStorage.getItem(this.storageKey)) || [];
        viewedProducts = viewedProducts.filter(function(p) {
          return p && p.handle !== product.handle;
        });

        var productImage = product.featured_image;
        if (!productImage && product.images && product.images[0]) {
          productImage = product.images[0].src;
        }

        viewedProducts.unshift({
          handle: product.handle,
          title: product.title,
          image: productImage || null,
          price: product.price,
          compare_at_price: product.compare_at_price,
          url: product.url || '/products/' + product.handle
        });

        if (viewedProducts.length > this.limit) {
          viewedProducts = viewedProducts.slice(0, this.limit);
        }

        localStorage.setItem(this.storageKey, JSON.stringify(viewedProducts));
      } catch (error) {
        console.warn('Error saving viewed product:', error);
      }
    }

    initSwiper() {
      var swiperEl = this.swiperWrap;
      if (!swiperEl) return;

      var slideCount = swiperEl.querySelectorAll('.swiper-slide').length;
      if (slideCount === 0) return;

      if (typeof Swiper === 'undefined') {
        setTimeout(this.initSwiper.bind(this), 100);
        return;
      }

      new Swiper(swiperEl, {
        slidesPerView: 2,
        spaceBetween: 12,
        speed: 300,
        navigation: {
          nextEl: this.querySelector('.swiper-button-next'),
          prevEl: this.querySelector('.swiper-button-prev')
        },
        breakpoints: {
          640: { slidesPerView: 2, spaceBetween: 16 },
          768: { slidesPerView: 3, spaceBetween: 16 },
          1024: { slidesPerView: 4, spaceBetween: 20 }
        }
      });
    }
  }
  if (!customElements.get('product-viewed')) {
    customElements.define('product-viewed', ProductViewed);
  }

})();