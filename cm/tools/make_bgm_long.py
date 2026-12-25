"""長い動画用のBGMを一から作る（2026-12-25〜。ユーザー指示「音楽著作権ないやつに変えて」）。

    python tools/make_bgm_long.py OUT.mp3 秒数 [a|b]

サンプル音源も既存の曲も使わず、音もメロディも計算で作るので、ほかの人の権利に触れない。
a: 118BPM ハ長調（TOP30 のスライド用）／ b: 126BPM ト長調（横に流れる動画用）。8小節ごとに楽器を出し入れして、飽きないようにする。
"""
import subprocess
import sys
import wave

import numpy as np

SR = 44100
KIND = {
    # 和音は (ルートの音, 3つの音)。A と B の2つの進行を交互に使う
    "a": dict(bpm=118, key=60, A=[0, 7, 9, 5], B=[5, 7, 4, 9], seed=11),
    "b": dict(bpm=126, key=55, A=[0, 5, 9, 7], B=[9, 5, 0, 7], seed=29),
}
MINOR = {4, 9, 2}
SCALE = [0, 2, 4, 7, 9]  # 五音だけのメロディは、どの和音の上でもにごりにくい


def hz(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def adsr(n, a, d, s, r):
    t = np.arange(n) / SR
    e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / d))
    k = min(n, int(r * SR))
    e[n - k:] *= np.linspace(1, 0, k)
    return e


def harm(f, n, amps, det=0.0):
    t = np.arange(n) / SR
    return sum(a * np.sin(2 * np.pi * f * (i + 1) * (1 + det) * t) for i, a in enumerate(amps) if f * (i + 1) < 15000)


