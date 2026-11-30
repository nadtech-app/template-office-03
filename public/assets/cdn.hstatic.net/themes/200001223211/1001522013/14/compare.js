class CompareManager extends HTMLElement {
  constructor() {
    super();
    this.storageKey = 'rb_compare';
    this.limit = Number(window.themeConfig && window.themeConfig.compareMaxItems) || 4;
    this.items = [];
    this.isExpanded = false;
    this.lastTrigger = null;
    this.handleDocumentClick = this.handleDocumentClick.bind(this);
    this.handleKeydown = this.handleKeydown.bind(this);
  }

  connectedCallback() {
    this.items = this.readStoredList(this.storageKey);
    this.render();
    this.cacheElements();
    this.bindEvents();
    this.hydrateStoredItems();
    this.syncUI();
    this.setupComparePage();
  }

  disconnectedCallback() {
    document.removeEventListener('click', this.handleDocumentClick);
    document.removeEventListener('keydown', this.handleKeydown);
  }

  bindEvents() {
    document.addEventListener('click', this.handleDocumentClick);
    document.addEventListener('keydown', this.handleKeydown);

    if (this.drawerToggle) {
      this.drawerToggle.addEventListener('click', () => {
        this.toggleDrawer();
      });
    }

    if (this.clearButton) {
      this.clearButton.addEventListener('click', () => {
        this.clearCompare();
      });
    }

    if (this.modalOverlay) {
      this.modalOverlay.addEventListener('click', () => this.closeModal());
    }

    if (this.modalClose) {
      this.modalClose.addEventListener('click', () => this.closeModal());
    }
  }

  handleDocumentClick(e) {
    var compareBtn = e.target.closest('[data-action="add-compare"]');
    if (compareBtn) {
      e.preventDefault();
      var productId = compareBtn.dataset.productId;
      var handle = compareBtn.dataset.productHandle || '';
      if (!productId || !handle) return;
      this.lastTrigger = compareBtn;
      this.toggleCompare(productId, handle, compareBtn);
      return;
    }

    var removeBtn = e.target.closest('[data-action="remove-compare"]');
    if (removeBtn) {
      e.preventDefault();
      var removeId = removeBtn.dataset.productId;
      if (!removeId) return;
      this.removeFromCompare(removeId);
      return;
    }

    var clearBtn = e.target.closest('[data-action="clear-compare"]');
    if (clearBtn) {
      e.preventDefault();
      this.clearCompare();
      return;
    }

    var viewBtn = e.target.closest('[data-action="open-compare-modal"]');
    if (viewBtn) {
      e.preventDefault();
      if (this.items.length >= 2) {
        this.openModal(viewBtn);
      } else {
        this.showToast(ThemeUtils.t('compare_err_min_items'), 'info');
      }
    }
  }

  handleKeydown(e) {
    if (e.key === 'Escape' && this.modal && this.modal.classList.contains('is-active')) {
      this.closeModal();
    }
  }

  readStoredList(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return [];
      var data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      return [];
    }
  }

  saveCompare(items) {
    this.items = items;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(items));
    } catch (e) {}
  }

  isInCompare(productId) {
    return this.items.some(function(item) {
      return item && String(item.id) === String(productId);
    });
  }

  async hydrateStoredItems() {
    var self = this;
    var itemsToHydrate = this.items.filter(function(item) {
      return item && item.handle && (!item.title || !item.url);
    });
    if (!itemsToHydrate.length) return;

    var hydrated = await Promise.all(itemsToHydrate.map(function(item) {
      return self.fetchProductData(item.handle).catch(function() { return null; });
    }));

    if (!hydrated.some(Boolean)) return;

    var merged = this.items.map(function(item) {
      var replacement = hydrated.find(function(candidate) {
        return candidate && candidate.handle === item.handle;
      });
      return replacement || item;
    });

    this.saveCompare(merged);
    this.syncUI();
  }

  async toggleCompare(productId, handle, btn) {
    if (this.isInCompare(productId)) {
      this.removeFromCompare(productId);
      return;
    }

    if (this.items.length >= this.limit) {
      this.showToast(ThemeUtils.t('compare_max'), 'warning');
      return;
    }

    this.setLoadingState(btn, true);
    try {
      var product = await this.fetchProductData(handle);
      if (!product) {
        this.showToast(ThemeUtils.t('compare_error'), 'error');
        return;
      }

      var nextItems = this.items.slice();
      nextItems.push(product);
      this.saveCompare(nextItems);
      if (nextItems.length === 1) this.isExpanded = true;
      this.syncUI();
      this.showToast(ThemeUtils.t('compare_toast_added'), 'success');
      this.dispatchChange(product.id);
    } catch (error) {
      this.showToast(ThemeUtils.t('compare_error'), 'error');
    } finally {
      this.setLoadingState(btn, false);
    }
  }

  removeFromCompare(productId) {
    var nextItems = this.items.filter(function(item) {
      return item && String(item.id) !== String(productId);
    });
    this.saveCompare(nextItems);
    this.syncUI();
    this.showToast(ThemeUtils.t('compare_toast_removed'), 'info');
    this.dispatchChange(productId);
  }

  clearCompare() {
    this.saveCompare([]);
    this.isExpanded = false;
    this.syncUI();
    this.closeModal();
    this.showToast(ThemeUtils.t('compare_cleared'), 'info');
    this.dispatchChange(null);
  }

  dispatchChange(productId) {
    window.dispatchEvent(new CustomEvent('compare-changed', {
      detail: {
        items: this.items,
        productId: productId
      }
    }));
  }

  async fetchProductData(handle) {
    var response = await fetch('/search?q=filter=(handle:product=' + encodeURIComponent(handle) + ')&view=quickview');
    if (!response.ok) throw new Error('Compare fetch failed');

    var html = await response.text();
    if (!html) throw new Error('Compare response empty');

    var doc = new DOMParser().parseFromString(html, 'text/html');
    var jsonEl = doc.querySelector('#quickview-product-json');
    if (!jsonEl) throw new Error('Compare JSON missing');

    var raw = JSON.parse(jsonEl.textContent || '{}');
    return this.normalizeProduct(raw);
  }

  normalizeProduct(product) {
    if (!product || !product.handle) throw new Error('Invalid compare product');
    var variants = Array.isArray(product.variants) ? product.variants : [];
    var selectedVariant = product.selected_or_first_available_variant
      || variants.filter(function(v) { return v && v.available !== false; })[0]
      || variants[0]
      || null;
    var comparePrice = selectedVariant && selectedVariant.compare_at_price ? selectedVariant.compare_at_price : null;
    var image = null;

    if (product.featured_image && product.featured_image.src) {
      image = product.featured_image.src;
    } else if (product.images && product.images[0]) {
      image = typeof product.images[0] === 'string' ? product.images[0] : product.images[0].src;
    }

    var variantTitles = variants
      .map(function(variant) { return variant && variant.title ? variant.title : ''; })
      .filter(function(title) { return title && title !== 'Default Title'; });

    var optionsSummary = [];
    if (Array.isArray(product.options)) {
      optionsSummary = product.options.map(function(opt) {
        return typeof opt === 'string' ? opt : (opt.name || '');
      }).filter(Boolean);
    }

    var optionGroups = [];
    optionsSummary.forEach(function(name, index) {
      var seen = {};
      var values = [];
      variants.forEach(function(variant) {
        var value = variant && variant['option' + (index + 1)];
        if (value && !seen[value]) {
          seen[value] = true;
          values.push(String(value));
        }
      });
      if (values.length && !(values.length === 1 && values[0] === 'Default Title')) optionGroups.push({ name: name, values: values });
    });

    return {
      id: String(product.id),
      handle: product.handle,
      title: product.title || '',
      url: product.url || '/products/' + product.handle,
      vendor: product.vendor || '',
      type: product.type || '',
      available: !!product.available,
      image: image,
      price: selectedVariant && typeof selectedVariant.price !== 'undefined' ? selectedVariant.price : (product.price || 0),
      compareAtPrice: comparePrice,
      variants: Array.from(new Set(variantTitles)),
      options: optionsSummary,
      optionGroups: optionGroups
    };
  }

  renderVariantsHtml(item, emptyText) {
    if (item.optionGroups && item.optionGroups.length) {
      return '<div class="compare-variants">' + item.optionGroups.map((group) => {
        return '<div class="compare-variants__group">' +
          '<span class="compare-variants__name">' + this.escapeHtml(group.name) + '</span>' +
          '<span class="compare-variants__values">' + group.values.map((value) => '<span class="compare-variants__chip">' + this.escapeHtml(value) + '</span>').join('') + '</span>' +
        '</div>';
      }).join('') + '</div>';
    }
    return this.escapeHtml(item.variants && item.variants.length ? item.variants.join(', ') : emptyText);
  }

  setLoadingState(btn, isLoading) {
    if (!btn) return;
    btn.disabled = isLoading;
    btn.setAttribute('aria-busy', isLoading ? 'true' : 'false');
  }

  toggleDrawer() {
    if (this.items.length === 0) return;
    this.isExpanded = !this.isExpanded;
    this.syncDrawerState();
  }

  openModal(trigger) {
    if (!this.modal || this.items.length < 2) return;
    this.lastTrigger = trigger || this.lastTrigger;
    this.renderModalContent();
    this.modal.classList.add('is-active');
    this.modal.removeAttribute('hidden');
    if (window.ThemeUtils && ThemeUtils.lockScroll) ThemeUtils.lockScroll();
    if (this.modalClose) this.modalClose.focus();
  }

  closeModal() {
    if (!this.modal || !this.modal.classList.contains('is-active')) return;
    this.modal.classList.remove('is-active');
    this.modal.setAttribute('hidden', 'hidden');
    if (window.ThemeUtils && ThemeUtils.unlockScroll) ThemeUtils.unlockScroll();
    if (this.lastTrigger && typeof this.lastTrigger.focus === 'function') {
      try { this.lastTrigger.focus(); } catch (e) {}
    }
  }

  formatPrice(price) {
    return ThemeUtils.formatMoney(price);
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  updateButtonState(btn, isActive) {
    btn.classList.toggle('is-active', isActive);
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    var label = isActive ? ThemeUtils.t('compare_remove_label') : ThemeUtils.t('compare_add_label');
    btn.setAttribute('title', label);
    btn.setAttribute('aria-label', label);
  }

  updateAllButtonStates() {
    var self = this;
    document.querySelectorAll('[data-action="add-compare"]').forEach(function(btn) {
      var productId = btn.dataset.productId;
      self.updateButtonState(btn, productId && self.isInCompare(productId));
    });
  }

  syncDrawerState() {
    if (!this.drawer) return;
    this.drawer.classList.toggle('is-expanded', this.isExpanded && this.items.length > 0);
    if (this.drawerToggle) {
      this.drawerToggle.setAttribute('aria-expanded', this.isExpanded ? 'true' : 'false');
    }
  }

  syncUI() {
    var count = this.items.length;

    if (this.drawer) {
      if (count === 0) {
        this.drawer.setAttribute('hidden', 'hidden');
        this.drawer.classList.remove('has-items', 'is-expanded');
      } else {
        this.drawer.removeAttribute('hidden');
        this.drawer.classList.add('has-items');
      }
    }

    if (this.compareCount) {
      this.compareCount.textContent = String(count);
    }

    document.querySelectorAll('.compare-count, [data-compare-count]').forEach(function(badge) {
      badge.textContent = String(count);
      badge.classList.toggle('hidden', count === 0);
    });

    if (this.compareButton) {
      this.compareButton.disabled = count < 2;
    }

    this.renderDrawerItems();
    this.renderModalContent();
    this.updateAllButtonStates();
    this.syncDrawerState();
    this.renderComparePageMatrix();
  }

  renderDrawerItems() {
    if (!this.drawerItems) return;
    var cards = this.items.map((item) => {
      var imageHtml = item.image
        ? '<div class="compare-drawer__item-img"><img src="' + this.escapeHtml(item.image) + '" alt="' + this.escapeHtml(item.title) + '" width="60" height="60" loading="lazy" decoding="async"></div>'
        : '<span aria-hidden="true">+</span>';

      return '<div class="compare-drawer__item">' +
        imageHtml +
        '<button type="button" class="compare-drawer__item-remove" data-action="remove-compare" data-product-id="' + this.escapeHtml(item.id) + '" aria-label="' + this.escapeHtml(ThemeUtils.t('compare_remove_label')) + '">×</button>' +
      '</div>';
    });

    var emptySlots = Math.max(0, this.limit - this.items.length);
    for (var i = 0; i < emptySlots; i++) {
      cards.push('<div class="compare-drawer__item compare-drawer__item--empty" aria-hidden="true">+</div>');
    }

    this.drawerItems.innerHTML = cards.join('');
    if (this.drawerEmpty) {
      this.drawerEmpty.textContent = this.items.length > 0 ? '' : ThemeUtils.t('compare_empty');
    }
  }

  renderModalContent() {
    if (!this.modalBody) return;
    if (this.items.length < 2) {
      this.modalBody.innerHTML = '<div class="compare-modal__empty">' + this.escapeHtml(ThemeUtils.t('compare_min')) + '</div>';
      return;
    }

    this.modalBody.innerHTML = this.buildDesktopTable() + this.buildMobileCards();
  }

  buildDesktopTable() {
    var headers = this.items.map((item) => {
      var imageHtml = item.image
        ? '<div class="compare-table__product-image"><img src="' + this.escapeHtml(item.image) + '" alt="' + this.escapeHtml(item.title) + '" width="120" height="120" loading="lazy" decoding="async"></div>'
        : '';
      var compareHtml = item.compareAtPrice && item.compareAtPrice > item.price
        ? '<del class="compare-table__price-compare">' + this.escapeHtml(this.formatPrice(item.compareAtPrice)) + '</del>'
        : '';
      var priceHtml = item.price > 0
        ? '<strong class="compare-table__price">' + this.escapeHtml(this.formatPrice(item.price)) + '</strong>'
        : '<strong class="compare-table__price">' + this.escapeHtml(ThemeUtils.t('contact')) + '</strong>';

      return '<th class="compare-table__product-cell">' +
        '<button type="button" class="compare-table__remove" data-action="remove-compare" data-product-id="' + this.escapeHtml(item.id) + '" aria-label="' + this.escapeHtml(ThemeUtils.t('compare_btn_remove_aria')) + '">×</button>' +
        imageHtml +
        '<a class="compare-table__product-title" href="' + this.escapeHtml(item.url) + '">' + this.escapeHtml(item.title) + '</a>' +
        '<div class="compare-table__price-group">' + priceHtml + compareHtml + '</div>' +
      '</th>';
    }).join('');

    var row = (label, getter) => {
      return '<tr class="compare-table__row">' +
        '<th class="compare-table__label">' + this.escapeHtml(label) + '</th>' +
        this.items.map((item) => '<td>' + getter(item) + '</td>').join('') +
      '</tr>';
    };

    return '<div class="compare-table-wrapper">' +
      '<table class="compare-table">' +
        '<tbody>' +
          '<tr class="compare-table__row compare-table__row--head"><th class="compare-table__label">' + this.escapeHtml(ThemeUtils.t('compare_table_col_model')) + '</th>' + headers + '</tr>' +
          row(ThemeUtils.t('compare_table_col_brand'), (item) => this.escapeHtml(item.vendor || '—')) +
          row(ThemeUtils.t('compare_table_col_type'), (item) => this.escapeHtml(item.type || '—')) +
          row(ThemeUtils.t('compare_table_col_status'), (item) => '<span class="compare-status ' + (item.available ? 'compare-status--in' : 'compare-status--out') + '">' + this.escapeHtml(item.available ? ThemeUtils.t('compare_status_in_stock') : ThemeUtils.t('sold_out')) + '</span>') +
          row(ThemeUtils.t('compare_table_col_variants'), (item) => this.renderVariantsHtml(item, ThemeUtils.t('compare_val_standard'))) +
          row(ThemeUtils.t('compare_table_col_detail'), (item) => '<a class="rb-btn rb-btn--ghost rb-btn--sm" href="' + this.escapeHtml(item.url) + '">' + this.escapeHtml(ThemeUtils.t('compare_btn_view_detail_upper')) + '</a>') +
        '</tbody>' +
      '</table>' +
    '</div>';
  }

  buildMobileCards() {
    return '<div class="compare-modal__cards">' + this.items.map((item) => {
      return '<article class="compare-card">' +
        '<div class="compare-card__head">' +
          (item.image ? '<img class="compare-card__image" src="' + this.escapeHtml(item.image) + '" alt="' + this.escapeHtml(item.title) + '" width="80" height="80" loading="lazy" decoding="async">' : '') +
          '<div class="compare-card__head-copy">' +
            '<a class="compare-card__title" href="' + this.escapeHtml(item.url) + '">' + this.escapeHtml(item.title) + '</a>' +
            '<p class="compare-card__price">' + this.escapeHtml(item.price ? this.formatPrice(item.price) : ThemeUtils.t('contact')) + '</p>' +
          '</div>' +
        '</div>' +
        '<dl class="compare-card__meta">' +
          '<div class="compare-card__row"><dt>' + this.escapeHtml(ThemeUtils.t('compare_card_label_vendor')) + '</dt><dd>' + this.escapeHtml(item.vendor || '—') + '</dd></div>' +
          '<div class="compare-card__row"><dt>' + this.escapeHtml(ThemeUtils.t('compare_card_label_type')) + '</dt><dd>' + this.escapeHtml(item.type || '—') + '</dd></div>' +
          '<div class="compare-card__row"><dt>' + this.escapeHtml(ThemeUtils.t('compare_card_label_status')) + '</dt><dd>' + this.escapeHtml(item.available ? ThemeUtils.t('compare_status_in_stock') : ThemeUtils.t('sold_out')) + '</dd></div>' +
          '<div class="compare-card__row"><dt>' + this.escapeHtml(ThemeUtils.t('compare_card_label_options')) + '</dt><dd>' + this.renderVariantsHtml(item, ThemeUtils.t('compare_val_standard')) + '</dd></div>' +
        '</dl>' +
        '<a class="rb-btn rb-btn--ghost rb-btn--full" href="' + this.escapeHtml(item.url) + '">' + this.escapeHtml(ThemeUtils.t('compare_btn_view_detail')) + '</a>' +
      '</article>';
    }).join('') + '</div>';
  }

  setupComparePage() {
    var pageMatrixWrap = document.querySelector('.rb-compare-page__matrix-wrap');
    var pageEmpty = document.querySelector('.rb-compare-page__empty');
    var pageStatus = document.querySelector('.rb-compare-page__status');
    if (!pageMatrixWrap || !pageEmpty) return;

    if (pageStatus) pageStatus.hidden = true;
    this.renderComparePageMatrix();

    var self = this;
    window.addEventListener('compare-changed', function() {
      self.renderComparePageMatrix();
    });
  }

  renderComparePageMatrix() {
    var pageMatrixWrap = document.querySelector('.rb-compare-page__matrix-wrap');
    var pageEmpty = document.querySelector('.rb-compare-page__empty');
    var tableBody = document.querySelector('.rb-compare-table__body');
    if (!pageMatrixWrap || !pageEmpty || !tableBody) return;

    if (this.items.length === 0) {
      pageEmpty.hidden = false;
      pageMatrixWrap.hidden = true;
      return;
    }

    pageEmpty.hidden = true;
    pageMatrixWrap.hidden = false;

    var headers = this.items.map((item) => {
      var imageHtml = item.image
        ? '<div class="rb-compare-table__product-image"><img src="' + this.escapeHtml(item.image) + '" alt="' + this.escapeHtml(item.title) + '" width="140" height="140" loading="lazy" decoding="async"></div>'
        : '';
      var compareHtml = item.compareAtPrice && item.compareAtPrice > item.price
        ? '<del class="rb-compare-table__price-compare">' + this.escapeHtml(this.formatPrice(item.compareAtPrice)) + '</del>'
        : '';
      var priceHtml = item.price > 0
        ? '<strong class="rb-compare-table__price">' + this.escapeHtml(this.formatPrice(item.price)) + '</strong>'
        : '<strong class="rb-compare-table__price">' + this.escapeHtml(ThemeUtils.t('contact')) + '</strong>';

      return '<th class="rb-compare-table__product-cell">' +
        '<button type="button" class="rb-compare-table__remove" data-action="remove-compare" data-product-id="' + this.escapeHtml(item.id) + '" aria-label="' + this.escapeHtml(ThemeUtils.t('compare_page_btn_remove_aria')) + '">×</button>' +
        imageHtml +
        '<a class="rb-compare-table__product-title" href="' + this.escapeHtml(item.url) + '">' + this.escapeHtml(item.title) + '</a>' +
        '<div class="rb-compare-table__price-group">' + priceHtml + compareHtml + '</div>' +
      '</th>';
    }).join('');

    var row = (label, getter) => {
      return '<tr class="rb-compare-table__row">' +
        '<th class="rb-compare-table__label">' + this.escapeHtml(label) + '</th>' +
        this.items.map((item) => '<td>' + getter(item) + '</td>').join('') +
      '</tr>';
    };

    tableBody.innerHTML =
      '<tr class="rb-compare-table__row rb-compare-table__row--head"><th class="rb-compare-table__label">' + this.escapeHtml(ThemeUtils.t('compare_page_col_model')) + '</th>' + headers + '</tr>' +
      row(ThemeUtils.t('compare_table_col_brand'), (item) => this.escapeHtml(item.vendor || '—')) +
      row(ThemeUtils.t('compare_page_col_type'), (item) => this.escapeHtml(item.type || '—')) +
      row(ThemeUtils.t('compare_page_col_status'), (item) => '<span class="rb-compare-status ' + (item.available ? 'rb-compare-status--in' : 'rb-compare-status--out') + '">' + this.escapeHtml(item.available ? ThemeUtils.t('compare_page_status_in_stock') : ThemeUtils.t('temporarily_sold_out')) + '</span>') +
      row(ThemeUtils.t('compare_page_col_config'), (item) => this.renderVariantsHtml(item, ThemeUtils.t('compare_page_val_standard_config'))) +
      row(ThemeUtils.t('compare_page_col_actions'), (item) => '<a class="rb-btn rb-btn--ghost rb-btn--sm" href="' + this.escapeHtml(item.url) + '">' + this.escapeHtml(ThemeUtils.t('compare_page_btn_view_detail')) + '</a>');
  }

  showToast(message, type) {
    if (typeof window.showToast === 'function') {
      window.showToast(message, type || 'success');
    }
  }

  render() {
    this.innerHTML = `
      <div class="compare-drawer rb-compare-tray" hidden>
        <button type="button" class="compare-drawer__toggle rb-compare-tray__toggle" aria-expanded="false" aria-controls="compare-drawer-body">
          <span class="compare-drawer__toggle-text">${this.escapeHtml(ThemeUtils.t('compare_title'))}</span>
          <span class="compare-count rb-compare-count">0</span>
        </button>
        <div class="compare-drawer__body rb-compare-tray__body" id="compare-drawer-body">
          <div class="compare-drawer__items rb-compare-tray__items"></div>
          <div class="compare-drawer__empty rb-compare-tray__empty"></div>
          <div class="compare-drawer__actions rb-compare-tray__actions">
            <button type="button" class="compare-drawer__btn compare-drawer__btn--compare rb-btn rb-btn--primary rb-btn--sm" data-action="open-compare-modal">${this.escapeHtml(ThemeUtils.t('compare_now'))}</button>
            <button type="button" class="compare-drawer__btn compare-drawer__btn--clear rb-btn rb-btn--ghost rb-btn--sm" data-action="clear-compare">${this.escapeHtml(ThemeUtils.t('compare_clear'))}</button>
          </div>
        </div>
      </div>

      <div class="compare-modal rb-compare-modal" hidden>
        <button type="button" class="compare-modal__overlay rb-compare-modal__overlay" aria-label="${this.escapeHtml(ThemeUtils.t('close'))}" tabindex="-1"></button>
        <div class="compare-modal__content rb-compare-modal__content" role="dialog" aria-modal="true" aria-labelledby="compare-modal-title">
          <div class="compare-modal__header rb-compare-modal__header">
            <h2 class="compare-modal__title rb-compare-modal__title" id="compare-modal-title">${this.escapeHtml(ThemeUtils.t('compare_modal_heading'))}</h2>
            <button type="button" class="compare-modal__close rb-compare-modal__close" aria-label="${this.escapeHtml(ThemeUtils.t('close'))}">×</button>
          </div>
          <div class="compare-modal__body rb-compare-modal__body"></div>
        </div>
      </div>
    `;
  }

  cacheElements() {
    this.drawer = this.querySelector('.compare-drawer');
    this.drawerToggle = this.querySelector('.compare-drawer__toggle');
    this.drawerItems = this.querySelector('.compare-drawer__items');
    this.drawerEmpty = this.querySelector('.compare-drawer__empty');
    this.compareButton = this.querySelector('.compare-drawer__btn--compare');
    this.clearButton = this.querySelector('.compare-drawer__btn--clear');
    this.compareCount = this.querySelector('.compare-count');
    this.modal = this.querySelector('.compare-modal');
    this.modalBody = this.querySelector('.compare-modal__body');
    this.modalOverlay = this.querySelector('.compare-modal__overlay');
    this.modalClose = this.querySelector('.compare-modal__close');
  }
}

customElements.define('compare-manager', CompareManager);
