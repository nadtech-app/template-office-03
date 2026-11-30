(function() {
  'use strict';
  const ThemeUtils = window.ThemeUtils;
  class ProductVariantPicker extends HTMLElement {
    constructor() {
      super();
    }

    connectedCallback() {
      this.init();
    }

    init() {
      var product = null;
      var scriptTag = this.querySelector('script[type="application/json"]');

      if (scriptTag && scriptTag.textContent) {
        try {
          product = JSON.parse(scriptTag.textContent.trim());
        } catch (e) {
          console.warn('ProductVariantPicker: Failed to parse JSON', e);
        }
      }

      if ((!product || !product.variants) && typeof themeConfig !== 'undefined' && themeConfig.product && themeConfig.product.data) {
        product = themeConfig.product.data;
      }

      if (!product) {
        console.warn('ProductVariantPicker: Product data is empty');
        return;
      }

      this.selects = this.querySelectorAll('product-variant-picker-item');
      if (this.selects.length == 0) {
        console.warn('ProductVariantPicker: No variant picker items found');
        return;
      }

      if (!product.variants || !Array.isArray(product.variants) || product.variants.length === 0) {
        console.warn('ProductVariantPicker: No variants found');
        return;
      }

      if (!product.options || !Array.isArray(product.options) || product.options.length === 0) {
        console.warn('ProductVariantPicker: No options found');
        return;
      }

      this.variants = product.variants;
      this.optionsCount = product.options.length;
      this.applySwatchColors();

      var self = this;
      this.selects.forEach(function(select, optionIndex) {
        select.querySelectorAll('input[type="radio"]').forEach(function(input) {
          input.addEventListener('change', function() {
            self.handleChange(optionIndex);
            self.updateSelectedValueDisplay();
          });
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

    applySwatchColors() {
      this.querySelectorAll('[data-swatch-color]').forEach(function(swatch) {
        var color = swatch.getAttribute('data-swatch-color');
        if (color) swatch.style.setProperty('--variant-swatch-color', color);
      });
    }

    updateSelectedValueDisplay() {
      var self = this;
      this.selects.forEach(function(select) {
        var checkedInput = select.querySelector('input[type="radio"]:checked');
        var selectedValueSpan = select.querySelector('[data-selected-value]');

        if (selectedValueSpan) {
          if (checkedInput && checkedInput.value) {
            selectedValueSpan.textContent = checkedInput.value;
          } else {
            selectedValueSpan.textContent = '';
          }
        }
      });
    }

    selectFirstAvailableVariant() {
      if (!this.variants || !Array.isArray(this.variants) || this.variants.length === 0) {
        return;
      }

      if (new URLSearchParams(window.location.search).get('variant')) return;

      var firstAvailableVariant = this.variants.find(function(variant) {
        return variant && variant.available;
      });

      if (firstAvailableVariant) {
        this.selectVariantByOptions(firstAvailableVariant);
      }
    }

    selectVariantByOptions(variant) {
      if (!variant || !this.selects || this.selects.length === 0) return;

      var optionValues = [];
      for (var i = 1; i <= this.optionsCount; i++) {
        var optionKey = 'option' + i;
        if (variant[optionKey]) {
          optionValues.push(String(variant[optionKey]));
        }
      }

      if (optionValues.length !== this.selects.length) {
        console.warn('ProductVariantPicker: Option values count mismatch');
        return;
      }

      var needsUpdate = false;
      var self = this;
      this.selects.forEach(function(select, index) {
        if (optionValues[index]) {
          var escapedValue = CSS.escape(optionValues[index]);
          var input = select.querySelector('input[type="radio"][value="' + escapedValue + '"]');

          if (input) {
            if (!input.checked) {
              var groupName = input.name;
              select.querySelectorAll('input[name="' + groupName + '"]').forEach(function(radio) {
                radio.checked = false;
              });

              input.checked = true;
              needsUpdate = true;
            }
          } else {
            console.warn('ProductVariantPicker: Radio button not found for value "' + optionValues[index] + '"');
          }
        }
      });

      if (needsUpdate) {
        setTimeout(function() {
          self.handleChange();
        }, 50);
      }
    }

    getSelectedVariant() {
      if (!this.selects || this.selects.length === 0) return null;
      if (!this.variants || !Array.isArray(this.variants)) return null;

      var selectedValues = Array.from(this.selects).map(function(select) {
        var checkedInput = select.querySelector('input[type="radio"]:checked');
        return checkedInput ? checkedInput.value : null;
      });

      if (selectedValues.includes(null)) {
        return null;
      }

      var matched = this.variants.find(function(variant) {
        if (!variant) return false;
        return selectedValues.every(function(val, idx) {
          var index = idx + 1;
          var optionKey = 'option' + index;
          return val == variant[optionKey];
        });
      });

      return matched || null;
    }

    findClosestVariant(selectedValues, changedIndex) {
      var changedKey = 'option' + (changedIndex + 1);
      var changedValue = selectedValues[changedIndex];
      var optionsCount = this.optionsCount;
      var best = null;
      var bestScore = -1;

      this.variants.forEach(function(variant) {
        if (!variant || variant[changedKey] != changedValue) return;
        var score = variant.available === true ? optionsCount : 0;
        selectedValues.forEach(function(val, idx) {
          if (idx !== changedIndex && val != null && variant['option' + (idx + 1)] == val) score += 1;
        });
        if (score > bestScore) {
          best = variant;
          bestScore = score;
        }
      });

      return best;
    }

    handleChange(changedIndex) {
      if (!this.selects || this.selects.length === 0) return;
      if (!this.variants || !Array.isArray(this.variants)) return;

      var selectedValues = Array.from(this.selects).map(function(select) {
        var checkedInput = select.querySelector('input[type="radio"]:checked');
        return checkedInput ? checkedInput.value : null;
      });

      this.updateAvailability(selectedValues);

      if (selectedValues.includes(null)) {
        return;
      }

      var matched = this.variants.find(function(variant) {
        if (!variant) return false;
        return selectedValues.every(function(val, idx) {
          var index = idx + 1;
          var optionKey = 'option' + index;
          return val == variant[optionKey];
        });
      });

      if (!matched && typeof changedIndex === 'number') {
        var closest = this.findClosestVariant(selectedValues, changedIndex);
        if (closest) {
          this.selectVariantByOptions(closest);
          return;
        }
      }

      if (typeof themeConfig !== 'undefined' && themeConfig.product && themeConfig.product.events) {
        
        var isInQuickview = this.closest('[data-quickview-product]') !== null;

        this.dispatchEvent(new CustomEvent(themeConfig.product.events.variant_change, {
          detail: matched || null,
          bubbles: !isInQuickview, 
        }));
      } else {
        console.warn('ProductVariantPicker: Cannot dispatch variant_change event');
      }
    }

    updateAvailability(selectedValues) {
      if (!this.selects || this.selects.length === 0) return;
      if (!this.variants || !Array.isArray(this.variants)) return;
      if (!selectedValues || !Array.isArray(selectedValues)) return;

      var selectedCount = selectedValues.filter(function(val) {
        return val !== null;
      }).length;

      var self = this;
      this.selects.forEach(function(select, optionIndex) {
        var allInputs = select.querySelectorAll('input[type="radio"]');
        if (!allInputs || allInputs.length === 0) return;

        allInputs.forEach(function(input) {
          if (!input || !input.value) return;

          var value = input.value;
          var testCombo = selectedValues.slice();
          testCombo[optionIndex] = value;

          var hasAvailable = self.variants.some(function(variant) {
            if (!variant) return false;
            if (variant.available !== true) return false;

            if (selectedCount === 0) {
              var optionKey = 'option' + (optionIndex + 1);
              return variant[optionKey] == value;
            }

            return testCombo.every(function(val, idx) {
              var index = idx + 1;
              var optionKey = 'option' + index;
              return val == null || variant[optionKey] == val;
            });
          });

          var item = input.closest('.rb-pdp-picker__item, .variant-picker__item');
          if (!item) return;

          if (!hasAvailable) {
            item.classList.add('sold_out', 'is-sold-out');
          } else {
            item.classList.remove('sold_out', 'is-sold-out');
          }
        });
      });
    }
  }
  customElements.define('product-variant-picker', ProductVariantPicker);
  window.ProductVariantPicker = ProductVariantPicker;
})();
