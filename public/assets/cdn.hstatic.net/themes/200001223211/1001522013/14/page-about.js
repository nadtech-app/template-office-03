(function() {
  'use strict';

  function initCounter() {
    const grid = document.querySelector('.rb-about-stats__grid');
    if (!grid) return;

    const stats = grid.querySelectorAll('.rb-about-stat-item__num');
    if (!stats.length) return;

    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          stats.forEach(function(el) {
            runCounter(el);
          });
          observer.disconnect();
        }
      });
    }, { threshold: 0.2 });

    observer.observe(grid);
  }

  function runCounter(el) {
    if (!el) return;
    const text = el.textContent.trim();
    const match = text.match(/^([<>]?\s*)([0-9]+)(.*)$/);
    if (!match) return;

    const prefix = match[1] || '';
    const target = parseInt(match[2], 10);
    const suffix = match[3] || '';
    if (isNaN(target) || target <= 0) return;

    const duration = 1500;
    let start = null;

    function step(timestamp) {
      if (!start) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = Math.floor(ease * target);
      el.textContent = prefix + current + suffix;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = text;
      }
    }

    requestAnimationFrame(step);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCounter);
  } else {
    initCounter();
  }
})();
