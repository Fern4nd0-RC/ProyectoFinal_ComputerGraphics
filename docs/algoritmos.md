# Guía técnica de algoritmos · GrafiCAD 2D

Fundamento matemático de cada algoritmo implementado, con su archivo y su relación con el temario
de Graficación por Computadora (ESCOM).

| Algoritmo | Archivo | Unidad |
|---|---|---|
| Bresenham (líneas) | `js/core/raster/bresenham.js` | I · Primitivas |
| Punto medio (circunferencias) | `js/core/raster/midpointCircle.js` | I · Primitivas |
| Transformaciones 2D homogéneas | `js/core/math/matrix3.js` | I · Transformaciones |
| Ventana a puerto de visión | `js/core/viewport.js` | I · Transformaciones |
| Cohen-Sutherland | `js/core/clip/cohenSutherland.js` | I · Recorte |
| Flood Fill por líneas de barrido | `js/core/fill/floodFill.js` | II · Relleno |
| RGB ↔ HSL | `js/core/color/color.js` | II · Modelos de color |
| Exportación SVG (RLE de píxeles) | `js/core/export/svg.js` | Salida de la escena |

---

## 1. Algoritmo de Bresenham para rectas

**Problema.** Dado un segmento entre (x₀, y₀) y (x₁, y₁) con extremos enteros, elegir los píxeles que mejor
lo aproximan usando solo aritmética entera.

**Idea.** Para pendientes 0 ≤ m ≤ 1, x avanza de uno en uno y en cada paso solo hay dos candidatos:
(x+1, y) o (x+1, y+1). Se elige según la distancia de cada uno a la recta real.

Sean Δx = x₁ − x₀ y Δy = y₁ − y₀. Con d₁ y d₂ como las distancias verticales de la recta a cada candidato:

```
d₁ − d₂ = 2m(x+1) − 2y + 2b − 1
```

Al multiplicar por Δx (positivo) se eliminan las fracciones y se obtiene el **parámetro de decisión**:

```
p_k = 2Δy·x_k − 2Δx·y_k + c
p_0 = 2Δy − Δx
si p_k < 0:  se elige (x+1, y)      p_{k+1} = p_k + 2Δy
si p_k ≥ 0:  se elige (x+1, y+1)    p_{k+1} = p_k + 2Δy − 2Δx
```

**Implementación.** El código usa la forma generalizada a los 8 octantes con un error acumulado
`err = Δx − |Δy|`. En cada paso se compara `2·err` contra `−|Δy|` y `Δx` para decidir si avanza x, y o ambos.
Es equivalente a la formulación anterior, pero no requiere separar casos por octante.

**Propiedades verificadas en `tests/bresenham.test.js`:**
- Incluye ambos extremos.
- Un píxel por columna si |m| ≤ 1 y uno por fila si |m| > 1.
- Píxeles conectados.
- Mismo número de píxeles en ambas direcciones, en los 8 octantes.

---

## 2. Algoritmo de punto medio para circunferencias

**Función implícita** de una circunferencia de radio r centrada en el origen:

```
f(x, y) = x² + y² − r²
f < 0  → el punto está dentro    f = 0 → sobre la curva    f > 0 → fuera
```

**Simetría de 8 octantes.** Basta calcular el arco de (0, r) a x = y. Cada punto (x, y) genera también
(±x, ±y) y (±y, ±x).

**Decisión.** En ese octante x crece de uno en uno y hay que elegir entre E = (x+1, y) y SE = (x+1, y−1).
Se evalúa f en el punto medio M = (x+1, y−½):

```
p_k = f(x_k + 1, y_k − ½)

p_k < 0  → M está dentro: la curva pasa arriba de M → se elige E
           p_{k+1} = p_k + 2x_k + 3
p_k ≥ 0  → M está fuera → se elige SE  (y ← y − 1)
           p_{k+1} = p_k + 2(x_k − y_k) + 5
```

**Valor inicial** en (0, r): p₀ = f(1, r − ½) = 5/4 − r. Como los incrementos son enteros, se redondea a
**p₀ = 1 − r** sin alterar las decisiones.

**Escalado no uniforme (decisión de alcance).** Una matriz que no es semejanza (sx ≠ sy, o un sesgo)
convierte el círculo en elipse, y el punto medio para circunferencias ya no aplica. GrafiCAD distingue los
dos casos con `isSimilarity(M)`. La parte lineal [a b; c d] es una semejanza si sus columnas son ortogonales
(ab + cd = 0) y de igual longitud (a² + c² = b² + d²).
- **Semejanza:** se rasteriza con punto medio y radio r·√|det M|.
- **No semejanza:** la circunferencia se muestrea en coordenadas locales, cada punto se transforma con M
  y el contorno resultante se traza con Bresenham (`circleOutline`).

