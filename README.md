# GrafiCAD 2D

Entorno interactivo de trazo de primitivas, transformaciones geométricas matriciales y algoritmos de recorte.
Proyecto final de **Graficación por Computadora**, ESCOM-IPN, grupo 6CV3, agosto-diciembre 2026.

**Demo en línea:** https://fern4nd0-rc.github.io/AutoCAD2_ComputoGrafico/

## Descripción

GrafiCAD 2D es una aplicación web para aprender y experimentar con los fundamentos de la graficación 2D.
Permite trazar líneas, circunferencias, rectángulos y polígonos, transformarlos con matrices homogéneas 3x3,
recortarlos con una ventana de Cohen-Sutherland, rellenarlos con Flood Fill y exportar la escena a PNG o SVG.
A diferencia de un editor comercial, muestra las matemáticas detrás de cada operación: la matriz aplicada,
la matriz acumulada y los códigos de región del recorte.

![Escena con línea, circunferencia y rectángulo relleno, recortados por la ventana de Cohen-Sutherland](docs/img/captura-escena.png)

*Figura 1. Línea (Bresenham), circunferencia (punto medio) y rectángulo con Flood Fill, recortados por la
ventana de Cohen-Sutherland. El panel derecho muestra la matriz acumulada y la tabla de outcodes.
El archivo [`docs/img/ejemplo-exportado.svg`](docs/img/ejemplo-exportado.svg) es esta misma escena exportada a SVG.*

## Integrantes

| Nombre | Grupo | Rol |
|---|---|---|
| Fernando Romero | 6CV3 | Desarrollo, documentación y pruebas (proyecto individual) |

## Tecnologías

- **HTML5 Canvas API** y **JavaScript ES6+** (módulos nativos). Los algoritmos de graficación se implementan
  desde cero, sin bibliotecas gráficas.
- **Bootstrap 5.3** y **Bootstrap Icons 1.13** para la interfaz (incluidos en `vendor/`).
- **Node.js ≥ 20** solo para las pruebas (`node:test`, sin dependencias).
- **Git y GitHub**, con despliegue en **GitHub Pages**.

## Instalación

No requiere compilación ni dependencias.

```bash
git clone https://github.com/Fern4nd0-RC/AutoCAD2_ComputoGrafico.git
cd AutoCAD2_ComputoGrafico
```

## Ejecución

Los módulos ES6 **no cargan abriendo `index.html` con doble clic** (`file://`). Hace falta un servidor local:

- **VS Code:** extensión *Live Server*, luego clic derecho en `index.html` y *Open with Live Server*.
- **Terminal:** `npm run dev` y abrir http://localhost:5173
- **Python:** `python -m http.server 5173`

Bootstrap y Bootstrap Icons vienen incluidos en `vendor/`, así que la app funciona **sin internet**.

## Pruebas

```bash
npm test          # node:test, sin dependencias (Node ≥ 20)
npm run test:watch
```

44 pruebas cubren los algoritmos, la exportación SVG y el modelo. El modelo y el motor gráfico no usan el DOM,
por eso se prueban directamente con Node.

La derivación matemática de cada algoritmo está en **[docs/algoritmos.md](docs/algoritmos.md)**.

## Arquitectura MVC

```
        ┌──────────────── evento del usuario ────────────────┐
        │                                                     ▼
   ┌─────────┐   render(estado)    ┌──────────────┐   operación   ┌──────────┐
   │  VISTA  │ ◄────────────────── │ CONTROLADOR  │ ────────────► │  MODELO  │
   └─────────┘                     └──────────────┘               └──────────┘
                                          ▲                            │
                                          └──── evento 'change' ───────┘
                                     (Observer con EventTarget)

                 ┌───────────────────────────────────────────┐
                 │  CORE: motor gráfico, sin DOM             │
                 │  matrices · Bresenham · punto medio       │
                 │  Cohen-Sutherland · Flood Fill · color    │
                 └───────────────────────────────────────────┘
                    lo usan el Modelo, la Vista y el Controlador
```

**Reglas que sigue el código:**

- El **Modelo** no conoce el DOM ni las vistas. Avisa de cada cambio emitiendo `change`.
- La **Vista** no modifica el modelo. Pinta lo que le dan y reporta eventos con métodos `on*()`.
- El **Controlador** es el único que llama a operaciones del modelo y a `render*()` de las vistas.
- `main.js` es la raíz de composición: el único archivo que crea y conecta todo.

