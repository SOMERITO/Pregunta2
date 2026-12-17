/* ==========================================================================
   SimulaPro — Módulo de Audio Sintetizado (Web Audio API)
   Genera retroalimentación sonora sutil sin depender de archivos externos.
   ========================================================================== */
(function (global) {
  'use strict';

  const SimulaPro = (global.SimulaPro = global.SimulaPro || {});
  const STORAGE_KEY = 'simulapro_sound_enabled';

  let audioCtx = null;
  let enabled = true;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      enabled = saved === 'true';
    }
  } catch (e) {
    // Ignorar restricciones de almacenamiento
  }

  function ensureContext() {
    if (!enabled) return null;
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type, volume, delay) {
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume || 0.05, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  SimulaPro.Sound = {
    isEnabled: function () {
      return enabled;
    },

    setEnabled: function (val) {
      enabled = Boolean(val);
      try {
        localStorage.setItem(STORAGE_KEY, String(enabled));
      } catch (e) {
        // Ignorar
      }
      if (enabled) {
        this.click();
      }
      return enabled;
    },

    toggle: function () {
      return this.setEnabled(!enabled);
    },

    click: function () {
      playTone(560, 0.06, 'sine', 0.035, 0);
    },

    select: function () {
      playTone(680, 0.075, 'triangle', 0.04, 0);
    },

    flag: function () {
      playTone(520, 0.07, 'sine', 0.04, 0);
      playTone(760, 0.09, 'sine', 0.04, 0.06);
    },

    tick: function () {
      playTone(920, 0.04, 'sine', 0.025, 0);
    },

    correct: function () {
      playTone(523.25, 0.12, 'triangle', 0.055, 0);
      playTone(659.25, 0.14, 'triangle', 0.055, 0.08);
      playTone(783.99, 0.2, 'sine', 0.055, 0.16);
    },

    wrong: function () {
      playTone(240, 0.14, 'sawtooth', 0.035, 0);
      playTone(185, 0.2, 'sawtooth', 0.035, 0.1);
    },

    finish: function (passed) {
      if (passed) {
        playTone(523.25, 0.14, 'triangle', 0.06, 0);
        playTone(659.25, 0.14, 'triangle', 0.06, 0.1);
        playTone(783.99, 0.16, 'triangle', 0.06, 0.2);
        playTone(1046.5, 0.35, 'sine', 0.07, 0.3);
      } else {
        playTone(440, 0.16, 'sine', 0.05, 0);
        playTone(392, 0.18, 'sine', 0.05, 0.14);
        playTone(349.23, 0.28, 'sine', 0.05, 0.28);
      }
    }
  };
})(window);
