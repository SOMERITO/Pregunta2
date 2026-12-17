/* ==========================================================================
   SimulaPro — Banco de Demostración GPAB-CGBVP
   Permite probar la plataforma con 1 clic respetando la estructura oficial.
   ========================================================================== */
(function (global) {
  'use strict';

  const SimulaPro = (global.SimulaPro = global.SimulaPro || {});

  SimulaPro.SampleData = {
    metadata: {
      titulo: 'Demo GPAB - CGBVP (Muestra de 5 Módulos)',
      version_fuente: 'CFBB-Ver-2025 (Demo)',
      idioma: 'es',
      total_preguntas: 12,
      criterio: 'Muestra representativa de los cinco módulos oficiales del banco GPAB-CGBVP.'
    },
    documentos: {
      MOD1: {
        titulo: 'Módulo 1: Historia y Estructura del CGBVP',
        archivo: 'GPAB - Mód. 1(3).pdf',
        paginas: 60
      },
      MOD2: {
        titulo: 'Módulo 2: Conocimientos Técnicos Básicos',
        archivo: 'GPAB - Mod. 2(2).pdf',
        paginas: 43
      },
      CUERDAS: {
        titulo: 'Guía de cuerdas, equipos, nudos e izamientos',
        archivo: 'GPAB - Guía de cuerdas, equipos, nudos e izamientos(2).pdf',
        paginas: 29
      },
      VENT: {
        titulo: 'Guía de ventilación de presión positiva y extractor de humo',
        archivo: 'GPAB - Guía de equipos de ventilación de presión positiva y extractor de humo(2).pdf',
        paginas: 9
      },
      VITALES: {
        titulo: 'Signos vitales y primeros auxilios',
        archivo: 'GPAB - Signos vitales(2).pdf',
        paginas: 6
      }
    },
    preguntas: [
      {
        id: 'GPAB-MOD1-001',
        documento_id: 'MOD1',
        pagina: 1,
        tema: 'Historia mundial',
        pregunta: '¿Qué elemento se destaca en el módulo como uno de los más transformadores para el desarrollo humano?',
        alternativas: {
          A: 'La electricidad',
          B: 'El hierro',
          C: 'El vapor',
          D: 'El fuego'
        },
        respuesta_correcta: 'D'
      },
      {
        id: 'GPAB-MOD1-003',
        documento_id: 'MOD1',
        pagina: 1,
        tema: 'Historia mundial',
        pregunta: '¿Qué emperador creó los vigiles en Roma?',
        alternativas: {
          A: 'Augusto César',
          B: 'Nerón',
          C: 'Julio César',
          D: 'Trajano'
        },
        respuesta_correcta: 'A'
      },
      {
        id: 'GPAB-MOD1-005',
        documento_id: 'MOD1',
        pagina: 1,
        tema: 'Historia mundial',
        pregunta: '¿Cuál era la finalidad de los vigiles creados por Augusto César?',
        alternativas: {
          A: 'Construir acueductos',
          B: 'Custodiar exclusivamente el palacio',
          C: 'Apagar incendios y mantener vigilancia urbana',
          D: 'Recaudar impuestos'
        },
        respuesta_correcta: 'C'
      },
      {
        id: 'GPAB-MOD2-001',
        documento_id: 'MOD2',
        pagina: 4,
        tema: 'Química del fuego',
        pregunta: '¿Cuáles son los tres elementos clásicos del triángulo del fuego?',
        alternativas: {
          A: 'Combustible, oxígeno y calor',
          B: 'Agua, dióxido de carbono y nitrógeno',
          C: 'Madera, viento y chispas',
          D: 'Reacción en cadena, espuma y presión'
        },
        respuesta_correcta: 'A'
      },
      {
        id: 'GPAB-MOD2-002',
        documento_id: 'MOD2',
        pagina: 6,
        tema: 'Clases de fuego',
        pregunta: '¿Qué clase de fuego involucra líquidos inflamables y combustibles como gasolina o solventes?',
        alternativas: {
          A: 'Clase A',
          B: 'Clase B',
          C: 'Clase C',
          D: 'Clase K'
        },
        respuesta_correcta: 'B'
      },
      {
        id: 'GPAB-CUERDAS-001',
        documento_id: 'CUERDAS',
        pagina: 5,
        tema: 'Nudos básicos',
        pregunta: '¿Cuál es el nudo más utilizado para formar un lazo seguro que no se desliza ni se aprieta en exceso bajo carga?',
        alternativas: {
          A: 'Nudo simple',
          B: 'As de guía (Bowline)',
          C: 'Nudo corredizo',
          D: 'Nudo de corbata'
        },
        respuesta_correcta: 'B'
      },
      {
        id: 'GPAB-CUERDAS-002',
        documento_id: 'CUERDAS',
        pagina: 9,
        tema: 'Seguridad con cuerdas',
        pregunta: '¿Qué debe evitarse siempre al manipular una cuerda de rescate para preservar su resistencia?',
        alternativas: {
          A: 'Inspeccionarla antes del servicio',
          B: 'Guardarla en su bolsa de transporte',
          C: 'Pisar la cuerda o arrastrarla sobre bordes filosos sin protección',
          D: 'Lavar la cuerda con agua limpia'
        },
        respuesta_correcta: 'C'
      },
      {
        id: 'GPAB-VENT-001',
        documento_id: 'VENT',
        pagina: 3,
        tema: 'Ventilación táctica',
        pregunta: '¿En qué principio se basa la ventilación por presión positiva (VPP)?',
        alternativas: {
          A: 'Crear una ligera sobrepresión dentro de la estructura para expulsar humo y gases por una abertura de salida',
          B: 'Succionar humo colocando el ventilador dentro del cuarto incendiado',
          C: 'Cerrar completamente todas las puertas y ventanas',
          D: 'Aplicar neblina directa sobre el techo'
        },
        respuesta_correcta: 'A'
      },
      {
        id: 'GPAB-VENT-002',
        documento_id: 'VENT',
        pagina: 5,
        tema: 'Operación de equipos',
        pregunta: 'Antes de iniciar la ventilación por presión positiva, ¿qué debe asegurarse primero?',
        alternativas: {
          A: 'Que la abertura de salida esté abierta y coordinada con el equipo de ataque',
          B: 'Apagar todas las líneas de agua',
          C: 'Retirar el equipo de protección personal',
          D: 'Colocar el ventilador a 10 metros sin ángulo'
        },
        respuesta_correcta: 'A'
      },
      {
        id: 'GPAB-VITALES-034',
        documento_id: 'VITALES',
        pagina: 5,
        tema: 'Primeros auxilios',
        pregunta: '¿Qué no debe aplicarse sobre una quemadura según el documento?',
        alternativas: {
          A: 'Agua corriente fresca',
          B: 'Agua limpia y fresca',
          C: 'Gasa limpia sin apretar',
          D: 'Mantequilla, pasta dental o aceites'
        },
        respuesta_correcta: 'D'
      },
      {
        id: 'GPAB-VITALES-035',
        documento_id: 'VITALES',
        pagina: 6,
        tema: 'Primeros auxilios',
        pregunta: '¿Qué acción inicial recomienda el documento ante un sangrado?',
        alternativas: {
          A: 'Aplicar calor',
          B: 'Presionar directamente la herida con un paño limpio o gasa',
          C: 'Lavar con alcohol y retirar la presión',
          D: 'Mover continuamente la herida'
        },
        respuesta_correcta: 'B'
      },
      {
        id: 'GPAB-VITALES-037',
        documento_id: 'VITALES',
        pagina: 6,
        tema: 'Primeros auxilios',
        pregunta: '¿Qué se debe hacer ante una fractura según el documento?',
        alternativas: {
          A: 'Masajear la zona',
          B: 'Acomodar el hueso manualmente',
          C: 'Obligar al paciente a mover la extremidad',
          D: 'Inmovilizar la extremidad en la posición en que se encuentra'
        },
        respuesta_correcta: 'D'
      }
    ]
  };
})(window);
