"""Narración con ElevenLabs (Eleven v4) escena a escena + tiempos por frase desde la alineación por carácter
+ verificación con Whisper frase a frase.

Uso: python tools/audio_eleven.py <id> [<id> ...]
Entorno: ELEVENLABS_API_KEY (obligatoria), CACHE=<carpeta para las tomas por escena> (por defecto ../_cache_voz),
         VERIFICA=1, FFMPEG=ffmpeg.
Genera audio/<id>.mp3, tiempos/<id>.json y tiempos/<id>.verif.json, con el mismo formato que audio_local.py.
Las tomas por escena se guardan en caché por huella de texto+voz+modelo+ajustes: repetir solo cobra lo que cambió."""
import base64, concurrent.futures as cf, difflib, hashlib, json, os, re, subprocess, sys, unicodedata, urllib.error, urllib.request
import numpy as np

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
KEY = os.environ['ELEVENLABS_API_KEY']
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
CACHE = os.environ.get('CACHE', os.path.join(RAIZ, '..', '_cache_voz'))
VOZ = {'id': 'eZxqQzb5CuYo3Kl6EXfZ', 'nombre': 'Sofia'}           # Voice Library, español peninsular, joven
MODELO = 'eleven_v4'
AJUSTES = {'stability': 0.45, 'similarity_boost': 0.8}
# Indicación de entrega (no se lee en voz alta): fija acento de Madrid y tono de explicadora cercana.
TAG = '[Young woman in her late twenties, warm and friendly explainer, Castilian Spanish accent from Madrid, Spain] '
SR = 44100
PAUSA_ESCENA, INICIO, FINAL = 0.85, 0.5, 1.2


def api_tts(texto):
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOZ['id']}/with-timestamps?output_format=mp3_44100_192",
        data=json.dumps({'text': texto, 'model_id': MODELO, 'voice_settings': AJUSTES}).encode(),
        headers={'xi-api-key': KEY, 'Content-Type': 'application/json'}, method='POST')
    for intento in range(4):
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503) and intento < 3:
                import time; time.sleep(5 * (intento + 1)); continue
            raise RuntimeError(f'TTS {e.code}: {e.read()[:300]!r}')


def toma(texto):
    """Devuelve (ruta_mp3, alineación) de una escena, usando la caché si existe."""
    os.makedirs(CACHE, exist_ok=True)
    h = hashlib.sha1(json.dumps([texto, VOZ['id'], MODELO, AJUSTES], ensure_ascii=False).encode()).hexdigest()[:16]
    mp3, js = os.path.join(CACHE, h + '.mp3'), os.path.join(CACHE, h + '.json')
    if not (os.path.exists(mp3) and os.path.exists(js)):
        r = api_tts(texto)
        open(mp3, 'wb').write(base64.b64decode(r['audio_base64']))
        json.dump(r['alignment'], open(js, 'w', encoding='utf8'), ensure_ascii=False)
    return mp3, json.load(open(js, encoding='utf8'))


def decodifica(ruta):
    p = subprocess.run([FFMPEG, '-v', 'quiet', '-i', ruta, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).copy()


def tiempos_frases(frases, al):
    """Localiza cada frase en la secuencia alineada y devuelve [(t0, t1)] relativos a la toma."""
    chars, ini, fin = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
    s, out, cur = ''.join(chars), [], 0
    for fr in frases:
        k = s.find(fr, cur)
        if k < 0:
            raise RuntimeError(f'frase no encontrada en la alineación: {fr[:60]}')
        out.append((ini[k], fin[k + len(fr) - 1])); cur = k + len(fr)
    return out


def norm(s):
    s = unicodedata.normalize('NFD', s.lower()); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9ñ ]+', ' ', s).split()


