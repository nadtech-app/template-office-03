(function() {
  'use strict';

  document.addEventListener('DOMContentLoaded', function() {
    const articleBody = document.querySelector('.rb-article__content');
    if (!articleBody) return;

    // Responsive tables wrapper
    const tables = articleBody.querySelectorAll('table');
    tables.forEach(function(table) {
      if (!table.parentElement.classList.contains('rb-table-responsive')) {
        const wrapper = document.createElement('div');
        wrapper.className = 'rb-table-responsive';
        wrapper.style.overflowX = 'auto';
        wrapper.style.webkitOverflowScrolling = 'touch';
        wrapper.style.marginBottom = '1.5rem';
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
      }
    });
  });
})();
