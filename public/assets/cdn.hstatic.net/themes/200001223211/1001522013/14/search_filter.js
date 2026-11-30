window.ThemeSearch || (window.ThemeSearch = {});

ThemeSearch.Operators = {
  OR: "OR",
  AND: "AND",
  NOT: "NOT"
};

ThemeSearch.PRICE_FIELD = 'price_variant';
ThemeSearch.COLLECTION_FIELD = 'collectionid';

ThemeSearch.SearchField = function() {
  function SearchField(name) {
    this.name = name;
    this.values = [];
  }

  SearchField.prototype.addValue = function(value, operator) {
    if (this.name === ThemeSearch.PRICE_FIELD) {
      this.values = [{
        value: value,
        operator: operator
      }];
      return;
    }
    this.values.push({
      value: value,
      operator: operator
    });
  };

  SearchField.prototype.deleteValue = function(value) {
    var index = -1;
    for (var i = 0; i < this.values.length; i++) {
      if (this.values[i].value === value) {
        index = i;
        break;
      }
    }
    if (index > -1) {
      this.values.splice(index, 1);
    }
  };

  SearchField.prototype.buildParam = function() {
    if (this.values.length === 0) return null;
    var name = this.name;
    if (name === ThemeSearch.COLLECTION_FIELD) {
      var val = String(this.values[0].value);
      if (val.indexOf('>=') === 0 || val.indexOf('<=') === 0 || val.indexOf('>') === 0 || val.indexOf('<') === 0) {
        return '(collectionid:product' + val + ')';
      }
      return '(collectionid:product=' + val + ')';
    }
    if (name === ThemeSearch.PRICE_FIELD) {
      return '(price_variant:product range ' + this.values[0].value + ')';
    }
    var parts = this.values.map(function(val) {
      return '(' + name + ':product=' + val.value + ')';
    });
    var operator = this.values[0].operator === ThemeSearch.Operators.AND ? '&&' : '||';
    return '(' + parts.join(operator) + ')';
  };

  return SearchField;
}();

ThemeSearch.SearchFilter = function() {
  function SearchFilter() {
    this.fields = {};
  }

  SearchFilter.prototype.addValue = function(group, field, value, operator) {
    var searchField = this.findOrCreateField(group, field);
    return searchField.addValue(value, operator);
  };

  SearchFilter.prototype.findOrCreateField = function(group, field) {
    var searchField = this.fields[group];
    if (!searchField) {
      searchField = new ThemeSearch.SearchField(field);
      this.fields[group] = searchField;
    }
    return searchField;
  };

  SearchFilter.prototype.deleteValue = function(group, field, value, operator) {
    var searchField = this.findOrCreateField(group, field);
    return searchField.deleteValue(value, operator);
  };

  SearchFilter.prototype.deleteGroup = function(group) {
    delete this.fields[group];
  };

  SearchFilter.prototype.search = function(options) {
    if (!options) options = {};
    var url = this.buildSearchUrl(options);
    this._search(url, options.success, options.error);
  };

  SearchFilter.prototype._findFeedbackTarget = function() {
    return document.querySelector('[data-products-container]') ||
      document.querySelector('.rb-coll-content') ||
      document.querySelector('.rb-product-grid');
  };

  SearchFilter.prototype._showLoading = function() {
    var target = this._findFeedbackTarget();
    if (target) target.setAttribute('aria-busy', 'true');
    this._clearError();
    var indicator = document.querySelector('.rb-filter-loading');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'rb-filter-loading';
      indicator.setAttribute('role', 'status');
      indicator.setAttribute('aria-live', 'polite');
      indicator.setAttribute('aria-busy', 'true');
      var loadingText = (window.ThemeUtils && typeof window.ThemeUtils.t === 'function')
        ? ThemeUtils.t('filter_loading_text')
        : (window.themeConfig && window.themeConfig.strings && window.themeConfig.strings.filter_loading_text || '');
      var safeLoadingText = loadingText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      indicator.innerHTML = '<div class="rb-filter-loading__spinner" aria-hidden="true"></div><span class="rb-filter-loading__text">' + safeLoadingText + '</span>';
      document.body.appendChild(indicator);
    }
    indicator.hidden = false;
    if (window.ThemeUtils && ThemeUtils.lockScroll) ThemeUtils.lockScroll();
  };

  SearchFilter.prototype._hideLoading = function() {
    var target = this._findFeedbackTarget();
    if (target) target.removeAttribute('aria-busy');
    var indicator = document.querySelector('.rb-filter-loading');
    if (indicator) indicator.hidden = true;
    if (window.ThemeUtils && ThemeUtils.unlockScroll) ThemeUtils.unlockScroll();
  };

  SearchFilter.prototype._clearError = function() {
    var existing = document.querySelector('.rb-filter-error');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
  };

  SearchFilter.prototype._showError = function() {
    var target = this._findFeedbackTarget();
    if (!target) return;
    this._clearError();
    var message = document.createElement('div');
    message.className = 'rb-filter-error';
    message.setAttribute('role', 'alert');
    var errText = (window.ThemeUtils && typeof window.ThemeUtils.t === 'function')
      ? ThemeUtils.t('filter_error_text')
      : (window.themeConfig && window.themeConfig.strings && window.themeConfig.strings.filter_error_text || '');
    message.textContent = errText;
    target.parentNode.insertBefore(message, target);
  };

  SearchFilter.prototype.buildSearchUrl = function(options) {
    if (!options) options = {};
    var url = this._buildSearchUrl();
    if (options.view) url += "&view=" + options.view;
    if (options.page) url += "&page=" + options.page;
    if (options.sortby) url += "&sortby=" + options.sortby;
    return url;
  };

  SearchFilter.prototype._buildSearchUrl = function() {
    var parts = [];
    if (this.fields[ThemeSearch.COLLECTION_FIELD]) {
      var colParam = this.fields[ThemeSearch.COLLECTION_FIELD].buildParam();
      if (colParam) parts.push(colParam);
    }
    for (var group in this.fields) {
      if (!this.fields.hasOwnProperty(group)) continue;
      if (group === ThemeSearch.COLLECTION_FIELD) continue;
      var param = this.fields[group].buildParam();
      if (param) parts.push(param);
    }
    if (parts.length === 0) return '/search?q=' + encodeURIComponent('filter=(collectionid:product>=0)');
    var filterExpr = 'filter=' + parts.join('&&');
    return '/search?q=' + encodeURIComponent(filterExpr);
  };

  SearchFilter.prototype._search = function(url, callback, errorCallback) {
    var self = this;
    self._showLoading();
    fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'text/html'
      }
    })
    .then(function(response) {
      if (!response.ok) throw new Error('Network response was not ok');
      return response.text();
    })
    .then(function(html) {
      self._hideLoading();
      if (callback) callback(html);
    })
    .catch(function(error) {
      console.error('Search filter error:', error);
      self._hideLoading();
      self._showError();
      if (errorCallback) errorCallback(error);
    });
  };

  SearchFilter.containsOperator = function(value) {
    if (value.indexOf(ThemeSearch.Operators.OR) > 0) return true;
    if (value.indexOf(ThemeSearch.Operators.AND) > 0) return true;
    return false;
  };

  return SearchFilter;
}();
