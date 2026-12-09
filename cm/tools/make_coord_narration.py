"""「推しコーデ一式いくら？」動画（CmCoord）のナレーションと場面の長さ（src/coord-timeline.json）。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_coord_narration.py

src/coord.json（tools/make_coord_data.py が作る）から台本を作る。声は CM と同じ 春日部つむぎ（style 8）。
"""
import json
import os
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

from make_diff_narration import kanji

VV = os.environ["VV"]
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "public", "audio")
STYLE = 8
# アイドル名の読み（漢字の読み違いを防ぐ）
IDOL_READ = {
    "星宮いちご": "ほしみやいちご",
    "霧矢あおい": "きりやあおい",
    "紫吹蘭": "しぶきらん",
    "大空あかり": "おおぞらあかり",
    "氷上スミレ": "ひかみスミレ",
    "新条ひなき": "しんじょうひなき",
    "紅林珠璃": "くればやしじゅり",
    "姫石らき": "ひめいしらき",
    "音城ノエル": "おとしろノエル",
    "白樺リサ": "しらかばリサ",
}


def display_title(t: str) -> str:
    """カード名の共通の頭は「クリアネイビーコー」のように途中で切れることがあるので、区切りのいい所まで"""
    for tail in ("コー", "ドレ", "スカー"):
        if t.endswith(tail) and len(t) > len(tail) + 2:
            return t[: -len(tail)]
    return t


def main() -> None:
    data = json.load(open(os.path.join(ROOT, "src", "coord.json"), encoding="utf-8"))
    coords = data["coords"]
    for c in coords:
        c["display"] = display_title(c["title"])
    json.dump(data, open(os.path.join(ROOT, "src", "coord.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    read = lambda c: IDOL_READ.get(c["idol"], c["idol"])
    clips = [("hook", "推しコーデ、一式そろえると、いくら？")]
    for i, c in enumerate(coords):
        last = i == len(coords) - 1
        lead = "そして、" if last else ""
        clips.append((f"c{i}", f"{lead}{read(c)}の、{c['display']}。{len(c['items'])}枚そろえて、{kanji(c['total'])}円！"))
    clips.append(("end", "あなたの推しコーデはいくら？ブランドとアイドル別の一覧は、プロフィールのリンクから！"))

    ort = Onnxruntime.load_once(
        filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3")
    )
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    os.makedirs(OUT, exist_ok=True)
    L = {}
    for key, text in clips:
        q = syn.create_audio_query(text, STYLE)
        q.speed_scale = 1.2
        q.intonation_scale = 1.25
        q.pre_phoneme_length = 0.05
        q.post_phoneme_length = 0.1
        path = os.path.join(OUT, f"narr-co-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, STYLE))
        with wave.open(path) as w:
            L[key] = w.getnframes() / w.getframerate()
        print(f"{key:5s} {L[key]:.2f}s  {text}")

    scenes, t = [], 0.0
    minimum = {"hook": 3.4, "end": 5.2}
    for key, _ in clips:
        dur = round(max(minimum.get(key, 5.2), L[key] + 1.4 if key.startswith("c") else L[key] + 0.7), 2)
        scenes.append({"key": key, "start": round(t, 2), "dur": dur, "narr": round(L[key], 2)})
        t += dur
    json.dump({"fps": 30, "total": round(t, 2), "scenes": scenes},
              open(os.path.join(ROOT, "src", "coord-timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"合計 {t:.2f}s")


if __name__ == "__main__":
    main()
