import sys,json,os,pathlib
d=pathlib.Path(sys.argv[1]); os.environ["PRODUCTS_DIR"]=str(d); sys.path.insert(0,"scripts/products")
import watch,fetch
W={}
fetch.read=lambda u:W.get(u) or {"ok":False,"why":"http=500","status":500,"url":u,"title":"","text":"","links":[]}
P=lambda t,l=():{"ok":True,"why":"許可","status":200,"url":"","title":"題","text":t,"links":list(l)}
j=lambda n:json.loads((d/n).read_text())
(d/"products.json").write_text(json.dumps({"products":[{"slug":"a","watch":["A"]}]}))
(d/"sources.json").write_text(json.dumps([{"id":"s","name":"S","url":"L","mode":"links","include":"goods","auto":True},{"id":"n","auto":False,"url":"N"}]))
W["A"]=P("発売日 1月1日\n関係ない行\n©円谷プロ\n2026.1.26発売\n別の記事の発売",[("x","別の記事の発売")]); W["L"]=P("",[("goods1","一"),("z","他")])
n=0
def ok(c,m):
    global n; n+=1; print("OK" if c else "NG",m); assert c
watch.main(); ok(j("events.json")==[],"初回は変化なし"); ok(j("state.json")["pages"]["A"]["lines"]==["発売日 1月1日"],"関係ある行だけ・リンクの文字は除く")
watch.main(); ok(j("events.json")==[],"同じなら変化なし")
W["A"]=P("発売日 2月1日に延期\n予約受付を再開しました"); W["L"]=P("",[("goods1","一"),("goods2","新しいグッズ")]); W["goods2"]=P("重版決定 カード付き 1,000円")
watch.main(); e=j("events.json"); ok(len(e)==2 and "発売日変更" in e[0]["kinds"] and "予約再開" in e[0]["kinds"] and e[0]["product"]=="a","延期と再開 "+str(e[0]["kinds"]))
ok(e[1]["kinds"][0]=="新商品発表" and "重版" in e[1]["kinds"] and "付属カード" in e[1]["kinds"],"新商品 "+str(e[1]["kinds"]))
at=j("state.json")["pages"]["A"]["checkedAt"]; h=j("state.json")["pages"]["A"]["hash"]; del W["A"]
for _ in range(5): r=watch.main()
s=j("state.json")["pages"]["A"]; ok(s["hash"]==h and s["checkedAt"]==at and s["fails"]==5,"読めない日は確認時刻を進めない"); ok([x["kinds"] for x in j("events.json")].count(["読めない"])==1,"読めない知らせは1回だけ")
W.clear(); ok(watch.main()==1,"全部読めなければ失敗")
