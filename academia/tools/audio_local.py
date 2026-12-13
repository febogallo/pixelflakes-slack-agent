"""Narración local (voz abierta Kokoro) frase a frase + tiempos exactos + verificación con Whisper.
Uso: python tools/audio_local.py <dir_modelos> <id> [<id> ...]   (opciones por entorno: VOZ=em_alex VEL=1.0 VERIFICA=1)
Genera audio/<id>.mp3, tiempos/<id>.json y, si VERIFICA=1, tiempos/<id>.verif.json (parecido audio↔texto por frase).
El audio es una pieza intercambiable: cualquier otro proveedor solo tiene que producir los mismos dos ficheros."""
import sys, os, json, re, subprocess, unicodedata, difflib
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
MOD = sys.argv[1]; VOZ = os.environ.get('VOZ', 'em_alex'); VEL = float(os.environ.get('VEL', '1.0'))
PAUSA_FRASE, PAUSA_ESCENA, INICIO, FINAL = 0.32, 0.85, 0.5, 1.2
k = Kokoro(os.path.join(MOD, 'kokoro-v1.0.onnx'), os.path.join(MOD, 'voices-v1.0.bin'))
wh = None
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
def recorta(x, sr):
    a = np.abs(x); idx = np.where(a > 0.01)[0]
    if not len(idx): return x
    return x[max(0, idx[0] - int(.03 * sr)): min(len(x), idx[-1] + int(.08 * sr))]
for lid in sys.argv[2:]:
    L = json.load(open(os.path.join(RAIZ, 'lecciones', lid + '.json'), encoding='utf8'))
    trozos, frases, t, sr = [], [], INICIO, 24000
    trozos.append(np.zeros(int(INICIO * sr), np.float32)); verif = []
    for e, esc in enumerate(L['escenas']):
        for i, fr in enumerate(esc['narracion']):
            x, sr = k.create(fr, voice=VOZ, speed=VEL, lang='es'); x = recorta(x.astype(np.float32), sr)
            d = len(x) / sr; frases.append({'e': e, 'i': i, 't0': round(t, 3), 't1': round(t + d, 3)})
            if os.environ.get('VERIFICA', '1') == '1':
                if wh is None:
                    from faster_whisper import WhisperModel; wh = WhisperModel('small', device='cpu', compute_type='int8')
                p = subprocess.run(['ffmpeg', '-v', 'quiet', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-f', 'f32le', '-ar', '16000', '-'], input=x.tobytes(), capture_output=True).stdout
                segs, _ = wh.transcribe(np.frombuffer(p, np.float32), language='es')
                oido = ' '.join(s.text.strip() for s in segs)
                r = difflib.SequenceMatcher(None, norm(fr), norm(numeros(oido))).ratio()
                verif.append({'e': e, 'i': i, 'parecido': round(r, 3), 'texto': fr, 'oido': oido})
            pausa = PAUSA_ESCENA if i == len(esc['narracion']) - 1 else PAUSA_FRASE
            trozos += [x, np.zeros(int(pausa * sr), np.float32)]; t += d + pausa
    trozos.append(np.zeros(int(FINAL * sr), np.float32)); audio = np.concatenate(trozos); dur = len(audio) / sr
    wav = os.path.join(RAIZ, 'audio', lid + '.wav'); sf.write(wav, audio, sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11', '-ac', '1', '-ar', '44100', '-b:a', '64k', os.path.join(RAIZ, 'audio', lid + '.mp3')], check=True); os.remove(wav)
    json.dump({'dur': round(dur, 3), 'voz': 'kokoro:' + VOZ, 'frases': frases}, open(os.path.join(RAIZ, 'tiempos', lid + '.json'), 'w'), ensure_ascii=False)
    if verif:
        json.dump(verif, open(os.path.join(RAIZ, 'tiempos', lid + '.verif.json'), 'w'), ensure_ascii=False, indent=1)
        bajos = [v for v in verif if v['parecido'] < 0.9]
        print(f"{lid}: {int(dur//60)}:{int(dur%60):02d} · {len(frases)} frases · parecido medio {np.mean([v['parecido'] for v in verif]):.3f} · {len(bajos)} por debajo de 0,90")
        for v in bajos: print(f"   [{v['e']}.{v['i']}] {v['parecido']}  «{v['texto']}»\n        oído: «{v['oido']}»")
    else: print(f"{lid}: {int(dur//60)}:{int(dur%60):02d} · {len(frases)} frases")
