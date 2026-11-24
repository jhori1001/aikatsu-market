"""「買うなら今がチャンス！？」動画（CmChance）のナレーションと場面の長さ（src/chance-timeline.json）。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_chance_narration.py

src/chance.json（tools/make_chance_data.py が作る）から台本を作る。
  - hook   : 「買うなら今がチャンス！？」と、30日の最高値と比べる話
  - r10〜r4: 順位・名前・金額（30日のグラフは画面に出す）
  - r3〜r1 : 「第三位は……」→ 名前 → 金額（グラフは出さない。サイトで見てもらう）
  - end    : プロフィールのリンクへ
声は CM と同じ 春日部つむぎ（style 8、抑揚 1.25）。売る側の言葉（売りどき・儲かる）は使わない。
"""
import json
import os
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

from make_diff_narration import RANK, kanji

VV = os.environ["VV"]
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "public", "audio")
STYLE = 8
# 読み上げで区切りを入れたい名前（字幕・画面の名前はそのまま）
READ = {
    "オーロラキスキャミソール": "オーロラキス キャミソール",
    "オーロラキスリボン": "オーロラキス リボン",
    "オーロラキスドレープスカート": "オーロラキス ドレープスカート",
    "オーロラキスバレエシューズ": "オーロラキス バレエシューズ",
    "天の川コズミックワンショルダー": "天の川コズミック ワンショルダー",
    "天の川コズミックスカート": "天の川コズミック スカート",
    "天の川コズミックカチューシャ": "天の川コズミック カチューシャ",
    "天の川コズミックブーツ": "天の川コズミック ブーツ",
}
LEAD = {3: "第三位は……", 2: "第二位は……", 1: "そして第一位は……"}


def main() -> None:
    data = json.load(open(os.path.join(ROOT, "src", "chance.json"), encoding="utf-8"))
    items = sorted(data["items"], key=lambda x: -x["rank"])  # 10位 → 1位
    rd = lambda x: READ.get(x["name"], x["name"])
    clips: list[tuple[str, str]] = [
        ("hook-1", "買うなら、今がチャンス！？"),
        ("hook-2", "アイカツ パラレルのトップテン、三十日の相場をチェック！"),
    ]
    for x in items:
        r = x["rank"]
        if r > 3:
            clips.append((f"r{r}", f"{RANK[r]}！{rd(x)}、{kanji(x['price'])}円！"))
        else:
            clips += [(f"r{r}-lead", LEAD[r]), (f"r{r}-name", f"{rd(x)}！"), (f"r{r}-price", f"{kanji(x['price'])}円！")]
    clips.append(("end", "上位三枚のグラフと、全カードの相場は、プロフィールのリンクから！"))

    ort = Onnxruntime.load_once(
        filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3")
    )
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    os.makedirs(OUT, exist_ok=True)
    L: dict[str, float] = {}
    for key, text in clips:
        q = syn.create_audio_query(text, STYLE)
        q.speed_scale = 1.3 if key.startswith("r") else 1.15  # 順位のところは少し速く
        q.intonation_scale = 1.25
        q.pre_phoneme_length = 0.05
        q.post_phoneme_length = 0.1
        path = os.path.join(OUT, f"narr-ch-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, STYLE))
        with wave.open(path) as w:
            L[key] = w.getnframes() / w.getframerate()
        print(f"{key:9s} {L[key]:.2f}s  {text}")

    # 場面ごとに、どの声をいつ鳴らすか（場面の頭からの秒）
    scenes, t = [], 0.0
    def add(key: str, voices: list[tuple[str, float]], dur: float, **extra) -> None:
        nonlocal t
        scenes.append({"key": key, "start": round(t, 2), "dur": round(dur, 2),
                       "voices": [{"file": f"narr-ch-{k}.wav", "at": round(a, 2)} for k, a in voices], **extra})
        t += dur
    h2 = 0.15 + L["hook-1"] + 0.25
    add("hook", [("hook-1", 0.15), ("hook-2", h2)], max(4.0, h2 + L["hook-2"] + 0.4))
    for x in items:
        r = x["rank"]
        if r > 3:
            add(f"r{r}", [(f"r{r}", 0.15)], max(3.0, 0.15 + L[f"r{r}"] + 0.45), code=x["code"])
        else:
            name_at = 0.15 + L[f"r{r}-lead"] + (0.55 if r == 1 else 0.35)
            price_at = name_at + L[f"r{r}-name"] + 0.1
            add(f"r{r}", [(f"r{r}-lead", 0.15), (f"r{r}-name", name_at), (f"r{r}-price", price_at)],
                price_at + L[f"r{r}-price"] + (1.3 if r == 1 else 0.8), code=x["code"], name_at=round(name_at, 2), price_at=round(price_at, 2))
    add("end", [("end", 0.2)], max(5.0, 0.2 + L["end"] + 1.4))
    tl = {"fps": 30, "total": round(t, 2), "scenes": scenes}
    json.dump(tl, open(os.path.join(ROOT, "src", "chance-timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"合計 {t:.2f}s")


if __name__ == "__main__":
    main()
