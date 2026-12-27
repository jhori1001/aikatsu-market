"""サイト紹介（CmIntro、約40秒）のナレーションと場面の長さ（src/intro-timeline.json）。2026-12-23〜。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_intro_narration.py

声はほかの動画と同じ 春日部つむぎ（style 8、抑揚 1.25）。売る側の言葉（売りどき・儲かる）は使わない。
場面の長さ = 声 + 余白（秒）。cues は区切りごとの声の始まり（フレーム、場面の頭から）。
「広告なし」とは言わない（メルカリ・Amazon の広告リンクがあるため）。言えるのは「画面をふさぐ広告なし」まで。
"""
import json
import os
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

VV = os.environ["VV"]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "public", "audio")
STYLE, SPEED, LEAD = 8, 1.18, 0.13
# (場面, 読む文, 声のあとの余白・秒)
SCRIPT = [
    ("hook", "アイカツカードの金額を見るなら、ココ！", 0.6),
    ("title", "カドソバ！ アイカツアンコールの相場が、無料でわかる！ 画面をふさぐ広告も、なし！", 0.6),
    ("search", "アイドルの名前で検索して、ほしいカードをタップ！", 0.75),
    ("price", "フリマで売っている値段の平均が、ひと目でわかる！", 0.75),
    ("graph", "上がったか下がったかも、グラフですぐチェック！", 0.95),
    ("list", "気になったら、すぐにメルカリやフリマへ！", 1.1),
    ("rank", "いちばん高いカードは、どれ？ ランキングも、まいにち更新！", 0.9),
    ("mylist", "推しのカードは、ハートでマイリストへ！", 0.7),
    ("end", "カードの金額を見るなら、カドソバ！ カドソバ、アイカツで、検索してね！", 1.7),
]


def main(script=SCRIPT, pre="in", name="intro") -> None:
    """ほかの動画（make_update_narration.py）からも使う。pre は音のファイル名、name は timeline の名前"""
    ort = Onnxruntime.load_once(filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3"))
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    ln, cues = {}, {}
    for key, text, _ in script:
        q = syn.create_audio_query(text, STYLE)
        q.speed_scale, q.intonation_scale = SPEED, 1.25
        q.pre_phoneme_length, q.post_phoneme_length = 0.05, 0.1
        t, cues[key] = q.pre_phoneme_length, []
        for ap in q.accent_phrases:
            cues[key].append(round((LEAD + t / SPEED) * 30))
            for mo in [vars(m) if not isinstance(m, dict) else m for m in [*ap.moras, *([ap.pause_mora] if ap.pause_mora else [])]]:
                t += (mo["consonant_length"] or 0) + mo["vowel_length"]
        print(key, list(zip(cues[key], q.kana.replace("、", "/").split("/"))))
        path = os.path.join(OUT, f"narr-{pre}-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, STYLE))
        with wave.open(path) as w:
            ln[key] = w.getnframes() / w.getframerate()
    scenes, t = [], 0.0
    for key, _, w in script:
        end = t + LEAD + ln[key] + w
        a, b = round(t * 30), round(end * 30)
        scenes.append({"key": key, "from": a, "dur": b - a, "narr": round(ln[key] * 30), "cues": cues[key]})
        t = end
        print(f"{key:7s} {a/30:5.1f}s〜 声{ln[key]:.2f}s")
    json.dump({"fps": 30, "frames": round(t * 30), "lead": round(LEAD * 30), "scenes": scenes},
              open(os.path.join(ROOT, "src", f"{name}-timeline.json"), "w"), indent=1)
    print("合計", round(t, 1), "秒")


if __name__ == "__main__":
    main()
