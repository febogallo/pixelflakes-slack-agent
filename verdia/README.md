# Verdia

Verdia es una app web móvil (PWA) para cuidar plantas. Haces una foto y Verdia te dice qué planta es, qué le pasa y cuándo regarla. El calendario de cuidados se ajusta a tu casa, a la estación y al tiempo que va a hacer. Te acompaña **Moss**, una bolita de musgo con un brote en la cabeza que recuerda tu jardín y te habla en tu idioma (inglés o español).

La especificación completa está en [`docs/SPEC.md`](docs/SPEC.md).

## Funciones

- **Identificación por foto** (1 a 3 fotos): nombre común y científico, nivel de confianza, hasta 3 alternativas y una ficha de cuidados.
- **Diagnóstico de enfermedades**: problemas detectados, plan de tratamiento paso a paso que se añade al calendario, y seguimiento en la pestaña Salud de la planta.
- **Escáneres rápidos**: mala hierba o flor silvestre, ¿necesita agua? (tierra o planta) y **toxicidad** para mascotas y niños, con un recuadro de "Si alguien la ha comido" y teléfonos de emergencia.
- **Medidor de luz** con la cámara (o el `AmbientLightSensor` si existe) y selector manual cuando no hay cámara. La calibración se guarda.
- **Calendario de cuidados inteligente**: riego, abono, pulverizado, poda, giro y trasplante. Tiene en cuenta la estación, la maceta, la luz, el tipo de espacio y el pronóstico (Open-Meteo): retrasa el riego si va a llover y lo adelanta con calor o aire seco. Es código determinista, sin IA.
- **Varios jardines** (habitación, oficina, invernadero, balcón, jardín exterior), diario de fotos e historial de cuidados.
- **Chat con Moss** con historial guardado y memoria del jardín. Moss propone registrar cuidados ("He regado a Monty") y solo los apunta cuando pulsas **Confirmar**.
- **Nota diaria de Moss**, **búsqueda global**, **lista de deseos** y **Recuerdos** (hitos con celebración y tarjeta PNG para compartir).
- **Ejemplo sin cámara** (`/demo`): una Monstera enferma para ver la app en 30 segundos. No gasta cuota y no llama a la IA.
- **Premium de demostración**: cuotas gratuitas semanales y una pantalla de suscripción simulada (no se cobra nada).
- **Exportar / importar** todos los datos en JSON y **borrar todo**.
- Interfaz en **inglés y español**, modo claro y oscuro, y funciona sin conexión para todo lo local.

## Arquitectura

Monorepo con workspaces de npm:

```
verdia/
├── server/   Express 4 + @anthropic-ai/sdk + zod (TypeScript, tsx). Puerto 8787.
├── web/      Vite + React 18 + TypeScript + react-router 6, PWA (manifest + service worker).
└── docs/     SPEC.md
```

- **Servidor (`server/`)**: una API JSON fina sobre Claude (`claude-opus-5-5`) con salidas estructuradas (JSON Schema) para identificar, diagnosticar, los escáneres, la ficha de cuidados, la búsqueda y la nota diaria. El chat usa streaming y lo reenvía al navegador como Server-Sent Events, con la herramienta `propose_care_log`. También hace de proxy del tiempo y la geocodificación de Open-Meteo. **No guarda datos de usuario.** Valida cada petición con zod, limita el tamaño (12 MB) y la frecuencia por IP, y trata las negativas del modelo (`REFUSED`).
- **Web (`web/`)**: todos los datos viven en el navegador. Las entidades van en IndexedDB (`idb`) y los ajustes y la cuota en `localStorage`. El motor de cuidados (`web/src/domain/care/`) es una función pura con tests. Las imágenes se reducen a 1568 px como máximo, se recodifican en JPEG 0,85 (sin EXIF) y se envían en base64.
- **Modo mock**: sin clave de API el servidor responde con datos de ejemplo realistas (en inglés y español). Con la cabecera `x-verdia-mock-scenario` se pueden forzar casos como `uncertain`, `not_plant`, `healthy`, `refusal`, `upstream_error` o `invalid`.

## Cómo ejecutarla

Requisitos: Node 22 (ver `.nvmrc`).

```bash
cd verdia
npm install
npm run dev
```

`npm run dev` arranca a la vez el servidor (http://localhost:8787) y la web de Vite (http://localhost:5173, con proxy de `/api` al servidor). Abre http://localhost:5173 en el navegador o en el móvil (misma red).

### Modo real (con IA) o modo mock

- **Modo real**: copia `.env.example` a `verdia/.env` y pon tu clave:

  ```bash
  cp .env.example .env
  # edita .env y rellena ANTHROPIC_API_KEY=...
  ```

- **Modo mock**: si no hay `ANTHROPIC_API_KEY` (o si `MOCK=1`), el servidor arranca en modo mock y lo indica en el log ("MOCK mode"). Todas las pantallas funcionan con respuestas de ejemplo. `MOCK_WEATHER=1` simula también el tiempo.

### Producción local

```bash
npm run build                      # compila server (tipos) y web/dist
npm run start -w server            # sirve la API y, si existe, web/dist
```

## Tests

```bash
npm test -w server                 # vitest + supertest, en modo mock, sin red
cd web
npm test                           # tests unitarios (motor de cuidados, cuota, chat, IndexedDB...)
npm run build                      # tsc -b + vite build
npx playwright test --trace off    # smoke e2e con el servidor mock y viewport móvil
```

`npm run typecheck` en la raíz comprueba los tipos de los dos paquetes. El e2e levanta solo el servidor mock y `vite preview`; no necesita clave.

## Limitaciones conocidas

- **Los recordatorios solo funcionan con la pestaña (o la PWA instalada) abierta.** No hay notificaciones push en segundo plano en esta versión. En iOS solo funcionan con la PWA instalada (iOS 16.4 o superior).
- **El premium es una simulación.** No hay pagos ni datos de tarjeta, y las cuotas se controlan solo en el cliente (se pueden saltar).
- **Los datos se guardan solo en este dispositivo** (IndexedDB y `localStorage`). No hay cuentas ni sincronización: usa *Ajustes → Exportar* para hacer copias de seguridad. Si borras los datos del navegador, se pierden.
- El medidor de luz con cámara es una estimación (±1 banda), porque las cámaras ajustan la exposición solas.
- Los resultados de la IA son orientativos. Para una intoxicación, llama a un veterinario, a un médico o al servicio de toxicología.
