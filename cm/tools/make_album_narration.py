"""アルバム機能の紹介（CmAlbum）のナレーションと場面の長さ（src/album-timeline.json）。2027-01-01〜。

    VV=<VOICEVOX一式のフォルダ> <その venv の python> tools/make_album_narration.py
"""
from make_intro_narration import main

SCRIPT = [
    ("hook", "いちがつついたち、アップデート！ アルバム機能が、できました！", 0.7),
    ("put", "持っているカードを、タップするだけで、バインダーに、入っていくよ！", 1.0),
    ("flip", "ページをめくれば、ほんもののカードバインダーみたい！", 1.3),
    ("all", "全体を見れば、まだ持っていないカードも、すぐわかる！", 1.0),
    ("sum", "どれだけそろったか、全部でいくらかも、ひと目でチェック！", 1.2),
    ("end", "無料で使えるよ！ カドソバ、アイカツで、検索してね！", 1.6),
]

if __name__ == "__main__":
    main(SCRIPT, "al", "album")
