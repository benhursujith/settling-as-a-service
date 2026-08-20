/* ==========================================================================
   SeAAS — Settling-as-a-Service
   jQuery 3.7.x. No build step, no other dependencies.
   ========================================================================== */
(function ($) {
  'use strict';

  // TODO: point this at your lead endpoint. While it is empty the form logs the
  // payload and shows the success state, so the page stays demoable.
  var FORM_ENDPOINT = '';

  // Analytics shim — swap for your own (dataLayer / GTM / PostHog).
  window.dataLayer = window.dataLayer || [];
  function bpTrack(event, props) {
    window.dataLayer.push($.extend({ event: event }, props || {}));
    if (window.console && console.debug) console.debug('[bpTrack]', event, props || {});
  }

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  $(function () {

    /* ---------- Scroll reveal ---------- */
    var $reveal = $('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      $reveal.addClass('is-in');
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { $(e.target).addClass('is-in'); io.unobserve(e.target); }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
      $reveal.each(function () { io.observe(this); });
      // Failsafe: never leave content invisible.
      setTimeout(function () { $reveal.addClass('is-in'); }, 2500);
    }

    /* ---------- Story lines ----------
       Two things happen here, kept apart on purpose:
       1. .is-in fires once, on first appearance, and runs the entrance
          (opacity + rise + blur off). This is a one-way trip.
       2. .is-read follows the scroll, line by line: added when the line's
          middle crosses 65% of the viewport on its way up, removed if the
          line scrolls back down past that line. This is what drives the
          marker highlight — it paints AS you read, not before you arrive. */
    var $lines = $('.story__l');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      $lines.addClass('is-in is-read');
    } else {
      var sio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var $l = $(e.target);
          $l.css('transition-delay', ($l.index() * 0.09) + 's').addClass('is-in');
          sio.unobserve(e.target);
        });
      }, { threshold: 0.6 });
      $lines.each(function () { sio.observe(this); });
      setTimeout(function () { $lines.addClass('is-in'); }, 4000);

      // Scroll-driven marker paint. Runs cheap (rAF-throttled) and reversible.
      var readLine = 0.45; // fraction of viewport height — line's centre must
                           // cross above this point to count as "read".
                           // Lower = highlights fire later (further up the screen)
      var pending = false;
      function paintOnScroll() {
        pending = false;
        var vh = window.innerHeight;
        var line = vh * readLine;
        $lines.each(function () {
          var b = this.getBoundingClientRect();
          var mid = b.top + b.height / 2;
          if (mid < line) this.classList.add('is-read');
          else this.classList.remove('is-read');
        });
      }
      window.addEventListener('scroll', function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(paintOnScroll);
      }, { passive: true });
      // and once at load, in case the section is already partly on screen
      paintOnScroll();
    }

    /* ---------- Mobile "aha": master/detail triggers reveal one at a time
       as they enter the viewport. Only wired below 900px, where the layout
       becomes a vertical stack; on desktop they already sit inside a group
       reveal. Uses the same keyframe as .reveal, staggered by DOM index in
       each list rather than by delay class. ---------- */
    if (!reduceMotion && 'IntersectionObserver' in window && window.matchMedia('(max-width: 900px)').matches) {
      var $triggers = $('.js-mx .mx__t').addClass('mx__t--r');
      var tio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var $t = $(e.target);
          $t.css('animation-delay', ($t.index('.mx__t') * 0.05 % 0.3) + 's').addClass('is-in');
          tio.unobserve(e.target);
        });
      }, { threshold: 0.2 });
      $triggers.each(function () { tio.observe(this); });
      setTimeout(function () { $triggers.addClass('is-in'); }, 4000);
    }

    /* ---------- Header + sticky mobile bar ---------- */
    var $hdr = $('#hdr'), $mbar = $('#mbar');
    function onScroll() {
      var y = $(window).scrollTop();
      $hdr.toggleClass('is-stuck', y > 80);
      var max = $(document).height() - $(window).height();
      $mbar.toggleClass('is-up', max > 0 && y / max > 0.25 && !$('#modal').hasClass('is-open'));
    }
    $(window).on('scroll', onScroll);
    onScroll();

    /* ---------- Scroll depth ---------- */
    var hit = {};
    $(window).on('scroll', function () {
      var max = $(document).height() - $(window).height();
      if (max <= 0) return;
      var pct = Math.round(($(window).scrollTop() / max) * 100);
      [25, 50, 75, 100].forEach(function (m) {
        if (pct >= m && !hit[m]) { hit[m] = true; bpTrack('scroll_depth', { depth: m }); }
      });
    });

    /* ---------- Family switch ---------- */
    var CAP_OFF = 'You do one thing in all of this: show up and sign.';
    var CAP_ON  = 'Your family’s steps start before you fly — which is why we ask early.';
    $('#famSwitch').on('click', function () {
      var on = $(this).attr('aria-checked') !== 'true';
      $(this).attr('aria-checked', String(on));
      $('#tl').toggleClass('fam-on', on);   // reveals .mx__fam inside each stage panel
      $('#tlCap').text(on ? CAP_ON : CAP_OFF);
      bpTrack('family_toggle', { on: on });
    });

    /* ---------- Master / detail lists ----------
       Hover (or focus, or tap) on a trigger swaps the pinned detail panel.
       Below 900px the CSS turns the same markup into an accordion, so the
       click handler doubles as the accordion toggle. Keyboard: arrow keys
       move through the list, exactly as a tablist should. ---------- */
    var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    $('.js-mx').each(function () {
      var $mx = $(this);
      var $triggers = $mx.find('.mx__t');
      var $panels = $mx.find('.mx__p');
      var isNarrow = function () { return window.matchMedia('(max-width: 900px)').matches; };

      function activate(i, opts) {
        opts = opts || {};
        $triggers.removeClass('is-on').attr('aria-selected', 'false');
        $panels.removeClass('is-on');
        $triggers.filter('[data-mx="' + i + '"]').addClass('is-on').attr('aria-selected', 'true');
        $panels.filter('[data-mx="' + i + '"]').addClass('is-on');
        if (opts.focus) $triggers.filter('[data-mx="' + i + '"]').trigger('focus');
        if (opts.track) bpTrack('detail_view', { list: $mx.attr('aria-label'), index: i });
      }

      // Desktop: hover reveals. Touch/narrow: tap toggles (accordion).
      if (canHover) {
        $triggers.on('mouseenter focus', function () {
          if (!isNarrow()) activate($(this).data('mx'));
        });
      }

      $triggers.on('click', function () {
        var i = $(this).data('mx');
        if (isNarrow() && $(this).hasClass('is-on')) {
          // second tap closes it again
          $(this).removeClass('is-on').attr('aria-selected', 'false');
          $panels.filter('[data-mx="' + i + '"]').removeClass('is-on');
          return;
        }
        activate(i, { track: true });
      });

      $triggers.on('keydown', function (e) {
        var keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
        if (!(e.key in keys)) return;
        e.preventDefault();
        var i = $triggers.index(this) + keys[e.key];
        if (i < 0) i = $triggers.length - 1;
        if (i >= $triggers.length) i = 0;
        activate($triggers.eq(i).data('mx'), { focus: true });
      });

      // Remember the default the markup shipped with, so we can restore it.
      var defaultIndex = $triggers.filter('.is-on').data('mx');
      if (defaultIndex === undefined) defaultIndex = $triggers.first().data('mx');

      // Panels are out of flow, so the container needs a floor equal to the
      // tallest panel or the next section rides up over it.
      function setFloor() {
        if (window.matchMedia('(max-width: 900px)').matches) { $mx.css('min-height', ''); return; }
        var tallest = 0;
        $panels.each(function () {
          var h = this.getBoundingClientRect().height;
          if (h > tallest) tallest = h;
        });
        $mx.css('min-height', Math.ceil(tallest) + 'px');
      }

      function syncToWidth() {
        if (isNarrow()) {
          // Narrow: it's an accordion — nothing open until the user asks.
          $triggers.removeClass('is-on').attr('aria-selected', 'false');
          $panels.removeClass('is-on');
        } else if (!$triggers.filter('.is-on').length) {
          // Wide: something must always be showing in the detail column.
          activate(defaultIndex);
        }
      }
      syncToWidth();
      setFloor();
      $(window).on('resize', function () { syncToWidth(); setFloor(); });
      $(window).on('load', setFloor);
    });

    /* ---------- Accordions ---------- */
    $('details').on('toggle', function () {
      if (this.open) bpTrack('accordion_open', { text: $(this).find('summary').text().trim().slice(0, 60) });
    });

    /* ---------- Modal ---------- */
    var FLAVOURS = {
      plan: {
        title: 'Start your settlement plan',
        sub: 'Tell us where you are and we’ll map every deadline you’re facing.',
        submit: 'Start my plan'
      },
      question: {
        title: 'Ask us anything',
        sub: 'Free, no obligation. You don’t need documents or a plan — just tell us where you are.',
        submit: 'Send my question'
      }
    };

    var $modal = $('#modal'), $card = $modal.find('.modal__card'), lastFocus = null, flavour = 'plan';

    function openModal(opts) {
      lastFocus = document.activeElement;
      flavour = opts.flavour === 'question' ? 'question' : 'plan';
      var f = FLAVOURS[flavour];
      $('#modalTitle').text(f.title);
      $('#modalSub').text(f.sub);
      $('#modalSubmit').text(f.submit);
      if (opts.interest) $('#fNeed').val(opts.interest);
      $('#formErr').hide();
      $modal.addClass('is-open').attr('aria-hidden', 'false');
      $('body').addClass('is-locked');
      $mbar.removeClass('is-up');
      setTimeout(function () { $('#fName').trigger('focus'); }, 60);
      bpTrack('cta_click', { location: opts.loc, flavour: flavour });
      bpTrack('form_open', { location: opts.loc, flavour: flavour });
    }

    function closeModal() {
      $modal.removeClass('is-open').attr('aria-hidden', 'true');
      $('body').removeClass('is-locked');
      setTimeout(function () {
        $('#formWrap').show();
        $('#doneWrap').hide();
        $('#leadForm')[0].reset();
        $('.fld, .consent').removeClass('has-err');
        $('#formErr').hide();
      }, 300);
      if (lastFocus) $(lastFocus).trigger('focus');
    }

    $(document).on('click', '.js-open', function () {
      var $b = $(this);
      openModal({
        flavour: $b.data('flavour'),
        interest: $b.data('interest'),
        loc: $b.data('loc')
      });
    });

    $('#modalX').on('click', closeModal);
    $modal.on('click', function (e) { if (e.target === this) closeModal(); });

    $(document).on('keydown', function (e) {
      if (!$modal.hasClass('is-open')) return;
      if (e.key === 'Escape') { closeModal(); return; }
      if (e.key !== 'Tab') return;
      var $f = $card.find('button, input, select, a[href]').filter(':visible');
      if (!$f.length) return;
      var first = $f[0], last = $f[$f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    /* ---------- Validation ---------- */
    function check($el) {
      var ok = $el[0].checkValidity();
      var $holder = $el.is(':checkbox') ? $('#consentBox') : $el.closest('.fld');
      $holder.toggleClass('has-err', !ok);
      $el.attr('aria-invalid', ok ? 'false' : 'true');
      return ok;
    }
    var FIELDS = '#leadForm input, #leadForm select';
    $(document).on('blur change', FIELDS, function () { check($(this)); });

    $('#leadForm').on('submit', function (e) {
      e.preventDefault();
      var valid = true, $firstBad = null;
      $(FIELDS).each(function () {
        if (!check($(this)) && valid) { valid = false; $firstBad = $(this); }
      });
      if (!valid) { $firstBad.trigger('focus'); return; }

      var payload = {
        name:    $('#fName').val(),
        phone:   $('#fPhone').val(),
        email:   $('#fEmail').val(),
        where:   $('#fWhere').val(),
        need:    $('#fNeed').val(),
        channel: $('#fChannel').val(),
        flavour: flavour,
        consent: $('#fConsent').is(':checked')
      };

      // Never send name / phone / email to analytics — GDPR.
      bpTrack('form_submit', { where: payload.where, need: payload.need, channel: payload.channel, flavour: flavour });

      function showDone() {
        $('#formWrap').hide();
        $('#doneWrap').show();
        $('#modalX').trigger('focus');
      }

      if (!FORM_ENDPOINT) {
        if (window.console) console.log('[SeAAS] No FORM_ENDPOINT set. Payload:', payload);
        showDone();
        return;
      }

      var $btn = $('#modalSubmit').prop('disabled', true).text('Sending…');
      $.ajax({ url: FORM_ENDPOINT, method: 'POST', contentType: 'application/json', data: JSON.stringify(payload) })
        .done(showDone)
        .fail(function (xhr) {
          $('#formErr').show();
          bpTrack('form_error', { status: xhr.status });
        })
        .always(function () {
          $btn.prop('disabled', false).text(FLAVOURS[flavour].submit);
        });
    });

  });
})(jQuery);
