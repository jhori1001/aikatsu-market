"""YouTube 用の横長動画「2弾 高いカード TOP30」（CmRow2。カードが右から左へ流れる）のデータ・声・位置。2026-12-25〜。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_row2.py <coldata.json>

30位から1位まで横に並べ、同じ速さで流す。10位からは名前と値段を声で読むので、声が重ならない幅をとる。
"""
import json
import os
import sys
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

from make_diff_narration import kanji
from make_slide30 import IDOL, OUT, READ, ROOT, VV, art

SPEED = 170  # 1秒に流れる px
IDOL = {**IDOL, "紫吹蘭": "シブキラン", "有栖川おとめ": "アリスガワオトメ"}


def main() -> None:
    d = json.load(open(sys.argv[1], encoding="utf-8"))
    cs = sorted([c for c in d["cards"] if c["current"] and c["set"] == "E2"], key=lambda c: -c["current"])[:30]
    items = []
    for i, c in enumerate(cs):
        ps = c["series"]
        rank = items[-1]["rank"] if items and items[-1]["price"] == c["current"] else i + 1
        items.append({"no": i + 1, "rank": rank, "code": c["code"], "name": c["name"], "idol": c["idol"], "rarity": c["rarity"], "parallel": c["parallel"],
                      "wide": c["wide"], "price": c["current"], "first": next((p["price"] for p in ps if p["date"] == "2026-12-17"), None),
                      "series": [[p["date"], p["price"]] for p in ps if p["date"] >= "2026-12-17"]})
        art(c["code"])
    lines = {"open": "アイカツアンコール、二弾の高いカード、トップサーティー！ グラフといっしょに、どんどん流れてくるよ！", "m30": "まずは、三十位から！", "m20": "ここから、二十位！"}
    for it in reversed(items[:10]):
        n = it["name"]
        for k, v in READ.items():
            n = n.replace(k, v)
        lines[f"c{it['no']}"] = f"{kanji(it['rank'])}位。{IDOL[it['idol']] + 'の、' if it['no'] <= 3 else ''}{n}。{kanji(it['price'])}円！"
    lines["end"] = "推しのカードは、何位だった？ 毎日の値段は、カドソバで見てね！ チャンネル登録も、よろしくね！"
    ort = Onnxruntime.load_once(filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3"))
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    ln = {}
    for key, text in lines.items():
        q = syn.create_audio_query(text, 8)
        q.speed_scale, q.intonation_scale, q.pre_phoneme_length, q.post_phoneme_length = 1.2, 1.25, 0.05, 0.1
        path = os.path.join(OUT, f"narr-r2-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, 8))
        with wave.open(path) as w:
            ln[key] = round(w.getnframes() / w.getframerate(), 2)
        print(key, ln[key], q.kana)
    # 列の幅。となりのカードのまん中どうしの間が、声の長さより長くなるようにする
    pos, x = {}, 0.0
    for it in reversed(items):
        no = it["no"]
        w = (560 if it["wide"] else 430) if no > 10 else max(780 if it["wide"] else 640, (ln[f"c{no}"] + 0.5) * SPEED)
        x += w / 2
        pos[no] = round(x)
        x += w / 2
        it["x"], it["w"] = pos[no], round(w)
    json.dump({"asOf": d["asOf"], "speed": SPEED, "narr": ln, "items": items}, open(os.path.join(ROOT, "src", "row2.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    ks = sorted(pos, reverse=True)
    for a, b in zip(ks, ks[1:]):
        if a <= 10:
            assert (pos[b] - pos[a]) / SPEED > ln[f"c{a}"] + 0.1, (a, b)
    print([(i["no"], i["name"], i["parallel"], i["price"], i["first"]) for i in items], "流れる長さ", round(x / SPEED, 1), "秒")


if __name__ == "__main__":
    main()
