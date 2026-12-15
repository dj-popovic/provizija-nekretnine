// ===========================
// page-terms.js - contents menu of the terms of business page
// ===========================
// Highlights the section being read, jumps smoothly to a section from the menu
// (and from links inside the text), and on phones keeps the current chip of the
// strip in view. --terms-top (the fixed header's height) places the sticky menu
// and the scroll stops right under the header.
(function () {
  'use strict';

  var nav = document.querySelector('.terms-nav');
  if (!nav) return;

  var list = nav.querySelector('.terms-nav-list');
  var links = Array.prototype.slice.call(nav.querySelectorAll('.terms-nav-link'));
  var sections = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });
  var header = document.getElementById('mainNav');
  var root = document.documentElement;
  var strip = window.matchMedia('(max-width: 991.98px)');   // the chip strip layout
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function headerHeight() {
    return header ? header.offsetHeight : 0;
  }

  // The header gets slimmer once it scrolls (white bar): measured again on scroll
  var lastTop = -1;
  function setTop() {
    var h = headerHeight();
    if (h === lastTop) return;
    lastTop = h;
    root.style.setProperty('--terms-top', h + 'px');
  }

  // A section counts as "being read" once its top passes this line
  function readingLine() {
    return headerHeight() + (strip.matches ? nav.offsetHeight : 0) + 48;
  }

  var current = -1;

  function setActive(i) {
    if (i === current) return;
    current = i;
    links.forEach(function (a, k) {
      a.classList.toggle('is-active', k === i);
      if (k === i) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    // Phones: bring the chip to the middle of the strip (the strip only, never the page)
    if (strip.matches && i >= 0) {
      var a = links[i];
      var left = a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2;
      list.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  function update() {
    var line = readingLine();
    var i = 0;
    for (var k = 0; k < sections.length; k++) {
      if (sections[k] && sections[k].getBoundingClientRect().top <= line) i = k;
    }
    // Scrolled to the very end: the last section, even if its top never reached the line
    if (window.innerHeight + window.scrollY >= root.scrollHeight - 2) i = sections.length - 1;
    setActive(i);
  }

  // While a jump from the menu is scrolling, the menu keeps the chosen section
  // instead of stepping through every section on the way
  var jumping = false;
  var settle = 0;

  function onScroll() {
    if (jumping) {
      clearTimeout(settle);
      settle = setTimeout(function () { jumping = false; update(); }, 150);
      return;
    }
    update();
  }

  var queued = false;
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; setTop(); onScroll(); });
  }

  function jumpTo(section, index) {
    jumping = true;
    clearTimeout(settle);
    settle = setTimeout(function () { jumping = false; update(); }, 1000);   // no scroll at all (already there)
    section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    // Keyboard and screen reader users continue reading from the section
    var heading = section.querySelector('.terms-heading');
    if (heading) heading.focus({ preventScroll: true });
    if (window.history && history.replaceState) history.replaceState(null, '', '#' + section.id);
    if (index >= 0) setActive(index);
  }

  // Menu links and links inside the text (e.g. to the price list). Capture phase:
  // script.js scrolls every #link to just under the header, which here would hide
  // the heading under the chip strip and skip the focus / address update.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var section = document.getElementById(a.hash.slice(1));
    var index = sections.indexOf(section);
    if (index === -1) return;
    e.preventDefault();
    e.stopPropagation();
    jumpTo(section, index);
  }, true);

  setTop();
  update();
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', function () { setTop(); queue(); });
})();
