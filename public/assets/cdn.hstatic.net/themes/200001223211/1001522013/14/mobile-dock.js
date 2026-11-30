(function() {
  'use strict';

  function initMobileDock() {
    var dock = document.querySelector('.rb-mobile-dock');
    if (!dock) return;

    dock.addEventListener('click', function(e) {
      var cartBtn = e.target.closest('[data-action="open-cart-sidebar"], [data-action="open-cart-modal"]');
      if (cartBtn) {
        e.preventDefault();
        if (typeof window.openCartModal === 'function') {
          window.openCartModal();
        } else {
          var targetBtn = document.querySelector('.rb-header__cart-btn, [data-action="open-cart-sidebar"]:not(.rb-mobile-dock *)');
          if (targetBtn && targetBtn !== cartBtn) {
            targetBtn.click();
          }
        }
        return;
      }

      var searchBtn = e.target.closest('[data-action="open-search-modal"]');
      if (searchBtn) {
        var modal = document.querySelector('search-modal');
        if (modal && typeof modal.open === 'function') {
          e.preventDefault();
          modal.open();
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileDock);
  } else {
    initMobileDock();
  }
})();
