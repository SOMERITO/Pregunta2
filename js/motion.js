/* ==========================================================================
   SimulaPro — Motor de Motion Graphics, Botones Reactivos y Confeti
   Controla el lienzo animado de fondo, efectos spotlight/ripple y animaciones
   ========================================================================== */
(function (global) {
  'use strict';

  const SimulaPro = (global.SimulaPro = global.SimulaPro || {});

  const MOODS = {
    idle: { primary: [56, 189, 248], secondary: [99, 102, 241] },
    focus: { primary: [14, 165, 233], secondary: [79, 70, 229] },
    warning: { primary: [245, 158, 11], secondary: [234, 88, 12] },
    danger: { primary: [239, 68, 68], secondary: [225, 29, 72] },
    success: { primary: [16, 185, 129], secondary: [56, 189, 248] }
  };

  let currentMood = 'idle';
  let bgCanvas, bgCtx, confettiCanvas, confettiCtx;
  let particles = [];
  let orbs = [];
  let confettiPieces = [];
  let pointer = { x: -9999, y: -9999 };
  let reducedMotion = false;

  function initBackground() {
    bgCanvas = document.getElementById('motion-bg');
    confettiCanvas = document.getElementById('confetti-canvas');
    if (!bgCanvas || !confettiCanvas) return;

    bgCtx = bgCanvas.getContext('2d');
    confettiCtx = confettiCanvas.getContext('2d');

    reducedMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;

    resizeCanvases();
    createScene();

    global.addEventListener('resize', function () {
      resizeCanvases();
      createScene();
    });

    global.addEventListener('pointermove', function (e) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    }, { passive: true });

    if (!reducedMotion) {
      requestAnimationFrame(renderBgLoop);
    } else {
      renderBgFrame();
    }
  }

  function resizeCanvases() {
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const w = global.innerWidth;
    const h = global.innerHeight;

    bgCanvas.width = Math.floor(w * dpr);
    bgCanvas.height = Math.floor(h * dpr);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    confettiCanvas.width = Math.floor(w * dpr);
    confettiCanvas.height = Math.floor(h * dpr);
    confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createScene() {
    const w = global.innerWidth;
    const h = global.innerHeight;
    const count = Math.min(48, Math.max(18, Math.floor((w * h) / 34000)));

    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: 1.2 + Math.random() * 1.8
      });
    }

    orbs = [
      { x: w * 0.18, y: h * 0.22, r: Math.max(220, w * 0.25), vx: 0.22, vy: 0.16, type: 'primary' },
      { x: w * 0.82, y: h * 0.72, r: Math.max(240, w * 0.28), vx: -0.18, vy: -0.14, type: 'secondary' },
      { x: w * 0.52, y: h * 0.45, r: Math.max(180, w * 0.2), vx: 0.12, vy: -0.15, type: 'primary' }
    ];
  }

  function renderBgFrame() {
    if (!bgCtx) return;
    const w = global.innerWidth;
    const h = global.innerHeight;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const palette = MOODS[currentMood] || MOODS.idle;

    bgCtx.clearRect(0, 0, w, h);

    // Orbes ambientales difuminados
    for (let i = 0; i < orbs.length; i++) {
      const orb = orbs[i];
      if (!reducedMotion) {
        orb.x += orb.vx;
        orb.y += orb.vy;
        if (orb.x < -orb.r * 0.4 || orb.x > w + orb.r * 0.4) orb.vx *= -1;
        if (orb.y < -orb.r * 0.4 || orb.y > h + orb.r * 0.4) orb.vy *= -1;
      }

      const rgb = orb.type === 'primary' ? palette.primary : palette.secondary;
      const alpha = isLight ? 0.12 : 0.14;
      const grad = bgCtx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
      grad.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + alpha + ')');
      grad.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
      bgCtx.fillStyle = grad;
      bgCtx.beginPath();
      bgCtx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      bgCtx.fill();
    }

    // Red de partículas geométricas
    const lineColor = palette.primary;
    const nodeAlpha = isLight ? 0.35 : 0.45;
    const maxDist = 135;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!reducedMotion) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        const dxP = pointer.x - p.x;
        const dyP = pointer.y - p.y;
        const distP = Math.hypot(dxP, dyP);
        if (distP > 1 && distP < 140) {
          p.x -= (dxP / distP) * 0.35;
          p.y -= (dyP / distP) * 0.35;
        }
      }

      bgCtx.fillStyle = 'rgba(' + lineColor[0] + ',' + lineColor[1] + ',' + lineColor[2] + ',' + nodeAlpha + ')';
      bgCtx.beginPath();
      bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      bgCtx.fill();

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (dist < maxDist) {
          const lineAlpha = (1 - dist / maxDist) * (isLight ? 0.14 : 0.16);
          bgCtx.strokeStyle = 'rgba(' + lineColor[0] + ',' + lineColor[1] + ',' + lineColor[2] + ',' + lineAlpha + ')';
          bgCtx.lineWidth = 1;
          bgCtx.beginPath();
          bgCtx.moveTo(p.x, p.y);
          bgCtx.lineTo(q.x, q.y);
          bgCtx.stroke();
        }
      }
    }
  }

  function renderBgLoop() {
    renderBgFrame();
    requestAnimationFrame(renderBgLoop);
  }

  // Confeti físico al aprobar
  let confettiRunning = false;
  function launchConfetti() {
    if (!confettiCtx || reducedMotion) return;
    const w = global.innerWidth;
    const colors = ['#38bdf8', '#6366f1', '#10b981', '#f59e0b', '#ec4899'];

    for (let i = 0; i < 110; i++) {
      confettiPieces.push({
        x: w * 0.5 + (Math.random() - 0.5) * 260,
        y: global.innerHeight * 0.32,
        vx: (Math.random() - 0.5) * 12,
        vy: -5 - Math.random() * 9,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        color: colors[i % colors.length],
        alpha: 1
      });
    }

    if (!confettiRunning) {
      confettiRunning = true;
      requestAnimationFrame(renderConfettiLoop);
    }
  }

  function renderConfettiLoop() {
    const w = global.innerWidth;
    const h = global.innerHeight;
    confettiCtx.clearRect(0, 0, w, h);

    for (let i = confettiPieces.length - 1; i >= 0; i--) {
      const c = confettiPieces[i];
      c.vy += 0.26; // gravedad
      c.vx *= 0.99;
      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.vRot;
      if (c.y > h * 0.75) {
        c.alpha -= 0.025;
      }

      if (c.alpha <= 0 || c.y > h + 40) {
        confettiPieces.splice(i, 1);
        continue;
      }

      confettiCtx.save();
      confettiCtx.globalAlpha = Math.max(0, c.alpha);
      confettiCtx.translate(c.x, c.y);
      confettiCtx.rotate(c.rot);
      confettiCtx.fillStyle = c.color;
      confettiCtx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.65);
      confettiCtx.restore();
    }

    if (confettiPieces.length > 0) {
      requestAnimationFrame(renderConfettiLoop);
    } else {
      confettiRunning = false;
      confettiCtx.clearRect(0, 0, w, h);
    }
  }

  // Efectos Spotlight y Ripple delegados para botones interactivos
  function initInteractiveButtons() {
    document.addEventListener('pointermove', function (e) {
      const btn = e.target.closest('.interactive-btn, .option-btn');
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      btn.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
      btn.style.setProperty('--my', (e.clientY - rect.top) + 'px');
    }, { passive: true });

    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.interactive-btn, .option-btn');
      if (!btn || btn.disabled) return;

      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 0.85;
      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      ripple.style.width = size + 'px';
      ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';

      btn.appendChild(ripple);
      ripple.addEventListener('animationend', function () {
        ripple.remove();
      });
    });
  }

  // Animación numérica fluida para estadísticas y resultados
  function animateNumber(el, from, to, duration, suffix, decimals) {
    if (!el) return;
    const dec = decimals || 0;
    const suf = suffix || '';
    if (reducedMotion || duration <= 0) {
      el.textContent = to.toFixed(dec) + suf;
      return;
    }

    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = from + (to - from) * eased;
      el.textContent = val.toFixed(dec) + suf;
      if (t < 1) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  }

  SimulaPro.Motion = {
    init: function () {
      initBackground();
      initInteractiveButtons();
    },
    setMood: function (mood) {
      if (MOODS[mood]) {
        currentMood = mood;
        if (reducedMotion) renderBgFrame();
      }
    },
    launchConfetti: launchConfetti,
    animateNumber: animateNumber
  };
})(window);
