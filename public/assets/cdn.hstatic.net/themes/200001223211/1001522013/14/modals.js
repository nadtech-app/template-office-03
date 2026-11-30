(function() {
  'use strict';

  if (window.RbModal && window.RbModal._initialized) {
    return;
  }

  var activeModalName = null;
  var lastFocusedTrigger = null;
  var swalResolver = null;

  var MODAL_MAP = {
    account: 'rb-account-modal',
    notify: 'rb-notify-modal',
    swal: 'rb-swal-modal',
    sale: 'rb-sale-popup'
  };
  function getStr(key) {
    if (window.ThemeUtils && typeof window.ThemeUtils.t === 'function') {
      return window.ThemeUtils.t(key) || '';
    }
    if (window.themeConfig && window.themeConfig.strings && window.themeConfig.strings[key]) {
      return window.themeConfig.strings[key];
    }
    return '';
  }

  function getModalEl(name) {
    if (!name) return null;
    var id = MODAL_MAP[name] || name;
    return document.getElementById(id);
  }

  function lockScroll() {
    if (window.ThemeUtils && typeof window.ThemeUtils.lockScroll === 'function') {
      window.ThemeUtils.lockScroll();
    } else {
      document.body.style.overflow = 'hidden';
    }
  }

  function unlockScroll() {
    if (window.ThemeUtils && typeof window.ThemeUtils.unlockScroll === 'function') {
      window.ThemeUtils.unlockScroll();
    } else {
      document.body.style.overflow = '';
    }
  }

  function trapFocus(container, opener) {
    if (window.ThemeUtils && typeof window.ThemeUtils.trapFocus === 'function') {
      window.ThemeUtils.trapFocus(container, opener);
    }
  }

  function releaseFocus(container) {
    if (window.ThemeUtils && typeof window.ThemeUtils.releaseFocus === 'function') {
      window.ThemeUtils.releaseFocus(container);
    }
  }

  function closeAllModals(exceptId) {
    document.querySelectorAll('.rb-modal-overlay').forEach(function(overlay) {
      if (overlay.id !== exceptId && overlay.classList.contains('is-open')) {
        closeModalByEl(overlay);
      }
    });
  }

  function openModal(name, opener) {
    var modal = getModalEl(name);
    if (!modal) return false;

    closeAllModals(modal.id);

    lastFocusedTrigger = opener || document.activeElement;
    activeModalName = name;

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');

    requestAnimationFrame(function() {
      modal.classList.add('is-open');
    });

    lockScroll();
    trapFocus(modal, lastFocusedTrigger);

    return true;
  }

  function closeModalByEl(modal) {
    if (!modal) return;

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');

    setTimeout(function() {
      modal.classList.add('hidden');
      unlockScroll();
      releaseFocus(modal);

      if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
        try { lastFocusedTrigger.focus(); } catch (e) {}
      }
      if (getModalEl(activeModalName) === modal) activeModalName = null;
    }, 200);
  }

  function closeModal(name) {
    var modal = getModalEl(name);
    if (modal) closeModalByEl(modal);
  }

  function switchAccountTab(tabName) {
    var modal = getModalEl('account');
    if (!modal) return;

    var tabs = modal.querySelectorAll('[data-account-tab]');
    var loginPanel = modal.querySelector('#account-login-panel');
    var registerPanel = modal.querySelector('#account-register-panel');

    tabs.forEach(function(tab) {
      var isCurrent = tab.getAttribute('data-account-tab') === tabName;
      tab.classList.toggle('is-active', isCurrent);
      tab.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
    });

    if (loginPanel && registerPanel) {
      if (tabName === 'register') {
        loginPanel.classList.add('hidden');
        registerPanel.classList.remove('hidden');
        var firstInput = registerPanel.querySelector('input:not([type="hidden"])');
        if (firstInput) setTimeout(function() { firstInput.focus(); }, 50);
      } else {
        registerPanel.classList.add('hidden');
        loginPanel.classList.remove('hidden');
        var firstLoginInput = loginPanel.querySelector('input:not([type="hidden"])');
        if (firstLoginInput) setTimeout(function() { firstLoginInput.focus(); }, 50);
      }
    }
  }

  function showSwalAlert(title, message) {
    var modal = getModalEl('swal');
    if (!modal) {
      window.alert(message);
      return Promise.resolve(true);
    }

    var titleEl = modal.querySelector('#rb-swal-title');
    var msgEl = modal.querySelector('#rb-swal-message');
    if (titleEl) titleEl.textContent = title || getStr('modal_alert_title');
    if (msgEl) msgEl.textContent = message || '';

    openModal('swal');

    return new Promise(function(resolve) {
      swalResolver = resolve;
    });
  }

  // Global delegation
  document.addEventListener('click', function(e) {
    // Triggers to open modals
    var accountTrigger = e.target.closest('[data-action="open-account-modal"], [data-action="account"], [data-modal-open="account"]');
    if (accountTrigger) {
      e.preventDefault();
      var defaultTab = accountTrigger.getAttribute('data-account-tab') || 'login';
      openModal('account', accountTrigger);
      switchAccountTab(defaultTab);
      return;
    }

    var notifyTrigger = e.target.closest('[data-action="open-notify-modal"], [data-product-notify], [data-modal-open="notify"]');
    if (notifyTrigger) {
      e.preventDefault();
      var productTitle = notifyTrigger.getAttribute('data-product-title') || document.title;
      var bodyInput = document.getElementById('notify-product-body');
      if (bodyInput) bodyInput.value = getStr('modal_notify_body').replace('[title]', productTitle);
      openModal('notify', notifyTrigger);
      return;
    }

    var saleTrigger = e.target.closest('[data-action="open-sale-popup"], [data-modal-open="sale"]');
    if (saleTrigger) {
      e.preventDefault();
      openModal('sale', saleTrigger);
      return;
    }

    // Modal close triggers
    var closeBtn = e.target.closest('[data-modal-close], [data-close-modal]');
    if (closeBtn) {
      e.preventDefault();
      var targetModal = closeBtn.closest('.rb-modal-overlay');
      if (targetModal) {
        closeModalByEl(targetModal);
        if (swalResolver) {
          swalResolver(true);
          swalResolver = null;
        }
      }
      return;
    }

    // Backdrop click
    if (e.target.classList.contains('rb-modal-overlay')) {
      closeModalByEl(e.target);
      if (swalResolver) {
        swalResolver(false);
        swalResolver = null;
      }
      return;
    }

    // Account tabs
    var tabBtn = e.target.closest('[data-account-tab]');
    if (tabBtn && tabBtn.closest('#rb-account-modal')) {
      e.preventDefault();
      switchAccountTab(tabBtn.getAttribute('data-account-tab'));
      return;
    }

    // Copy code button
    var copyBtn = e.target.closest('[data-copy-code]');
    if (copyBtn) {
      e.preventDefault();
      var code = copyBtn.getAttribute('data-copy-code') || '';
      if (code && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function() {
          if (typeof window.showToast === 'function') {
            window.showToast(getStr('modal_coupon_copied').replace('[code]', code), 'success');
          }
        }).catch(function() {
          if (typeof window.showToast === 'function') {
            window.showToast(getStr('modal_coupon_info').replace('[code]', code), 'info');
          }
        });
      }
      return;
    }
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && activeModalName) {
      closeModal(activeModalName);
      if (swalResolver) {
        swalResolver(false);
        swalResolver = null;
      }
    }
  });

  window.RbModal = {
    _initialized: true,
    open: openModal,
    close: closeModal,
    alert: showSwalAlert,
    switchAccountTab: switchAccountTab
  };

})();
