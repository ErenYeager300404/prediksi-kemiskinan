/**
 * PovCast Kupang — script.js
 * Prediksi Jumlah Penduduk Miskin di Kota Kupang
 *
 * Modules:
 *  1. Theme & Init
 *  2. Form Validation
 *  3. Loading Overlay
 *  4. Toast Notifications
 *  5. Confidence Ring Animation (result page)
 *  6. Metric Bar Animations (result page)
 *  7. Interactive SVG Chart (result page)
 *  8. Scroll-triggered entrance animations
 *  9. Algo card interaction (index page)
 * 10. Input auto-format helpers
 * 11. Keyboard shortcuts
 */

'use strict';

/* ══════════════════════════════════════════════════════════════
   1. INIT
   ══════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  initFormValidation();
  initLoadingOverlay();
  initScrollAnimations();
  initAlgoCards();
  initInputHelpers();
  initKeyboardShortcuts();

  // Result-page specific
  if (document.getElementById('ringFill')) {
    initConfidenceRing();
    initMetricBars();
    initTrendChart();
  }

  // Init toast system
  window.PovToast = initToastSystem();

  console.log('%cPovCast Kupang 🏙️', 'color:#38BDF8;font-family:Sora,sans-serif;font-size:16px;font-weight:700');
  console.log('%cSistem Prediksi Penduduk Miskin berbasis ML', 'color:#64748B;font-size:12px');
});


/* ══════════════════════════════════════════════════════════════
   2. FORM VALIDATION
   ══════════════════════════════════════════════════════════════ */
function initFormValidation() {
  const form = document.querySelector('form[action="/predict"]');
  if (!form) return;

  /** Per-field rules */
  const rules = {
    tahun: {
      min: 2017,
      max: 2035,
      label: 'Tahun',
      hint: 'Masukkan tahun antara 2017–2035'
    },
    jumlah_penduduk: {
      min: 100000,
      max: 5000000,
      label: 'Jumlah Penduduk',
      hint: 'Masukkan nilai antara 100.000–5.000.000 jiwa'
    },
    garis_kemiskinan: {
      min: 100000,
      max: 10000000,
      label: 'Garis Kemiskinan',
      hint: 'Masukkan nilai antara Rp 100.000–Rp 10.000.000'
    },
    tpt: {
      min: 0,
      max: 100,
      label: 'TPT',
      hint: 'Masukkan persentase antara 0–100'
    },
    lama_sekolah: {
      min: 0,
      max: 20,
      label: 'Rata-rata Lama Sekolah',
      hint: 'Masukkan nilai antara 0–20 tahun'
    }
  };

  /** Attach live validation on each field */
  Object.entries(rules).forEach(([name, rule]) => {
    const input = form.querySelector(`[name="${name}"]`);
    if (!input) return;

    // Ensure error element exists
    let errEl = input.parentElement.querySelector('.field-error');
    if (!errEl) {
      errEl = document.createElement('span');
      errEl.className = 'field-error';
      input.parentElement.appendChild(errEl);
    }

    input.addEventListener('blur', () => validateField(input, rule, errEl));
    input.addEventListener('input', () => {
      if (input.classList.contains('is-invalid')) {
        validateField(input, rule, errEl);
      }
    });
  });

  /** Form submit handler */
  form.addEventListener('submit', (e) => {
    let valid = true;
    Object.entries(rules).forEach(([name, rule]) => {
      const input = form.querySelector(`[name="${name}"]`);
      if (!input) return;
      let errEl = input.parentElement.querySelector('.field-error');
      if (!errEl) { errEl = document.createElement('span'); errEl.className = 'field-error'; input.parentElement.appendChild(errEl); }
      if (!validateField(input, rule, errEl)) valid = false;
    });

    if (!valid) {
      e.preventDefault();
      // Scroll to first error
      const firstInvalid = form.querySelector('.is-invalid');
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInvalid.focus();
      }
      if (window.PovToast) {
        window.PovToast.show('⚠️ Periksa kembali isian form Anda', 'error');
      }
    } else {
      showLoadingOverlay();
    }
  });
}

/**
 * Validate a single field.
 * Returns true if valid, false otherwise.
 */
function validateField(input, rule, errEl) {
  const val = parseFloat(input.value);
  const isEmpty = input.value.trim() === '';

  if (isEmpty) {
    setFieldState(input, errEl, false, `${rule.label} wajib diisi`);
    return false;
  }
  if (isNaN(val)) {
    setFieldState(input, errEl, false, `${rule.label} harus berupa angka`);
    return false;
  }
  if (rule.min !== undefined && val < rule.min) {
    setFieldState(input, errEl, false, rule.hint || `Nilai terlalu kecil (min: ${rule.min})`);
    return false;
  }
  if (rule.max !== undefined && val > rule.max) {
    setFieldState(input, errEl, false, rule.hint || `Nilai terlalu besar (maks: ${rule.max})`);
    return false;
  }

  setFieldState(input, errEl, true, '');
  return true;
}