```
index.html                       Maquetado con Bootstrap 5
css/app.css                      Ajustes mínimos sobre Bootstrap
vendor/                          Bootstrap 5.3 y Bootstrap Icons 1.13 (locales)
js/
├── main.js                      Raíz de composición
│
├── core/                        Motor gráfico (sin DOM)
│   ├── framebuffer.js           Búfer RGBA propio
│   ├── viewport.js              Matriz mundo ↔ dispositivo
│   ├── math/matrix3.js          Matrices homogéneas 3x3, pivote, reflexión, inversa
│   ├── raster/bresenham.js      Líneas, 8 octantes
│   ├── raster/midpointCircle.js Circunferencias por punto medio
│   ├── clip/cohenSutherland.js  Outcodes y recorte de segmentos
│   ├── fill/floodFill.js        Flood Fill por líneas de barrido
│   ├── color/color.js           RGB ↔ HSL
│   └── export/svg.js            Framebuffer → SVG (rachas de píxeles)
│
├── model/                       MODELO
│   ├── SceneModel.js            Figuras, selección, recorte e historial; emite 'change'
│   ├── SettingsModel.js         Tamaño de píxel, cuadrícula, ejes y colores activos
│   ├── History.js               Deshacer / Rehacer (Memento)
│   └── shapes.js                Fábricas y geometría de figuras
│
├── view/                        VISTA
│   ├── CanvasView.js            <canvas>, framebuffer, cuadrícula, exportar PNG/SVG
│   ├── SceneRenderer.js         Pipeline: recorte → rasterización → relleno
│   ├── NavbarView.js            Barra superior
│   ├── SidebarView.js           Herramientas, color, vista y lista de figuras
│   ├── PropertiesView.js        Transformaciones, inspector de matrices y recorte
│   └── StatusView.js            Barra de estado y notificaciones (toasts)
│
└── controller/                  CONTROLADOR
    ├── AppController.js         Conecta todo, renderiza y maneja atajos
    ├── ToolController.js        Máquina de estados de las herramientas de trazo
    └── TransformController.js   Construye matrices y las aplica a la figura seleccionada
tests/                           node:test (core y modelo)
docs/                            Guía técnica de algoritmos y capturas
```

### Ejemplo de flujo: rotar una figura

1. `PropertiesView` detecta el clic en *Rotar sobre el pivote* y entrega `('rotate', {theta, px, py, …})`.
2. `TransformController` construye `T(p) · R(θ) · T(−p)` con `core/math/matrix3.js`.
3. Llama a `SceneModel.transformShape(id, M)`.
4. El modelo guarda una instantánea en el historial, premultiplica la matriz y emite `change`.
5. `AppController.render()` redibuja el lienzo, la lista y el inspector de matrices.

### Decisiones de diseño

1. **Framebuffer propio.** No se usan `ctx.lineTo`, `ctx.arc` ni `ctx.stroke`. Así la rasterización es la nuestra
   y no hay antialiasing, que rompería el Flood Fill.
2. **Las transformaciones solo modifican la matriz.** Los vértices originales nunca cambian:
   `M_nueva = T · M_anterior`. La composición completa siempre se puede inspeccionar.
3. **El rectángulo se guarda como polígono.** Rotado deja de ser rectángulo.
4. **El relleno guarda su semilla en coordenadas locales.** Así sigue a la figura cuando se transforma.
5. **Los círculos se recortan a nivel de píxel.** Cohen-Sutherland solo aplica a segmentos.
6. **Círculo con escalado no uniforme.** Si la matriz es una semejanza se usa punto medio. Si no, el círculo
   deformado (una elipse) se traza como contorno poligonal con Bresenham.
7. **Ejes detrás de todo.** Se dibujan al final y solo sobre el fondo, para no cortar el Flood Fill.
8. **Recorte y relleno.** El borde de la ventana se dibuja antes del relleno para cerrar las figuras recortadas.

## Avance por fase del cronograma

| Fase | Semanas | Módulos | Estado |
|---|---|---|---|
| 1. Arquitectura e interfaz | 1-2 | MVC, Bootstrap, framebuffer, viewport | ✅ |
| 2. Primitivas | 3-4 | Bresenham, punto medio, círculos deformados | ✅ |
| 3. Transformaciones | 5-6 | Rotación y escalado con pivote, reflexión, inspector | ✅ |
| 4. Recorte y color | 7-8 | Cohen-Sutherland con tabla de outcodes, Flood Fill scanline, RGB ↔ HSL | ✅ |
| 5. Historial y exportación | 9 | Deshacer/rehacer, exportación PNG y SVG | ✅ |
| 6. Pruebas y documentación | 10 | 44 pruebas ✅, `docs/algoritmos.md` ✅, reporte de pruebas | ⏳ |
| 7. Despliegue | 11 | [GitHub Pages](https://fern4nd0-rc.github.io/AutoCAD2_ComputoGrafico/) | ✅ |

## Despliegue en GitHub Pages

Publicado desde `main` / raíz (*Settings → Pages → Deploy from a branch*). Cada push a `main` actualiza la demo.

## Atajos de teclado

| Tecla | Acción |
|---|---|
| V · L · C · R · P · F · W | Seleccionar · Línea · Círculo · Rectángulo · Polígono · Relleno · Ventana de recorte |
| Ctrl+Z / Ctrl+Y | Deshacer / Rehacer |
| Supr | Eliminar la figura seleccionada |
| Enter | Cerrar polígono |
| Esc | Cancelar el trazo en curso |

## Uso de herramientas de IA

Se utilizó **Claude (Anthropic)** como asistente durante el desarrollo: propuesta de la estructura MVC,
generación de borradores de código y pruebas, y redacción de la guía técnica. Todo el código fue revisado,
probado y adaptado por el autor, quien puede explicar cada módulo. El detalle de qué partes se apoyaron
en IA y cuáles son contribución original está en la sección *Uso de Herramientas de IA* del documento técnico.

## Créditos de terceros

- [Bootstrap 5.3](https://getbootstrap.com) y [Bootstrap Icons 1.13](https://icons.getbootstrap.com), licencia MIT (ver `vendor/*/LICENSE`).

## Referencias

Foley et al. (2014); Hearn & Baker (2006); Marschner & Shirley (2021); MDN, *Canvas API*.
