(function() {
  'use strict';

  class ContactPage extends HTMLElement {
    constructor() {
      super();
      this.form = null;
      this.submitButton = null;
      this.isSubmitting = false;
      this.messages = {
        nameRequired: ThemeUtils.t('contact_err_name_required'),
        emailRequired: ThemeUtils.t('contact_err_email_required'),
        emailInvalid: ThemeUtils.t('contact_err_email_invalid'),
        phoneRequired: ThemeUtils.t('contact_err_phone_required'),
        phoneInvalid: ThemeUtils.t('contact_err_phone_invalid'),
        bodyRequired: ThemeUtils.t('contact_err_body_required')
      };
    }

    connectedCallback() {
      this.cacheElements();
      this.bindEvents();
      if (this.form) {
        this.form.setAttribute('novalidate', 'novalidate');
      }
    }

    cacheElements() {
      this.form = this.querySelector('form');
      this.submitButton = this.querySelector('button[type="submit"]');
      if (this.submitButton) {
        this.originalSubmitText = this.submitButton.textContent.trim();
      }
    }

    bindEvents() {
      if (this.form) {
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
      }

      const inputs = this.querySelectorAll('.rb-form-input, .rb-form-textarea, .rb-form-select');
      inputs.forEach((input) => {
        input.addEventListener('blur', () => this.validateField(input));
        input.addEventListener('input', () => this.clearFieldError(input));
      });
    }

    validateField(field) {
      const value = field.value.trim();
      const formGroup = field.closest('.rb-form-group');
      if (!formGroup) return true;

      const isRequired = field.hasAttribute('required');

      if (field.name === 'contact[name]') {
        if (isRequired && !value) {
          this.showFieldError(formGroup, field, this.messages.nameRequired);
          return false;
        }
      }

      if (field.type === 'email') {
        if (isRequired && !value) {
          this.showFieldError(formGroup, field, this.messages.emailRequired);
          return false;
        }
        if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          this.showFieldError(formGroup, field, this.messages.emailInvalid);
          return false;
        }
      }

      if (field.type === 'tel') {
        if (isRequired && !value) {
          this.showFieldError(formGroup, field, this.messages.phoneRequired);
          return false;
        }
        if (value && !/^[0-9+\s.]{9,16}$/.test(value)) {
          this.showFieldError(formGroup, field, this.messages.phoneInvalid);
          return false;
        }
      }

      if (field.name === 'contact[body]') {
        if (isRequired && !value) {
          this.showFieldError(formGroup, field, this.messages.bodyRequired);
          return false;
        }
      }

      this.clearFieldError(field);
      return true;
    }

    showFieldError(formGroup, field, message) {
      field.classList.add('is-invalid');
      let errorElement = formGroup.querySelector('.rb-form-error-msg');
      if (!errorElement) {
        errorElement = document.createElement('span');
        errorElement.className = 'rb-form-error-msg';
        errorElement.style.color = 'var(--rb-color-accent, #e10600)';
        errorElement.style.fontSize = '0.75rem';
        errorElement.style.marginTop = '0.25rem';
        formGroup.appendChild(errorElement);
      }
      errorElement.textContent = message;
    }

    clearFieldError(field) {
      const formGroup = field.closest('.rb-form-group');
      if (!formGroup) return;
      field.classList.remove('is-invalid');
      const errorElement = formGroup.querySelector('.rb-form-error-msg');
      if (errorElement) {
        errorElement.remove();
      }
    }

    handleSubmit(e) {
      if (this.isSubmitting) {
        e.preventDefault();
        return;
      }

      const inputs = this.form.querySelectorAll('.rb-form-input, .rb-form-textarea');
      let isFormValid = true;

      inputs.forEach((input) => {
        if (!this.validateField(input)) {
          isFormValid = false;
        }
      });

      if (!isFormValid) {
        e.preventDefault();
        const firstInvalidField = this.form.querySelector('.is-invalid');
        if (firstInvalidField) {
          firstInvalidField.focus();
        }
        return;
      }

      const subject = this.form.querySelector('#contact-subject');
      const body = this.form.querySelector('textarea[name="contact[body]"]');
      if (subject && body && !body.dataset.subjectApplied) {
        body.value = 'Nhu cầu hỗ trợ: ' + subject.value + '\n\n' + body.value;
        body.dataset.subjectApplied = '1';
      }

      setTimeout(() => {
        if (e.defaultPrevented) return;
        this.isSubmitting = true;
        if (this.submitButton) {
          this.submitButton.disabled = true;
          this.submitButton.textContent = ThemeUtils.t('contact_btn_submitting');
        }
        try {
          sessionStorage.setItem('rb_contact_submitted', '1');
        } catch (err) {}
      }, 0);
    }
  }

  if (typeof customElements !== 'undefined' && !customElements.get('contact-page')) {
    customElements.define('contact-page', ContactPage);
  }
})();