function setFieldState(input, errEl, isValid, message) {
  input.classList.toggle('is-invalid', !isValid);
  input.classList.toggle('is-valid', isValid);
  errEl.textContent = message;
  errEl.classList.toggle('visible', !isValid);
}


/* ══════════════════════════════════════════════════════════════
   3. LOADING OVERLAY
   ══════════════════════════════════════════════════════════════ */
function initLoadingOverlay() {
  // Create overlay if not present
  if (document.getElementById('loadingOverlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'loadingOverlay';
  overlay.className = 'loading-overlay';
  overlay.innerHTML = `
    <div class="loading-spinner"></div>
    <div class="loading-text">Menjalankan Model ML...</div>
    <div class="loading-sub" id="loadingSub">Mempersiapkan fitur</div>
    <div class="loading-models" id="loadingModels">
      <span class="loading-model-pill" data-model="lr">Linear Reg</span>
      <span class="loading-model-pill" data-model="ridge">Ridge</span>
      <span class="loading-model-pill" data-model="dt">Decision Tree</span>
      <span class="loading-model-pill" data-model="rf">Random Forest</span>
      <span class="loading-model-pill" data-model="knn">KNN</span>
      <span class="loading-model-pill" data-model="svr">SVR</span>
    </div>
  `;
  document.body.appendChild(overlay);
}

function showLoadingOverlay() {
  const overlay = document.getElementById('loadingOverlay');
  if (!overlay) return;

  overlay.classList.add('active');

  const models  = overlay.querySelectorAll('.loading-model-pill');
  const subText = document.getElementById('loadingSub');

  const steps = [
    { sub: 'Mempersiapkan fitur input…',         model: 0 },
    { sub: 'Linear Regression berjalan…',        model: 0 },
    { sub: 'Ridge Regression berjalan…',         model: 1 },
    { sub: 'Decision Tree sedang memproses…',    model: 2 },
    { sub: 'Random Forest (200 pohon) berjalan…',model: 3 },
    { sub: 'KNN Regressor berjalan…',            model: 4 },
    { sub: 'SVR dengan kernel RBF berjalan…',    model: 5 },
    { sub: 'Memilih model terbaik (RMSE)…',      model: -1 },
    { sub: 'Menyiapkan hasil prediksi…',         model: -1 },
  ];

  let i = 0;
  const interval = setInterval(() => {
    if (i >= steps.length) { clearInterval(interval); return; }
    const step = steps[i];
    if (subText) subText.textContent = step.sub;
    models.forEach((m, idx) => m.classList.toggle('active', idx === step.model));
    i++;
  }, 420);
}


/* ══════════════════════════════════════════════════════════════
   4. TOAST NOTIFICATIONS
   ══════════════════════════════════════════════════════════════ */
function initToastSystem() {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  function show(message, type = 'info', duration = 4000) {
    const toast = document.createElement('div');
    const icons = { info: 'ℹ️', error: '⚠️', success: '✅' };
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `
      <span class="toast__icon">${icons[type] || 'ℹ️'}</span>
      <span class="toast__text">${message}</span>
    `;
    container.appendChild(toast);

    // Trigger enter animation
    requestAnimationFrame(() => {
      requestAnimationFrame(() => toast.classList.add('show'));
    });

    // Auto-remove
    setTimeout(() => {
      toast.classList.remove('show');
      toast.addEventListener('transitionend', () => toast.remove(), { once: true });
    }, duration);
  }

  return { show };
}


/* ══════════════════════════════════════════════════════════════
   5. CONFIDENCE RING ANIMATION (result page)
   ══════════════════════════════════════════════════════════════ */
function initConfidenceRing() {
  const fill = document.getElementById('ringFill');
  if (!fill) return;

  // confidence is written inline by Flask; read from data attribute or global
  const conf = parseFloat(
    document.getElementById('predRing')?.dataset.confidence ||
    window.__CONFIDENCE__ || 0
  );

  // circumference = 2π × 100 ≈ 628.3
  const CIRC   = 628.3;
  const offset = CIRC - (conf / 100) * CIRC;

  // Slight delay so transition is visible after page paint
  setTimeout(() => {
    fill.style.strokeDashoffset = offset;
  }, 150);

  // Count-up animation for the ring value text
  const ringValueEl = document.querySelector('.ring-value');
  if (ringValueEl) {
    const target = parseInt(ringValueEl.textContent.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(target)) {
      animateCount(ringValueEl, 0, target, 1400, v => v.toLocaleString('id-ID'));
    }
  }
}


/* ══════════════════════════════════════════════════════════════
   6. METRIC BAR ANIMATIONS (result page)
   ══════════════════════════════════════════════════════════════ */
function initMetricBars() {
  const bars = document.querySelectorAll('.metric-fill');
  if (!bars.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el    = entry.target;
        const width = el.style.width; // already set in HTML as %
        el.style.width = '0';
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            el.style.width = width;
          });
        });
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.3 });

  bars.forEach(b => observer.observe(b));
}


