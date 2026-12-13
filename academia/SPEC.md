# Academia de Finanzas · Especificación común (contrato entre agentes)

Academia tipo Skool, estática (sin backend), en español de España, para un adulto que vive en Madrid y quiere
aprender finanzas personales e inversión desde cero hasta tener criterio propio. Todo vive en `academia/`.

## 1. Estructura de carpetas
```
academia/
  index.html            portada: módulos, lecciones, progreso, glosario
  leccion.html          reproductor (?id=1-2 o #1-2): escena three.js + audio + subtítulos + quiz + ficha
  js/ css/              motor (sin build; ES modules; three.js desde cdnjs)
  lecciones/<id>.json   guion + visuales + quiz + ficha de UNA lección (fuente de verdad)
  lecciones/indice.json lista de módulos y lecciones (id, titulo, idea, duracion)
  audio/<id>.mp3        narración (se genera DESPUÉS del guion; puede no existir)
  tiempos/<id>.json     tiempos por frase {dur, frases:[{e, i, t0, t1}]} (e=índice escena, i=índice frase)
  fichas/<id>.html      ficha visual A4 imprimible (y fichas/<id>.pdf generado con Playwright)
```
Si falta audio o tiempos, el reproductor funciona en "modo lectura": simula tiempos a 62 ms por carácter + 350 ms por frase.

## 2. Temario (ids fijos)
M1 Fundamentos: 1-1 Tu mapa del dinero (presupuesto, tasa de ahorro, fondo de emergencia) · 1-2 Inflación e interés compuesto · 1-3 Riesgo, rentabilidad y diversificación
M2 El banco en España: 2-1 Cuentas, depósitos, Letras del Tesoro y Fondo de Garantía · 2-2 Lo que te venderán en la sucursal (fondos caros, planes de pensiones, seguros de ahorro, estructurados)
M3 Invertir de verdad: 3-1 Fondos indexados y ETF · 3-2 Acciones, bonos y cómo armar una cartera · 3-3 Fiscalidad del inversor en España (y Madrid)
M4 Más allá del banco: 4-1 Vivienda en Madrid: comprar o alquilar, hipoteca, inmobiliario como inversión · 4-2 Alternativos: arte, coches clásicos, relojes, oro, cripto, crowdfunding
M5 Criterio: 5-1 Lo que valía la pena y ya no (y lo que ahora sí) · 5-2 Conceptos transversales y casos de éxito y fracaso · 5-3 Sesgos y tu plan en siete pasos

## 3. Esquema de `lecciones/<id>.json`
```jsonc
{
  "id": "1-2", "modulo": 1, "orden": 2,
  "titulo": "Inflación e interés compuesto",          // ≤ 60 caracteres
  "idea": "Una sola frase: de qué va y qué decisión tuya cambia.",
  "escenas": [
    {
      "tipo": "portada",                               // ver §4
      "chip": "Gancho",                                // etiqueta corta del tramo (≤ 18 car.)
      "narracion": ["Frase uno.", "Frase dos."],       // lo que DICE la voz, frase a frase (ver §5)
      "visual": { ... }                                // props del tipo; los elementos llevan "en": índice de frase en la que aparecen
    }
  ],
  "principios": ["tres frases cortas", "…", "…"],      // exactamente 3
  "tarea": {"titulo": "", "pasos": ["", ""], "hecho_cuando": "criterio verificable"},   // ≤ 30 min, concreta
  "caso_madrid": {"titulo": "", "texto": "120-200 palabras, caso realista con números", "numeros": [{"etiqueta": "", "valor": ""}]},
  "quiz": [ {"pregunta": "", "opciones": ["", "", "", ""], "correcta": 0, "explicacion": "por qué, y por qué fallan las otras"} ],  // 5 o 6; al menos 3 de aplicación (escenario con números), no de memoria
  "ficha": {"titular": "", "dato_gigante": {"valor": "", "etiqueta": ""}, "bloques": [{"titulo": "", "puntos": ["", ""]}], "vale_la_pena": [""], "no_vale_la_pena": [""], "ojo": [""]},
  "glosario": [{"termino": "", "definicion": "≤ 30 palabras"}],
  "fuentes": [{"dato": "qué cifra o afirmación respalda", "fuente": "organismo o medio", "url": "", "consultado": "2026-12"}]
}
```

## 4. Tipos de escena y sus props `visual`
Regla de oro (DS Motion): la pantalla NO repite lo que dice la voz; la complementa con la cifra, la forma o la palabra clave. Textos en pantalla muy cortos. Las cifras en pantalla van en DÍGITOS ("1.500 €", "3,2 %").
Todos los elementos de listas/series aceptan `"en": n` (aparece cuando empieza la frase n de la escena; por defecto 0).

