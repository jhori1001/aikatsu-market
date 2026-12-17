"""相場ランキング動画（CmRankLive）の声と場面の長さ（src/rank-timeline.json）。2026-12-16〜。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_rank_narration.py

src/rank.json（tools/make_rank_data.py が作る）を読む。声は 春日部つむぎ（style 8）。
3位〜1位は「第3位は、」「名前！」「金額！」を別々に作り、名前と金額が出るところ（reveal）を声に合わせる。
"""
import json
import os
import sys
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_diff_narration import kanji  # noqa: E402

VV = os.environ["VV"]
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "public", "audio")
STYLE = 8
FPS = 30
GAP = 0.25


def main() -> None:
    d = json.load(open(os.path.join(ROOT, "src", "rank.json"), encoding="utf-8"))
    items = d["items"]
    n = len(items)
    # (ファイル名, 文, 場面の番号) 場面: 0 タイトル, 1 いちばん下の順位 … n 1位, n+1 検索
    parts = [("rl-0", f"アイカツ！アンコール、{d['read']}！", 0)]
    for k, it in enumerate(reversed(items), start=1):
        r = it["rank"]
        price = f"{kanji(it['price'])}円！"
        # 同じ名前の通常版とパラレル版が並ぶので、パラレルは声でも言う（2026-12-17）
        nm = f"パラレルの{it['name']}" if it.get("parallel") else it["name"]
        if r <= 3:
            lead = "そして第一位は……" if r == 1 else f"第{kanji(r)}位は、"
            parts += [(f"rl-{r}-a", lead, k), (f"rl-{r}-b", f"{nm}！", k), (f"rl-{r}-c", price, k)]
        else:
            parts.append((f"rl-{r}", f"{kanji(r)}位！{nm}、{price}", k))
    parts.append(("rl-end", "値動きは、カドソバ アイカツで検索してね！", n + 1))

    ort = Onnxruntime.load_once(
        filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3")
    )
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    os.makedirs(OUT, exist_ok=True)
    t = 0.3
    lines, scene_at, reveal = [], {}, {}
    for key, text, scene in parts:
        q = syn.create_audio_query(text, STYLE)
        q.speed_scale = 1.18
        q.intonation_scale = 1.25
        q.pre_phoneme_length = 0.05
        q.post_phoneme_length = 0.1
        path = os.path.join(OUT, f"narr-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, STYLE))
        with wave.open(path) as w:
            length = w.getnframes() / w.getframerate()
        if scene not in scene_at:
            if scene > 0:
                t += 0.35  # 場面の切り替えの間
            scene_at[scene] = round(t, 2)
        if key.endswith("-b") or key.endswith("-c"):
            r = int(key.split("-")[1])
            # 場面の頭からのフレーム（名前・金額を出すところ）
            reveal.setdefault(r, {})["name" if key.endswith("-b") else "price"] = round((t - scene_at[scene]) * FPS)
        lines.append({"at": round(t, 2), "text": text, "file": f"narr-{key}.wav", "noSub": key != "rl-end"})
        t += length + (0.45 if key.endswith("-a") else GAP)
        print(f"{key:8s} {length:.2f}s  {text}")
    total = round(t + 3.0, 2)
    at = [scene_at[i] for i in range(n + 2)]
    # 確かめ用の写真（sns/make_post.py の stills）が使う場面の一覧
    scenes = [{"key": "title" if i == 0 else "end" if i == n + 1 else f"rank{n + 1 - i}", "start": at[i],
               "dur": round((at[i + 1] if i + 1 < len(at) else total) - at[i], 2)} for i in range(len(at))]
    tl = {"fps": FPS, "total": total, "scene_at": at, "scenes": scenes, "lines": lines, "reveal": reveal}
    json.dump(tl, open(os.path.join(ROOT, "src", "rank-timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"合計 {total}s")


if __name__ == "__main__":
    main()
