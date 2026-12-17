# SimulaPro — Plataforma Adaptativa de Simulacros JSON (Estilo ESBAS)

**SimulaPro** es una aplicación web interactiva diseñada para convertir cualquier banco de preguntas en formato `.json` en un simulacro profesional tipo **ESBAS**, con detección automática de módulos, temas y respuestas, control de tiempo y analítica detallada de rendimiento.

## Características principales

- **Carga universal de JSON:** Soporta arrastrar y soltar (Drag & Drop), selección desde archivo o pegado directo. Compatible con el esquema `GPAB-CGBVP` (`metadata`, `documentos` y `preguntas`) así como arreglos planos, objetos con `questions`/`items`/`data` o diccionarios agrupados por módulos.
- **Separación automática de módulos y temas:** Agrupa las preguntas por documento o módulo, genera tarjetas de selección e incluye un buscador en vivo por tema.
- **Tres modalidades de evaluación:**
  - **Simulacro Oficial (Tipo ESBAS):** Cronómetro global circular, mapa numerado de preguntas (respondidas, libres y marcadas con bandera) y evaluación final.
  - **Práctica Guiada:** Corrección instantánea al marcar, racha de aciertos y referencia del documento y número de página.
  - **Contrarreloj por Pregunta:** Temporizador individual con avance automático al agotarse el tiempo.
- **Motion Graphics y Experiencia Interactiva:** Lienzo animado reactivo al puntero que cambia de paleta según el estado del examen, efectos *spotlight* y *ripple* en botones, confeti al aprobar y retroalimentación sonora mediante Web Audio API.
- **Herramientas de Examen y Resultados:** Tachado de distractores con clic derecho, atajos de teclado (`A-D`, `1-4`, `←`, `→`, `F`, `Espacio`), nota porcentual y vigesimal (`0–20`), botón **Practicar Solo Errores**, exportación de reporte en JSON e impresión a PDF.

## Estructura del proyecto

```text
├── index.html          # Estructura principal y vistas
├── README.md           # Documentación del proyecto
├── css/
│   └── styles.css      # Estilos glassmorphism, temas oscuro/claro y animaciones
└── js/
    ├── sound.js        # Motor de audio sintetizado (Web Audio API)
    ├── motion.js       # Fondo animado, confeti y efectos interactivos
    ├── parser.js       # Parser adaptativo universal de archivos JSON
    ├── sample-data.js  # Banco de demostración GPAB-CGBVP
    └── app.js          # Controlador principal del simulacro y analítica
```

## Cómo usar

### Opción 1: En línea con GitHub Pages
1. Ve a **Settings → Pages** en este repositorio.
2. En **Branch**, selecciona `main` (carpeta `/ (root)`) y guarda.
3. Abre la URL generada por GitHub Pages para usar la plataforma desde cualquier navegador.

### Opción 2: Localmente
1. Descarga o clona el repositorio.
2. Abre `index.html` directamente en tu navegador (funciona 100% mediante `file://`, sin necesidad de servidor ni dependencias externas).
3. Arrastra tu archivo `.json` a la zona de carga o haz clic en **Probar Demo GPAB-CGBVP**.
