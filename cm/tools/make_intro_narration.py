"""サイト紹介（CmIntro、60秒）のナレーションと場面の長さ（src/intro-timeline.json）。2026-12-23〜。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_intro_narration.py

声はほかの動画と同じ 春日部つむぎ（style 8、抑揚 1.25）。売る側の言葉（売りどき・儲かる）は使わない。
場面の長さ = 声 + 余白。余りは tail の重みで配り、合計をちょうど TOTAL 秒にする。
"""
import json
import os
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

VV = os.environ["VV"]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "public", "audio")
STYLE, TOTAL, LEAD = 8, 60.0, 0.25
# (場面, 読む文, 余りの配り方)
SCRIPT = [
    ("hook", "このカード、いくらなら買っていいの？ 出品の値段は、ばらばらだよね。", 1.0),
    ("title", "そんなときは、カドソバ！ アイカツアンコールの相場が、無料でわかるよ。", 1.0),
    ("search", "まずは、アイドルの名前で検索。ほしいカードを、タップ！", 1.6),
    ("price", "フリマで売っている値段の平均が、ひと目でわかる！", 1.2),
    ("graph", "グラフを見れば、上がったか下がったかも、すぐチェック。", 1.4),
    ("list", "気になったら、そのままメルカリやフリマへ、探しに行けるよ。", 1.4),
    ("rank", "いちばん高いカードは、どれ？ ランキングも、まいにち更新！", 1.4),
    ("mylist", "推しのカードは、ハートでマイリストへ。", 1.2),
    ("column", "相場のまとめが読める、コラムもあるよ。", 1.0),
    ("end", "ほしいカードの、いまの値段。カドソバ、アイカツで検索してね！", 1.8),
]


def main() -> None:
    ort = Onnxruntime.load_once(filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3"))
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    ln = {}
    for key, text, _ in SCRIPT:
        q = syn.create_audio_query(text, STYLE)
        q.speed_scale, q.intonation_scale = 1.12, 1.25
        q.pre_phoneme_length, q.post_phoneme_length = 0.05, 0.1
        path = os.path.join(OUT, f"narr-in-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, STYLE))
        with wave.open(path) as w:
            ln[key] = w.getnframes() / w.getframerate()
    spare = TOTAL - sum(ln.values()) - LEAD * len(SCRIPT)
    assert spare > 0, f"声だけで {TOTAL}秒をこえた: {sum(ln.values()):.1f}"
    unit = spare / sum(w for *_, w in SCRIPT)
    scenes, t = [], 0.0
    for key, _, w in SCRIPT:
        end = t + LEAD + ln[key] + w * unit
        a, b = round(t * 30), round(end * 30)
        scenes.append({"key": key, "from": a, "dur": b - a, "narr": round(ln[key] * 30)})
        t = end
        print(f"{key:7s} {a/30:5.1f}s〜 声{ln[key]:.2f}s")
    json.dump({"fps": 30, "frames": round(TOTAL * 30), "lead": round(LEAD * 30), "scenes": scenes},
              open(os.path.join(ROOT, "src", "intro-timeline.json"), "w"), indent=1)
    print("余り", round(spare, 1))


if __name__ == "__main__":
    main()
