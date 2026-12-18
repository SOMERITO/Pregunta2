/* ==========================================================================
   SimulaPro — Controlador Principal de la Aplicación
   Orquesta biblioteca de bancos, configurador adaptativo, motor de examen y analítica.
   ========================================================================== */
(function (global) {
  'use strict';

  const SimulaPro = (global.SimulaPro = global.SimulaPro || {});

  const STORAGE_BANKS = 'simulapro_banks_v1';
  const STORAGE_HISTORY = 'simulapro_history_v1';
  const STORAGE_THEME = 'simulapro_theme_v1';
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  const state = {
    banks: [],
    history: [],
    activeBankId: null,
    currentView: 'home',

    // Configuración del simulacro
    config: {
      mode: 'esbas', // 'esbas' | 'practice' | 'timed'
      selectedModules: new Set(),
      selectedTopics: new Set(),
      topicQuery: '',
      questionCount: 20,
      timeValue: 30, // minutos en esbas/practice, segundos por pregunta en timed
      passScore: 70,
      autoAdvance: true,
      shuffleQuestions: true,
      shuffleOptions: false
    },

    // Sesión de examen activa
    exam: null,
    timerId: null,
    autoAdvanceTimerId: null,

    // Último resultado evaluado
    lastResult: null,
    reviewFilter: 'all'
  };

  function clearAutoAdvanceTimer() {
    if (state.autoAdvanceTimerId) {
      clearTimeout(state.autoAdvanceTimerId);
      state.autoAdvanceTimerId = null;
    }
  }

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(message, type) {
    const container = $('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + (type || 'info');
    toast.innerHTML = '<span>' + escapeHtml(message) + '</span>';
    container.appendChild(toast);

    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(20px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(function () {
        toast.remove();
      }, 260);
    }, 3600);
  }

  function loadPersistedState() {
    try {
      const savedTheme = localStorage.getItem(STORAGE_THEME);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        applyTheme(savedTheme, false);
      }
      const rawBanks = localStorage.getItem(STORAGE_BANKS);
      if (rawBanks) {
        const parsed = JSON.parse(rawBanks);
        if (Array.isArray(parsed)) state.banks = parsed;
      }
      const rawHistory = localStorage.getItem(STORAGE_HISTORY);
      if (rawHistory) {
        const parsedH = JSON.parse(rawHistory);
        if (Array.isArray(parsedH)) state.history = parsedH;
      }
    } catch (e) {
      // Continuar con estado en memoria
    }
  }

  function persistBanks() {
    try {
      localStorage.setItem(STORAGE_BANKS, JSON.stringify(state.banks));
    } catch (e) {
      showToast('El banco es muy pesado para almacenamiento local; permanecerá disponible en esta sesión.', 'info');
    }
  }

  function persistHistory() {
    try {
      localStorage.setItem(STORAGE_HISTORY, JSON.stringify(state.history.slice(0, 20)));
    } catch (e) {
      // Ignorar cuota llena
    }
  }

  function applyTheme(theme, save) {
    document.documentElement.setAttribute('data-theme', theme);
    const sun = $('icon-theme-sun');
    const moon = $('icon-theme-moon');
    if (sun && moon) {
      sun.classList.toggle('hidden', theme === 'light');
      moon.classList.toggle('hidden', theme === 'dark');
    }
    if (save !== false) {
      try {
        localStorage.setItem(STORAGE_THEME, theme);
      } catch (e) {}
    }
  }

  function updateSoundIcons() {
    const on = SimulaPro.Sound.isEnabled();
    $('icon-sound-on').classList.toggle('hidden', !on);
    $('icon-sound-off').classList.toggle('hidden', on);
  }

  function switchView(viewName) {
    state.currentView = viewName;
    ['home', 'config', 'exam', 'results'].forEach(function (v) {
      const el = $('view-' + v);
      if (el) el.classList.toggle('active', v === viewName);
    });

    if (viewName === 'home') {
      SimulaPro.Motion.setMood('idle');
    } else if (viewName === 'config') {
      SimulaPro.Motion.setMood('focus');
    }
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function getActiveBank() {
    return state.banks.find(function (b) { return b.id === state.activeBankId; }) || null;
  }

  function updateHeaderBadge() {
    const bank = getActiveBank();
    const badge = $('active-bank-badge');
    const navConfig = $('btn-nav-config');
    if (bank) {
      badge.classList.remove('hidden');
      $('active-bank-name').textContent = bank.titulo;
      navConfig.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
      navConfig.classList.add('hidden');
    }
  }

  /* ========================================================================
     CARGA DE JSON (Archivo, Drag & Drop, Pegar, Demo)
     ======================================================================== */
  function registerBank(rawInput, fileName) {
    try {
      const bank = SimulaPro.Parser.parseDatabase(rawInput, fileName);
      state.banks.unshift(bank);
      persistBanks();
      openBankConfig(bank.id);
      SimulaPro.Sound.correct();
      showToast(
        'Cargado "' + bank.titulo + '" (' + bank.preguntas.length + ' preguntas, ' +
        Object.keys(bank.documentos).length + ' módulos). Esquema: ' + bank.esquemaDetectado,
        'success'
      );
    } catch (err) {
      SimulaPro.Sound.wrong();
      showToast(err.message || 'No se pudo procesar el JSON.', 'error');
    }
  }

  function handleFileObject(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      registerBank(ev.target.result, file.name);
    };
    reader.onerror = function () {
      showToast('Error al leer el archivo seleccionado.', 'error');
    };
    reader.readAsText(file, 'UTF-8');
  }

  /* ========================================================================
     VISTA 1: INICIO Y GESTOR DE BANCOS
     ======================================================================== */
  function renderHome() {
    const grid = $('banks-grid');
    const pill = $('banks-count-pill');
    pill.textContent = state.banks.length + (state.banks.length === 1 ? ' banco' : ' bancos');

    if (state.banks.length === 0) {
      grid.innerHTML =
        '<div class="empty-state">Aún no has cargado ningún banco JSON. Arrastra un archivo arriba o pulsa <strong>Probar Demo GPAB-CGBVP</strong>.</div>';
    } else {
      grid.innerHTML = state.banks.map(function (b) {
        const docKeys = Object.keys(b.documentos || {});
        const tags = docKeys.slice(0, 5).map(function (k) {
          const d = b.documentos[k];
          return '<span class="mini-tag">' + escapeHtml(k) + ' (' + d.count + ')</span>';
        }).join('');
        const extra = docKeys.length > 5 ? '<span class="mini-tag">+' + (docKeys.length - 5) + '</span>' : '';

        return (
          '<article class="glass-card bank-card">' +
            '<div class="bank-card-top">' +
              '<div>' +
                '<h3 class="bank-card-title">' + escapeHtml(b.titulo) + '</h3>' +
                '<div class="bank-card-meta">' + escapeHtml(b.version) + ' • ' + escapeHtml(b.esquemaDetectado) + '</div>' +
              '</div>' +
              '<span class="bank-total-pill">' + b.preguntas.length + ' preg.</span>' +
            '</div>' +
            '<div class="bank-modules-tags">' + tags + extra + '</div>' +
            '<div class="bank-card-actions">' +
              '<button type="button" class="btn btn-primary btn-sm interactive-btn" data-action="open-bank" data-id="' + escapeHtml(b.id) + '">Configurar Simulacro</button>' +
              '<button type="button" class="btn btn-secondary btn-sm interactive-btn" data-action="schema-bank" data-id="' + escapeHtml(b.id) + '" title="Ver estructura detectada">Esquema</button>' +
              '<button type="button" class="btn btn-ghost btn-sm interactive-btn" data-action="delete-bank" data-id="' + escapeHtml(b.id) + '" title="Eliminar banco">&times;</button>' +
            '</div>' +
          '</article>'
        );
      }).join('');
    }

    renderHistory();
  }

  function renderHistory() {
    const list = $('history-list');
    const clearBtn = $('btn-clear-history');
    clearBtn.classList.toggle('hidden', state.history.length === 0);

    if (state.history.length === 0) {
      list.innerHTML = '<div class="empty-state">Todavía no hay simulacros evaluados en el historial.</div>';
      return;
    }

    list.innerHTML = state.history.slice(0, 8).map(function (h) {
      const dateStr = new Date(h.fecha).toLocaleDateString('es-PE', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
      });
      return (
        '<div class="glass-card history-item">' +
          '<div>' +
            '<strong>' + escapeHtml(h.bancoTitulo) + '</strong>' +
            '<div class="bank-card-meta">' + escapeHtml(h.modoLabel) + ' • ' + h.correctas + '/' + h.total + ' • ' + escapeHtml(dateStr) + '</div>' +
          '</div>' +
          '<span class="history-score ' + (h.aprobado ? 'pass' : 'fail') + '">' + h.porcentaje + '%</span>' +
        '</div>'
      );
    }).join('');
  }

  function showBankSchemaModal(bankId) {
    const bank = state.banks.find(function (b) { return b.id === bankId; });
    if (!bank) return;
    const docsHtml = Object.keys(bank.documentos).map(function (k) {
      const d = bank.documentos[k];
      return (
        '<li><strong>' + escapeHtml(k) + '</strong>: ' + escapeHtml(d.titulo) +
        ' <span class="mono">(' + d.count + ' preg.' + (d.archivo ? ', ' + escapeHtml(d.archivo) : '') + ')</span></li>'
      );
    }).join('');

    $('modal-schema-body').innerHTML =
      '<p><strong>Título:</strong> ' + escapeHtml(bank.titulo) + '</p>' +
      '<p><strong>Esquema detectado:</strong> ' + escapeHtml(bank.esquemaDetectado) + '</p>' +
      '<p><strong>Criterio:</strong> ' + escapeHtml(bank.criterio) + '</p>' +
      '<p><strong>Total de preguntas válidas:</strong> ' + bank.preguntas.length + '</p>' +
      '<p><strong>Módulos / Documentos:</strong></p>' +
      '<ul style="margin:0;padding-left:1.2rem;display:flex;flex-direction:column;gap:0.35rem;font-size:0.86rem;">' + docsHtml + '</ul>';

    openModal('modal-schema');
  }

  /* ========================================================================
     VISTA 2: CONFIGURADOR ADAPTATIVO
     ======================================================================== */
  function openBankConfig(bankId) {
    const bank = state.banks.find(function (b) { return b.id === bankId; });
    if (!bank) return;

    state.activeBankId = bankId;
    state.config.selectedModules = new Set(Object.keys(bank.documentos));
    state.config.selectedTopics = new Set(bank.temas.map(function (t) { return t.nombre; }));
    state.config.topicQuery = '';
    $('topic-search').value = '';

    updateHeaderBadge();
    $('config-bank-title').textContent = bank.titulo;
    $('config-bank-meta').textContent = bank.version + ' • ' + bank.criterio;
    $('config-modules-count').textContent = Object.keys(bank.documentos).length;
    $('config-topics-count').textContent = bank.temas.length;

    renderModulesSelector(bank);
    renderTopicsSelector(bank);
    renderTimePresets();
    updateFilteredPool(true);
    switchView('config');
  }

  function renderModulesSelector(bank) {
    const container = $('modules-selector');
    const docIds = Object.keys(bank.documentos);
    container.innerHTML = docIds.map(function (id) {
      const d = bank.documentos[id];
      const selected = state.config.selectedModules.has(id);
      return (
        '<button type="button" class="module-card interactive-btn' + (selected ? ' selected' : '') + '" ' +
        'data-mod-id="' + escapeHtml(id) + '" style="--mod-color:' + d.color + '">' +
          '<div class="module-card-head">' +
            '<span class="module-code">' + escapeHtml(id) + '</span>' +
            '<span class="module-count">' + d.count + ' preg.</span>' +
          '</div>' +
          '<div class="module-title">' + escapeHtml(d.titulo) + '</div>' +
        '</button>'
      );
    }).join('');
  }

  function getTopicsForSelectedModules(bank) {
    const counts = {};
    bank.preguntas.forEach(function (q) {
      if (state.config.selectedModules.has(q.documento_id)) {
        counts[q.tema] = (counts[q.tema] || 0) + 1;
      }
    });
    return Object.keys(counts).map(function (name) {
      return { nombre: name, count: counts[name] };
    }).sort(function (a, b) {
      return b.count - a.count;
    });
  }

  function renderTopicsSelector(bank) {
    const container = $('topics-selector');
    const q = state.config.topicQuery.toLowerCase().trim();
    const topics = getTopicsForSelectedModules(bank).filter(function (t) {
      return !q || t.nombre.toLowerCase().includes(q);
    });

    if (topics.length === 0) {
      container.innerHTML = '<span class="block-hint">No hay temas disponibles para los módulos o búsqueda actual.</span>';
      return;
    }

    container.innerHTML = topics.map(function (t) {
      const selected = state.config.selectedTopics.has(t.nombre);
      return (
        '<button type="button" class="topic-chip interactive-btn' + (selected ? ' selected' : '') + '" data-topic="' + escapeHtml(t.nombre) + '">' +
          '<span>' + escapeHtml(t.nombre) + '</span>' +
          '<span class="topic-chip-count">' + t.count + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function getFilteredQuestions(bank) {
    return bank.preguntas.filter(function (q) {
      return state.config.selectedModules.has(q.documento_id) && state.config.selectedTopics.has(q.tema);
    });
  }

  function updateFilteredPool(resetSuggestion) {
    const bank = getActiveBank();
    if (!bank) return;
    const pool = getFilteredQuestions(bank);
    const total = pool.length;

    $('available-count').textContent = total;
    const slider = $('input-question-count');
    slider.min = total > 0 ? 1 : 0;
    slider.max = Math.max(1, total);

    if (resetSuggestion) {
      state.config.questionCount = Math.min(total, total >= 40 ? 40 : total);
    } else {
      state.config.questionCount = Math.min(Math.max(1, state.config.questionCount), Math.max(1, total));
    }

    if (total === 0) state.config.questionCount = 0;
    slider.value = state.config.questionCount;
    $('display-question-count').textContent = state.config.questionCount + ' / ' + total;
    $('btn-start-exam').disabled = total === 0;

    if (resetSuggestion && state.config.mode !== 'timed' && state.config.questionCount > 0) {
      const suggestedMin = Math.max(5, Math.round(state.config.questionCount * 0.9));
      state.config.timeValue = suggestedMin;
      $('input-time-value').value = suggestedMin;
      updateTimeDisplay();
    }
  }

  function renderTimePresets() {
    const isTimed = state.config.mode === 'timed';
    const container = $('time-presets');
    $('label-time-title').textContent = isTimed ? 'Segundos por pregunta' : 'Tiempo total (minutos)';
    $('time-unit-label').textContent = isTimed ? 'seg / pregunta' : 'minutos (0 = sin límite)';

    if (isTimed) {
      if (state.config.timeValue < 5 || state.config.timeValue > 180) {
        state.config.timeValue = 30;
      }
      $('input-time-value').value = state.config.timeValue;
      container.innerHTML = [15, 20, 30, 45, 60, 90].map(function (s) {
        return '<button type="button" class="chip-btn interactive-btn" data-time="' + s + '">' + s + 's</button>';
      }).join('');
    } else {
      container.innerHTML = [
        { v: 15, l: '15m' },
        { v: 30, l: '30m' },
        { v: 45, l: '45m' },
        { v: 60, l: '60m' },
        { v: 90, l: '90m' },
        { v: 0, l: 'Sin límite' }
      ].map(function (p) {
        return '<button type="button" class="chip-btn interactive-btn" data-time="' + p.v + '">' + p.l + '</button>';
      }).join('');
    }
    updateTimeDisplay();
  }

  function updateTimeDisplay() {
    const val = Math.max(0, parseInt($('input-time-value').value || '0', 10));
    state.config.timeValue = val;
    if (state.config.mode === 'timed') {
      const effective = Math.max(5, val);
      state.config.timeValue = effective;
      $('display-time-value').textContent = effective + ' seg';
    } else {
      $('display-time-value').textContent = val === 0 ? 'Sin límite' : val + ' min';
    }
  }

  /* ========================================================================
     UTILIDADES DE ALEATORIZACIÓN Y FORMATO DE TIEMPO
     ======================================================================== */
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function prepareQuestionInstance(q, shuffleOptions) {
    const clone = JSON.parse(JSON.stringify(q));
    if (shuffleOptions && clone.alternativas.length > 1) {
      const correctObj = clone.alternativas.find(function (a) { return a.key === clone.respuesta_correcta; });
      const shuffled = shuffleArray(clone.alternativas);
      clone.alternativas = shuffled.map(function (opt, idx) {
        const newKey = LETTERS[idx] || opt.key;
        if (correctObj && opt.text === correctObj.text && opt.key === correctObj.key) {
          clone.respuesta_correcta = newKey;
        }
        return { key: newKey, text: opt.text };
      });
    }
    return clone;
  }

  function formatDuration(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const pad = function (n) { return String(n).padStart(2, '0'); };
    if (hrs > 0) return hrs + ':' + pad(mins) + ':' + pad(secs);
    return pad(mins) + ':' + pad(secs);
  }

  /* ========================================================================
     VISTA 3: MOTOR DEL SIMULACRO ACTIVO
     ======================================================================== */
  function updateExamModeToggleUI() {
    const ex = state.exam;
    if (!ex) return;
    const isPractice = ex.mode === 'practice';
    const pill = $('exam-mode-pill');
    const streak = $('streak-badge');
    const toggleBtn = $('btn-toggle-exam-mode');
    const toggleLabel = $('toggle-exam-mode-label');

    if (isPractice) {
      pill.textContent = 'CORRECCIÓN INMEDIATA';
      streak.classList.remove('hidden');
      if (toggleBtn) toggleBtn.setAttribute('data-live-mode', 'practice');
      if (toggleLabel) toggleLabel.textContent = 'Corrección Inmediata';
    } else {
      pill.textContent = ex.mode === 'timed' ? 'CONTRARRELOJ REAL' : 'SIMULACRO REAL';
      streak.classList.add('hidden');
      if (toggleBtn) toggleBtn.setAttribute('data-live-mode', 'esbas');
      if (toggleLabel) toggleLabel.textContent = ex.mode === 'timed' ? 'Contrarreloj Real' : 'Simulacro Real';
    }
  }

  function startExam(customPool) {
    clearAutoAdvanceTimer();
    const bank = getActiveBank();
    if (!bank) return;

    let sourcePool = customPool || getFilteredQuestions(bank);
    if (sourcePool.length === 0) {
      showToast('Selecciona al menos un módulo y un tema con preguntas disponibles.', 'error');
      return;
    }

    if (state.config.shuffleQuestions) {
      sourcePool = shuffleArray(sourcePool);
    }

    const limit = customPool ? sourcePool.length : Math.min(state.config.questionCount, sourcePool.length);
    const questions = sourcePool.slice(0, limit).map(function (q) {
      return prepareQuestionInstance(q, state.config.shuffleOptions);
    });

    const mode = state.config.mode;
    const isTimedPerQ = mode === 'timed';
    const totalSeconds = isTimedPerQ
      ? Math.max(5, state.config.timeValue)
      : state.config.timeValue * 60;

    state.exam = {
      bankId: bank.id,
      bankTitle: bank.titulo,
      mode: mode,
      passScore: state.config.passScore,
      autoAdvance: state.config.autoAdvance,
      questions: questions,
      currentIndex: 0,
      answers: {},       // { idx: 'A' }
      flagged: new Set(),
      guessed: new Set(),
      struck: {},        // { idx: Set(['B']) }
      locked: new Set(), // en modo práctica
      streak: 0,
      bestStreak: 0,
      navFilter: 'all',
      paused: false,
      hasLimit: isTimedPerQ ? true : totalSeconds > 0,
      initialSeconds: totalSeconds,
      remainingSeconds: totalSeconds,
      elapsedSeconds: 0,
      lastDirection: 'next'
    };

    updateExamModeToggleUI();

    SimulaPro.Motion.setMood('focus');
    switchView('exam');
    renderCurrentQuestion(true);
    renderNavigator();
    startExamTimer();
  }

  function startExamTimer() {
    stopExamTimer();
    updateTimerUI();

    state.timerId = setInterval(function () {
      const ex = state.exam;
      if (!ex || ex.paused) return;

      ex.elapsedSeconds += 1;

      if (ex.hasLimit) {
        ex.remainingSeconds -= 1;
        if (ex.remainingSeconds <= 10 && ex.remainingSeconds > 0) {
          SimulaPro.Sound.tick();
        }
        if (ex.remainingSeconds <= 0) {
          if (ex.mode === 'timed') {
            handleTimedQuestionTimeout();
            return;
          } else {
            ex.remainingSeconds = 0;
            updateTimerUI();
            showToast('Se agotó el tiempo del simulacro. Evaluando respuestas...', 'info');
            finalizeExam();
            return;
          }
        }
      }

      updateTimerUI();
    }, 1000);
  }

  function stopExamTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function handleTimedQuestionTimeout() {
    const ex = state.exam;
    if (!ex) return;
    SimulaPro.Sound.wrong();

    if (ex.currentIndex < ex.questions.length - 1) {
      ex.currentIndex += 1;
      ex.remainingSeconds = ex.initialSeconds;
      ex.lastDirection = 'next';
      renderCurrentQuestion(true);
      renderNavigator();
      updateTimerUI();
    } else {
      finalizeExam();
    }
  }

  function updateTimerUI() {
    const ex = state.exam;
    if (!ex) return;
    const widget = $('timer-widget');
    const ring = $('timer-ring-progress');
    const display = $('timer-display');
    const subLabel = $('timer-sub-label');
    const circumference = 113.1;

    widget.classList.remove('warning', 'danger');

    if (!ex.hasLimit) {
      subLabel.textContent = 'Transcurrido';
      display.textContent = formatDuration(ex.elapsedSeconds);
      ring.style.strokeDashoffset = 0;
      return;
    }

    subLabel.textContent = ex.mode === 'timed' ? 'Pregunta' : 'Restante';
    display.textContent = formatDuration(ex.remainingSeconds);

    const ratio = ex.initialSeconds > 0 ? ex.remainingSeconds / ex.initialSeconds : 0;
    ring.style.strokeDashoffset = circumference * (1 - Math.max(0, Math.min(1, ratio)));

    if (ratio <= 0.1 || ex.remainingSeconds <= 15) {
      widget.classList.add('danger');
      SimulaPro.Motion.setMood('danger');
    } else if (ratio <= 0.25) {
      widget.classList.add('warning');
      SimulaPro.Motion.setMood('warning');
    } else {
      SimulaPro.Motion.setMood('focus');
    }
  }

  function renderCurrentQuestion(animateTransition) {
    const ex = state.exam;
    if (!ex) return;

    const idx = ex.currentIndex;
    const q = ex.questions[idx];
    const total = ex.questions.length;

    $('exam-counter').textContent = 'Pregunta ' + (idx + 1) + ' de ' + total;
    $('exam-progress-fill').style.width = (((idx + 1) / total) * 100) + '%';

    const card = $('question-card');
    card.classList.remove('anim-next', 'anim-prev');
    if (animateTransition) {
      void card.offsetWidth; // Reiniciar animación CSS solo al cambiar de pregunta
      card.classList.add(ex.lastDirection === 'prev' ? 'anim-prev' : 'anim-next');
    }

    $('q-badge-module').textContent = q.documento_id;
    $('q-badge-topic').textContent = q.tema;
    $('q-badge-id').textContent = q.id;
    $('question-text').textContent = q.pregunta;

    const optionsList = $('options-list');
    const enterCls = animateTransition ? ' option-enter' : '';
    optionsList.innerHTML = q.alternativas.map(function (opt, i) {
      return (
        '<button type="button" class="option-btn' + enterCls + '" data-opt-key="' + escapeHtml(opt.key) + '" style="--i:' + i + '">' +
          '<span class="option-key">' + escapeHtml(opt.key) + '</span>' +
          '<span class="option-text">' + escapeHtml(opt.text) + '</span>' +
        '</button>'
      );
    }).join('');

    syncCurrentQuestionUI();
  }

  function syncCurrentQuestionUI() {
    const ex = state.exam;
    if (!ex) return;

    const idx = ex.currentIndex;
    const q = ex.questions[idx];
    const total = ex.questions.length;

    $('streak-badge').textContent = 'Racha: ' + ex.streak;

    const pageEl = $('q-badge-page');
    if (q.pagina !== null && ex.mode === 'practice') {
      pageEl.textContent = 'Pág. ' + q.pagina;
      pageEl.classList.remove('hidden');
    } else {
      pageEl.classList.add('hidden');
    }

    const selectedKey = ex.answers[idx];
    const isLocked = ex.mode === 'practice' && ex.locked.has(idx);
    const struckSet = ex.struck[idx] || new Set();

    document.querySelectorAll('#options-list .option-btn').forEach(function (btn) {
      const optKey = btn.dataset.optKey;
      btn.classList.toggle('selected', selectedKey === optKey);
      btn.classList.toggle('struck', struckSet.has(optKey));
      btn.classList.toggle('correct', isLocked && optKey === q.respuesta_correcta);
      btn.classList.toggle('wrong', isLocked && optKey !== q.respuesta_correcta && selectedKey === optKey);
      btn.disabled = isLocked;
    });

    // Feedback en modo práctica
    const fb = $('instant-feedback');
    if (isLocked) {
      const isRight = selectedKey === q.respuesta_correcta;
      const corrOpt = q.alternativas.find(function (a) { return a.key === q.respuesta_correcta; });
      fb.classList.remove('hidden', 'is-correct', 'is-wrong');
      fb.classList.add(isRight ? 'is-correct' : 'is-wrong');
      $('feedback-title').textContent = isRight
        ? '¡Correcto! Respuesta acertada.'
        : 'Incorrecto — La respuesta correcta era ' + q.respuesta_correcta + ') ' + (corrOpt ? corrOpt.text : '');
      const refParts = [q.documento_titulo];
      if (q.archivo) refParts.push(q.archivo);
      if (q.pagina !== null) refParts.push('Pág. ' + q.pagina);
      $('feedback-ref').textContent = refParts.join(' • ');
      $('feedback-detail').textContent = q.explicacion || 'Tema: ' + q.tema + '.';
    } else {
      fb.classList.add('hidden');
    }

    // Estado de bandera, botón Adiviné y botones de navegación
    $('btn-flag-question').classList.toggle('flagged', ex.flagged.has(idx));
    const guessBtn = $('btn-guess-question');
    if (guessBtn) {
      const isGuessed = ex.guessed.has(idx);
      guessBtn.classList.toggle('guessed', isGuessed);
      guessBtn.querySelector('span').textContent = isGuessed ? 'Adivinada' : 'Adiviné';
    }

    $('btn-prev-q').disabled = idx === 0;
    $('btn-clear-q').disabled = isLocked || !selectedKey;
    const nextBtn = $('btn-next-q');
    nextBtn.querySelector('span').textContent = idx === total - 1 ? 'Finalizar' : 'Siguiente';
  }

  function selectOption(optKey) {
    const ex = state.exam;
    if (!ex || ex.paused) return;
    const idx = ex.currentIndex;
    if (ex.mode === 'practice' && ex.locked.has(idx)) return;

    clearAutoAdvanceTimer();

    const q = ex.questions[idx];
    ex.answers[idx] = optKey;
    const isRight = optKey === q.respuesta_correcta;

    if (ex.mode === 'practice') {
      ex.locked.add(idx);
      if (isRight) {
        ex.streak += 1;
        ex.bestStreak = Math.max(ex.bestStreak, ex.streak);
        SimulaPro.Sound.correct();
      } else {
        ex.streak = 0;
        SimulaPro.Sound.wrong();
      }
    } else {
      SimulaPro.Sound.select();
    }

    syncCurrentQuestionUI();
    renderNavigator();

    if (ex.autoAdvance) {
      const delay = ex.mode === 'practice' ? (isRight ? 1100 : 2000) : 260;
      state.autoAdvanceTimerId = setTimeout(function () {
        state.autoAdvanceTimerId = null;
        if (!state.exam || state.exam.paused || state.currentView !== 'exam') return;
        if (state.exam.currentIndex < state.exam.questions.length - 1) {
          goToQuestion(state.exam.currentIndex + 1);
        } else if (state.exam.mode !== 'practice') {
          requestFinishExam();
        } else {
          showToast('Última pregunta respondida. Pulsa Finalizar para ver tu reporte.', 'info');
        }
      }, delay);
    }
  }

  function toggleStrikeOption(optKey) {
    const ex = state.exam;
    if (!ex || ex.paused) return;
    const idx = ex.currentIndex;
    if (ex.mode === 'practice' && ex.locked.has(idx)) return;

    if (!ex.struck[idx]) ex.struck[idx] = new Set();
    if (ex.struck[idx].has(optKey)) {
      ex.struck[idx].delete(optKey);
    } else {
      ex.struck[idx].add(optKey);
    }
    SimulaPro.Sound.click();
    syncCurrentQuestionUI();
  }

  function goToQuestion(targetIndex) {
    clearAutoAdvanceTimer();
    const ex = state.exam;
    if (!ex) return;
    if (targetIndex < 0 || targetIndex >= ex.questions.length) return;

    ex.lastDirection = targetIndex >= ex.currentIndex ? 'next' : 'prev';
    ex.currentIndex = targetIndex;

    if (ex.mode === 'timed') {
      ex.remainingSeconds = ex.initialSeconds;
      updateTimerUI();
    }

    renderCurrentQuestion(true);
    renderNavigator();
  }

  function renderNavigator() {
    const ex = state.exam;
    if (!ex) return;

    let answered = 0;
    ex.questions.forEach(function (_, i) {
      if (ex.answers[i]) answered += 1;
    });
    const total = ex.questions.length;
    $('nav-count-answered').textContent = answered;
    $('nav-count-unanswered').textContent = total - answered;
    $('nav-count-flagged').textContent = ex.flagged.size;
    $('nav-count-guessed').textContent = ex.guessed.size;

    const grid = $('nav-grid');
    grid.innerHTML = ex.questions.map(function (_, i) {
      const isAns = Boolean(ex.answers[i]);
      const isFlag = ex.flagged.has(i);
      const isGuess = ex.guessed.has(i);
      const isCurr = i === ex.currentIndex;

      if (ex.navFilter === 'unanswered' && isAns) return '';
      if (ex.navFilter === 'flagged' && !isFlag) return '';
      if (ex.navFilter === 'guessed' && !isGuess) return '';

      const cls = ['nav-cell'];
      if (isAns) cls.push('answered');
      if (isFlag) cls.push('flagged');
      if (isGuess) cls.push('guessed');
      if (isCurr) cls.push('current');

      return '<button type="button" class="' + cls.join(' ') + '" data-nav-idx="' + i + '">' + (i + 1) + '</button>';
    }).join('');
  }

  function requestFinishExam() {
    clearAutoAdvanceTimer();
    const ex = state.exam;
    if (!ex) return;
    let unanswered = 0;
    ex.questions.forEach(function (_, i) {
      if (!ex.answers[i]) unanswered += 1;
    });

    $('confirm-finish-summary').textContent =
      'Has respondido ' + (ex.questions.length - unanswered) + ' de ' + ex.questions.length + ' preguntas. ' +
      (unanswered > 0 ? 'Tienes ' + unanswered + ' sin responder ' : 'Todas respondidas ') +
      'y ' + ex.flagged.size + ' marcadas con bandera.';

    openModal('modal-confirm-finish');
  }

  /* ========================================================================
     VISTA 4: EVALUACIÓN, ANALÍTICA Y REVISIÓN
     ======================================================================== */
  function finalizeExam() {
    clearAutoAdvanceTimer();
    closeModal('modal-confirm-finish');
    closeModal('modal-pause');
    stopExamTimer();

    const ex = state.exam;
    if (!ex) return;

    let correctas = 0;
    let incorrectas = 0;
    let omitidas = 0;
    let adivinadas = 0;
    let adivinadasCorrectas = 0;
    const modStats = {};
    const topicStats = {};

    const detalles = ex.questions.map(function (q, i) {
      const userAns = ex.answers[i] || null;
      const status = !userAns ? 'omitted' : (userAns === q.respuesta_correcta ? 'correct' : 'wrong');
      const isGuessed = ex.guessed.has(i);

      if (status === 'correct') correctas += 1;
      else if (status === 'wrong') incorrectas += 1;
      else omitidas += 1;

      if (isGuessed) {
        adivinadas += 1;
        if (status === 'correct') adivinadasCorrectas += 1;
      }

      if (!modStats[q.documento_id]) {
        modStats[q.documento_id] = { label: q.documento_id + ' — ' + q.documento_titulo, correct: 0, total: 0 };
      }
      modStats[q.documento_id].total += 1;
      if (status === 'correct') modStats[q.documento_id].correct += 1;

      if (!topicStats[q.tema]) {
        topicStats[q.tema] = { label: q.tema, correct: 0, total: 0 };
      }
      topicStats[q.tema].total += 1;
      if (status === 'correct') topicStats[q.tema].correct += 1;

      return {
        index: i + 1,
        question: q,
        userAnswer: userAns,
        status: status,
        flagged: ex.flagged.has(i),
        guessed: isGuessed
      };
    });

    const total = ex.questions.length;
    const porcentaje = Math.round((correctas / total) * 100);
    const nota20 = (correctas / total) * 20;
    const aprobado = porcentaje >= ex.passScore;
    const pace = Math.round(ex.elapsedSeconds / total);

    const modeLabels = { esbas: 'Simulacro ESBAS', practice: 'Práctica Guiada', timed: 'Contrarreloj' };

    const result = {
      bancoTitulo: ex.bankTitle,
      modo: ex.mode,
      modoLabel: modeLabels[ex.mode] || 'Simulacro',
      fecha: new Date().toISOString(),
      total: total,
      correctas: correctas,
      incorrectas: incorrectas,
      omitidas: omitidas,
      adivinadas: adivinadas,
      adivinadasCorrectas: adivinadasCorrectas,
      porcentaje: porcentaje,
      nota20: nota20,
      aprobado: aprobado,
      passScore: ex.passScore,
      tiempoSegundos: ex.elapsedSeconds,
      ritmoSeg: pace,
      modStats: Object.values(modStats),
      topicStats: Object.values(topicStats),
      detalles: detalles
    };

    state.lastResult = result;
    state.history.unshift({
      bancoTitulo: result.bancoTitulo,
      modoLabel: result.modoLabel,
      fecha: result.fecha,
      total: result.total,
      correctas: result.correctas,
      porcentaje: result.porcentaje,
      aprobado: result.aprobado
    });
    persistHistory();
    renderHome();

    renderResults(result);
    switchView('results');

    SimulaPro.Sound.finish(aprobado);
    if (aprobado) {
      SimulaPro.Motion.setMood('success');
      SimulaPro.Motion.launchConfetti();
    } else {
      SimulaPro.Motion.setMood('warning');
    }
  }

  function renderResults(res) {
    const ring = $('result-ring-progress');
    const circumference = 427.25;
    ring.style.stroke = res.aprobado ? 'var(--accent-emerald)' : (res.porcentaje >= 50 ? 'var(--accent-amber)' : 'var(--accent-red)');
    ring.style.strokeDashoffset = circumference;
    requestAnimationFrame(function () {
      ring.style.strokeDashoffset = circumference * (1 - res.porcentaje / 100);
    });

    SimulaPro.Motion.animateNumber($('result-percent'), 0, res.porcentaje, 900, '%', 0);
    $('result-grade-20').textContent = res.nota20.toFixed(1) + ' / 20';

    const badge = $('result-status-badge');
    badge.textContent = res.aprobado ? 'APROBADO' : 'POR REFORZAR';
    badge.className = 'status-badge ' + (res.aprobado ? 'pass' : 'fail');

    $('results-subtitle').textContent =
      res.bancoTitulo + ' • ' + res.modoLabel + ' • Mínimo aprobatorio: ' + res.passScore + '%';

    $('res-correct').textContent = res.correctas;
    $('res-wrong').textContent = res.incorrectas;
    $('res-omitted').textContent = res.omitidas;
    $('res-guessed').textContent = res.adivinadas > 0
      ? res.adivinadas + ' (' + res.adivinadasCorrectas + ' ok)'
      : '0';
    $('res-time').textContent = formatDuration(res.tiempoSegundos);
    $('res-pace').textContent = res.ritmoSeg + 's/preg';

    const wrongCount = res.incorrectas + res.omitidas;
    $('btn-retry-wrong').disabled = wrongCount === 0;
    $('btn-retry-guessed').classList.toggle('hidden', res.adivinadas === 0);

    renderBreakdown($('breakdown-modules'), res.modStats);
    renderBreakdown($('breakdown-topics'), res.topicStats);

    state.reviewFilter = 'all';
    document.querySelectorAll('#review-filter-tabs .tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.review === 'all');
    });
    renderReviewList();
  }

  function renderBreakdown(container, list) {
    const sorted = list.slice().sort(function (a, b) {
      return (a.correct / a.total) - (b.correct / b.total);
    });

    container.innerHTML = sorted.map(function (item) {
      const pct = Math.round((item.correct / item.total) * 100);
      const color = pct >= 70 ? 'var(--accent-emerald)' : (pct >= 50 ? 'var(--accent-amber)' : 'var(--accent-red)');
      return (
        '<div class="breakdown-row">' +
          '<div class="breakdown-row-head">' +
            '<span class="breakdown-name" title="' + escapeHtml(item.label) + '">' + escapeHtml(item.label) + '</span>' +
            '<span class="breakdown-val">' + item.correct + '/' + item.total + ' (' + pct + '%)</span>' +
          '</div>' +
          '<div class="breakdown-bar">' +
            '<div class="breakdown-fill" style="width:' + pct + '%;background:' + color + '"></div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderReviewList() {
    const res = state.lastResult;
    if (!res) return;
    const container = $('review-list');
    const filter = state.reviewFilter;

    const items = res.detalles.filter(function (d) {
      if (filter === 'all') return true;
      if (filter === 'flagged') return d.flagged;
      if (filter === 'guessed') return d.guessed;
      return d.status === filter;
    });

    if (items.length === 0) {
      container.innerHTML = '<div class="empty-state">No hay preguntas en esta categoría.</div>';
      return;
    }

    container.innerHTML = items.map(function (d) {
      const q = d.question;
      const userOpt = q.alternativas.find(function (a) { return a.key === d.userAnswer; });
      const corrOpt = q.alternativas.find(function (a) { return a.key === q.respuesta_correcta; });
      const statusLabel = d.status === 'correct' ? 'Correcta' : (d.status === 'wrong' ? 'Incorrecta' : 'Omitida');
      const refParts = [q.documento_id + ' — ' + q.documento_titulo, q.tema];
      if (q.archivo) refParts.push(q.archivo);
      if (q.pagina !== null) refParts.push('Pág. ' + q.pagina);

      return (
        '<article class="review-item status-' + d.status + '">' +
          '<div class="review-item-head">' +
            '<span><strong>#' + d.index + '</strong> • ' + escapeHtml(q.id) + (d.flagged ? ' • ⚑ Marcada' : '') + (d.guessed ? ' • 🎲 Adivinada' : '') + '</span>' +
            '<strong>' + statusLabel + '</strong>' +
          '</div>' +
          '<p class="review-question">' + escapeHtml(q.pregunta) + '</p>' +
          '<div class="review-answers">' +
            '<div class="review-ans-pill">' +
              '<strong>Tu respuesta:</strong> ' +
              (userOpt ? escapeHtml(userOpt.key + ') ' + userOpt.text) : '<em>Sin responder</em>') +
            '</div>' +
            '<div class="review-ans-pill">' +
              '<strong>Respuesta correcta:</strong> ' +
              (corrOpt ? escapeHtml(corrOpt.key + ') ' + corrOpt.text) : escapeHtml(q.respuesta_correcta)) +
            '</div>' +
          '</div>' +
          '<div class="review-ref">' + escapeHtml(refParts.join(' • ')) +
            (q.explicacion ? ' — ' + escapeHtml(q.explicacion) : '') +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  /* ========================================================================
     MODALES Y EVENTOS
     ======================================================================== */
  function openModal(id) {
    const el = $(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  }

  function hasAnyOpenModal() {
    return Array.from(document.querySelectorAll('.modal-overlay')).some(function (m) {
      return !m.classList.contains('hidden');
    });
  }

  function togglePause() {
    clearAutoAdvanceTimer();
    const ex = state.exam;
    if (!ex || state.currentView !== 'exam') return;
    ex.paused = !ex.paused;
    if (ex.paused) {
      openModal('modal-pause');
    } else {
      closeModal('modal-pause');
    }
    SimulaPro.Sound.click();
  }

  function exportResultsJson() {
    if (!state.lastResult) return;
    const blob = new Blob([JSON.stringify(state.lastResult, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reporte-simulapro-' + Date.now() + '.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Reporte JSON exportado.', 'success');
  }

  function bindEvents() {
    // Navegación principal
    $('btn-brand-home').addEventListener('click', function () {
      clearAutoAdvanceTimer();
      stopExamTimer();
      closeModal('modal-pause');
      renderHome();
      switchView('home');
    });
    $('btn-nav-home').addEventListener('click', function () {
      clearAutoAdvanceTimer();
      stopExamTimer();
      closeModal('modal-pause');
      renderHome();
      switchView('home');
    });
    $('btn-nav-config').addEventListener('click', function () {
      clearAutoAdvanceTimer();
      stopExamTimer();
      closeModal('modal-pause');
      if (getActiveBank()) switchView('config');
    });
    $('btn-config-back').addEventListener('click', function () {
      renderHome();
      switchView('home');
    });

    // Sonido, tema y atajos
    $('btn-toggle-sound').addEventListener('click', function () {
      SimulaPro.Sound.toggle();
      updateSoundIcons();
    });
    $('btn-toggle-theme').addEventListener('click', function () {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      applyTheme(current === 'dark' ? 'light' : 'dark', true);
      SimulaPro.Sound.click();
    });
    $('btn-show-shortcuts').addEventListener('click', function () {
      openModal('modal-shortcuts');
    });

    // Drop zone y carga de archivos
    const dropZone = $('drop-zone');
    const fileInput = $('file-input');

    dropZone.addEventListener('click', function () { fileInput.click(); });
    dropZone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) {
        handleFileObject(e.target.files[0]);
        e.target.value = '';
      }
    });

    // Arrastrar archivos JSON en cualquier parte de la ventana.
    // La capa visual no bloquea los eventos: el documento recibe el drop.
    let globalFileDragActive = false;

    function isFileTransfer(e) {
      const transfer = e.dataTransfer;
      if (!transfer) return false;
      const types = Array.from(transfer.types || []);
      return types.indexOf('Files') !== -1 || (transfer.files && transfer.files.length > 0);
    }

    function setGlobalFileDrag(active) {
      globalFileDragActive = active;
      document.body.classList.toggle('file-drag-active', active);
    }

    document.addEventListener('dragenter', function (e) {
      if (!isFileTransfer(e)) return;
      e.preventDefault();
      setGlobalFileDrag(true);
    });

    document.addEventListener('dragover', function (e) {
      if (!isFileTransfer(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      setGlobalFileDrag(true);
    });

    document.addEventListener('dragleave', function (e) {
      // Solo ocultar la indicación cuando el archivo sale de toda la ventana.
      if (
        globalFileDragActive &&
        !e.relatedTarget &&
        (e.target === document.documentElement || e.target === document.body || e.target === document)
      ) {
        setGlobalFileDrag(false);
      }
    });

    document.addEventListener('drop', function (e) {
      if (!isFileTransfer(e)) return;
      e.preventDefault();
      setGlobalFileDrag(false);

      const files = Array.from(e.dataTransfer.files || []);
      const jsonFile = files.find(function (file) {
        return /\\.json$/i.test(file.name) || file.type === 'application/json';
      });

      if (!jsonFile) {
        showToast('Formato no compatible. Suelta un archivo .json.', 'error');
        return;
      }

      handleFileObject(jsonFile);
      if (files.length > 1) {
        showToast('Se cargará el primer archivo JSON. Arrastra los demás por separado.', 'info');
      }
    });

    window.addEventListener('dragend', function () {
      setGlobalFileDrag(false);
    });

    // Demo y Pegar JSON
    $('btn-load-demo').addEventListener('click', function () {
      registerBank(SimulaPro.SampleData, 'Demo_GPAB_CGBVP.json');
    });
    $('btn-open-paste').addEventListener('click', function () {
      openModal('modal-paste');
      $('paste-json-input').focus();
    });
    $('btn-parse-pasted').addEventListener('click', function () {
      const txt = $('paste-json-input').value.trim();
      const name = $('paste-bank-name').value.trim() || 'Banco pegado';
      if (!txt) {
        showToast('Pega el contenido JSON antes de analizar.', 'error');
        return;
      }
      closeModal('modal-paste');
      registerBank(txt, name);
      $('paste-json-input').value = '';
      $('paste-bank-name').value = '';
    });

    // Acciones en tarjetas de bancos e historial
    $('banks-grid').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === 'open-bank') {
        openBankConfig(id);
      } else if (action === 'schema-bank') {
        showBankSchemaModal(id);
      } else if (action === 'delete-bank') {
        state.banks = state.banks.filter(function (b) { return b.id !== id; });
        if (state.activeBankId === id) {
          state.activeBankId = state.banks[0] ? state.banks[0].id : null;
          updateHeaderBadge();
        }
        persistBanks();
        renderHome();
        showToast('Banco eliminado de la biblioteca.', 'info');
      }
    });

    $('btn-clear-history').addEventListener('click', function () {
      state.history = [];
      persistHistory();
      renderHistory();
    });

    // Configurador: Modos
    $('mode-selector').addEventListener('click', function (e) {
      const card = e.target.closest('.mode-card');
      if (!card) return;
      state.config.mode = card.dataset.mode;
      document.querySelectorAll('#mode-selector .mode-card').forEach(function (c) {
        c.classList.toggle('active', c === card);
      });
      SimulaPro.Sound.click();
      renderTimePresets();
    });

    // Configurador: Módulos
    $('modules-selector').addEventListener('click', function (e) {
      const card = e.target.closest('.module-card');
      if (!card) return;
      const bank = getActiveBank();
      const modId = card.dataset.modId;
      if (state.config.selectedModules.has(modId)) {
        state.config.selectedModules.delete(modId);
      } else {
        state.config.selectedModules.add(modId);
      }
      card.classList.toggle('selected', state.config.selectedModules.has(modId));
      SimulaPro.Sound.click();
      renderTopicsSelector(bank);
      updateFilteredPool(false);
    });

    $('btn-modules-all').addEventListener('click', function () {
      const bank = getActiveBank();
      if (!bank) return;
      state.config.selectedModules = new Set(Object.keys(bank.documentos));
      renderModulesSelector(bank);
      renderTopicsSelector(bank);
      updateFilteredPool(false);
    });

    $('btn-modules-none').addEventListener('click', function () {
      const bank = getActiveBank();
      if (!bank) return;
      state.config.selectedModules.clear();
      renderModulesSelector(bank);
      renderTopicsSelector(bank);
      updateFilteredPool(false);
    });

    // Configurador: Temas
    $('topic-search').addEventListener('input', function (e) {
      state.config.topicQuery = e.target.value;
      const bank = getActiveBank();
      if (bank) renderTopicsSelector(bank);
    });

    $('topics-selector').addEventListener('click', function (e) {
      const chip = e.target.closest('.topic-chip');
      if (!chip) return;
      const topic = chip.dataset.topic;
      if (state.config.selectedTopics.has(topic)) {
        state.config.selectedTopics.delete(topic);
      } else {
        state.config.selectedTopics.add(topic);
      }
      chip.classList.toggle('selected', state.config.selectedTopics.has(topic));
      SimulaPro.Sound.click();
      updateFilteredPool(false);
    });

    $('btn-topics-all').addEventListener('click', function () {
      const bank = getActiveBank();
      if (!bank) return;
      getTopicsForSelectedModules(bank).forEach(function (t) {
        state.config.selectedTopics.add(t.nombre);
      });
      renderTopicsSelector(bank);
      updateFilteredPool(false);
    });

    $('btn-topics-none').addEventListener('click', function () {
      const bank = getActiveBank();
      if (!bank) return;
      state.config.selectedTopics.clear();
      renderTopicsSelector(bank);
      updateFilteredPool(false);
    });

    // Configurador: Sliders y Presets
    $('input-question-count').addEventListener('input', function (e) {
      const bank = getActiveBank();
      const total = bank ? getFilteredQuestions(bank).length : 0;
      state.config.questionCount = parseInt(e.target.value, 10) || 1;
      $('display-question-count').textContent = state.config.questionCount + ' / ' + total;
    });

    $('question-presets').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-q]');
      if (!btn) return;
      const bank = getActiveBank();
      const total = bank ? getFilteredQuestions(bank).length : 0;
      const val = btn.dataset.q === 'all' ? total : Math.min(total, parseInt(btn.dataset.q, 10));
      state.config.questionCount = val;
      $('input-question-count').value = val;
      $('display-question-count').textContent = val + ' / ' + total;
      SimulaPro.Sound.click();
    });

    $('input-time-value').addEventListener('input', updateTimeDisplay);
    $('time-presets').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-time]');
      if (!btn) return;
      $('input-time-value').value = btn.dataset.time;
      updateTimeDisplay();
      SimulaPro.Sound.click();
    });

    $('input-pass-score').addEventListener('input', function (e) {
      const val = parseInt(e.target.value, 10);
      state.config.passScore = val;
      const grade20 = ((val / 100) * 20).toFixed(0);
      $('display-pass-score').textContent = val + '% (' + grade20 + '/20)';
    });

    $('opt-auto-advance').addEventListener('change', function (e) {
      state.config.autoAdvance = e.target.checked;
    });
    $('opt-shuffle-q').addEventListener('change', function (e) {
      state.config.shuffleQuestions = e.target.checked;
    });
    $('opt-shuffle-opt').addEventListener('change', function (e) {
      state.config.shuffleOptions = e.target.checked;
    });

    $('btn-toggle-exam-mode').addEventListener('click', function () {
      const ex = state.exam;
      if (!ex) return;
      clearAutoAdvanceTimer();
      ex.mode = ex.mode === 'practice' ? 'esbas' : 'practice';
      updateExamModeToggleUI();
      syncCurrentQuestionUI();
      SimulaPro.Sound.click();
      showToast(
        ex.mode === 'practice'
          ? 'Modo cambiado a: Corrección Inmediata'
          : 'Modo cambiado a: Simulacro Real (resultados al final)',
        'info'
      );
    });

    $('btn-start-exam').addEventListener('click', function () {
      SimulaPro.Sound.click();
      startExam(null);
    });

    // Sala de Examen
    $('options-list').addEventListener('click', function (e) {
      const btn = e.target.closest('.option-btn');
      if (!btn) return;
      selectOption(btn.dataset.optKey);
    });
    $('options-list').addEventListener('contextmenu', function (e) {
      const btn = e.target.closest('.option-btn');
      if (!btn) return;
      e.preventDefault();
      toggleStrikeOption(btn.dataset.optKey);
    });

    $('btn-prev-q').addEventListener('click', function () {
      if (state.exam) goToQuestion(state.exam.currentIndex - 1);
    });
    $('btn-next-q').addEventListener('click', function () {
      if (!state.exam) return;
      if (state.exam.currentIndex < state.exam.questions.length - 1) {
        goToQuestion(state.exam.currentIndex + 1);
      } else {
        requestFinishExam();
      }
    });
    $('btn-clear-q').addEventListener('click', function () {
      const ex = state.exam;
      if (!ex || ex.mode === 'practice') return;
      clearAutoAdvanceTimer();
      delete ex.answers[ex.currentIndex];
      SimulaPro.Sound.click();
      syncCurrentQuestionUI();
      renderNavigator();
    });
    $('btn-flag-question').addEventListener('click', function () {
      const ex = state.exam;
      if (!ex) return;
      if (ex.flagged.has(ex.currentIndex)) {
        ex.flagged.delete(ex.currentIndex);
      } else {
        ex.flagged.add(ex.currentIndex);
      }
      SimulaPro.Sound.flag();
      syncCurrentQuestionUI();
      renderNavigator();
    });
    $('btn-guess-question').addEventListener('click', function () {
      const ex = state.exam;
      if (!ex) return;
      if (ex.guessed.has(ex.currentIndex)) {
        ex.guessed.delete(ex.currentIndex);
      } else {
        ex.guessed.add(ex.currentIndex);
      }
      SimulaPro.Sound.flag();
      syncCurrentQuestionUI();
      renderNavigator();
    });

    $('btn-pause-exam').addEventListener('click', togglePause);
    $('btn-resume-exam').addEventListener('click', togglePause);
    $('btn-finish-exam').addEventListener('click', requestFinishExam);
    $('btn-confirm-finish-yes').addEventListener('click', finalizeExam);

    // Navegador ESBAS
    $('nav-filter-tabs').addEventListener('click', function (e) {
      const btn = e.target.closest('.nav-filter-btn');
      if (!btn || !state.exam) return;
      state.exam.navFilter = btn.dataset.filter;
      document.querySelectorAll('#nav-filter-tabs .nav-filter-btn').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      renderNavigator();
    });
    $('nav-grid').addEventListener('click', function (e) {
      const cell = e.target.closest('[data-nav-idx]');
      if (!cell) return;
      goToQuestion(parseInt(cell.dataset.navIdx, 10));
      $('question-navigator').classList.remove('mobile-open');
    });

    $('btn-toggle-map-mobile').addEventListener('click', function () {
      $('question-navigator').classList.toggle('mobile-open');
    });
    $('btn-close-map-mobile').addEventListener('click', function () {
      $('question-navigator').classList.remove('mobile-open');
    });

    // Resultados
    $('review-filter-tabs').addEventListener('click', function (e) {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      state.reviewFilter = btn.dataset.review;
      document.querySelectorAll('#review-filter-tabs .tab-btn').forEach(function (b) {
        b.classList.toggle('active', b.dataset.review === state.reviewFilter);
      });
      renderReviewList();
    });

    $('btn-retry-wrong').addEventListener('click', function () {
      if (!state.lastResult) return;
      const wrongPool = state.lastResult.detalles
        .filter(function (d) { return d.status !== 'correct'; })
        .map(function (d) { return d.question; });
      if (wrongPool.length > 0) startExam(wrongPool);
    });
    $('btn-retry-guessed').addEventListener('click', function () {
      if (!state.lastResult) return;
      const guessedPool = state.lastResult.detalles
        .filter(function (d) { return d.guessed; })
        .map(function (d) { return d.question; });
      if (guessedPool.length > 0) startExam(guessedPool);
    });

    $('btn-retry-same').addEventListener('click', function () {
      startExam(null);
    });
    $('btn-back-config').addEventListener('click', function () {
      switchView('config');
    });
    $('btn-print-results').addEventListener('click', function () {
      global.print();
    });
    $('btn-export-results').addEventListener('click', exportResultsJson);

    // Cerrar modales
    document.querySelectorAll('.modal-close').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.dataset.close);
      });
    });

    // Atajos de teclado globales en examen
    document.addEventListener('keydown', function (e) {
      if (e.key === '?' && !hasAnyOpenModal()) {
        openModal('modal-shortcuts');
        return;
      }
      if (e.key === 'Escape') {
        ['modal-paste', 'modal-confirm-finish', 'modal-shortcuts', 'modal-schema'].forEach(closeModal);
        return;
      }

      if (state.currentView !== 'exam' || !state.exam) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (state.exam.paused || hasAnyOpenModal()) return;

      const keyUpper = e.key.toUpperCase();
      const q = state.exam.questions[state.exam.currentIndex];
      if (!q) return;

      // Teclas A-F o 1-6
      if (/^[1-6]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (q.alternativas[idx]) selectOption(q.alternativas[idx].key);
      } else if (/^[A-F]$/.test(keyUpper)) {
        const match = q.alternativas.find(function (a) { return a.key === keyUpper; });
        if (match) selectOption(match.key);
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (state.exam.currentIndex < state.exam.questions.length - 1) {
          goToQuestion(state.exam.currentIndex + 1);
        } else {
          requestFinishExam();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToQuestion(state.exam.currentIndex - 1);
      } else if (keyUpper === 'F') {
        $('btn-flag-question').click();
      } else if (keyUpper === 'G') {
        $('btn-guess-question').click();
      }
    });
  }

  function init() {
    loadPersistedState();
    SimulaPro.Motion.init();
    updateSoundIcons();
    bindEvents();
    renderHome();
    updateHeaderBadge();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
