/* ==========================================================================
   SimulaPro — Parser Universal Adaptativo de Bases de Datos JSON
   Normaliza el esquema GPAB-CGBVP y cualquier estructura JSON de preguntas.
   ========================================================================== */
(function (global) {
  'use strict';

  const SimulaPro = (global.SimulaPro = global.SimulaPro || {});

  const PALETTE = [
    '#38bdf8', '#6366f1', '#10b981', '#f59e0b',
    '#ec4899', '#8b5cf6', '#14b8a6', '#f97316'
  ];

  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  function pickField(obj, keys, fallback) {
    if (!obj || typeof obj !== 'object') return fallback;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
        return obj[k];
      }
    }
    return fallback;
  }

  function cleanFileName(name) {
    if (!name) return 'Banco personalizado';
    return String(name).replace(/\.json$/i, '').replace(/[_-]+/g, ' ').trim();
  }

  function normalizeOptions(rawItem) {
    const rawOpts = pickField(rawItem, [
      'alternativas', 'opciones', 'options', 'choices', 'answers', 'respuestas'
    ], null);

    const normalized = [];
    let inferredCorrectKey = null;

    if (Array.isArray(rawOpts)) {
      rawOpts.forEach(function (opt, idx) {
        const defaultKey = LETTERS[idx] || String(idx + 1);
        if (typeof opt === 'string' || typeof opt === 'number') {
          normalized.push({ key: defaultKey, text: String(opt).trim() });
        } else if (opt && typeof opt === 'object') {
          const k = String(pickField(opt, ['key', 'letra', 'id', 'label', 'opcion'], defaultKey)).toUpperCase().trim();
          const t = String(pickField(opt, ['text', 'texto', 'valor', 'value', 'label', 'contenido', 'descripcion'], '')).trim();
          if (t) {
            normalized.push({ key: k, text: t });
            if (opt.correct === true || opt.correcta === true || opt.isCorrect === true || opt.es_correcta === true) {
              inferredCorrectKey = k;
            }
          }
        }
      });
    } else if (rawOpts && typeof rawOpts === 'object') {
      Object.keys(rawOpts).forEach(function (key, idx) {
        const val = rawOpts[key];
        const k = String(key || LETTERS[idx]).toUpperCase().trim();
        if (val !== undefined && val !== null) {
          if (typeof val === 'object') {
            const t = String(pickField(val, ['text', 'texto', 'valor', 'value'], '')).trim();
            if (t) normalized.push({ key: k, text: t });
          } else {
            normalized.push({ key: k, text: String(val).trim() });
          }
        }
      });
    } else {
      // Soporte para columnas planas A, B, C, D o opcion_a, opcion_b...
      ['A', 'B', 'C', 'D', 'E'].forEach(function (letter) {
        const val = pickField(rawItem, [
          letter, letter.toLowerCase(),
          'opcion_' + letter.toLowerCase(),
          'alternativa_' + letter.toLowerCase(),
          'option_' + letter.toLowerCase()
        ], null);
        if (val !== null) {
          normalized.push({ key: letter, text: String(val).trim() });
        }
      });
    }

    return { opciones: normalized, inferredCorrectKey: inferredCorrectKey };
  }

  function resolveCorrectKey(rawItem, opciones, inferredKey) {
    if (inferredKey) return inferredKey;

    const rawAns = pickField(rawItem, [
      'respuesta_correcta', 'respuesta', 'correct_answer', 'correctAnswer',
      'correct', 'answer', 'solucion', 'clave', 'correct_option', 'right_answer'
    ], null);

    if (rawAns === null || rawAns === undefined) {
      return opciones.length ? opciones[0].key : 'A';
    }

    // Índice numérico (0 -> A o 1-based si coincide)
    if (typeof rawAns === 'number') {
      if (opciones[rawAns]) return opciones[rawAns].key;
      if (rawAns >= 1 && opciones[rawAns - 1]) return opciones[rawAns - 1].key;
    }

    const ansStr = String(rawAns).trim();
    const ansUpper = ansStr.toUpperCase();

    // Coincidencia exacta con clave (ej. "A", "B", "C", "D")
    for (let i = 0; i < opciones.length; i++) {
      if (opciones[i].key.toUpperCase() === ansUpper) {
        return opciones[i].key;
      }
    }

    // Si es dígito en string ("0".."4")
    if (/^\d+$/.test(ansStr)) {
      const idx = parseInt(ansStr, 10);
      if (opciones[idx]) return opciones[idx].key;
    }

    // Coincidencia exacta con texto de alternativa
    const ansLower = ansStr.toLowerCase();
    for (let i = 0; i < opciones.length; i++) {
      if (opciones[i].text.toLowerCase() === ansLower) {
        return opciones[i].key;
      }
    }

    return ansUpper.charAt(0) || (opciones[0] && opciones[0].key) || 'A';
  }

  function extractRawItemsAndMeta(rawData, fileName) {
    let items = [];
    let esquema = 'Estructura genérica';
    const docCatalog = {};
    let meta = {};

    if (Array.isArray(rawData)) {
      items = rawData;
      esquema = 'Array plano de preguntas';
      return { items: items, docCatalog: docCatalog, meta: meta, esquema: esquema };
    }

    if (!rawData || typeof rawData !== 'object') {
      throw new Error('El contenido JSON no es un objeto ni un arreglo válido.');
    }

    if (rawData.metadata && typeof rawData.metadata === 'object') {
      meta = rawData.metadata;
    } else {
      meta = {
        titulo: pickField(rawData, ['titulo', 'title', 'nombre', 'name', 'banco'], cleanFileName(fileName)),
        version_fuente: pickField(rawData, ['version', 'version_fuente', 'fuente', 'source'], ''),
        criterio: pickField(rawData, ['criterio', 'descripcion', 'description'], ''),
        idioma: pickField(rawData, ['idioma', 'language', 'lang'], 'es')
      };
    }

    // Catálogo de documentos (ej. GPAB-CGBVP)
    const rawDocs = pickField(rawData, ['documentos', 'documents', 'modulos_info', 'modules'], null);
    if (rawDocs && typeof rawDocs === 'object' && !Array.isArray(rawDocs)) {
      Object.keys(rawDocs).forEach(function (docId) {
        const d = rawDocs[docId] || {};
        docCatalog[docId] = {
          id: docId,
          titulo: pickField(d, ['titulo', 'title', 'nombre', 'name'], docId),
          archivo: pickField(d, ['archivo', 'file', 'fuente'], ''),
          paginas: pickField(d, ['paginas', 'pages'], null)
        };
      });
    }

    // Caso 1: Array directo bajo clave conocida
    const directArray = pickField(rawData, [
      'preguntas', 'questions', 'items', 'data', 'banco', 'quiz', 'ejercicios', 'reactivos'
    ], null);

    if (Array.isArray(directArray)) {
      items = directArray;
      esquema = rawData.documentos ? 'Banco Estructurado (GPAB / Multi-módulo)' : 'Objeto con lista de preguntas';
      return { items: items, docCatalog: docCatalog, meta: meta, esquema: esquema };
    }

    // Caso 2: Array de módulos con preguntas anidadas ({ modulos: [{ titulo, preguntas: [...] }] })
    const nestedGroups = pickField(rawData, ['modulos', 'modules', 'categorias', 'categories', 'secciones', 'sections'], null);
    if (Array.isArray(nestedGroups)) {
      nestedGroups.forEach(function (grp, gIdx) {
        const grpId = String(pickField(grp, ['id', 'codigo', 'code'], 'MOD' + (gIdx + 1)));
        const grpTitle = String(pickField(grp, ['titulo', 'title', 'nombre', 'name'], grpId));
        docCatalog[grpId] = { id: grpId, titulo: grpTitle, archivo: '', paginas: null };
        const subItems = pickField(grp, ['preguntas', 'questions', 'items'], []);
        if (Array.isArray(subItems)) {
          subItems.forEach(function (q) {
            items.push(Object.assign({}, q, { documento_id: q.documento_id || grpId }));
          });
        }
      });
      if (items.length > 0) {
        esquema = 'Módulos con preguntas anidadas';
        return { items: items, docCatalog: docCatalog, meta: meta, esquema: esquema };
      }
    }

    // Caso 3: Diccionario agrupado por nombre de módulo ({ "Anatomía": [...], "Fisiología": [...] })
    const keys = Object.keys(rawData);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (Array.isArray(rawData[k]) && rawData[k].length > 0 && typeof rawData[k][0] === 'object') {
        const modKey = k;
        docCatalog[modKey] = docCatalog[modKey] || { id: modKey, titulo: modKey, archivo: '', paginas: null };
        rawData[k].forEach(function (q) {
          items.push(Object.assign({}, q, { documento_id: q.documento_id || modKey }));
        });
      }
    }

    if (items.length > 0) {
      esquema = 'Diccionario agrupado por categorías';
      return { items: items, docCatalog: docCatalog, meta: meta, esquema: esquema };
    }

    throw new Error('No se encontró un arreglo de preguntas reconocible en el JSON. Asegúrate de incluir campos como "preguntas" o "questions".');
  }

  function parseDatabase(rawInput, fileName) {
    let rawData = rawInput;
    if (typeof rawInput === 'string') {
      try {
        rawData = JSON.parse(rawInput);
      } catch (err) {
        throw new Error('El archivo no contiene JSON válido: ' + err.message);
      }
    }

    const extracted = extractRawItemsAndMeta(rawData, fileName);
    const rawItems = extracted.items;
    const docCatalog = extracted.docCatalog;
    const meta = extracted.meta;

    const documentos = {};
    const temasMap = {};
    const preguntas = [];

    rawItems.forEach(function (item, idx) {
      if (!item || typeof item !== 'object') return;

      const enunciado = String(pickField(item, [
        'pregunta', 'question', 'enunciado', 'texto', 'text', 'prompt', 'titulo', 'statement'
      ], '')).trim();

      const normOpts = normalizeOptions(item);
      if (!enunciado || normOpts.opciones.length < 2) return;

      const rawDocId = String(pickField(item, [
        'documento_id', 'modulo', 'module', 'categoria', 'category', 'asignatura', 'curso', 'seccion', 'bloque'
      ], 'GENERAL')).trim();

      const catalogEntry = docCatalog[rawDocId] || null;
      if (!documentos[rawDocId]) {
        const colorIdx = Object.keys(documentos).length % PALETTE.length;
        documentos[rawDocId] = {
          id: rawDocId,
          titulo: catalogEntry ? catalogEntry.titulo : rawDocId,
          archivo: catalogEntry ? catalogEntry.archivo : '',
          paginas: catalogEntry ? catalogEntry.paginas : null,
          color: PALETTE[colorIdx],
          count: 0
        };
      }
      documentos[rawDocId].count += 1;

      const tema = String(pickField(item, [
        'tema', 'topic', 'subtema', 'unidad', 'tag', 'etiqueta'
      ], 'General')).trim();

      if (!temasMap[tema]) {
        temasMap[tema] = { nombre: tema, count: 0, docIds: {} };
      }
      temasMap[tema].count += 1;
      temasMap[tema].docIds[rawDocId] = true;

      const correctKey = resolveCorrectKey(item, normOpts.opciones, normOpts.inferredCorrectKey);
      const qId = String(pickField(item, ['id', 'codigo', 'code', 'numero'], 'P-' + String(idx + 1).padStart(3, '0')));
      const pagina = pickField(item, ['pagina', 'page', 'pag', 'referencia', 'ref'], null);
      const explicacion = String(pickField(item, [
        'explicacion', 'explanation', 'sustento', 'justificacion', 'feedback', 'comentario', 'rationale'
      ], '')).trim();

      preguntas.push({
        id: qId,
        documento_id: rawDocId,
        documento_titulo: documentos[rawDocId].titulo,
        archivo: documentos[rawDocId].archivo,
        pagina: pagina,
        tema: tema,
        pregunta: enunciado,
        alternativas: normOpts.opciones,
        respuesta_correcta: correctKey,
        explicacion: explicacion
      });
    });

    if (preguntas.length === 0) {
      throw new Error('No se pudieron extraer preguntas válidas (cada pregunta requiere enunciado y al menos 2 alternativas).');
    }

    const temas = Object.keys(temasMap).map(function (name) {
      return {
        nombre: name,
        count: temasMap[name].count,
        docIds: Object.keys(temasMap[name].docIds)
      };
    }).sort(function (a, b) {
      return b.count - a.count;
    });

    return {
      id: 'bank_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      titulo: pickField(meta, ['titulo', 'title', 'nombre'], cleanFileName(fileName)),
      version: pickField(meta, ['version_fuente', 'version', 'fuente'], 'Personalizado'),
      criterio: pickField(meta, ['criterio', 'descripcion'], 'Banco importado dinámicamente desde JSON'),
      idioma: pickField(meta, ['idioma', 'language'], 'es'),
      fechaCarga: new Date().toISOString(),
      documentos: documentos,
      temas: temas,
      preguntas: preguntas,
      esquemaDetectado: extracted.esquema
    };
  }

  SimulaPro.Parser = {
    parseDatabase: parseDatabase
  };
})(window);