| tipo | para qué | visual |
|---|---|---|
| `portada` | apertura | `{antetitulo, titular, sub}` |
| `cifra` | un dato gigante | `{valor:"2,8 %", etiqueta, nota?, tono:"duele"|"resuelto"|"neutro", en?}` |
| `barras` | comparar 2-6 magnitudes (barras 3D) | `{titulo, unidad:"€"|"%"|"", barras:[{etiqueta, valor:Number, tono?, en?}], nota?}` |
| `curvas` | evolución en el tiempo (1-3 series) | `{titulo, ejeX:"años", unidad:"€", series:[{nombre, tono?, en?, puntos:[[x,y],…]}], marcas?:[{x, y, texto, en?}]}` — da los puntos ya calculados (5-40 por serie) |
| `reparto` | partes de un todo (anillo 3D) | `{titulo, partes:[{etiqueta, valor:Number, tono?, en?}], centro?}` |
| `comparativa` | A frente a B, antes/ahora | `{titulo?, a:{rotulo, puntos:[{texto, en?}], tono?}, b:{rotulo, puntos:[{texto, en?}], tono?}}` máx. 4 puntos por lado |
| `lista` | 2-5 ideas numeradas [ 01 ] | `{titulo, items:[{texto, detalle?, tono?, en?}]}` |
| `linea_tiempo` | hitos con fecha | `{titulo, hitos:[{fecha, texto, tono?, en?}]}` 3-6 hitos |
| `mapa_riesgo` | activos en ejes riesgo/rentabilidad | `{titulo, ejeX:"Riesgo", ejeY:"Rentabilidad esperada", puntos:[{etiqueta, x:0-10, y:0-10, tono?, en?}]}` |
| `flujo` | pasos encadenados | `{titulo, pasos:[{texto, detalle?, tono?, en?}]}` 3-6 pasos |
| `pildora` | la frase para recordar | `{texto, firma?}` ≤ 14 palabras |
| `cierre` | principios + tarea | `{principios:[{texto, en?}], tarea}` |

`tono`: `"duele"` (amarillo: coste, riesgo, error), `"resuelto"` (verde: lo que conviene), `"neutro"` (tinta). Nunca amarillo y verde en el mismo elemento. No existe rojo.

## 5. Reglas del guion (`narracion`)
- Gancho en la PRIMERA frase (una situación o un número que incomode). Nada de "bienvenido a".
- Tuteo, español de España, frases cortas, una idea por escena, analogías cotidianas. Sin jerga sin explicar.
- 9-13 escenas; 2-5 frases por escena; cada frase ≤ 220 caracteres. Total de la lección: 4.600-6.200 caracteres (≈ 5-6,5 min). Máximo absoluto 7.000.
- Escrito PARA SER LEÍDO POR UNA VOZ: cifras en palabras ("mil quinientos euros", "el tres coma dos por ciento"), sin símbolos (€, %, /, &), sin paréntesis, sin siglas impronunciables (escribe "i erre pe efe" → mejor di "el impuesto sobre la renta"; ETF → "e te efe"; TAE → "la te a e"), sin abreviaturas, sin URLs. El transcript mostrado será EXACTAMENTE este texto.
- Estructura: gancho → idea en una frase → desarrollo con ejemplo en euros → caso Madrid (breve mención) → qué vale la pena / qué no → píldora → cierre con 3 principios y tarea.
- Honestidad: educativo, no asesoramiento personalizado. Nunca prometas rentabilidades; "histórico" ≠ "garantizado". Menciona costes, impuestos y riesgo cuando hables de un producto. Nombra entidades reales solo con hechos verificables y de forma neutral.
- Datos: cada cifra factual (tipos, límites legales, tramos fiscales, comisiones típicas, rentabilidades históricas) debe verificarse con búsqueda web y constar en `fuentes` con fecha. Si un dato cambia a menudo (tipos de depósitos, Euríbor, Letras), di "a finales de dos mil veintiséis ronda…" o da rangos, y enseña DÓNDE mirarlo. Si no puedes verificar algo, no lo afirmes.
- Los ejemplos numéricos deben cuadrar aritméticamente (comprueba con código).

## 6. Sistema de diseño (AI LAB DS v2, "consola impresa")
```
--paper #F2EFE9  --paper-2 #E7E2D8  --ink #0F0F0F  --ink-2 #4A4A4A  --grey #6E6A63  --rule #D8D2C6
--yellow #F5C451 (sobre tinta)  --yellow-ink #8A5E00 (texto sobre papel)  --yellow-soft rgba(245,196,81,.14)
--green #4ADE80  --green-ink #0E6B3C  --green-soft rgba(74,222,128,.14)
```
Tipos (Google Fonts): Antonio 700 MAYÚSCULAS para titulares (lh .9, tracking -0.02em) · Six Caps para cifras gigantes y antetítulos (tracking +.12em; nunca pequeño) · Inter 300/400/600 para cuerpo. Antonio y Six Caps nunca en la misma línea.
Formas: radio 0 en todo (999px solo píldoras), filetes de 1px, sin sombras, sin degradados decorativos, sin emojis, nunca #000/#FFF, rojo prohibido. Cintillo superior y pie con filete en todas las pantallas.
Motion: entradas a golpes (`steps()`), sin easings suaves ni rebotes; las cifras aparecen ya con su valor final; palabra clave ≥ 1,2 s; cortes secos entre escenas (máx. 2 fotogramas de papel). En 3D: cámara con deriva lenta permitida, objetos que crecen por pasos.

## 7. Rúbrica de revisión (1-5; se aprueba con ≥ 4 en todo)
1 Exactitud y vigencia · 2 Audio = transcript · 3 Claridad (una idea por escena) · 4 Relevancia (qué decisión cambia) · 5 Gancho y ritmo · 6 Sincronía visual-voz · 7 Legibilidad móvil · 8 Aplicación España/Madrid · 9 Calidad del quiz · 10 Honestidad (riesgos, costes, sin promesas) · 11 Duración ≤ 8 min · 12 Coherencia entre lecciones
