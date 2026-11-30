class FacetFilters extends HTMLElement {
  connectedCallback() {
    if (this.dataset.initialized === 'true') return;
    this.dataset.initialized = 'true';

    this.drawer = this.querySelector('#CollectionFilterDrawer');
    this.overlay = this.querySelector('.rb-filter-overlay');
    this.productsContainer = this.querySelector('[data-products-container]') || this.querySelector('.rb-coll-content');
    this.sortSelect = this.querySelector('#SortBy');
    this.clearButton = this.querySelector('[data-action="clear-all-filters"]');
    this.countText = this.querySelector('.rb-coll-toolbar__summary');
    this.layoutSwitcher = this.querySelector('.rb-density-switcher');
    this.chipsContainer = this.querySelector('[data-filter-chips]');
    this.chipsList = this.querySelector('[data-chips-container]');
    this.isLoading = false;
    this.lastTrigger = null;

    this.initLayoutSwitcher();
    this.bindEvents();

    var initialUrlParams = new URLSearchParams(window.location.search);
    this.initialPage = parseInt(initialUrlParams.get('page') || '1', 10) || 1;
    this.initialHadFilter = initialUrlParams.has('price_variant') || initialUrlParams.has('vendor') || initialUrlParams.has('product_type') || initialUrlParams.has('tag') || initialUrlParams.has('available') || initialUrlParams.has('sort_by') || initialUrlParams.has('sortby');
    if (!this.initialHadFilter && this.initialPage === 1) {
      this.initialHtml = this.productsContainer ? this.productsContainer.innerHTML : '';
      this.initialCount = this.countText ? this.countText.innerHTML : '';
    }
    this.updateClearState();
    this.renderChips();

    var self = this;
    window.addEventListener('popstate', function() {
      self.restoreFiltersFromUrl(true, false);
    });

    this.restoreFiltersFromUrl(true, false);
  }

  initLayoutSwitcher() {
    var self = this;
    var validDensities = ['2', '3', '4'];
    var saved = null;
    try {
      saved = localStorage.getItem('rb_grid_density');
    } catch (e) {
      saved = null;
    }

    var serverGrid = this.querySelector('.rb-coll-grid');
    var serverMatch = serverGrid ? serverGrid.className.match(/rb-grid--(2|3|4)\b/) : null;
    var defaultDensity = serverMatch ? serverMatch[1] : '3';
    var initialDensity = (saved && validDensities.indexOf(saved) !== -1) ? saved : defaultDensity;
    this.currentDensity = initialDensity;

    this.applyDensity(initialDensity);

    if (this.layoutSwitcher) {
      this.layoutSwitcher.addEventListener('click', function(e) {
        var btn = e.target.closest('[data-density]');
        if (!btn) return;
        e.preventDefault();
        var selected = btn.dataset.density;
        if (!selected || validDensities.indexOf(selected) === -1) return;

        self.currentDensity = selected;
        try {
          localStorage.setItem('rb_grid_density', selected);
        } catch (err) {}

        self.applyDensity(selected);
      });
    }

    var resizeTimer = null;
    window.addEventListener('resize', function() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function() {
        if (self.currentDensity) {
          self.applyDensity(self.currentDensity);
        }
      }, 100);
    });
  }

  applyDensity(density) {
    var validDensities = ['2', '3', '4'];
    if (validDensities.indexOf(density) === -1) density = '3';

    var isMobile = window.innerWidth <= 767;
    var effectiveDensity = isMobile ? '2' : density;

    var productsGrid = this.querySelector('.rb-coll-grid');
    if (productsGrid) {
      productsGrid.classList.remove('rb-grid--2', 'rb-grid--3', 'rb-grid--4');
      productsGrid.classList.add('rb-grid--' + effectiveDensity);
    }

    if (this.layoutSwitcher) {
      this.layoutSwitcher.querySelectorAll('.rb-density-switcher__btn').forEach(function(btn) {
        var btnDensity = btn.dataset.density;
        var isActive = (btnDensity === density);
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    }
  }

  bindEvents() {
    var self = this;

    this.addEventListener('click', function(e) {
      var actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        var action = actionEl.dataset.action;

        if (action === 'open-filter') {
          e.preventDefault();
          self.lastTrigger = actionEl;
          self.openDrawer();
          return;
        }

        if (action === 'close-filter') {
          e.preventDefault();
          self.closeDrawer();
          return;
        }

        if (action === 'clear-all-filters') {
          e.preventDefault();
          self.clearFilters();
          return;
        }

        if (action === 'remove-chip') {
          e.preventDefault();
          var filterName = actionEl.dataset.filterName;
          var filterValue = actionEl.dataset.filterValue;
          self.removeFilter(filterName, filterValue);
          return;
        }
      }

      var pageLink = e.target.closest('.rb-coll-pagination a');
      if (pageLink) {
        e.preventDefault();
        self.applyFilters(self.extractPageFromHref(pageLink.href));
      }
    });

    if (this.overlay) {
      this.overlay.addEventListener('click', function() {
        self.closeDrawer();
      });
    }

    this.querySelectorAll('.rb-facets__form input[type="checkbox"], .rb-facets__form input[type="radio"]').forEach(function(input) {
      input.addEventListener('change', function() {
        self.applyFilters();
      });
    });

    if (this.sortSelect) {
      this.sortSelect.addEventListener('change', function() {
        self.applyFilters();
      });
    }

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && self.drawer && self.drawer.classList.contains('is-open')) {
        self.closeDrawer();
      }
    });
  }

  openDrawer() {
    if (!this.drawer || this.drawer.classList.contains('is-open')) return;
    this.drawer.classList.add('is-open');
    this.drawer.setAttribute('role', 'dialog');
    this.drawer.setAttribute('aria-modal', 'true');
    if (this.lastTrigger) this.lastTrigger.setAttribute('aria-expanded', 'true');
    if (this.overlay) this.overlay.classList.add('is-visible');
    if (window.ThemeUtils && ThemeUtils.lockScroll) ThemeUtils.lockScroll();
    if (window.ThemeUtils && ThemeUtils.trapFocus) {
      ThemeUtils.trapFocus(this.drawer, this.lastTrigger);
    } else {
      var closeButton = this.drawer.querySelector('[data-action="close-filter"]');
      if (closeButton) closeButton.focus();
    }
  }

  closeDrawer() {
    if (!this.drawer || !this.drawer.classList.contains('is-open')) return;
    this.drawer.classList.remove('is-open');
    this.drawer.removeAttribute('role');
    this.drawer.removeAttribute('aria-modal');
    if (this.lastTrigger) this.lastTrigger.setAttribute('aria-expanded', 'false');
    if (this.overlay) this.overlay.classList.remove('is-visible');
    if (window.ThemeUtils && ThemeUtils.unlockScroll) ThemeUtils.unlockScroll();
    if (window.ThemeUtils && ThemeUtils.releaseFocus) {
      ThemeUtils.releaseFocus(this.drawer);
    } else if (this.lastTrigger) {
      this.lastTrigger.focus();
    }
  }

  getCollectionId() {
    var meta = document.querySelector('meta[name="collection-id"]');
    if (meta && meta.content) return meta.content;
    return window.themeConfig && window.themeConfig.collection && window.themeConfig.collection.id
      ? window.themeConfig.collection.id
      : null;
  }

  getCleanCollectionUrl() {
    try {
      var url = new URL(window.location.href);
      var themeid = url.searchParams.get('themeid');
      if (themeid) {
        return url.pathname + '?themeid=' + encodeURIComponent(themeid);
      }
      return url.pathname;
    } catch (error) {
      return window.location.pathname || '/collections/all';
    }
  }

  activeFilterCount() {
    return this.querySelectorAll('.rb-facets__form input[type="checkbox"]:checked, .rb-facets__form input[type="radio"]:checked').length;
  }

  hasActiveFilters() {
    return this.activeFilterCount() > 0;
  }

  updateClearState() {
    var count = this.activeFilterCount();
    if (this.clearButton) this.clearButton.disabled = this.isLoading || count === 0;
    this.querySelectorAll('[data-filter-count]').forEach(function(badge) {
      badge.textContent = count > 0 ? String(count) : '';
      badge.hidden = count === 0;
    });
  }

  renderChips() {
    if (!this.chipsContainer || !this.chipsList) return;
    var checkedInputs = this.querySelectorAll('.rb-facets__form input:checked');
    if (checkedInputs.length === 0) {
      this.chipsContainer.hidden = true;
      this.chipsList.innerHTML = '';
      return;
    }

    var html = '';
    checkedInputs.forEach(function(input) {
      var labelText = '';
      var parentLabel = input.closest('label');
      if (parentLabel) {
        var textSpan = parentLabel.querySelector('.rb-facet-text');
        labelText = textSpan ? textSpan.textContent.trim() : parentLabel.textContent.trim();
      }
      if (!labelText) labelText = input.value;
      var removeLabelTpl = (window.ThemeUtils && typeof window.ThemeUtils.t === 'function')
        ? ThemeUtils.t('coll_remove_filter_label')
        : (window.themeConfig && window.themeConfig.strings && window.themeConfig.strings.coll_remove_filter_label || '');
      var removeLabel = removeLabelTpl.replace('[label]', labelText);
      html += '<span class="rb-chip">' +
        '<span class="rb-chip__text">' + labelText + '</span>' +
        '<button type="button" class="rb-chip__remove" data-action="remove-chip" data-filter-name="' + input.name + '" data-filter-value="' + encodeURIComponent(input.value) + '" aria-label="' + removeLabel.replace(/"/g, '&quot;') + '">' +
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' +
        '</button>' +
        '</span>';
    });

    this.chipsList.innerHTML = html;
    this.chipsContainer.hidden = false;
  }

  removeFilter(name, valEncoded) {
    var val = decodeURIComponent(valEncoded);
    var input = this.querySelector('.rb-facets__form input[name="' + name + '"][value="' + CSS.escape(val) + '"]');
    if (input) {
      input.checked = false;
      this.applyFilters(1);
    }
  }

  clearFilters() {
    if (this.isLoading) return;

    this.querySelectorAll('.rb-facets__form input[type="checkbox"], .rb-facets__form input[type="radio"]').forEach(function(input) {
      input.checked = false;
    });
    if (this.sortSelect) this.sortSelect.value = '';
    this.updateClearState();
    this.renderChips();
    this.closeDrawer();

    if (this.initialHtml && this.productsContainer && !this.initialHadFilter) {
      this.productsContainer.innerHTML = this.initialHtml;
      if (this.countText && this.initialCount) this.countText.innerHTML = this.initialCount;
      this.applyDensity(this.currentDensity || '3');
      window.history.pushState({}, '', this.getCleanCollectionUrl());
      return;
    }

    this.applyFilters(1, true);
  }

  restoreFiltersFromUrl(shouldApply, shouldPushState) {
    if (shouldApply === undefined) shouldApply = true;
    if (shouldPushState === undefined) shouldPushState = false;
    var params = new URLSearchParams(window.location.search);
    var hasAny = false;

    var sort = params.get('sort_by') || params.get('sortby') || '';
    if (this.sortSelect) {
      this.sortSelect.value = sort;
      if (sort) hasAny = true;
    }

    this.querySelectorAll('.rb-facets__form input[type="checkbox"], .rb-facets__form input[type="radio"]').forEach(function(input) {
      var name = input.name;
      var val = input.value;
      var checked = false;
      var allVals = params.getAll(name);
      if (allVals.indexOf(val) !== -1 || params.get(name) === val) {
        checked = true;
      }
      input.checked = checked;
      if (checked) hasAny = true;
    });

    this.updateClearState();
    this.renderChips();

    if (shouldApply) {
      var page = parseInt(params.get('page') || '1', 10) || 1;
      if (hasAny || this.resultsReplaced || page !== this.initialPage) {
        this.applyFilters(page, shouldPushState);
      }
    }
  }

  buildFilterUrl(sortValue, page) {
    var url = new URL(window.location.href);
    var currentParams = new URLSearchParams();
    var themeid = url.searchParams.get('themeid');
    if (themeid) {
      currentParams.set('themeid', themeid);
    }

    this.querySelectorAll('.rb-facets__form input[type="checkbox"]:checked, .rb-facets__form input[type="radio"]:checked').forEach(function(input) {
      currentParams.append(input.name, input.value);
    });

    if (sortValue) {
      currentParams.set('sort_by', sortValue);
    }
    if (page && page > 1) {
      currentParams.set('page', page);
    }

    var searchStr = currentParams.toString();
    return searchStr ? url.pathname + '?' + searchStr : this.getCleanCollectionUrl();
  }

  pushFilterUrl(sortValue, page) {
    try {
      var targetUrl = this.buildFilterUrl(sortValue, page);
      window.history.pushState({ path: targetUrl }, '', targetUrl);
    } catch (e) {
      console.warn('pushState error:', e);
    }
  }

  buildSearchFilter() {
    var filter = new ThemeSearch.SearchFilter();
    var collectionId = this.getCollectionId();

    if (collectionId && String(collectionId) !== '0') {
      filter.addValue(ThemeSearch.COLLECTION_FIELD, ThemeSearch.COLLECTION_FIELD, collectionId, ThemeSearch.Operators.AND);
    } else {
      filter.addValue(ThemeSearch.COLLECTION_FIELD, ThemeSearch.COLLECTION_FIELD, '>=0', ThemeSearch.Operators.AND);
    }

    this.querySelectorAll('.rb-facets__form input[type="checkbox"]:checked, .rb-facets__form input[type="radio"]:checked').forEach(function(input) {
      var name = input.name;
      var group = name;
      var field = name;
      if (name === 'price_variant') {
        group = ThemeSearch.PRICE_FIELD;
        field = ThemeSearch.PRICE_FIELD;
      }
      var facet = input.closest('facet-filter');
      var operator = facet && facet.dataset.operator === ThemeSearch.Operators.OR
        ? ThemeSearch.Operators.OR
        : ThemeSearch.Operators.AND;
      filter.addValue(group, field, input.value, operator);
    });

    return filter;
  }

  applyFilters(page, shouldPushState) {
    if (shouldPushState === undefined) shouldPushState = true;
    if (this.isLoading) {
      this.pendingApply = { page: page || 1, shouldPushState: shouldPushState };
      return;
    }

    var self = this;
    var hasFilters = this.hasActiveFilters();
    var sortValue = this.sortSelect ? this.sortSelect.value : '';
    page = page || 1;
    this.requestedPage = page;

    if (!hasFilters && !sortValue && page <= 1) {
      if (this.initialHtml && this.productsContainer) {
        this.productsContainer.innerHTML = this.initialHtml;
        if (this.countText && this.initialCount) this.countText.innerHTML = this.initialCount;
        this.applyDensity(this.currentDensity || '3');
        if (shouldPushState) window.history.pushState({}, '', this.getCleanCollectionUrl());
        this.updateClearState();
        this.renderChips();
        return;
      }
    }

    this.isLoading = true;
    this.updateClearState();
    this.renderChips();

    if (!hasFilters) {
      var collectionUrl = this.getCleanCollectionUrl();
      var queryParts = ['view=filter'];
      if (sortValue) queryParts.push('sort_by=' + encodeURIComponent(sortValue));
      if (page > 1) queryParts.push('page=' + page);
      var fetchUrl = collectionUrl + (collectionUrl.indexOf('?') === -1 ? '?' : '&') + queryParts.join('&');

      fetch(fetchUrl)
        .then(function(res) {
          if (!res.ok) throw new Error('Network error: ' + res.status);
          return res.text();
        })
        .then(function(html) {
          self.replaceResults(html, sortValue);
          self.isLoading = false;
          self.updateClearState();
          self.renderChips();
          if (shouldPushState && !self.pendingApply) self.pushFilterUrl(sortValue, page);
          self.runPendingApply();
        })
        .catch(function(err) {
          console.error('Sort/Filter error:', err);
          self.isLoading = false;
          self.updateClearState();
          self.renderChips();
          self.runPendingApply();
        });
      return;
    }

    if (typeof ThemeSearch === 'undefined' || typeof ThemeSearch.SearchFilter === 'undefined') {
      window.location.href = this.getCleanCollectionUrl();
      return;
    }

    var filter = this.buildSearchFilter();

    filter.search({
      view: 'filter',
      page: page,
      sortby: sortValue,
      success: function(html) {
        self.replaceResults(html, sortValue);
        self.isLoading = false;
        self.updateClearState();
        self.renderChips();
        if (shouldPushState && !self.pendingApply) self.pushFilterUrl(sortValue, page);
        self.runPendingApply();
      },
      error: function() {
        self.isLoading = false;
        self.updateClearState();
        self.renderChips();
        self.runPendingApply();
      }
    });
  }

  runPendingApply() {
    var pending = this.pendingApply;
    this.pendingApply = null;
    if (pending) this.applyFilters(pending.page, pending.shouldPushState);
  }

  replaceResults(html, sortValue) {
    if (!this.productsContainer) return;
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var fragment = document.createDocumentFragment();
    var hasInserted = false;

    Array.from(doc.body.children).forEach(function(node) {
      fragment.appendChild(node.cloneNode(true));
      hasInserted = true;
    });

    if (!hasInserted) return;

    this.productsContainer.querySelectorAll('.rb-coll-ajax-meta, .rb-coll-grid, .rb-coll-pagination, .rb-empty-state').forEach(function(node) {
      node.remove();
    });

    this.productsContainer.appendChild(fragment);
    this.resultsReplaced = true;

    var self = this;
    this.productsContainer.querySelectorAll('.rb-coll-pagination a[href]').forEach(function(link) {
      link.setAttribute('href', self.buildFilterUrl(sortValue, self.extractPageFromHref(link.href)));
    });

    if (sortValue) {
      var grid = this.productsContainer.querySelector('.rb-coll-grid');
      if (grid) {
        var items = Array.from(grid.children);
        if (items.length > 1) {
          items.sort(function(a, b) {
            if (sortValue === 'price-ascending' || sortValue === 'price-descending') {
              var priceA = parseFloat((a.querySelector('[data-price]') || {}).dataset && a.querySelector('[data-price]').dataset.price) || 0;
              var priceB = parseFloat((b.querySelector('[data-price]') || {}).dataset && b.querySelector('[data-price]').dataset.price) || 0;
              if (!priceA) {
                var ptextA = (a.querySelector('.rb-card__price-main, .price') || {}).textContent || '';
                priceA = parseInt(ptextA.replace(/\D/g, ''), 10) || 0;
              }
              if (!priceB) {
                var ptextB = (b.querySelector('.rb-card__price-main, .price') || {}).textContent || '';
                priceB = parseInt(ptextB.replace(/\D/g, ''), 10) || 0;
              }
              return sortValue === 'price-ascending' ? priceA - priceB : priceB - priceA;
            }
            if (sortValue === 'title-ascending' || sortValue === 'title-descending') {
              var titleA = ((a.querySelector('.rb-card__title, h3') || {}).textContent || '').trim().toLowerCase();
              var titleB = ((b.querySelector('.rb-card__title, h3') || {}).textContent || '').trim().toLowerCase();
              var cmp = titleA.localeCompare(titleB, 'vi');
              return sortValue === 'title-ascending' ? cmp : -cmp;
            }
            return 0;
          });
          items.forEach(function(item) { grid.appendChild(item); });
        }
      }
    }

    this.updateCountText();
    this.applyDensity(this.currentDensity || '3');
  }

  updateCountText() {
    if (!this.countText || !this.productsContainer) return;
    var container = this.productsContainer;
    if (container.querySelector('.rb-empty-state')) {
      var emptyTpl = (window.ThemeUtils && typeof window.ThemeUtils.t === 'function')
        ? ThemeUtils.t('coll_count_empty')
        : (window.themeConfig && window.themeConfig.strings && window.themeConfig.strings.coll_count_empty || '');
      var safeEmptyTpl = emptyTpl.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      this.countText.innerHTML = safeEmptyTpl.replace('[count]', '<strong>0</strong>');
      return;
    }
    var grid = container.querySelector('.rb-coll-grid');
    var shown = grid ? grid.querySelectorAll('.rb-card').length : 0;
    var metas = container.querySelectorAll('[data-total-count]');
    var total = metas.length ? parseInt(metas[metas.length - 1].getAttribute('data-total-count'), 10) : shown;
    var page = grid && grid.hasAttribute('data-current-page') ? parseInt(grid.getAttribute('data-current-page'), 10) : this.requestedPage;
    var perPage = grid && grid.hasAttribute('data-products-per-page') ? parseInt(grid.getAttribute('data-products-per-page'), 10) : parseInt(this.countText.getAttribute('data-page-size') || '24', 10);
    if (!(total >= shown)) total = shown;
    if (!(page >= 1)) page = 1;
    if (!(perPage >= shown)) perPage = shown;
    var from = shown ? (page - 1) * perPage + 1 : 0;
    var to = shown ? from + shown - 1 : 0;
    var rangeHtml = '<strong>' + from + '–' + to + '</strong>';
    var summaryTpl = (window.ThemeUtils && typeof window.ThemeUtils.t === 'function')
      ? ThemeUtils.t('coll_count_summary')
      : (window.themeConfig && window.themeConfig.strings && window.themeConfig.strings.coll_count_summary || '');
    var safeSummaryTpl = summaryTpl.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    this.countText.innerHTML = safeSummaryTpl.replace('[range]', rangeHtml).replace('[total]', total);
  }

  extractPageFromHref(href) {
    try {
      var url = new URL(href, window.location.origin);
      return parseInt(url.searchParams.get('page') || '1', 10);
    } catch (error) {
      var match = href.match(/[?&]page=(\d+)/);
      return match ? parseInt(match[1], 10) : 1;
    }
  }
}

if (!customElements.get('facet-filters')) {
  customElements.define('facet-filters', FacetFilters);
}
