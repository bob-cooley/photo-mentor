/* injections.js - external script for bobcooleyphoto.com, deployed via GitHub Actions
   to the site root (same pipeline as injections.css). Loaded site-wide via a single
   <script defer src="/injections.js?v=1"> pasted into IO200's Code Injection field -
   each feature below guards for the page/element it needs, so it's safe to load on
   every page even though most of it only does anything on specific templates. */
(function () {
  "use strict";

  /* ===================================================================
     404 page: independent neon-tube flicker per digit ("4", "0", "4").
     Same burst-then-pause algorithm as defunkt.com's scheduleKFlicker()
     (checked their live site/JS for reference) - a burst of a few rapid
     flashes, then a long random pause before the next burst. Genuinely
     randomized every time (new counts/durations on each run), unlike
     the earlier fixed-length CSS @keyframes version this replaces.
     =================================================================== */
  var FLICKER_DIM_CLASSES = ["flicker-dim-1", "flicker-dim-2", "flicker-dim-3"];

  function pickDimClass() {
    return FLICKER_DIM_CLASSES[Math.floor(Math.random() * FLICKER_DIM_CLASSES.length)];
  }

  function scheduleFlicker(target, rates) {
    if (!target) return;

    function runBurst() {
      var flashesRemaining = rates.burstFlashesMin + Math.floor(Math.random() * rates.burstFlashesRange);

      function flash() {
        if (flashesRemaining <= 0) {
          var nextDelay = rates.burstPauseMin + Math.random() * rates.burstPauseRange;
          window.setTimeout(runBurst, nextDelay);
          return;
        }

        var dimClass = pickDimClass();
        target.classList.add(dimClass);

        window.setTimeout(function () {
          target.classList.remove(dimClass);
          flashesRemaining -= 1;
          var pause = rates.flashGapMin + Math.random() * rates.flashGapRange;
          window.setTimeout(flash, pause);
        }, rates.flashDurationMin + Math.random() * rates.flashDurationRange);
      }

      flash();
    }

    // stagger each digit's very first burst so they don't all start together on page load
    window.setTimeout(runBurst, Math.random() * 4000);
  }

  function init404Flicker() {
    var main404 = document.querySelector("main.template-error404");
    if (!main404) return; // not on the 404 page, nothing to do

    var h1 = main404.querySelector("h1");
    var p = main404.querySelector("p");

    var baseRates = {
      burstFlashesMin: 2,
      burstFlashesRange: 4,
      flashDurationMin: 45,
      flashDurationRange: 90,
      flashGapMin: 50,
      flashGapRange: 130
    };

    // each digit flickers at a different overall rate (different burstPause range),
    // so they read as independently failing rather than synchronized
    scheduleFlicker(main404, Object.assign({}, baseRates, { burstPauseMin: 900, burstPauseRange: 3500 }));  // digit 1 "4" - flickers most often
    scheduleFlicker(h1, Object.assign({}, baseRates, { burstPauseMin: 2200, burstPauseRange: 7000 }));      // digit 2 "0" - most stable
    scheduleFlicker(p, Object.assign({}, baseRates, { burstPauseMin: 1200, burstPauseRange: 5200 }));       // digit 3 "4" - medium rate
  }

  /* ===================================================================
     Header nav: wrap the " & " in "bio & credits" in span.nav-amp so
     injections.css can narrow just those two spaces (Courier New spaces
     are a full character wide). The label text itself is unchanged.
     =================================================================== */
  function initNavAmpersand() {
    var links = document.querySelectorAll("header nav .nav-item-title");
    Array.prototype.forEach.call(links, function (link) {
      Array.prototype.slice.call(link.childNodes).forEach(function (node) {
        if (node.nodeType !== 3) return;
        var i = node.nodeValue.indexOf(" & ");
        if (i === -1) return;
        var amp = node.splitText(i);
        amp.splitText(3);
        var span = document.createElement("span");
        span.className = "nav-amp";
        span.textContent = " & ";
        amp.parentNode.replaceChild(span, amp);
      });
    });
  }

  /* ===================================================================
     Header nav: "galleries" dropdown note. Desktop shows it on hover or
     keyboard focus; the phone menu shows it under the item (CSS handles
     both). Instagram and Threads URLs match the homepage body text; Foto added 2026-11-10.
     =================================================================== */
  function initGalleriesNote() {
    var links = document.querySelectorAll("header nav > ul > li > .nav-item-title");
    Array.prototype.forEach.call(links, function (link) {
      if (link.textContent.trim().toLowerCase() !== "galleries") return;
      var li = link.parentNode;
      if (li.querySelector(".nav-galleries-note")) return;
      var note = document.createElement("div");
      note.className = "nav-galleries-note";
      note.innerHTML =
        '<span class="nav-galleries-lead">Galleries coming soon!</span>' +
        "In the meantime, I invite you to see my daily documentary photo posts on " +
        '<a href="https://www.instagram.com/bobcooley/" target="_blank" rel="noopener">Instagram</a>, ' +
        '<a href="https://www.threads.com/@bobcooley" target="_blank" rel="noopener">Threads</a> or ' +
        '<a href="https://the.fotoapp.co/bobcooley" target="_blank" rel="noopener">Foto</a>.';
      li.classList.add("has-galleries-note");
      li.appendChild(note);
      // IO200 can't store a bare "#" link, so the galleries item points at "/#", which loads the
      // homepage from every other page. Cancel the click so "galleries" only opens this note.
      // REMOVE THIS once the galleries item gets a real URL in IO200, or it will block that link too.
      link.addEventListener("click", function (e) {
        e.preventDefault();
      });
    });
  }

  /* ===================================================================
     Footer tagline, left of the social icons (styled in injections.css).
     Homepage only (IO200 marks it main.frontpage).
     =================================================================== */
  function initFooterTagline() {
    // The thank-you page (2027-01-02) gets an invisible copy, so its footer has the same height
    // and layout as the homepage's and the icons and copyright land in the same place.
    var thankYou = window.location.pathname.replace(/\/+$/, "") === "/thank-you";
    if (!document.querySelector("main.frontpage") && !thankYou) return;
    var footer = document.querySelector("footer");
    if (!footer || footer.querySelector(".footer-tagline")) return;
    var p = document.createElement("p");
    p.className = thankYou ? "footer-tagline footer-tagline-placeholder" : "footer-tagline";
    if (thankYou) p.setAttribute("aria-hidden", "true");
    p.textContent = "the photographic work of bob cooley";
    footer.insertBefore(p, footer.firstChild);
  }

  /* ===================================================================
     Fit-to-window, every page (2026-11-14). On desktop (window 1000px+
     wide), every page is shrunk with CSS zoom by the same amount: the
     amount the homepage needs so its header, slideshow and footer fit the
     window. Inner pages use the homepage's number (not their own height),
     so the logo, nav and margins line up across the whole site. 100% is
     the maximum, 75% the floor (below that the homepage scrolls).

     The homepage's height at 100% is its "fixed" part (header, pinstripes,
     footer, copyright) plus the 16:9 slideshow, whose width depends on the
     zoom (1300px max container, 48px padding each side). Solving that for
     the window height gives the zoom on any page without measuring the
     homepage. Every page uses the same FIT_FIXED number, so the zoom is
     identical site-wide. Re-measure FIT_FIXED if the homepage header or
     footer height changes (homepage content height minus slideshow height,
     at 100%, in a window shorter than the page).
     =================================================================== */
  /* HEAD SNIPPET (2026-11-14): pasted once into IO200's head Code Injection, right after the
     injections.css <link>. It runs before the first paint, so the page never shows at 100% and
     then jumps to the fit zoom (the logo stays visible through the fade, so a jump would show).
     It repeats fitZoom() below in short form: if FIT_* numbers change here, re-paste it.
     It also sets html.page-fade-in, which lifts the logo above the fade-in layer until it ends,
     and applies a saved light-mode choice (2026-11-15) so light pages never flash dark.

<script>
(function(){var d=document.documentElement;d.classList.add("page-fade-in");
try{if(localStorage.getItem("bcp-theme")==="light"){d.classList.add("theme-light");var m=document.querySelector('link[href*="mode-dark.css"]');if(m)m.disabled=true}}catch(e){}
function done(){d.classList.remove("page-fade-in")}
document.addEventListener("animationend",function(e){if(e.animationName==="page-fade-in")done()});
setTimeout(done,3000);
var w=innerWidth,h=innerHeight-2,f=316;if(w<1000)return;
var r=9/16;if(f+r*(Math.min(1300,w)-96)<=h)return;
var z=(h-r*w)/(f-r*96);if(!(z>w/1300))z=h/(f+r*1204);
z=Math.max(0.75,Math.min(1,z));if(z<1)d.style.zoom=z})();
</script>
  */
  var FIT_MIN = 0.75;
  var FIT_MARGIN = 2;           // px of slack so rounding never leaves a 1px scrollbar
  var FIT_MIN_WIDTH = 1000;     // phone/tablet layouts never zoom
  var FIT_MAX_WIDTH = 1300;     // #container max-width
  var FIT_PADDING = 96;         // #container padding, 48px each side
  var FIT_RATIO = 9 / 16;       // slideshow height / width
  var FIT_FIXED = 316;          // homepage height minus slideshow at 100%, measured 2026-11-15

  // zoom at which the homepage (fixed part + slideshow) fits the window
  function fitZoom(fixed) {
    var w = window.innerWidth;
    var h = window.innerHeight - FIT_MARGIN;
    if (fixed + FIT_RATIO * (Math.min(FIT_MAX_WIDTH, w) - FIT_PADDING) <= h) return 1;
    // layout narrower than the 1300px container max: slideshow width = w/zoom - padding
    var zoom = (h - FIT_RATIO * w) / (fixed - FIT_RATIO * FIT_PADDING);
    // layout at the container max: slideshow width is fixed at 1300 - padding
    if (!(zoom > w / FIT_MAX_WIDTH)) zoom = h / (fixed + FIT_RATIO * (FIT_MAX_WIDTH - FIT_PADDING));
    return Math.max(FIT_MIN, Math.min(1, zoom));
  }

  // full-window overlays (slideshow fullscreen, lightbox) must fill the real window, so no zoom then
  function fitOverlayOpen() {
    return !!(document.fullscreenElement ||
      document.querySelector("ul.gallery.fullscreen") ||
      document.body.classList.contains("glightbox-open") ||
      document.documentElement.classList.contains("glightbox-open"));
  }

  function fitPage() {
    var root = document.documentElement;
    if (window.innerWidth < FIT_MIN_WIDTH || fitOverlayOpen()) {
      root.style.zoom = "";
      return;
    }
    var zoom = fitZoom(FIT_FIXED);
    root.style.zoom = zoom < 1 ? String(zoom) : "";
  }

  function initFit() {
    // short debounce (a timer, not requestAnimationFrame, so it also runs where frames are throttled)
    var timer = null;
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(fitPage, 60);
    }
    fitPage();
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    window.setTimeout(schedule, 600);
    document.addEventListener("fullscreenchange", schedule);
    if (window.MutationObserver) {
      // the theme toggles classes for slideshow fullscreen and the lightbox
      var observer = new MutationObserver(schedule);
      observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      var gallery = document.querySelector("main ul.gallery");
      if (gallery) observer.observe(gallery, { attributes: true, attributeFilter: ["class"] });
    }
  }

  /* ===================================================================
     Page fade-out (2026-11-14). Only the top navigation (logo and header
     nav links, including future galleries sublinks) fades to black before
     changing pages. Every page fades in from black on load (CSS only, see
     injections.css). Clicking the link for the page you're already on does
     nothing, so the logo can't be clicked repeatedly to replay the fade.
     =================================================================== */
  var PAGE_FADE_OUT_MS = 300;
  var PAGE_FADE_OUT_REDUCED_MS = 120;

  // bobcooleyphoto.com and www.bobcooleyphoto.com both serve the site (the logo links to www)
  function siteHost(host) {
    return host.toLowerCase().replace(/^www\./, "");
  }

  function sitePath(path) {
    return path.replace(/\/+$/, "") || "/";
  }

  function initNavFade() {
    var header = document.querySelector("header");
    if (!header) return;
    var veil = null;
    var leaving = false;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // The theme's own click handler on <header> navigates with window.location.href and ignores
    // preventDefault: on the logo (a span that wraps a zero-size link) at every width, and on every
    // nav link at phone width. So this listens on <header> in the capture phase, ahead of the
    // theme, and stops the event from reaching the theme whenever it handles the click.
    header.addEventListener("click", function (e) {
      var link = null;
      if (e.target.closest) {
        var title = e.target.closest(".website-title");
        link = title ? title.querySelector("a") : e.target.closest("nav a");
      }
      if (!link || link.closest(".nav-galleries-note")) return; // Instagram/Threads/Foto links in the popup
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab/window
      if (link.target && link.target !== "_self") return;

      // Placeholder links ("galleries" and its sublinks point at "/#" or "#" until the galleries
      // exist): do nothing. Without this, "/#" would load the homepage from every other page.
      // The galleries item's click only opens the menu and note (see initGalleriesMenu).
      var rawHref = link.getAttribute("href") || "";
      if (rawHref === "#" || rawHref === "/#" || link.parentNode.classList.contains("has-galleries-note")) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      var url;
      try {
        url = new URL(link.href, window.location.href);
      } catch (err) {
        return;
      }
      if (siteHost(url.host) !== siteHost(window.location.host)) return; // external link
      e.preventDefault();
      e.stopPropagation();
      // already on this page (logo on the homepage, "contact" on the contact page, etc.): do nothing
      if (sitePath(url.pathname) === sitePath(window.location.pathname) && url.search === window.location.search) return;
      if (leaving) return;
      leaving = true;
      if (!veil) {
        veil = document.createElement("div");
        veil.className = "page-fade-veil";
        veil.setAttribute("aria-hidden", "true");
        document.body.appendChild(veil);
        void veil.offsetWidth; // commit opacity 0 so the transition runs
      }
      document.documentElement.classList.add("page-fade-out"); // keeps the logo above the veil (CSS)
      veil.classList.add("is-active");
      window.setTimeout(function () {
        window.location.assign(url.href);
      }, reduced ? PAGE_FADE_OUT_REDUCED_MS : PAGE_FADE_OUT_MS);
    }, true);

    // Back/Forward can restore this page from the browser cache with the veil still black
    window.addEventListener("pageshow", function (e) {
      if (!e.persisted) return;
      leaving = false;
      document.documentElement.classList.remove("page-fade-out");
      if (veil) veil.classList.remove("is-active");
    });
  }

  /* ===================================================================
     Light/dark toggle (2026-11-15). Dark is the default. The button in the
     header's top-right corner switches to light: it adds html.theme-light,
     turns off the theme's mode-dark.css and remembers the choice in
     localStorage ("bcp-theme"). The head Code Injection script applies a
     saved "light" before the first paint, so light pages never flash dark.
     The circle's rotation is CSS (injections.css, "Light mode").
     =================================================================== */
  var THEME_KEY = "bcp-theme";

  function isLight() {
    return document.documentElement.classList.contains("theme-light");
  }

  function applyTheme(light) {
    document.documentElement.classList.toggle("theme-light", light);
    var darkSheet = document.querySelector('link[href*="mode-dark.css"]');
    if (darkSheet) darkSheet.disabled = light;
  }

  function initThemeToggle() {
    var holder = document.querySelector("header .title-container");
    if (!holder || holder.querySelector(".theme-toggle")) return;
    // in case the head script isn't there, still honor a saved choice
    try {
      if (window.localStorage.getItem(THEME_KEY) === "light" && !isLight()) applyTheme(true);
    } catch (err) {
      // storage blocked: stay dark
    }
    var button = document.createElement("button");
    button.type = "button";
    button.className = "theme-toggle";
    // custom tooltip (styled like the galleries popup, shown after 150ms by CSS) instead of
    // title=, whose delay the browser controls; screen readers use aria-label
    button.innerHTML = '<img src="/theme-toggle.png" alt="" width="26" height="26">' +
      '<span class="theme-toggle-tip" aria-hidden="true"></span>';
    var tip = button.querySelector(".theme-toggle-tip");
    function label() {
      var text = isLight() ? "Switch to dark mode" : "Switch to light mode";
      button.setAttribute("aria-label", text);
      tip.textContent = text;
    }
    label();
    holder.appendChild(button);
    // preload the other logo so it appears with no delay on the first switch
    new Image().src = isLight() ? "/storage/custom/logo.png" : "/logo-light.png";
    button.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation(); // keep the theme's header click handler (phone menu) out of it
      var light = !isLight();
      applyTheme(light);
      try {
        window.localStorage.setItem(THEME_KEY, light ? "light" : "dark");
      } catch (err) {
        // storage blocked: the choice lasts until the next page load
      }
      label();
    });
  }

  /* ===================================================================
     Contact page (2026-11-15): bold the opening sentence ("Hi! Sorry to make
     you fill out a form - it helps cut down on spam."). The intro is one <p>
     whose lines are split with <br>, so this wraps everything before the
     first <br> in <strong>. The text comes from IO200's contact form setup,
     not from the page content, so it can't be bolded in the page editor.
     =================================================================== */
  function initContactIntro() {
    var p = document.querySelector("main.template-contact div.custom-html p");
    if (!p || p.querySelector("strong.contact-lead")) return;
    var br = p.querySelector("br");
    if (!br) return;
    var strong = document.createElement("strong");
    strong.className = "contact-lead";
    while (p.firstChild && p.firstChild !== br) strong.appendChild(p.firstChild);
    p.insertBefore(strong, br);
  }

  /* ===================================================================
     Contact form human check (2027-01-02): Cloudflare Turnstile replaces
     IO200's "Check box to confirm you are human" checkbox. Any form that
     posts to IO200's /listener/ContactRequest.php is sent to
     /contact-verify/send.php instead (photo-mentor repo), which checks the
     Turnstile answer with Cloudflare and then runs ContactRequest.php.
     listener/.htaccess refuses direct POSTs to ContactRequest.php, so the
     check can't be skipped.
     Runs before DOMContentLoaded (this file is deferred), so the action is
     changed before the theme's mountForm() reads it for its token request.
     The widget follows the light/dark toggle: it is redrawn in the other
     theme when html.theme-light changes, and reset after a failed send
     (each Turnstile answer works only once). Same widget as bobboTrade.
     =================================================================== */
  var TURNSTILE_SITE_KEY = "0x4AAAAAAGHrs-OO26xxrIF2";
  var CONTACT_GATE_URL = "/contact-verify/send.php";

  function initContactTurnstile() {
    var forms = document.querySelectorAll('form[action*="/listener/ContactRequest.php"]');
    if (!forms.length) return;
    var boxes = [];

    Array.prototype.forEach.call(forms, function (form) {
      form.setAttribute("action", CONTACT_GATE_URL);
      var box = document.createElement("div");
      box.className = "contact-turnstile";
      var check = form.querySelector('input[name="privacypolicy"]');
      var holder = check ? check.closest("p") : null;
      if (holder) {
        holder.parentNode.replaceChild(box, holder);
      } else {
        var submit = form.querySelector("button[type=submit]");
        var anchor = submit ? (submit.closest("p") || submit) : null;
        if (anchor) anchor.parentNode.insertBefore(box, anchor);
        else form.appendChild(box);
      }
      boxes.push({ form: form, box: box, id: null });
    });

    function render(item) {
      if (!window.turnstile) return;
      if (item.id !== null) window.turnstile.remove(item.id);
      item.id = window.turnstile.render(item.box, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: isLight() ? "light" : "dark"
      });
    }

    window.bcpTurnstileReady = function () {
      boxes.forEach(render);
    };
    var script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=bcpTurnstileReady";
    script.async = true;
    document.head.appendChild(script);

    // redraw in the other theme when the light/dark toggle changes html.theme-light
    var light = isLight();
    new MutationObserver(function () {
      if (isLight() === light) return;
      light = isLight();
      boxes.forEach(render);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    // after a failed send the theme shows p.js-form-forminfo with span.error: get a fresh answer
    boxes.forEach(function (item) {
      new MutationObserver(function () {
        if (item.id !== null && window.turnstile && item.form.querySelector(".js-form-forminfo .error")) {
          window.turnstile.reset(item.id);
        }
      }).observe(item.form, { childList: true });
    });

    // Contact page only (2027-01-02): once the server confirms the send, the theme puts
    // div.infobox with span.success after the form. Go to the thank-you page instead, so the
    // intro text above the form doesn't stay on screen. /thank-you is an IO200 page reached
    // through a hidden menu link (Website Menu > Hidden Links), not shown in the nav.
    var contactForm = document.querySelector("main.template-contact form#js-contactform-form");
    if (contactForm && contactForm.parentNode) {
      var watcher = new MutationObserver(function () {
        if (document.querySelector("main.template-contact .infobox .success")) {
          watcher.disconnect();
          window.location.assign(THANK_YOU_URL);
        }
      });
      watcher.observe(contactForm.parentNode, { childList: true, subtree: true });
    }
  }

  /* Thank-you page (2027-01-02): keep "contact" highlighted in the nav, as on the contact page
     (IO200 marks only the current menu item active, and /thank-you is a hidden link), and give
     main the homepage's height so the footer sits in the same place on both pages.
     On the homepage, footer top minus header bottom = the 16:9 slideshow (main's width x 9/16)
     plus a fixed gap. Gaps measured on the live homepage 2027-01-02 at 1024x768 and 1440x900
     (61.2 to 61.5px, desktop) and 375x812 (52px, phone). Re-measure if the homepage spacing changes. */
  var THANK_YOU_URL = "/thank-you";
  var HOME_GAP_DESKTOP = 61.3;
  var HOME_GAP_PHONE = 52;

  function initThankYouNav() {
    if (window.location.pathname.replace(/\/+$/, "") !== THANK_YOU_URL) return;
    var li = document.querySelector("header nav > ul.primary > li.linktemplate-contact");
    if (li) li.classList.add("active");
    var main = document.querySelector("main.template-page");
    var header = document.querySelector("header");
    var footer = document.querySelector("footer");
    if (!main || !header || !footer) return;
    main.classList.add("thank-you-page");

    function size() {
      main.style.minHeight = "";
      // getBoundingClientRect is in zoomed px; divide by the fit zoom to get CSS px
      var zoom = parseFloat(document.documentElement.style.zoom) || 1;
      var gap = window.innerWidth >= FIT_MIN_WIDTH ? HOME_GAP_DESKTOP : HOME_GAP_PHONE;
      var target = gap + main.getBoundingClientRect().width / zoom * FIT_RATIO;
      var now = (footer.getBoundingClientRect().top - header.getBoundingClientRect().bottom) / zoom;
      var mainHeight = main.getBoundingClientRect().height / zoom;
      if (target > now) main.style.minHeight = (mainHeight + target - now) + "px";
    }
    var timer = null;
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(size, 80); // after fitPage's 60ms resize pass
    }
    size();
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  }

  /* ===================================================================
     Galleries submenu (2026-12-04), desktop and iPad landscape (>= 1000px).
     The sublinks are IO200 menu items set as "sub link" under Galleries, so
     the phone hamburger lists them with no help from here. On desktop:
       - hovering "galleries" for GAL_OPEN_DELAY_MS opens it: the nav rises
         12px while the sublinks slide in from the #container's right edge
         and ease into place (CSS sets the end position, injections.css
         "Galleries submenu"). The slide is delayed so its leading edge
         reaches the nav's right end just as the nav finishes rising.
       - the "coming soon" note shows under the sublinks once they settle.
       - over the sublinks, moving the mouse drifts them the opposite way
         at a fixed speed, between the end position (leftmost) and flush
         with the nav's right end.
       - leaving for GAL_CLOSE_DELAY_MS closes it in reverse; the nav drops
         only after the sublinks have passed out from under it.
       - touch (iPad): tap "galleries" to open or close, tap elsewhere to close.
       - keyboard: focus inside opens it, focus leaving closes it.
     Motion runs on requestAnimationFrame and writes two CSS variables on
     <header>: --gal-rise (0 to 1) and --gal-x (sublink offset in px).
     =================================================================== */
  var GAL_OPEN_DELAY_MS = 150;   // hover intent before opening
  var GAL_CLOSE_DELAY_MS = 400;  // grace period after the pointer leaves
  var GAL_RISE_MS = 220;         // nav rise / drop
  var GAL_IN_MS = 700;           // sublinks slide in
  var GAL_OUT_MS = 500;          // sublinks slide out
  var GAL_DRIFT_SPEED = 120;     // px per second while the mouse moves over the sublinks
  var GAL_DRIFT_HOLD_MS = 80;    // drift stops this long after the mouse stops

  /* "docu" dropdown (2026-12-11): a vertical list under the "docu" sublink. IO200's menu has only
     one sub level (cms_links.sub is a yes/no field), so these links live here instead of in the
     IO200 menu. "#" = placeholder until the galleries exist (initNavFade cancels those clicks).
     Desktop: opens on hover over "docu" (or tap / keyboard focus) once the sublinks have settled,
     freezes the sublink drift while open, closes on leaving "docu" and its list or right away on
     hovering another sublink. Phone: always shown under "docu" once galleries is opened. */
  var DOCU_LINKS = [
    { label: "docu nyc", href: "#" },
    { label: "orfanatos", href: "#" }
  ];
  var DOCU_OPEN_DELAY_MS = 100;
  var DOCU_CLOSE_DELAY_MS = 300;

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // time fraction at which an easing curve reaches progress p
  function easeInverse(ease, p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    var lo = 0, hi = 1;
    for (var i = 0; i < 30; i++) {
      var mid = (lo + hi) / 2;
      if (ease(mid) < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function initGalleriesMenu() {
    var header = document.querySelector("header");
    var li = document.querySelector("header nav > ul > li.has-galleries-note");
    if (!header || !li) return;
    var sub = li.querySelector(":scope > ul");
    var link = li.querySelector(":scope > .nav-item-title");
    if (!sub || !link) return;
    var items = sub.querySelectorAll(":scope > li");
    if (!items.length) return;

    // build the "docu" dropdown inside its sublink (all widths; CSS styles desktop and phone)
    var docuLi = null, docuLink = null;
    Array.prototype.forEach.call(items, function (it) {
      var a = it.querySelector(":scope > .nav-item-title");
      if (a && a.textContent.trim().toLowerCase() === "docu") {
        docuLi = it;
        docuLink = a;
      }
    });
    if (docuLi && !docuLi.querySelector(":scope > ul")) {
      var dd = document.createElement("ul");
      dd.className = "level-2 gal-docu-menu";
      DOCU_LINKS.forEach(function (d) {
        var dli = document.createElement("li");
        var da = document.createElement("a");
        da.className = "nav-item-title";
        da.href = d.href;
        da.textContent = d.label;
        dli.appendChild(da);
        dd.appendChild(dli);
      });
      docuLi.classList.add("has-docu-menu");
      docuLi.appendChild(dd);
      docuLink.setAttribute("aria-haspopup", "true");
      docuLink.setAttribute("aria-expanded", "false");
    }
    var docuOpen = false, docuOpenTimer = 0, docuCloseTimer = 0;

    var desktop = window.matchMedia("(min-width: 1000px)");
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var phase = "closed";      // closed | opening | open | closing
    var rise = 0;              // 0 = nav at rest, 1 = raised 12px
    var x = 0;                 // sublink offset in px (0 = end position)
    var startX = 0;            // offset that puts the first sublink at the container edge
    var navEdgeX = 0;          // offset at which the first sublink's left edge meets the nav's right end
    var driftMax = 0;          // offset that puts the last sublink flush with the nav's right end
    var tweens = {};
    var frame = 0;
    var openTimer = 0, closeTimer = 0;
    var lastPointer = "mouse";
    var driftDir = 0, driftLastMove = 0, driftLastX = null, lastFrame = 0;

    function docuSet(on) {
      window.clearTimeout(docuOpenTimer);
      window.clearTimeout(docuCloseTimer);
      if (!docuLi || docuOpen === on) return;
      if (on && (phase !== "open" || !desktop.matches)) return;
      docuOpen = on;
      docuLi.classList.toggle("docu-open", on);
      header.classList.toggle("gal-docu-open", on);
      docuLink.setAttribute("aria-expanded", on ? "true" : "false");
    }

    function write() {
      header.style.setProperty("--gal-rise", rise.toFixed(4));
      header.style.setProperty("--gal-x", x.toFixed(2) + "px");
    }

    function pageZoom() {
      var z = parseFloat(document.documentElement.style.zoom);
      return z > 0 ? z : 1;
    }

    // measured with the sublinks at the end position; CSS px (divide out the fit-to-window zoom)
    function measure() {
      var keep = x;
      x = 0;
      write();
      var z = pageZoom();
      var first = items[0].getBoundingClientRect();
      var last = items[items.length - 1].getBoundingClientRect();
      var clip = sub.getBoundingClientRect();
      var head = header.getBoundingClientRect();
      var linkBox = link.getBoundingClientRect();
      startX = (clip.right - first.left) / z + 2;
      navEdgeX = (head.right - first.left) / z;
      driftMax = Math.max(0, (head.right - last.right) / z);
      header.style.setProperty("--gal-note-right", ((head.right - linkBox.right) / z).toFixed(2) + "px");
      x = keep;
      write();
    }

    function tween(key, to, dur, ease, delay, done) {
      var from = key === "rise" ? rise : x;
      tweens[key] = { from: from, to: to, dur: Math.max(1, dur), ease: ease, start: performance.now() + (delay || 0), done: done };
      run();
    }

    function run() {
      if (!frame) {
        lastFrame = performance.now();
        frame = window.requestAnimationFrame(step);
      }
    }

    function step(now) {
      frame = 0;
      var dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      var busy = false;
      ["rise", "x"].forEach(function (key) {
        var t = tweens[key];
        if (!t) return;
        busy = true;
        if (now < t.start) return;
        var k = Math.min(1, (now - t.start) / t.dur);
        var v = t.from + (t.to - t.from) * t.ease(k);
        if (key === "rise") rise = v; else x = v;
        if (k >= 1) {
          delete tweens[key];
          if (t.done) t.done();
        }
      });
      // drift: fixed speed, opposite to the mouse, only while the menu is fully open
      if (phase === "open" && !docuOpen && !tweens.x && driftDir && now - driftLastMove < GAL_DRIFT_HOLD_MS) {
        x = Math.max(0, Math.min(driftMax, x + driftDir * GAL_DRIFT_SPEED * dt));
        busy = true;
      }
      write();
      if (busy || Object.keys(tweens).length) frame = window.requestAnimationFrame(step);
    }

    function open() {
      window.clearTimeout(closeTimer);
      window.clearTimeout(openTimer);
      if (phase === "open" || phase === "opening" || !desktop.matches) return;
      var fromClosed = phase === "closed";
      if (fromClosed) {
        measure();
        x = startX;
        write();
      }
      phase = "opening";
      header.classList.add("gal-sub-shown", "gal-open");
      if (reduced) {
        tweens = {};
        rise = 1;
        x = 0;
        write();
        settle();
        return;
      }
      tween("rise", 1, GAL_RISE_MS * (1 - rise), easeOutCubic, 0);
      var delay = 0;
      if (fromClosed && startX > 0) {
        // leading edge reaches the nav's right end exactly when the nav has finished rising
        var arrive = GAL_IN_MS * easeInverse(easeInOutCubic, (startX - navEdgeX) / startX);
        delay = Math.max(0, GAL_RISE_MS - arrive);
      }
      var dur = startX > 0 ? GAL_IN_MS * (x / startX) : GAL_IN_MS;
      tween("x", 0, dur, easeInOutCubic, delay, settle);
    }

    function settle() {
      if (phase !== "opening") return;
      phase = "open";
      header.classList.add("gal-note-shown");
      // the pointer (or keyboard focus) reached "docu" while the sublinks were still sliding in
      if (docuLi && (docuLi.matches(":hover") || docuLi.contains(document.activeElement))) docuSet(true);
    }

    function close(instant) {
      window.clearTimeout(openTimer);
      window.clearTimeout(closeTimer);
      if (phase === "closed" || phase === "closing") return;
      phase = "closing";
      docuSet(false);
      header.classList.remove("gal-note-shown", "gal-open");
      if (instant || reduced || !desktop.matches) {
        tweens = {};
        rise = 0;
        x = startX;
        write();
        finish();
        return;
      }
      var x0 = x;
      var span = Math.max(1, startX - x0);
      var dur = Math.max(150, GAL_OUT_MS * span / Math.max(1, startX));
      // the nav drops once the first sublink has passed out from under it
      var pass = x0 >= navEdgeX ? 0 : dur * easeInverse(easeInOutCubic, (navEdgeX - x0) / span);
      tween("x", startX, dur, easeInOutCubic, 0, null);
      tween("rise", 0, GAL_RISE_MS * rise, easeOutCubic, pass, finish);
    }

    function finish() {
      if (phase !== "closing") return;
      phase = "closed";
      header.classList.remove("gal-sub-shown");
    }

    // ---- hover (mouse) ----
    li.addEventListener("pointerenter", function (e) {
      lastPointer = e.pointerType || "mouse";
      if (lastPointer !== "mouse") return;
      window.clearTimeout(closeTimer);
      if (phase === "closing") {
        open();
        return;
      }
      if (phase !== "closed") return;
      window.clearTimeout(openTimer);
      openTimer = window.setTimeout(open, GAL_OPEN_DELAY_MS);
    });
    li.addEventListener("pointerleave", function (e) {
      if ((e.pointerType || "mouse") !== "mouse") return;
      window.clearTimeout(openTimer);
      if (phase === "closed") return;
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(function () { close(false); }, GAL_CLOSE_DELAY_MS);
    });

    // ---- drift over the sublinks ----
    sub.addEventListener("pointerenter", function (e) {
      driftLastX = e.clientX;
    });
    sub.addEventListener("pointermove", function (e) {
      if ((e.pointerType || "mouse") !== "mouse") return;
      if (driftLastX === null) driftLastX = e.clientX;
      var dx = e.clientX - driftLastX;
      driftLastX = e.clientX;
      if (!dx) return;
      driftDir = dx > 0 ? -1 : 1;  // mouse right -> sublinks left
      driftLastMove = performance.now();
      if (phase === "open") run();
    });
    sub.addEventListener("pointerleave", function () {
      driftLastX = null;
      driftDir = 0;
    });

    // ---- "docu" dropdown: hover ----
    if (docuLi) {
      docuLi.addEventListener("pointerenter", function (e) {
        if ((e.pointerType || "mouse") !== "mouse" || !desktop.matches) return;
        window.clearTimeout(docuCloseTimer);
        if (docuOpen) return;
        window.clearTimeout(docuOpenTimer);
        docuOpenTimer = window.setTimeout(function () { docuSet(true); }, DOCU_OPEN_DELAY_MS);
      });
      docuLi.addEventListener("pointerleave", function (e) {
        if ((e.pointerType || "mouse") !== "mouse") return;
        window.clearTimeout(docuOpenTimer);
        if (!docuOpen) return;
        window.clearTimeout(docuCloseTimer);
        docuCloseTimer = window.setTimeout(function () { docuSet(false); }, DOCU_CLOSE_DELAY_MS);
      });
      // hovering another sublink closes it right away
      Array.prototype.forEach.call(items, function (it) {
        if (it === docuLi) return;
        it.addEventListener("pointerenter", function (e) {
          if ((e.pointerType || "mouse") === "mouse") docuSet(false);
        });
      });
      // keyboard
      docuLi.addEventListener("focusin", function (e) {
        var visible = false;
        try { visible = e.target.matches(":focus-visible"); } catch (err) { visible = false; }
        if (visible) docuSet(true);
      });
      docuLi.addEventListener("focusout", function (e) {
        if (e.relatedTarget && docuLi.contains(e.relatedTarget)) return;
        docuSet(false);
      });
    }

    // ---- phone hamburger: tap "galleries" reveals its sublinks and the note ----
    document.addEventListener("click", function (e) {
      if (desktop.matches) return;
      if (!e.target.closest || e.target.closest(".nav-item-title") !== link) return;
      var on = !li.classList.contains("gal-phone-open");
      li.classList.toggle("gal-phone-open", on);
      link.setAttribute("aria-expanded", on ? "true" : "false");
    }, true);

    // ---- touch: tap "galleries" toggles; tap elsewhere closes ----
    // document capture runs before initNavFade's header listener, which cancels the click itself
    document.addEventListener("pointerdown", function (e) {
      lastPointer = e.pointerType || "mouse";
      if (lastPointer !== "mouse" && phase !== "closed" && !li.contains(e.target)) close(false);
    }, true);
    document.addEventListener("click", function (e) {
      if (lastPointer === "mouse" || !desktop.matches) return;
      var tapped = e.target.closest ? e.target.closest(".nav-item-title") : null;
      if (docuLink && tapped === docuLink) {  // tap "docu" toggles its dropdown
        docuSet(!docuOpen);
        return;
      }
      if (docuOpen && !docuLi.contains(e.target)) docuSet(false);
      if (tapped !== link) return;
      if (phase === "open" || phase === "opening") close(false); else open();
    }, true);

    // ---- keyboard ----
    li.addEventListener("focusin", function (e) {
      // keyboard only: a click or tap also focuses the link, and those are handled above
      var visible = false;
      try { visible = e.target.matches(":focus-visible"); } catch (err) { visible = false; }
      if (visible && desktop.matches) open();
    });
    li.addEventListener("focusout", function (e) {
      if (e.relatedTarget && li.contains(e.relatedTarget)) return;
      close(false);
    });

    // ---- layout changes: snap closed (positions depend on width and zoom) ----
    function reset() {
      close(true);
      docuSet(false);
      li.classList.remove("gal-phone-open");
      link.removeAttribute("aria-expanded");
      tweens = {};
      rise = 0;
      x = 0;
      header.classList.remove("gal-sub-shown", "gal-open", "gal-note-shown");
      header.style.removeProperty("--gal-rise");
      header.style.removeProperty("--gal-x");
      phase = "closed";
    }
    window.addEventListener("resize", function () {
      if (phase !== "closed") reset();
    });
    if (desktop.addEventListener) desktop.addEventListener("change", reset);

    header.classList.add("has-gal-sub");
    write();
  }

  function init() {
    init404Flicker();
    initNavAmpersand();
    initGalleriesNote();
    initGalleriesMenu();
    initFooterTagline();
    initFit();
    initNavFade();
    initThemeToggle();
    initContactIntro();
    initContactTurnstile();
    initThankYouNav();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