---

## 3. Transformaciones 2D en coordenadas homogéneas

Un punto (x, y) se representa como el vector columna (x, y, 1). Así la traslación, que no es lineal en 2D,
se escribe también como un producto de matrices, y cualquier secuencia de transformaciones se reduce a
**una sola matriz 3x3**.

```
Traslación T(dx,dy)      Escalado S(sx,sy)        Rotación R(θ)
| 1 0 dx |               | sx 0  0 |              | cosθ −senθ 0 |
| 0 1 dy |               | 0  sy 0 |              | senθ  cosθ 0 |
| 0 0 1  |               | 0  0  1 |              |  0     0   1 |
```

**Reflexiones:** eje X → diag(1, −1, 1); eje Y → diag(−1, 1, 1); origen → diag(−1, −1, 1);
recta y = x → intercambia las dos primeras filas de la identidad.

**Pivote arbitrario.** Para rotar o escalar respecto a p = (px, py):

```
M = T(p) · R(θ) · T(−p)        (se lee de derecha a izquierda:
                                llevar p al origen, rotar, regresar)
```

**Composición.** P' = M·P, así que "primero A y luego B" es B·A. Cada figura guarda una **matriz
acumulada**. Al aplicar una nueva transformación M, la matriz pasa a M_nueva = M · M_anterior. Los
vértices originales no se modifican nunca, y el inspector muestra tanto M como la acumulada.

**Inversa.** Se calcula por adjunta entre determinante (`invert`). Se usa para llevar el clic del Flood Fill
al espacio local de la figura, de modo que el relleno la siga en las transformaciones posteriores. Un factor
de escala 0 da det = 0: la figura colapsa y la matriz no tiene inversa, por eso la interfaz lo rechaza.

### Ventana a puerto de visión

El mundo es cartesiano (origen al centro, Y hacia arriba). El framebuffer tiene el origen arriba a la
izquierda y Y hacia abajo. La conversión también es una matriz homogénea:

```
worldToDevice = T(cx, cy) · S(1, −1)        deviceToWorld = S(1, −1) · T(−cx, −cy)
```

---

## 4. Recorte de líneas de Cohen-Sutherland

**Códigos de región.** Cada punto recibe un código de 4 bits (TBRL) según su posición respecto a la ventana
[xmin, xmax] × [ymin, ymax]:

```
bit T (1000): y > ymax      bit B (0100): y < ymin
bit R (0010): x > xmax      bit L (0001): x < xmin

     1001 | 1000 | 1010
     -----+------+-----
     0001 | 0000 | 0010
     -----+------+-----
     0101 | 0100 | 0110
```

**Algoritmo** para un segmento con códigos c₀ y c₁:
1. **Aceptación trivial:** si c₀ ∨ c₁ = 0000, ambos extremos están dentro.
2. **Rechazo trivial:** si c₀ ∧ c₁ ≠ 0000, ambos están del mismo lado exterior.
3. Si no, se toma un extremo exterior y se intersecta la recta con el borde que indica uno de sus bits
   (orden T, B, R, L). Ese extremo se reemplaza por la intersección, se recalcula su código y se repite.

**Intersecciones** (forma paramétrica de la recta):

```
borde horizontal y = y_b:   x = x₀ + (x₁ − x₀)·(y_b − y₀)/(y₁ − y₀)
borde vertical   x = x_b:   y = y₀ + (y₁ − y₀)·(x_b − x₀)/(x₁ − x₀)
```

No hay división entre cero: si y₁ = y₀, ningún extremo puede tener activo T o B sin que el otro también lo
tenga, y ese caso cae en el rechazo trivial.

**En la interfaz.** La tabla del panel de recorte muestra, por cada arista de la figura seleccionada, c₀, c₁,
c₀ ∧ c₁ y el resultado (aceptado, recortado o rechazado).

**Alcance.** Cohen-Sutherland recorta **segmentos**:
- Líneas y aristas de polígonos usan el algoritmo.
- Los círculos se recortan píxel a píxel al rasterizar.
- Un polígono recortado queda abierto. Por eso el borde de la ventana se dibuja antes del relleno y lo cierra.
  El recorte de polígonos rellenos propiamente dicho sería Sutherland-Hodgman.

---

## 5. Relleno por inundación (Flood Fill)

Rellena la **región 4-conexa** del color del píxel semilla. Opera sobre el framebuffer, después de dibujar
los contornos.

