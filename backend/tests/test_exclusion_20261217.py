"""2026-12-17 に見つかったまちがいの出品（ユーザー報告）と、正しい出品の判定のテスト。

    DATABASE_URL=postgresql://x/y python -m pytest tests/test_exclusion_20261217.py -q
"""
from types import SimpleNamespace

from app.jobs.track_prices import desc_note_of, exclusion_reason, needs_desc_check, target_card

NAMES = ("スノープリンセス", "ソウルマリオネット", "ローズボンボントップス", "ローズボンボンヘアコサージュ",
         "ローズガラスプリンセス", "羽衣プリンセス", "トロピカルバスケットシューズ", "クララキャロル", "エンジェルアリス")


def judge(title, price, name, number, rarity, idol, shop=None, parallel=False, unclear=False):
    return exclusion_reason(title, price, name, number, NAMES, is_parallel=parallel, shop_price=shop,
                            rarity=rarity, idol=idol, unclear_parallel=unclear)


# ---- まちがい（外す）
def test_unrelated_goods():
    assert judge("【新品】Ｒｅ：ゼロから始める異世界生活 ぬーどるストッパー スノープリンセス ラム", 1290,
                 "スノープリンセス", "E2-40", "ER", "氷上スミレ") is not None
    assert judge("【蕾付き・良苗】宿根 サルビア ソークール スノープリンセス 斑入り　超レア　12", 1480,
                 "スノープリンセス", "E2-40", "ER", "氷上スミレ") is not None


def test_old_cards():
    cases = [
        ("アイカツカード スノープリンセスブーツ OPPR-23 プレミアムレア　氷上スミレ", 580, "スノープリンセス", "E2-40", "ER", "氷上スミレ"),
        ("アイカツ ソウルマリオネットブーツ 黒沢 凛 プレミアム", 2300, "ソウルマリオネット", "E2-41", "ER", "黒沢凛"),
        ("アイカツ/ソウルマリオネットトップス/黒沢凛/ダンスフュージョン/プレミアム/アイカツカード", 1800, "ソウルマリオネット", "E2-41", "ER", "黒沢凛"),
        ("【最安値】アイカツカード プレミアム 紫吹蘭　ローズボンボントップス P 初代　旧カード", 4999, "ローズボンボントップス", "E2-42", "PR", "紫吹蘭"),
        ("ローズボンボンヘアコサージュ アイカツカード アクセサリー 紫吹蘭 R", 5999, "ローズボンボンヘアコサージュ", "E2-45", "PR", "紫吹蘭"),
        ("アイカツカード ローズガラスプリンセス ティアラ ", 2120, "ローズガラスプリンセス", "E2-64", "ER", "紅林珠璃"),
        ("アイカツカード プレミアム 羽衣プリンセススカート 藤原みやび 桜色花伝 03-CP02PR", 1400, "羽衣プリンセス", "E2-65", "ER", "藤原みやび"),
        ("アイカツ クララキャロルトップス ヴィヴィッドキス プレミアムレア ViVid Kiss PR 新条ひなき", 999, "クララキャロル", "E2-85", "ER", "新条ひなき"),
        ("アイプリ カード ソウルマリオネット ", 20000, "ソウルマリオネット", "E2-41", "ER", "黒沢凛"),
    ]
    for c in cases:
        assert judge(*c) is not None, c


def test_parallel_only_in_description():
    card = SimpleNamespace(is_parallel=False, official_code="E2-18_ER")
    par = SimpleNamespace(is_parallel=True, official_code="E2-18_ER_p1")
    title = "アイカツアンコール エンジェルアリス E2-18 ER 天羽まどか　即日発送いたします"
    # 高いのでタイトルだけでは決めず、説明を読む
    assert needs_desc_check(title, 45000, card, True, 1980)
    # 説明にパラレル → パラレル版へ
    assert desc_note_of("パラレルです。即日発送します") == "parallel"
    assert target_card(title, card, {"E2-18_ER": par}, "parallel") is par
    # 説明にも無ければ保留
    assert judge(title, 45000, "エンジェルアリス", "E2-18", "ER", "天羽まどか", unclear=True) == "unclear_parallel"
    # 説明で通常版と明言 → 通常版
    assert desc_note_of("こちらはパラレルではありません") == "normal"


# ---- 正しい出品（採る）
def test_good_listings_kept():
    cases = [
        ("アイカツアンコール エンジェルアリス E2-18 ER 天羽まどか", 1300, "エンジェルアリス", "E2-18", "ER", "天羽まどか", 1980),
        ("アイカツアンコール ローズボンボンヘアコサージュ PR 紫吹蘭 E2-45", 1850, "ローズボンボンヘアコサージュ", "E2-45", "PR", "紫吹蘭", 2980),
        ("アイカツカード ローズボンボンヘアコサージュ プレミアムレア PR 紫吹蘭", 1950, "ローズボンボンヘアコサージュ", "E2-45", "PR", "紫吹蘭", 2980),
        ("即日発送 アイカツアンコール 2弾 トロピカルバスケットカチューシャ E2-69 PR", 1800, "トロピカルバスケットカチューシャ", "E2-69", "PR", "有栖川おとめ", 1980),
        ("アイカツアンコール ER オデットスワン", 1500, "オデットスワン", "E1-30", "ER", "大空あかり", 420),
    ]
    for t, p, n, num, r, i, s in cases:
        assert judge(t, p, n, num, r, i, shop=s) is None, t
    # パラレル版（タイトルにパラレル）
    assert judge("氷上スミレ スノープリンセス ER パラレル アイカツアンコール", 60000, "スノープリンセス", "E2-40", "ER",
                 "氷上スミレ", shop=69800, parallel=True) is None
    assert judge("ローズボンボンスカート パラレルレア", 11800, "ローズボンボンスカート", "E2-43", "PR", "紫吹蘭",
                 shop=19800, parallel=True) is None


def test_desc_check_line():
    card = SimpleNamespace(is_parallel=False, official_code="E1-31_ER")
    t = "アイカツアンコール リルリボンストーリー E1-31 ER 姫石らき"
    # 通常版の ER（店 200円・パラレル 12,800円）: 900円は読まない、5,000円は読む
    assert not needs_desc_check(t, 900, card, True, 200, 12800)
    assert needs_desc_check(t, 5000, card, True, 200, 12800)
