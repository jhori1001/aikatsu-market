"""YouTube 用の横長スライドショー「高いカード TOP30」（CmSlide30）のデータ・声・場面の長さ。2026-12-25〜。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_slide30.py <coldata.json>

coldata.json は scripts/column/fetch_cards.py の出力（公開サイトの数字。Neon も Actions も使わない）。
足りないカードの絵は公開サイトから取る（public/cards、リポジトリには入れない）。同じ値段は同じ順位にする。
"""
import json
import os
import sys
import urllib.request
import wave

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

from make_diff_narration import kanji

VV = os.environ["VV"]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "public", "audio")
N, LEAD = 30, 0.45
READ = {"羽衣": "はごろも"}
IDOL = {"大空あかり": "おおぞらあかり", "氷上スミレ": "ひかみすみれ", "天羽まどか": "アモウマドカ", "藤原みやび": "ふじわらみやび", "紅林珠璃": "クレバヤシジュリ",
        "黒沢凛": "黒沢リン", "新条ひなき": "シンジョウヒナキ", "星宮いちご": "ほしみやいちご", "姫石らき": "ヒメイシラキ", "音城ノエル": "オトシロノエル"}


def art(code: str) -> None:
    """カードの絵が手元に無ければ、公開サイトから取る"""
    path = os.path.join(ROOT, "public", "cards", f"{code}.webp")
    if not os.path.exists(path):
        req = urllib.request.Request(f"https://kadosoba.com/aikatsu/img/cards/{code}/front-large.webp", headers={"User-Agent": "kadosoba-video (own site)"})
        with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f:
            f.write(r.read())


def main() -> None:
    d = json.load(open(sys.argv[1], encoding="utf-8"))
    cs = sorted([c for c in d["cards"] if c["current"]], key=lambda c: -c["current"])[:N]
    items = []
    for i, c in enumerate(cs):
        rank = items[-1]["rank"] if items and items[-1]["price"] == c["current"] else i + 1
        ps = c["series"]
        art(c["code"])
        items.append({"no": i + 1, "rank": rank, "code": c["code"], "name": c["name"], "idol": c["idol"], "set": c["set"], "rarity": c["rarity"], "parallel": c["parallel"],
                      "wide": c["wide"], "price": c["current"], "prev": ps[-2]["price"] if len(ps) > 1 else None, "count": c["asking"],
                      "series": [[p["date"], p["price"]] for p in ps if p["date"] >= ("2026-11-25")]})

    def name(it):
        t = it["name"]
        for k, v in READ.items():
            t = t.replace(k, v)
        return t

    lines = [("open", "アイカツアンコール、高いカード、トップサーティー！ 三十位から、いっきに見ていくよ！", 0.7)]
    for it in reversed(items):
        if it["no"] in (20, 10, 3):
            lines.append((f"sec{it['no']}", {20: "ここから、二十位！", 10: "いよいよ、トップテン！", 3: "ここからは、トップスリー！"}[it["no"]], 0.5))
        tie = any(o["rank"] == it["rank"] and o["no"] > it["no"] for o in items)
        head = f"{'同じく、' if tie else ''}{kanji(it['rank'])}位。"
        who = f"{IDOL[it['idol']]}の、" if it["no"] <= 10 else "" if it["parallel"] else "通常版の、"
        lines.append((f"c{it['no']}", f"{head}{who}{name(it)}。{kanji(it['price'])}円{'！' if it['no'] <= 10 else '。'}", 2.6 if it["no"] <= 3 else 1.2 if it["no"] <= 10 else 0.85))
    lines.append(("end", "推しのカードは、入ってた？ 毎日の値段は、カドソバで見られるよ！ チャンネル登録も、よろしくね！", 3.0))

    ort = Onnxruntime.load_once(filename=os.path.join(VV, "voicevox_onnxruntime-linux-x64-1.17.3", "lib", "libvoicevox_onnxruntime.so.1.17.3"))
    syn = Synthesizer(ort, OpenJtalk(os.path.join(VV, "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(os.path.join(VV, "0.vvm")) as m:
        syn.load_voice_model(m)
    scenes, t = [], 0
    for key, text, tail in lines:
        q = syn.create_audio_query(text, 8)
        q.speed_scale, q.intonation_scale, q.pre_phoneme_length, q.post_phoneme_length = 1.2, 1.25, 0.05, 0.1
        path = os.path.join(OUT, f"narr-s30-{key}.wav")
        with open(path, "wb") as f:
            f.write(syn.synthesis(q, 8))
        with wave.open(path) as w:
            ln = w.getnframes() / w.getframerate()
        # トップ3は、伏せたカードをめくってから名前を言う
        lead = 1.5 if key in ("c1", "c2", "c3") else LEAD
        dur = round((lead + ln + tail) * 30)
        scenes.append({"key": key, "from": t, "dur": dur, "lead": round(lead * 30)})
        t += dur
        print(f"{key:6s}{dur/30:5.1f}s {q.kana}")
    json.dump({"asOf": d["asOf"], "frames": t, "scenes": scenes, "items": items}, open(os.path.join(ROOT, "src", "slide30.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"合計 {t/30:.1f}秒")


if __name__ == "__main__":
    main()