/* ══════════════════════════════════════════════════════════════
   7. INTERACTIVE SVG TREND CHART (result page)
   ══════════════════════════════════════════════════════════════ */
function initTrendChart() {
  const chartArea = document.querySelector('.chart-area');
  if (!chartArea) return;

  // Historical dataset
  const data = [
    { year: 2017, value: 4022 },
    { year: 2018, value: 4044 },
    { year: 2019, value: 3986 },
    { year: 2020, value: 3972 },
    { year: 2021, value: 4177 },
    { year: 2022, value: 4020 },
    { year: 2023, value: 4120 },
    { year: 2024, value: 4038 },
  ];

  const svg = chartArea.querySelector('.chart-svg');
  if (!svg) return;

  // Create tooltip element
  const tooltip = document.createElement('div');
  tooltip.className = 'chart-tooltip';
  tooltip.style.position = 'absolute';
  chartArea.style.position = 'relative';
  chartArea.appendChild(tooltip);

  // Hit-area circles for hover interaction
  const viewW = 600, viewH = 160;
  const MIN_VAL = 3900, MAX_VAL = 4200;
  const n = data.length;

  function toX(i)   { return (i / (n - 1)) * viewW; }
  function toY(val) { return ((MAX_VAL - val) / (MAX_VAL - MIN_VAL)) * viewH; }

  // Add invisible hit-area circles (larger than visible dots)
  data.forEach((d, i) => {
    const cx = toX(i);
    const cy = toY(d.value);

    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', cx);
    circle.setAttribute('cy', cy);
    circle.setAttribute('r', 16);
    circle.setAttribute('fill', 'transparent');
    circle.setAttribute('class', 'chart-hit');
    circle.style.cursor = 'pointer';
    svg.appendChild(circle);

    circle.addEventListener('mouseenter', (e) => {
      tooltip.innerHTML = `
        <strong>${d.year}</strong><br>
        ${d.value.toLocaleString('id-ID')} jiwa miskin
      `;
      tooltip.classList.add('visible');
      positionTooltip(e, cx, cy, viewW, viewH);
    });

    circle.addEventListener('mousemove', (e) => {
      positionTooltip(e, cx, cy, viewW, viewH);
    });

    circle.addEventListener('mouseleave', () => {
      tooltip.classList.remove('visible');
    });
  });

  function positionTooltip(e, cx, cy, vw, vh) {
    const rect = chartArea.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();

    const scaleX = svgRect.width  / vw;
    const scaleY = svgRect.height / vh;

    let left = (cx * scaleX) - (tooltip.offsetWidth / 2);
    let top  = (cy * scaleY) - tooltip.offsetHeight - 14;

    // Clamp within chartArea
    left = Math.max(0, Math.min(left, svgRect.width - tooltip.offsetWidth));
    if (top < 0) top = (cy * scaleY) + 14;

    tooltip.style.left = `${left}px`;
    tooltip.style.top  = `${top}px`;
  }

  // Animated polyline draw-on
  const polyline = svg.querySelector('polyline');
  if (polyline) {
    const totalLength = (() => {
      // Approximate path length from points
      const pts = polyline.getAttribute('points').trim().split(/\s+/).map(p => {
        const [x, y] = p.split(',').map(Number);
        return { x, y };
      });
      let len = 0;
      for (let i = 1; i < pts.length; i++) {
        const dx = pts[i].x - pts[i-1].x;
        const dy = pts[i].y - pts[i-1].y;
        len += Math.sqrt(dx*dx + dy*dy);
      }
      return len;
    })();

    polyline.style.strokeDasharray  = totalLength;
    polyline.style.strokeDashoffset = totalLength;
    polyline.style.transition = `stroke-dashoffset 1.4s cubic-bezier(.4,0,.2,1)`;

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setTimeout(() => { polyline.style.strokeDashoffset = 0; }, 100);
          observer.disconnect();
        }
      });
    }, { threshold: 0.3 });

    observer.observe(chartArea);
  }
}


/* ══════════════════════════════════════════════════════════════
   8. SCROLL-TRIGGERED ENTRANCE ANIMATIONS
   ══════════════════════════════════════════════════════════════ */