def main():
    out, sec, kind = sys.argv[1], float(sys.argv[2]), KIND[sys.argv[3] if len(sys.argv) > 3 else "a"]
    beat = 60 / kind["bpm"]
    bar, step = beat * 4, beat / 4
    N = int(sec * SR)
    L, R = np.zeros(N + SR * 4), np.zeros(N + SR * 4)
    duck = np.ones(N + SR * 4)
    rng = np.random.default_rng(kind["seed"])
    memo = {}

    def put(key, make, at, vol, pan=0.0):
        if key not in memo:
            memo[key] = make()
        x, i = memo[key], int(at * SR)
        if i >= N:
            return
        x = x[:len(L) - i]
        L[i:i + len(x)] += x * vol * (1 - max(0, pan))
        R[i:i + len(x)] += x * vol * (1 + min(0, pan))

    # くり返して覚えやすいメロディ: 2小節の形を2つ作り、少しずつ変えて使う
    motifs = []
    for _ in range(3):
        pos, m = 2, []
        for s in (0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 28):
            if rng.random() < 0.86:
                pos = int(np.clip(pos + rng.choice([-2, -1, -1, 0, 1, 1, 2]), 0, 7))
                m.append((s, pos))
        motifs.append(m)
    pent = lambda p: SCALE[p % 5] + 12 * (p // 5)
    bars = int(np.ceil(sec / bar))
    key = kind["key"]
    for b in range(bars):
        t0, sect = b * bar, (b // 8) % 6
        deg = (kind["A"] if sect in (0, 1, 3) else kind["B"])[b % 4]
        third = 3 if deg in MINOR else 4
        root = key + deg - (12 if deg > 6 else 0)
        chord = [root, root + third, root + 7]
        drums, lead, soft = sect not in (0, 3), sect in (1, 2, 4, 5), sect == 3
        last = b >= bars - 2
        for j, n in enumerate(chord + [chord[0] + 12]):  # のばす和音
            put(("pad", n), lambda n=n: (harm(hz(n), int(bar * SR), [1, .45, .25, .12, .06], .0016) + harm(hz(n), int(bar * SR), [1, .45, .25, .12, .06], -.0016)) * adsr(int(bar * SR), .12, 3, .8, .25), t0, .032, (-.5, .5, -.2, .2)[j])
        for s in (0, 6, 8, 14) if drums else (0,):  # ベース
            n, d = root - 24 + (12 if s == 14 else 0), beat * (3.6 if not drums else 1.2 if s in (0, 8) else .5)
            put(("bass", n, d), lambda n=n, d=d: np.tanh(harm(hz(n), int(d * SR), [1, .5, .2, .08]) * 1.3) * adsr(int(d * SR), .006, .5, .55, .05), t0 + s * step, .17)
        arp = [0, 1, 2, 3, 2, 1, 2, 3]
        for s in range(0, 16, 2 if not soft else 4):  # キラキラした分散和音
            n = (chord + [chord[0] + 12])[arp[(s // 2) % 8]] + 12
            put(("arp", n), lambda n=n: harm(hz(n), int(.5 * SR), [1, .35, .2, .05, .08]) * adsr(int(.5 * SR), .003, .12, 0, .1), t0 + s * step, .06, .55 if s % 4 else -.55)
        if lead and not last:  # ベルのメロディ
            m = motifs[(b // 8 + b // 2 % 2) % 3]
            for s, p in m:
                if s // 16 == b % 2:
                    n = key + 12 + pent(p) - (0 if sect != 4 else 0)
                    put(("bell", n), lambda n=n: (harm(hz(n), int(.9 * SR), [1, 0, .22, 0, .1]) + .3 * harm(hz(n) * 2.0, int(.9 * SR), [1])) * adsr(int(.9 * SR), .002, .28, .04, .2), t0 + (s % 16) * step, .085, .12)
        if drums and not last:
            for q in range(4):
                def kick():
                    t = np.arange(int(.28 * SR)) / SR
                    return np.sin(2 * np.pi * (48 * t + 95 * .035 * (1 - np.exp(-t / .035)))) * np.exp(-t / .1)
                put("kick", kick, t0 + q * beat, .36)
                i = int((t0 + q * beat) * SR)
                k = int(.2 * SR)
                if i + k < len(duck):
                    duck[i:i + k] = np.minimum(duck[i:i + k], np.linspace(.6, 1, k))

                def noise(d, lo):
                    x = np.random.default_rng(5).normal(size=int(d * 3 * SR))
                    f = np.fft.rfft(x)
                    f[np.fft.rfftfreq(len(x), 1 / SR) < lo] = 0
                    return np.fft.irfft(f, len(x)) * np.exp(-np.arange(len(x)) / SR / d)
                put("hat", lambda: noise(.035, 7000), t0 + (q + .5) * beat, .055, .25)
                if sect in (2, 5):
                    put("hat2", lambda: noise(.018, 8000), t0 + (q + .25) * beat, .025, -.3)
                    put("hat2", lambda: noise(.018, 8000), t0 + (q + .75) * beat, .025, -.3)
                if q % 2:
                    put("clap", lambda: noise(.07, 1200), t0 + q * beat, .085)
    # 広がり: 付点8分のこだま（左右で入れかえる）
    dl = int(beat * .75 * SR)
    for g in (.22, .1):
        l2, r2 = np.zeros_like(L), np.zeros_like(R)
        l2[dl:], r2[dl:] = R[:-dl], L[:-dl]
        L, R = L + l2 * g, R + r2 * g
    x = np.stack([L, R], 1)[:N] * duck[:N, None]
    f = int(3 * SR)
    x[-f:] *= np.linspace(1, 0, f)[:, None]
    x[:int(.05 * SR)] *= np.linspace(0, 1, int(.05 * SR))[:, None]
    x = np.tanh(x / np.percentile(np.abs(x), 99.7) * .8)
    print("最大", round(float(np.abs(x).max()), 3), "平均の強さ", round(float(np.sqrt((x ** 2).mean())), 3))
    with wave.open(out + ".wav", "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes((x * 30000).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", out + ".wav", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-b:a", "160k", out], check=True)
    subprocess.run(["rm", out + ".wav"])


if __name__ == "__main__":
    main()
