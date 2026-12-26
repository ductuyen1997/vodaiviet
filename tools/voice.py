"""Thu lời thoại trong src/lines.json thành src/voice/<người>-<câu>.m4a bằng model VieNeu-TTS v3 Turbo (Apache 2.0).

Chạy trên macOS:  python3 -m venv env && env/bin/pip install vieneu==3.9.1 && env/bin/python tools/voice.py [người | người-câu ...]
Mỗi câu thu nhiều lần, giữ bản giống các bản còn lại nhất: bản đọc sai hay thừa tiếng sẽ lạc loài và bị loại.
"""
import json, os, subprocess, sys, tempfile
import librosa, numpy as np, soundfile as sf
from vieneu import Vieneu

SR, TAKES = 48000, 5
LOW = 'hèo' # câu kết bằng tiếng này thì soi thêm dấu huyền
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')
# giọng có sẵn của model; pitch > 1 là đọc cao và nhanh hơn (giọng trẻ con)
CAST = {
    'mc': ('Minh Đức', 1), 'lam': ('Hải Đăng', 1), 'som': ('Quang Sơn', 1), 'tu': ('Adam', 1.04), 'bay': ('Thái Sơn', 0.95), 'kha': ('Adam bựa', 1.05),
    'ken': ('Quốc Tuấn', 1), 'ong': ('Thiền Tâm Đức', 0.97), 'dode': ('Xuân Vĩnh', 1), 'sude': ('Ngọc Huyền', 1.17), 'de': ('Phạm Tuyên', 1.05),
    'dev': ('Đức Trí', 1.04), 'may': ('Mỹ Duyên', 1.02), 'hip': ('Thanh Bình', 1.06), 'robo': ('Minh Triết', 0.93),
    'tuong': ('Quang Sơn', 0.95), 'hoi': ('Minh Triết', 0.97), 'quan': ('Thiện Minh', 0.95), 'vua': ('Minh Đức', 0.9), # vua không dùng Quang Sơn: giọng này đọc "hèo" thành "heo"
}

def metal(x):
    """giọng robot: rung theo sóng 55 Hz và vọng ngắn như trong ống sắt"""
    t = np.arange(len(x)) / SR; y = x * (0.45 + 0.55 * np.sign(np.sin(2 * np.pi * 55 * t)) * np.abs(np.sin(2 * np.pi * 55 * t)) ** 0.4)
    out = y.copy()
    for ms, g in ((7, 0.55), (13, 0.4), (21, 0.25)): d = int(SR * ms / 1000); out[d:] += g * y[:-d]
    return out.astype(np.float32)

def trim(x):
    """bỏ khoảng lặng đầu cuối, và tiếng rớt lại sau một quãng nghỉ dài"""
    parts = librosa.effects.split(x, top_db=32, frame_length=1024, hop_length=256)
    if not len(parts): return x[:0]
    keep = [parts[0]]
    for a, b in parts[1:]:
        if a - keep[-1][1] > 0.45 * SR: break
        keep.append((a, b))
    a, b = max(0, keep[0][0] - 480), min(len(x), keep[-1][1] + 2400)
    y = x[a:b].copy(); n = min(240, len(y) // 4); m = min(1900, len(y) // 4)
    y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m)
    return y

def feat(x):
    m = librosa.feature.mfcc(y=librosa.resample(x, orig_sr=SR, target_sr=16000), sr=16000, n_mfcc=14, n_fft=512, hop_length=160)[1:]
    return (m - m.mean(1, keepdims=True)) / (m.std(1, keepdims=True) + 1e-5)

def far(a, b):
    D, path = librosa.sequence.dtw(a, b); return D[-1, -1] / len(path)

def sunk(x):
    """tiếng cuối mang dấu huyền phải thấp hơn cả câu và đi xuống, không thì nghe thành thanh ngang; trả về điểm phạt"""
    f, _, _ = librosa.pyin(librosa.resample(x, orig_sr=SR, target_sr=16000), fmin=50, fmax=420, sr=16000, frame_length=1024, hop_length=160)
    g = f[-36:]; g = g[~np.isnan(g)]
    if len(g) < 9: return 9
    n = len(g) // 3; mid = np.nanmedian(f); a, b, c = (np.median(v) / mid for v in (g[:n], g[n:2 * n], g[2 * n:]))
    return max(0, a - 0.95) * 20 + max(0, b - 0.9) * 20 + max(0, c - a + 0.08) * 20

def level(x):
    """san đều to nhỏ trong câu để tiếng cuối không chìm"""
    e = np.sqrt(np.convolve(x ** 2, np.hanning(int(SR * 0.16)) / (SR * 0.08), 'same')); e = np.maximum(e, e.max() * 0.18)
    return x * (e.max() / e) ** 0.6

def pick(takes, words):
    """điểm = khác các bản kia bao nhiêu + dài ngắn lệch bao nhiêu so với số tiếng"""
    n = len(words.replace('!', ' ').replace(',', ' ').split()); F = [feat(t) for t in takes]; out = []
    for i, t in enumerate(takes):
        per = len(t) / SR / n; odd = max(0, 0.13 - per) * 30 + max(0, per - (0.42 if n > 1 else 0.75)) * 8
        out.append(np.mean([far(F[i], F[j]) for j in range(len(takes)) if j != i]) + odd)
    return int(np.argmin(out)), out

def main():
    lines = json.load(open(os.path.join(SRC, 'lines.json'), encoding='utf8')); only = sys.argv[1:]; tts = Vieneu()
    for who, said in lines.items():
        voice, pitch = CAST[who]
        for key, words in said.items():
            if only and who not in only and f'{who}-{key}' not in only: continue
            takes = [t for t in (trim(np.asarray(tts.infer(words, voice=voice), dtype=np.float32)) for _ in range(TAKES * (2 if words.rstrip('!.').endswith(LOW) else 1))) if len(t) > 0.12 * SR]
            i, score = pick(takes, words); low = words.rstrip('!.').endswith(LOW)
            if low: score = [a + sunk(t) for a, t in zip(score, takes)]; i = int(np.argmin(score))
            x = level(takes[i]) if low else takes[i]
            if pitch != 1: x = librosa.resample(x, orig_sr=SR * pitch, target_sr=SR)
            if who == 'robo': x = metal(x)
            x = np.tanh(x / np.abs(x).max() * 1.5); loud = np.sqrt(np.mean(x[np.abs(x) > 0.05] ** 2)); x = x * min(0.95 / np.abs(x).max(), 0.24 / loud)
            with tempfile.TemporaryDirectory() as tmp:
                sf.write(f'{tmp}/a.wav', x, SR, subtype='PCM_16')
                subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', f'{tmp}/a.wav', os.path.join(SRC, 'voice', f'{who}-{key}.m4a')], check=True)
            print(f'{who}-{key}'.ljust(13), f'{len(x) / SR:.2f}s', 'các bản', ' '.join(f'{len(t) / SR:.2f}' for t in takes), f'điểm {score[i]:.2f} (tệ nhất {max(score):.2f})', words, flush=True)

if __name__ == '__main__': main()