function initScrollAnimations() {
  const targets = document.querySelectorAll(
    '.form-card, .algo-card, .card, .stats-bar, .algo-grid'
  );

  if (!targets.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        // Staggered delay based on DOM order
        const siblings = [...el.parentElement.children];
        const idx = siblings.indexOf(el);
        const delay = Math.min(idx * 60, 400);
        el.style.animationDelay = `${delay}ms`;
        el.classList.add('anim-fade-up');
        observer.unobserve(el);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -40px 0px'
  });

  targets.forEach(el => observer.observe(el));
}


/* ══════════════════════════════════════════════════════════════
   9. ALGO CARD INTERACTION (index page)
   ══════════════════════════════════════════════════════════════ */
function initAlgoCards() {
  const cards = document.querySelectorAll('.algo-card');
  if (!cards.length) return;

  cards.forEach(card => {
    card.addEventListener('click', () => {
      // Toggle info expand (accessible toggle)
      const desc = card.querySelector('.algo-desc, .algo-card__desc');
      if (desc) {
        desc.style.maxHeight = desc.style.maxHeight ? '' : `${desc.scrollHeight}px`;
      }
    });

    // Keyboard accessibility
    card.setAttribute('tabindex', '0');
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.click();
      }
    });
  });
}


/* ══════════════════════════════════════════════════════════════
   10. INPUT AUTO-FORMAT HELPERS
   ══════════════════════════════════════════════════════════════ */
function initInputHelpers() {
  // Auto-fill year shortcut: if user types 2-digit year like 25 → 2025
  const tahunInput = document.querySelector('[name="tahun"]');
  if (tahunInput) {
    tahunInput.addEventListener('blur', () => {
      const v = parseInt(tahunInput.value, 10);
      if (!isNaN(v) && v >= 17 && v <= 99) {
        tahunInput.value = 2000 + v;
      }
    });
  }

  // Add thousands separator hint dynamically next to large number fields
  const bigFields = ['jumlah_penduduk', 'garis_kemiskinan'];
  bigFields.forEach(name => {
    const input = document.querySelector(`[name="${name}"]`);
    if (!input) return;

    // Find or create a live-hint
    let liveHint = input.parentElement.querySelector('.live-hint');
    if (!liveHint) {
      liveHint = document.createElement('span');
      liveHint.className = 'live-hint field-hint';
      liveHint.style.color = 'var(--clr-accent)';
      liveHint.style.fontSize = '11px';
      input.parentElement.appendChild(liveHint);
    }

    input.addEventListener('input', () => {
      const n = parseFloat(input.value);
      if (!isNaN(n) && n > 0) {
        liveHint.textContent = `= ${n.toLocaleString('id-ID')}`;
      } else {
        liveHint.textContent = '';
      }
    });
  });

  // TPT: show % sign dynamically
  const tptInput = document.querySelector('[name="tpt"]');
  if (tptInput) {
    let tptHint = tptInput.parentElement.querySelector('.live-hint');
    if (!tptHint) {
      tptHint = document.createElement('span');
      tptHint.className = 'live-hint field-hint';
      tptHint.style.color = 'var(--clr-accent)';
      tptInput.parentElement.appendChild(tptHint);
    }
    tptInput.addEventListener('input', () => {
      const v = parseFloat(tptInput.value);
      if (!isNaN(v)) {
        const category = v < 5 ? '🟢 Rendah' : v < 10 ? '🟡 Sedang' : '🔴 Tinggi';
        tptHint.textContent = category;
      } else {
        tptHint.textContent = '';
      }
    });
  }
}


/* ══════════════════════════════════════════════════════════════
   11. KEYBOARD SHORTCUTS
   ══════════════════════════════════════════════════════════════ */
function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + Enter → submit form
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      const form = document.querySelector('form[action="/predict"]');
      if (form) {
        e.preventDefault();
        form.requestSubmit();
      }
    }

    // Escape → hide loading overlay
    if (e.key === 'Escape') {
      const overlay = document.getElementById('loadingOverlay');
      if (overlay?.classList.contains('active')) {
        overlay.classList.remove('active');
      }
    }
  });
}


/* ══════════════════════════════════════════════════════════════
   UTILITY: Count-up number animation
   ══════════════════════════════════════════════════════════════ */
function animateCount(el, from, to, duration, format) {
  const start = performance.now();
  format = format || (v => v);

  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // ease-out cubic
    const ease = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(from + (to - from) * ease);
    el.textContent = format(current);
    if (progress < 1) requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}


/* ══════════════════════════════════════════════════════════════
   UTILITY: Debounce
   ══════════════════════════════════════════════════════════════ */
function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}
