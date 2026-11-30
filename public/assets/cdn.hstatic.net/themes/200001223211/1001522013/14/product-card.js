(function() {
  'use strict';

  if (window.__rbProductCardInitialized) return;
  window.__rbProductCardInitialized = true;

  async function handleQuickAdd(button) {
    if (button.classList.contains('is-loading') || button.getAttribute('aria-disabled') === 'true') {
      return;
    }

    var variantId = button.getAttribute('data-variant-id');
    if (!variantId) return;

    button.classList.add('is-loading');
    button.setAttribute('aria-disabled', 'true');

    try {
      if (window.ThemeUtils && typeof window.ThemeUtils.addToCart === 'function') {
        await window.ThemeUtils.addToCart({ id: variantId, quantity: 1 });
      } else {
        var response = await fetch('/cart/add.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ id: variantId, quantity: 1 })
        });
        if (!response.ok) throw new Error('Add to cart failed');
        if (window.ThemeUtils && typeof window.ThemeUtils.updateCartData === 'function') {
          await window.ThemeUtils.updateCartData();
        }
        document.dispatchEvent(new CustomEvent('cart:item_added', {
          bubbles: true,
          detail: { variantId: variantId, quantity: 1 }
        }));
      }

      var successMsg = (window.ThemeUtils && typeof window.ThemeUtils.t === 'function') ? window.ThemeUtils.t('card_quick_add_success') : ((window.themeConfig && window.themeConfig.strings && window.themeConfig.strings.card_quick_add_success) || '');
      if (typeof window.showToast === 'function') {
        window.showToast(successMsg, 'success');
      }

      if (typeof window.openCartModal === 'function') {
        window.openCartModal();
      }
    } catch (err) {
      console.error('Rog Bikes: Quick Add error:', err);
      var errorMsg = (window.ThemeUtils && typeof window.ThemeUtils.t === 'function') ? window.ThemeUtils.t('card_quick_add_error') : ((window.themeConfig && window.themeConfig.strings && window.themeConfig.strings.card_quick_add_error) || '');
      if (typeof window.showToast === 'function') {
        window.showToast(errorMsg, 'error');
      }
    } finally {
      button.classList.remove('is-loading');
      button.removeAttribute('aria-disabled');
    }
  }

  function handleSwatchClick(swatchBtn) {
    var card = swatchBtn.closest('product-card') || swatchBtn.closest('.rb-card');
    if (!card) return;

    var allSwatches = card.querySelectorAll('.rb-card__swatch');
    allSwatches.forEach(function(s) {
      s.classList.remove('is-active');
    });
    swatchBtn.classList.add('is-active');

    var variantId = swatchBtn.getAttribute('data-variant-id');
    if (variantId) {
      var buyable = swatchBtn.getAttribute('data-variant-buyable') !== 'false';
      card.querySelectorAll('[data-action="quick-add"]').forEach(function(quickAddBtn) {
        quickAddBtn.setAttribute('data-variant-id', variantId);
        quickAddBtn.hidden = !buyable;
      });
    }

    var newImageSrc = swatchBtn.getAttribute('data-variant-image');
    if (!newImageSrc) return;

    var mainImage = card.querySelector('[data-main-image]');
    if (!mainImage) return;

    var tempImg = new Image();
    tempImg.src = newImageSrc;
    if (mainImage.src === tempImg.src) return;

    mainImage.style.opacity = '0.5';
    if (mainImage.hasAttribute('srcset')) {
      mainImage.removeAttribute('srcset');
    }

    mainImage.dataset.targetSrc = newImageSrc;
    var commit = function() {
      if (mainImage.dataset.targetSrc !== newImageSrc) return;
      mainImage.src = newImageSrc;
      mainImage.style.opacity = '1';
    };
    tempImg.onload = commit;
    tempImg.onerror = commit;
  }

  document.addEventListener('click', function(e) {
    var quickAddBtn = e.target.closest('[data-action="quick-add"]');
    if (quickAddBtn) {
      e.preventDefault();
      e.stopPropagation();
      handleQuickAdd(quickAddBtn);
      return;
    }

    var swatchBtn = e.target.closest('.rb-card__swatch');
    if (swatchBtn) {
      e.preventDefault();
      e.stopPropagation();
      handleSwatchClick(swatchBtn);
      return;
    }
  });
})();
