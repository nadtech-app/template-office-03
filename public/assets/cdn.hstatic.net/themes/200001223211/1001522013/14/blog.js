(function() {
  'use strict';

  document.addEventListener('DOMContentLoaded', function() {
    const blogPage = document.querySelector('.rb-blog-page');
    if (!blogPage) return;

    // Tags scroll into view on mobile
    const activeTag = blogPage.querySelector('.rb-blog-tag.is-active');
    if (activeTag) {
      activeTag.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
  });
})();
