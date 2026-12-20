/*
 * Cuddle Pop analytics hook.
 * track(eventName, props) forwards to whichever providers are configured below,
 * and does nothing (loads no third-party script) while both IDs are empty, off cuddlepop.com,
 * or until the visitor says yes in the cookie banner.
 * Debug logging: add ?debug=1 to the URL, or run localStorage.cp_debug = '1'.
 */
(function () {
  'use strict';

  // GA4 property "Cuddle Pop" (nihal@cuddlepop.com), set 2026-11-16. Nothing loads until the
  // visitor says yes in the cookie banner below (2026-12-20); the choice is kept in localStorage
  // under cp_consent and can be changed from "cookie settings" in the footer (window.cpConsent.open).
  var GA_MEASUREMENT_ID = 'G-YBZTCEFL4W';
  var META_PIXEL_ID = '';

  // Only the live site reports: localhost, LAN, previews and test runs load nothing and send nothing
  // (track() still logs with ?debug=1 there).
  var host = '';
  try { host = window.location.hostname; } catch (e) { /* no location */ }
  if (host !== 'cuddlepop.com' && host !== 'www.cuddlepop.com') {
    GA_MEASUREMENT_ID = '';
    META_PIXEL_ID = '';
  }

  var debug = false;
  try {
    debug = new URLSearchParams(window.location.search).get('debug') === '1' ||
      !!window.localStorage.getItem('cp_debug');
  } catch (e) { /* storage blocked: stay quiet */ }

  function loadScript(src) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  var CONSENT_KEY = 'cp_consent';
  function readConsent() {
    try { return window.localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }
  function writeConsent(value) {
    try { window.localStorage.setItem(CONSENT_KEY, value); } catch (e) { /* storage blocked: ask again next visit */ }
  }
  var consent = readConsent(); // 'granted' | 'denied' | null (not asked yet)
  var started = false;

  function startProviders() {
    if (started) return;
    started = true;
    if (GA_MEASUREMENT_ID) {
      window['ga-disable-' + GA_MEASUREMENT_ID] = false;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', GA_MEASUREMENT_ID);
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_MEASUREMENT_ID));
    }
    if (META_PIXEL_ID && !window.fbq) {
      var fbq = window.fbq = function () {
        fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments);
      };
      window._fbq = fbq;
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = '2.0';
      fbq.queue = [];
      loadScript('https://connect.facebook.net/en_US/fbevents.js');
      fbq('init', META_PIXEL_ID);
      fbq('track', 'PageView');
    }
  }

  function stopProviders() {
    // A "no" after a "yes" on the same page: GA stops sending at once; nothing loads on later visits.
    if (GA_MEASUREMENT_ID) window['ga-disable-' + GA_MEASUREMENT_ID] = true;
    if (window.fbq) { try { window.fbq('consent', 'revoke'); } catch (e) { /* pixel not ready */ } }
  }

  // The banner is built here with inline styles (CSSOM, so no CSP change) because Tailwind only
  // scans the HTML pages, not this file. Copy is lowercase like the rest of the marketing site.
  var banner = null;
  function closeBanner() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
  }
  function choose(value) {
    consent = value;
    writeConsent(value);
    if (value === 'granted') startProviders(); else stopProviders();
    closeBanner();
  }
  function styleButton(b, primary) {
    var st = b.style;
    st.font = 'inherit'; st.fontWeight = '700'; st.fontSize = '14px'; st.cursor = 'pointer';
    st.padding = '8px 16px'; st.borderRadius = '9999px'; st.border = '2px solid #1C1917';
    st.background = primary ? '#6260D6' : '#FFFFFF'; st.color = primary ? '#FFFFFF' : '#1C1917';
    st.boxShadow = '2px 2px 0 #1C1917';
  }
  function openBanner() {
    if (!(GA_MEASUREMENT_ID || META_PIXEL_ID) || banner || !document.body) return;
    banner = document.createElement('div');
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'cookie choice');
    banner.id = 'cp-consent';
    var bs = banner.style;
    bs.position = 'fixed'; bs.left = '16px'; bs.right = '16px'; bs.bottom = '16px'; bs.zIndex = '70';
    bs.maxWidth = '520px'; bs.margin = '0 auto'; bs.padding = '14px 16px'; bs.boxSizing = 'border-box';
    bs.background = '#FCF9F4'; bs.color = '#1C1917'; bs.border = '2px solid #1C1917'; bs.borderRadius = '16px';
    bs.boxShadow = '4px 4px 0 #1C1917'; bs.fontSize = '14px'; bs.lineHeight = '1.5';

    var text = document.createElement('p');
    text.style.margin = '0 0 10px';
    text.appendChild(document.createTextNode('we use Google Analytics to count visits and clicks on this site. nothing from the app. ok with that? '));
    var link = document.createElement('a');
    link.href = '/privacy/'; link.textContent = 'privacy policy';
    link.style.textDecoration = 'underline'; link.style.color = 'inherit';
    text.appendChild(link);

    var row = document.createElement('div');
    row.style.display = 'flex'; row.style.flexWrap = 'wrap'; row.style.gap = '8px';
    var yes = document.createElement('button');
    yes.type = 'button'; yes.textContent = "that's fine"; styleButton(yes, true);
    yes.addEventListener('click', function () { choose('granted'); });
    var no = document.createElement('button');
    no.type = 'button'; no.textContent = 'no thanks'; styleButton(no, false);
    no.addEventListener('click', function () { choose('denied'); });
    row.appendChild(yes); row.appendChild(no);

    banner.appendChild(text); banner.appendChild(row);
    document.body.appendChild(banner);
  }

  window.cpConsent = { open: openBanner };

  if (consent === 'granted') {
    startProviders();
  } else if (consent !== 'denied') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openBanner);
    else openBanner();
  }

  function track(eventName, props) {
    props = props || {};
    if (debug) console.log('[track]', eventName, props);
    try {
      if (consent !== 'granted') return;
      if (GA_MEASUREMENT_ID && window.gtag) window.gtag('event', eventName, props);
      if (META_PIXEL_ID && window.fbq) window.fbq('trackCustom', eventName, props);
    } catch (e) {
      if (debug) console.warn('[track] provider error', e);
    }
  }

  window.track = track;
})();
