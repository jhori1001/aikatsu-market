"""「アイドル紹介」動画（CmIdol）のナレーションと場面の長さ（src/idol-timeline.json）。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_idol_narration.py

src/idol.json（tools/make_idol_data.py が作る）から台本を作る。声は CM と同じ 春日部つむぎ（style 8）。
"""
import json
import os
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

from make_coord_narration import IDOL_READ, display_title
from make_diff_narration import kanji

VV = os.environ["VV"]
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "public", "audio")
STYLE = 8
READ = {**IDOL_READ, "有栖川おとめ": "ありすがわおとめ", "天羽まどか": "あまはまどか", "黒沢凛": "くろさわりん", "藤原みやび": "ふじわらみやび"}
TITLE_READ = {"羽衣プリンセス": "はごろもプリンセス", "天の川コズミック": "あまのがわコズミック"}


def main() -> None:
    p = os.path.join(ROOT, "src", "idol.json")
    d = json.load(open(p, encoding="utf-8"))
    d["display"] = display_title(d["title"])
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    who = READ.get(d["idol"], d["idol"])
    title = TITLE_READ.get(d["display"], d["display"])
    n, top = len(d["parallel"]), d["top"]
    many = n > 1
    r = top["change_ratio"]
    move = "ほとんど変わってないよ" if abs(r) < 3 else f"{kanji(abs(r))}パーセント{'上がった' if r > 0 else '下がった'}よ"
    clips = [
        ("hook", f"{who}のカード、いまいくら？"),
        ("normal", f"代表コーデは、{title}。通常版は、{f'{n}枚そろえて' if many else ''}{kanji(d['normal_total'])}円！"),
        ("para", f"じゃあ、パラレルだと？{f'{n}枚で、' if many else 'なんと、'}{kanji(d['parallel_total'])}円！"),
        ("graph", f"{'いちばん高い1枚の' if many else 'パラレルの'}値動きはこちら。{kanji(top['days'])}日前から、{move}。"),
        ("end", "ほかのカードとグラフは、プロフィールのリンクから！次に見たいアイドルを、コメントで教えてね！"),
    ]
    ort = Onnxruntime.load_once(
        filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3")
    )
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    os.makedirs(OUT, exist_ok=True)
    minimum = {"hook": 3.2, "normal": 5.4, "para": 5.4, "graph": 5.6, "end": 5.6}
    scenes, t = [], 0.0
    for key, text in clips:
        q = syn.create_audio_query(text, STYLE)
        q.speed_scale = 1.2
        q.intonation_scale = 1.25
        q.pre_phoneme_length = 0.05
        q.post_phoneme_length = 0.1
        path = os.path.join(OUT, f"narr-id-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, STYLE))
        with wave.open(path) as w:
            sec = w.getnframes() / w.getframerate()
        dur = round(max(minimum[key], sec + 0.9), 2)
        scenes.append({"key": key, "start": round(t, 2), "dur": dur, "narr": round(sec, 2)})
        t += dur
        print(f"{key:6s} {sec:.2f}s  {text}   [{''.join(m.text for ph in q.accent_phrases for m in ph.moras)}]")
    json.dump({"fps": 30, "total": round(t, 2), "scenes": scenes},
              open(os.path.join(ROOT, "src", "idol-timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"合計 {t:.2f}s")


if __name__ == "__main__":
    main()
