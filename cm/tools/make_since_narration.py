"""「稼働日に買ってたら？」動画（CmSince）のナレーションと場面の長さ（src/since-timeline.json）。2026-12-12〜。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_since_narration.py

声は 春日部つむぎ（style 8、抑揚 1.25）。売る側の言葉（売りどき・儲かる）は使わない。
"""
import datetime as dt
import json
import os
import wave

from make_diff_narration import STYLE, VV, kanji
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "public", "audio")


def yen(n: int) -> str:
    return f"{kanji(n)}円"


def kind(r: dict) -> str:
    return "パラレル" if r["parallel"] else "通常版"


def main() -> None:
    d = json.load(open(os.path.join(ROOT, "src", "since.json"), encoding="utf-8"))
    up, down, n = d["up"], d["down"], d["counts"]
    s = dt.date.fromisoformat(d["start"])
    script = [("hook", f"{kanji(s.month)}月の終わりに買ってたら、いまいくら？今の値段と、くらべてみた！")]
    for i, r in reversed(list(enumerate(up))):
        pct = f"{kanji(round(r['change_ratio']))}パーセントアップ！"
        if i == 0:
            times = r["to"] / r["from"]
            pct = "ほぼ二倍！" if 1.85 <= times < 2.15 else pct
            script.append((f"up{i + 1}", f"一位は、{r['name']}の{kind(r)}！{yen(r['from'])}が、{yen(r['to'])}。{pct}"))
        else:
            script.append((f"up{i + 1}", f"{kanji(i + 1)}位、{r['name']}の{kind(r)}。{yen(r['from'])}から、{yen(r['to'])}。{pct}"))
    script.append(("count", f"でも、上がったのは{kanji(n['all'])}枚中、たった{kanji(n['up'])}枚。{kanji(n['down'])}枚は値下がりしてるよ。"))
    for i, r in enumerate(down):
        half = r["change_ratio"] <= -45
        tail = "ほぼ半額！" if half else f"{kanji(round(-r['change_ratio']))}パーセントダウン。"
        script.append((f"down{i + 1}", f"{r['name']}の{kind(r)}は、{yen(r['from'])}から、{yen(r['to'])}。{tail}"))
    script.append(("end", "通常版は、いまが集めどきかも？全カードのグラフは、プロフィールのリンクから！"))

    ort = Onnxruntime.load_once(
        filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3")
    )
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    os.makedirs(OUT, exist_ok=True)
    scenes, t = [], 0.0
    minimum = {"hook": 3.2, "count": 4.0, "end": 4.6}
    for key, text in script:
        q = syn.create_audio_query(text, STYLE)
        q.speed_scale = 1.18
        q.intonation_scale = 1.25
        q.pre_phoneme_length = 0.05
        q.post_phoneme_length = 0.1
        path = os.path.join(OUT, f"narr-sc-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, STYLE))
        with wave.open(path) as w:
            length = w.getnframes() / w.getframerate()
        dur = round(max(minimum.get(key, 3.6), length + 0.6), 2)
        scenes.append({"key": key, "start": round(t, 2), "dur": dur, "narr": length, "text": text})
        t += dur
        print(f"{key:6s} {length:.2f}s  {text}")
    json.dump({"fps": 30, "total": round(t, 2), "scenes": scenes}, open(os.path.join(ROOT, "src", "since-timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"合計 {t:.2f}s")


if __name__ == "__main__":
    main()
