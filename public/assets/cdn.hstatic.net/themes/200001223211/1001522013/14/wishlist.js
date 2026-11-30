class WishlistManager extends HTMLElement {
  constructor() {
    super();
    this.storageKey = 'rb_wishlist';
  }

  connectedCallback() {
    if (this._initialized) return;
    this._initialized = true;

    var self = this;
    this._onClick = function(e) {
      var btn = e.target.closest('[data-action="add-wishlist"]');
      if (!btn) return;
      e.preventDefault();
      var productId = btn.dataset.productId;
      var productHandle = btn.dataset.productHandle || '';
      if (!productId) return;
      self.toggleWishlist(productId, productHandle);
    };

    this.initEventListeners();
    this.updateAllWishlistStates();
    this.updateWishlistCount();
    this.setupWishlistPage();
  }

  disconnectedCallback() {
    document.removeEventListener('click', this._onClick);
    this._initialized = false;
  }

  initEventListeners() {
    document.addEventListener('click', this._onClick);
  }

  readStoredList(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return [];
      var data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  getWishlist() {
    return this.readStoredList(this.storageKey);
  }

  saveWishlist(items) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(items));
      return true;
    } catch (error) {
      console.error('Wishlist save error:', error);
      return false;
    }
  }

  isInWishlist(productId) {
    return this.getWishlist().some(function(item) {
      if (typeof item === 'string') return item === String(productId);
      return item.id === String(productId);
    });
  }

  getProductIds() {
    return this.getWishlist().map(function(item) {
      if (typeof item === 'string') return item;
      return item.id;
    });
  }

  getProductHandles() {
    return this.getWishlist()
      .filter(function(item) { return item.handle; })
      .map(function(item) { return item.handle; });
  }

  addToWishlist(productId, handle) {
    var wishlist = this.getWishlist();
    var exists = wishlist.some(function(item) {
      var itemId = typeof item === 'string' ? item : item.id;
      return itemId === String(productId);
    });
    if (!exists) {
      wishlist.push({ id: String(productId), handle: handle || '' });
      return this.saveWishlist(wishlist);
    }
    return false;
  }

  removeFromWishlist(productId) {
    var wishlist = this.getWishlist();
    var newList = wishlist.filter(function(item) {
      var itemId = typeof item === 'string' ? item : item.id;
      return itemId !== String(productId);
    });
    if (newList.length !== wishlist.length) {
      return this.saveWishlist(newList);
    }
    return false;
  }

  toggleWishlist(productId, handle) {
    var isIn = this.isInWishlist(productId);
    var changed = isIn ? this.removeFromWishlist(productId) : this.addToWishlist(productId, handle);

    if (changed) {
      if (typeof showToast === 'function') {
        var msg = isIn ? ThemeUtils.t('wishlist_msg_removed') : ThemeUtils.t('wishlist_msg_added');
        showToast(msg, 'success');
      }
      this.updateAllWishlistStates();
      this.updateWishlistCount();
      this.dispatchWishlistChangeEvent(productId);
    }
  }

  updateButtonState(btn, isActive) {
    var iconUse = btn.querySelector('use');
    btn.classList.toggle('is-active', isActive);
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');

    var label = isActive ? ThemeUtils.t('wishlist_btn_remove') : ThemeUtils.t('wishlist_btn_add');
    btn.setAttribute('title', label);
    btn.setAttribute('aria-label', label);

    if (iconUse) {
      var iconId = isActive ? '#icon-heart-filled' : '#icon-heart';
      iconUse.setAttribute('href', iconId);
      iconUse.setAttribute('xlink:href', iconId);
    }
  }

  updateAllWishlistStates() {
    var self = this;
    document.querySelectorAll('[data-action="add-wishlist"]').forEach(function(btn) {
      var productId = btn.dataset.productId;
      self.updateButtonState(btn, productId && self.isInWishlist(productId));
    });
  }

  updateWishlistCount() {
    var count = this.getWishlist().length;
    var badges = document.querySelectorAll('.wishlist-count, [data-wishlist-count]');
    badges.forEach(function(badge) {
      badge.textContent = count;
      badge.classList.toggle('hidden', count === 0);
      badge.style.display = count > 0 ? '' : 'none';
    });
  }

  dispatchWishlistChangeEvent(productId) {
    window.dispatchEvent(new CustomEvent('wishlist-changed', {
      detail: {
        wishlist: this.getWishlist(),
        productId: productId
      }
    }));
  }

  setupWishlistPage() {
    var productsContainer = document.querySelector('.wishlist-page__products');
    var emptyState = document.querySelector('.wishlist-page__empty');
    var status = document.querySelector('.rb-wishlist__status');
    if (!productsContainer || !emptyState) return;

    var showEmpty = function() {
      emptyState.hidden = false;
      productsContainer.hidden = true;
      if (status) status.hidden = true;
    };

    var showProducts = function() {
      emptyState.hidden = true;
      productsContainer.hidden = false;
      if (status) status.hidden = true;
    };

    var entries = this.getWishlist().map(function(item) {
      if (typeof item === 'string' || typeof item === 'number') return { id: String(item), handle: '' };
      return { id: String(item.id || ''), handle: item.handle || '' };
    }).filter(function(item) {
      return item.id !== '' || item.handle !== '';
    });

    if (entries.length === 0) {
      showEmpty();
      return;
    }

    var self = this;
    Promise.all(entries.map(function(item) {
      var filter = item.handle
        ? 'handle:product=' + encodeURIComponent(item.handle)
        : 'id:product=' + encodeURIComponent(item.id);
      return fetch('/search?q=filter=(' + filter + ')&view=product')
        .then(function(response) { return response.text(); })
        .then(function(html) { return html && (html.includes('rb-card') || html.includes('product-card')) ? html.trim() : null; })
        .catch(function() { return null; });
    })).then(function(results) {
      var cards = results.filter(Boolean);
      if (!cards.length) {
        showEmpty();
        return;
      }
      productsContainer.innerHTML = cards.map(function(html) {
        return '<li class="rb-wishlist__item">' + html + '</li>';
      }).join('');
      showProducts();
      self.updateAllWishlistStates();
    }).catch(function(error) {
      console.error('Wishlist load error:', error);
      showEmpty();
    });

    window.addEventListener('wishlist-changed', function(event) {
      var removedId = event.detail && event.detail.productId;
      if (removedId) {
        var button = productsContainer.querySelector('[data-product-id="' + removedId + '"]');
        var card = button && button.closest('.rb-wishlist__item');
        if (card) card.remove();
      }
      if (self.getWishlist().length === 0 || productsContainer.children.length === 0) showEmpty();
    });
  }
}

customElements.define('wishlist-manager', WishlistManager);
