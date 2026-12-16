"""「前回からどれだけ動いた？」動画（CmDiff）のナレーションと場面の長さ（src/diff-timeline.json）。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_diff_narration.py

src/diff.json（tools/make_diff_data.py が作る）から取り上げるカードを決める:
  - new : 前回のTOP10にいなかったカード（いちばん上の1枚。いなければ順位をいちばん上げたカード）
  - up  : 1位以外で、値動きの上がり幅（%）がいちばん大きいカード
  - down: 順位を落としたカードのうち、下がり幅（%）がいちばん大きいもの
  - top : 1位（上がっていれば金額も言う）
声は CM と同じ 春日部つむぎ（style 8、抑揚 1.25）。売る側の言葉（売りどき・儲かる）は使わない。
"""
import datetime as dt
import json
import os
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

VV = os.environ["VV"]
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "public", "audio")
STYLE = 8
NUM = "〇一二三四五六七八九"
RANK = {i: f"{NUM[i]}位" for i in range(1, 10)} | {10: "十位"}


def kanji(n: int) -> str:
    """読み上げ用の数（1億未満の正の整数）"""
    def small(m: int) -> str:
        out = ""
        for unit, name in ((1000, "千"), (100, "百"), (10, "十")):
            d, m = divmod(m, unit)
            if d:
                out += ("" if d == 1 else NUM[d]) + name
        return out + (NUM[m] if m else "")
    man, rest = divmod(n, 10000)
    return (small(man) + "万" if man else "") + small(rest)


def pick(items: list[dict]) -> dict:
    new = next((x for x in items if x["prev_rank"] is None), None)
    if new is None:
        new = max(items, key=lambda x: (x["prev_rank"] or 99) - x["rank"])
    moved = [x for x in items if x["change"] is not None and x["rank"] != 1 and x is not new]
    up = max(moved, key=lambda x: x["change_ratio"])
    fell = [x for x in moved if x["prev_rank"] and x["rank"] > x["prev_rank"] and x is not up]
    down = min(fell, key=lambda x: x["change_ratio"]) if fell else min((x for x in moved if x is not up), key=lambda x: x["change_ratio"])
    return {"new": new, "up": up, "down": down, "top": items[0]}


def main() -> None:
    diff = json.load(open(os.path.join(ROOT, "src", "diff.json"), encoding="utf-8"))
    items = diff["items"]
    intra = bool((diff.get("span") or {}).get("prev"))
    days = 0 if intra else (dt.date.fromisoformat(diff["date"]) - dt.date.fromisoformat(diff["prev_date"])).days
    p = pick(items)
    # N日前と比べるとき（make_diff_data.py --days）は「この二週間で」のように言う
    span = diff.get("span")
    span_read = (span.get("read") or f"{kanji(days)}日") if span else None
    new, up, down, top = p["new"], p["up"], p["down"], p["top"]
    head_read = (diff.get("heading") or {}).get("read") or "アイカツ、パラレルのトップテン"

    new_line = (f"{new['name']}が、{RANK[new['rank']]}でトップテン入り！" if new["prev_rank"] is None
                else f"{new['name']}が、{RANK[new['prev_rank']]}から{RANK[new['rank']]}へ！")
    up_line = (f"{up['name']}は、{RANK[up['prev_rank']]}から{RANK[up['rank']]}へ。{kanji(up['change'])}円アップ！"
               if up["prev_rank"] and up["prev_rank"] > up["rank"] else f"{up['name']}は、{kanji(up['change'])}円アップ！")
    down_line = (f"{down['name']}は、{RANK[down['rank']]}にダウン。" if down["prev_rank"] and down["rank"] > down["prev_rank"]
                 else f"{down['name']}は、少し値下がり。")
    top_line = f"一位は{top['name']}！"
    if top["change"] and top["change"] > 0:
        top_line += (span_read if intra else "前の日から" if days == 1 else f"この{span_read}で" if span else f"{kanji(days)}日で") + f"、{kanji(top['change'])}円アップ！"
    script = [
        ("hook", (f"{head_read}。{span_read}、どう動いた？" if intra else f"{head_read}。前の日から、どう動いた？" if days == 1 else f"{head_read}。この{span_read}で、どう動いた？") if span else f"前回のパラレル、トップテン。{kanji(days)}日でどう動いた？"),
        ("chart", new_line),
        ("up", up_line),
        ("down", down_line),
        ("top", top_line),
        ("end", "全カードのグラフは、プロフィールのリンクから！次の動きもチェックしてね！"),
    ]

    ort = Onnxruntime.load_once(
        filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3")
    )
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    os.makedirs(OUT, exist_ok=True)
    lengths = {}
    for key, text in script:
        q = syn.create_audio_query(text, STYLE)
        q.speed_scale = 1.18
        q.intonation_scale = 1.25
        q.pre_phoneme_length = 0.05
        q.post_phoneme_length = 0.1
        path = os.path.join(OUT, f"narr-df-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, STYLE))
        with wave.open(path) as w:
            lengths[key] = w.getnframes() / w.getframerate()
        print(f"{key:6s} {lengths[key]:.2f}s  {text}")

    minimum = {"hook": 2.6, "chart": 5.4, "up": 4.8, "down": 3.6, "top": 4.6, "end": 4.6}
    scenes, t = [], 0.0
    for key, _ in script:
        dur = round(max(minimum[key], lengths[key] + 0.6), 2)
        scenes.append({"key": key, "start": round(t, 2), "dur": dur, "narr": lengths[key]})
        t += dur
    tl = {"fps": 30, "total": round(t, 2), "scenes": scenes, "days": days, "span_label": span["label"] if span else None,
          **{k: v["code"] for k, v in p.items()}}
    json.dump(tl, open(os.path.join(ROOT, "src", "diff-timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"合計 {t:.2f}s", {k: v["name"] for k, v in p.items()})


if __name__ == "__main__":
    main()