def numeros(s):
    from num2words import num2words
    s = s.replace('%', ' por ciento').replace('€', ' euros')
    def f(m):
        t = m.group(0)
        try:
            if re.fullmatch(r'\d{1,3}(\.\d{3})+', t): return num2words(int(t.replace('.', '')), lang='es')
            if ',' in t: a, b = t.split(','); return num2words(int(a.replace('.', '')), lang='es') + ' coma ' + num2words(int(b), lang='es')
            return num2words(int(t), lang='es')
        except Exception: return t
    return re.sub(r'\d[\d.,]*\d|\d', f, s)


wh = None
for lid in sys.argv[1:]:
    L = json.load(open(os.path.join(RAIZ, 'lecciones', lid + '.json'), encoding='utf8'))
    textos = [TAG + ' '.join(esc['narracion']) for esc in L['escenas']]
    with cf.ThreadPoolExecutor(3) as ex:
        tomas = list(ex.map(toma, textos))
    trozos, frases, verif, t = [np.zeros(int(INICIO * SR), np.float32)], [], [], INICIO
    for e, (esc, (mp3, al)) in enumerate(zip(L['escenas'], tomas)):
        x = decodifica(mp3)
        tf = tiempos_frases(esc['narracion'], al)
        a = max(0.0, tf[0][0] - 0.06); b = min(len(x) / SR, tf[-1][1] + 0.25)   # recorta silencios de los bordes
        x = x[int(a * SR):int(b * SR)]
        for i, (t0, t1) in enumerate(tf):
            frases.append({'e': e, 'i': i, 't0': round(t + t0 - a, 3), 't1': round(t + t1 - a, 3)})
            if os.environ.get('VERIFICA', '1') == '1':
                if wh is None:
                    from faster_whisper import WhisperModel; wh = WhisperModel('small', device='cpu', compute_type='int8')
                seg = x[int(max(0, t0 - a - 0.05) * SR):int((t1 - a + 0.12) * SR)]
                p = subprocess.run([FFMPEG, '-v', 'quiet', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-f', 'f32le', '-ar', '16000', '-'],
                                   input=seg.tobytes(), capture_output=True).stdout
                segs, _ = wh.transcribe(np.frombuffer(p, np.float32), language='es')
                oido = ' '.join(s.text.strip() for s in segs)
                fr = esc['narracion'][i]
                r = difflib.SequenceMatcher(None, norm(fr), norm(numeros(oido))).ratio()
                verif.append({'e': e, 'i': i, 'parecido': round(r, 3), 'texto': fr, 'oido': oido})
        trozos += [x, np.zeros(int(PAUSA_ESCENA * SR), np.float32)]; t += len(x) / SR + PAUSA_ESCENA
    trozos[-1] = np.zeros(int(FINAL * SR), np.float32); t += FINAL - PAUSA_ESCENA
    audio = np.concatenate(trozos); dur = len(audio) / SR
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-af', 'highpass=f=80,loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', str(SR), '-ac', '1', '-b:a', '96k',
                    os.path.join(RAIZ, 'audio', lid + '.mp3')], input=audio.tobytes(), check=True)
    json.dump({'dur': round(dur, 3), 'voz': f"elevenlabs:{MODELO}:{VOZ['nombre']}", 'frases': frases},
              open(os.path.join(RAIZ, 'tiempos', lid + '.json'), 'w', encoding='utf8'), ensure_ascii=False)
    if verif:
        json.dump(verif, open(os.path.join(RAIZ, 'tiempos', lid + '.verif.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
        bajos = [v for v in verif if v['parecido'] < 0.9]
        print(f"{lid}: {int(dur // 60)}:{int(dur % 60):02d} · {len(frases)} frases · parecido medio {np.mean([v['parecido'] for v in verif]):.3f} · {len(bajos)} por debajo de 0,90", flush=True)
        for v in bajos:
            print(f"   [{v['e']}.{v['i']}] {v['parecido']}  «{v['texto']}»\n        oído: «{v['oido']}»", flush=True)
    else:
        print(f"{lid}: {int(dur // 60)}:{int(dur % 60):02d} · {len(frases)} frases", flush=True)
