"""アップデート紹介（CmUpdate）のナレーションと場面の長さ（src/update-timeline.json）。2026-12-27〜。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_update_narration.py
"""
from make_intro_narration import main

# (場面, 読む文, 声のあとの余白・秒)
SCRIPT = [
    ("hook", "カドソバ、アップデートしました！", 0.45),
    ("big", "ホームのグラフが、かわいく、見やすくなったよ！", 1.5),
    ("row", "総合ランキングにも、グラフが付いて、上がったか下がったか、すぐわかる！", 0.7),
    ("coord", "コーデ一式そろえると、いくら？ それも、見られるように！", 0.8),
    ("pod", "ランキングのページは、トップスリーが、表彰台に！", 0.9),
    ("ask", "ほしい機能や、もっとこうしてほしい、は、コメント欄で、教えてね！", 1.7),
    ("end", "カドソバ、アイカツで、検索してね！", 1.6),
]

if __name__ == "__main__":
    main(SCRIPT, "up", "update")