**Por qué no recursivo.** La versión ingenua `fill(x±1, y)`, `fill(x, y±1)` hace una llamada por píxel. Un
área de 240×150 son 36 000 llamadas anidadas, que desbordan la pila de JavaScript.

**Versión por líneas de barrido (implementada).**
1. Se saca un píxel de la pila. Si no es del color objetivo, se descarta.
2. Se retrocede a la izquierda hasta el inicio del tramo horizontal.
3. Se pinta hacia la derecha hasta el borde. Durante el recorrido se revisan las filas de arriba y de abajo,
   y se apila un solo píxel por cada tramo nuevo encontrado (con las banderas `spanAbove` y `spanBelow`).

La pila crece con el número de tramos, no con el de píxeles. Una región de 1000×1000 se rellena sin
problema (ver `tests/algorithms.test.js`).

**Propiedades que conviene explicar en la presentación:**
- El relleno sigue a la figura cuando se transforma: la semilla se guarda en coordenadas locales y se
  transforma con la matriz acumulada en cada cuadro.
- El Flood Fill rellena **regiones de píxeles, no figuras**. Si una línea cruza un polígono, lo divide en dos
  regiones y solo se rellena la que contiene a la semilla.
- Los ejes se dibujan al final y solo sobre el fondo; si se dibujaran antes, actuarían como borde.
- Por eso el framebuffer es propio y sin antialiasing: un borde suavizado tiene tonos intermedios por donde
  el relleno se escaparía.

---

## 6. Modelos de color RGB y HSL

**RGB** es aditivo: cada canal va de 0 a 255. **HSL** describe el color como tono (H, ángulo en el círculo
cromático), saturación (S) y luminosidad (L), y resulta más intuitivo para elegir colores.

**RGB → HSL** con r', g', b' ∈ [0, 1], max, min y Δ = max − min:

```
L = (max + min) / 2
S = 0                    si Δ = 0
    Δ / (max + min)      si L ≤ 0.5
    Δ / (2 − max − min)  si L > 0.5
H = 60°·((g' − b')/Δ mod 6)   si max = r'
    60°·((b' − r')/Δ + 2)     si max = g'
    60°·((r' − g')/Δ + 4)     si max = b'
```

**HSL → RGB:**

```
C = (1 − |2L − 1|)·S              croma
X = C·(1 − |(H/60°) mod 2 − 1|)
m = L − C/2
(r', g', b') según el sector de 60° de H, y (r, g, b) = (r' + m, g' + m, b' + m)·255
```

**En la interfaz.** Los deslizadores H, S y L editan el color de trazo o de relleno. Cada movimiento se
convierte con `hslToRgb` y la lectura de abajo muestra el resultado en hexadecimal, RGB y HSL.
Al pasar a RGB de 8 bits se pierde precisión (y con L = 0 o L = 1 el tono queda indeterminado), así que
la aplicación conserva el último HSL elegido para que los deslizadores no "salten".

---

## 7. Exportación de la escena (PNG y SVG)

**PNG.** Se copia el contenido visible del `<canvas>` con `canvas.toBlob(..., 'image/png')`.

**SVG.** `js/core/export/svg.js` no reconstruye las figuras como `<line>` o `<circle>`, porque el navegador
las volvería a rasterizar con su propio algoritmo y con antialiasing. En su lugar exporta los píxeles del
framebuffer, que son exactamente los que calcularon Bresenham, punto medio y Flood Fill:

1. El color más frecuente se toma como fondo y se dibuja con un solo `<rect>`.
2. Cada fila se recorre agrupando píxeles consecutivos del mismo color (*run-length encoding*).
   Una racha de longitud `n` que empieza en `(x, y)` se escribe como `M x y h n v 1 h −n z`.
3. Todas las rachas de un mismo color se unen en un único `<path>`.
4. El `viewBox` está en píxeles lógicos y `width`/`height` en pantalla (`× tamaño de píxel`), con
   `shape-rendering="crispEdges"` para que el visor no suavice los bordes.

Así el archivo es vectorial (escala sin perder nitidez) e idéntico a lo que se ve en el lienzo.
Una escena típica pesa unos pocos KB. La cuadrícula de píxeles no se exporta porque no forma parte de la escena.

---

## Referencias

- Foley, J. D., van Dam, A., Feiner, S. K., & Hughes, J. F. (2014). *Computer graphics: Principles and practice* (3rd ed.). Addison-Wesley.
- Hearn, D., & Baker, M. P. (2006). *Gráficos por computadora con OpenGL* (3.ª ed.). Pearson Educación.
- Marschner, S., & Shirley, P. (2021). *Fundamentals of computer graphics* (5th ed.). CRC Press.
