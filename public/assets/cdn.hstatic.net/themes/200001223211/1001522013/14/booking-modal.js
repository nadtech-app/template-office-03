(function() {
  'use strict';

  if (!customElements.get('booking-modal')) {
    class BookingModal extends HTMLElement {
      constructor() {
        super();
        this.bindEvents();
      }

      bindEvents() {
        const self = this;
        this._documentClickHandler = function(e) {
          const openTrigger = e.target.closest('[data-action="open-booking-modal"]');
          const closeTrigger = e.target.closest('[data-action="close-booking-modal"]');
          const overlay = e.target.closest('.rb-booking-modal__overlay');

          if (openTrigger) {
            e.preventDefault();
            self._trigger = openTrigger;
            self.open();
          }
          if (closeTrigger || overlay) {
            e.preventDefault();
            self.close();
          }
        };
        document.addEventListener('click', this._documentClickHandler);

        const form = this.querySelector('form');
        if (form) {
          form.addEventListener('submit', function() {
            const branch = form.querySelector('#BookingBranch')?.value || '';
            const service = form.querySelector('#BookingService')?.value || '';
            const date = form.querySelector('#BookingDate')?.value || '';
            const time = form.querySelector('#BookingTime')?.value || '';
            const bike = form.querySelector('#BookingBike')?.value || '';
            const note = form.querySelector('#BookingNote')?.value || '';

            const lines = [
              branch ? 'Chi nhánh: ' + branch : '',
              service ? 'Gói dịch vụ: ' + service : '',
              date ? 'Ngày mong muốn: ' + date : '',
              time ? 'Khung giờ: ' + time : '',
              bike ? 'Dòng xe: ' + bike : '',
              note ? 'Mô tả hiện trạng: ' + note : ''
            ].filter(Boolean);

            const bodyInput = form.querySelector('#BookingBody');
            if (bodyInput) {
              bodyInput.value = lines.join('\n');
            }
            try {
              sessionStorage.setItem('rb_booking_submitted', '1');
            } catch (err) {}
          });
        }

        this._documentKeydownHandler = function(e) {
          if (e.key === 'Escape' && self.isOpen()) {
            self.close();
          }
        };
        document.addEventListener('keydown', this._documentKeydownHandler);

        this.restoreAfterSubmit();
      }

      disconnectedCallback() {
        if (this._documentClickHandler) document.removeEventListener('click', this._documentClickHandler);
        if (this._documentKeydownHandler) document.removeEventListener('keydown', this._documentKeydownHandler);
      }

      restoreAfterSubmit() {
        let flagged = false;
        try {
          flagged = sessionStorage.getItem('rb_booking_submitted') === '1';
          sessionStorage.removeItem('rb_booking_submitted');
        } catch (err) {}
        if (!flagged) return;

        const showResult = () => {
          if (this.querySelector('.rb-booking-modal__success, .rb-booking-modal__error')) this.open();
        };
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', showResult, { once: true });
        } else {
          showResult();
        }
      }

      isOpen() {
        return this.classList.contains('is-open');
      }

      open() {
        if (this.isOpen()) return;
        this.classList.remove('hidden');
        this.classList.add('is-open');

        const serviceName = this._trigger && this._trigger.dataset.bookingService;
        const serviceSelect = this.querySelector('#BookingService');
        if (serviceName && serviceSelect) {
          for (let i = 0; i < serviceSelect.options.length; i++) {
            if (serviceSelect.options[i].value.toLowerCase().includes(serviceName.toLowerCase())) {
              serviceSelect.selectedIndex = i;
              break;
            }
          }
        }

        if (window.ThemeUtils && typeof window.ThemeUtils.lockScroll === 'function') {
          window.ThemeUtils.lockScroll();
        } else {
          document.body.style.overflow = 'hidden';
        }

        const panel = this.querySelector('.rb-booking-modal__panel') || this;
        if (window.ThemeUtils && typeof window.ThemeUtils.trapFocus === 'function') {
          window.ThemeUtils.trapFocus(panel, this._trigger);
        }

        const nameInput = this.querySelector('#BookingName');
        if (nameInput) {
          setTimeout(() => nameInput.focus(), 120);
        }
      }

      close() {
        if (!this.isOpen()) return;
        this.classList.remove('is-open');
        this.classList.add('hidden');

        if (window.ThemeUtils && typeof window.ThemeUtils.unlockScroll === 'function') {
          window.ThemeUtils.unlockScroll();
        } else {
          document.body.style.overflow = '';
        }

        if (this._trigger && typeof this._trigger.focus === 'function') {
          this._trigger.focus();
        }
      }
    }

    customElements.define('booking-modal', BookingModal);
  }
})();
