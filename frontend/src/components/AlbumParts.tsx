"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { checkLogin, confirmLogin, deleteServerData, logout, claimLogin, needLoginCheck, pendingLogin, startLogin, syncAlbum, useAlbum, MAX_COUNT } from "@/lib/album";
import { thumbUrl } from "@/components/CardThumb";
import type { AlbumCard } from "@/lib/albumCards";

/** 枚数の − ＋ */
export function Stepper({ code, count, set, name }: { code: string; count: number; set: (code: string, n: number) => void; name: string }) {
  return (
    <div className="al-step" role="group" aria-label={`${name}の枚数`}>
      <button type="button" aria-label="1枚へらす" disabled={count <= 0} onClick={() => set(code, count - 1)}>
        −
      </button>
      <b aria-live="polite">{count}</b>
      <button type="button" className="plus" aria-label="1枚ふやす" disabled={count >= MAX_COUNT} onClick={() => set(code, count + 1)}>
        ＋
      </button>
    </div>
  );
}

export function AlbumImg({ card, eager = false }: { eager?: boolean; card: Pick<AlbumCard, "official_code" | "name" | "has_front" | "has_back" | "img_ver" | "code_suffix" | "is_parallel" | "is_landscape"> }) {
  const src = thumbUrl(card);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={card.name ?? card.official_code} loading={eager ? "eager" : "lazy"} draggable={false} decoding="async" /> : <span className="al-noimg">画像なし</span>;
}

const MESSAGE: Record<string, string> = {
  ok: "LINEとつながりました。これからは自動で保存されます。",
  cancel: "LINEログインをやめました。アルバムはこの端末に残っています。",
  error: "LINEログインがうまくいきませんでした。もう一度おためしください。",
};

/** ログインを始めた画面に戻ってきたら、別の画面ですんだログインを受け取る（どのページでも。全ページの下に置く） */
export function AlbumClaim() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop = false;
    const look = async () => {
      clearTimeout(timer);
      if (stop || document.visibilityState !== "visible" || !pendingLogin()) return;
      if (!(await claimLogin()) && !stop) timer = setTimeout(() => void look(), 4000);
    };
    const wake = () => void look();
    wake();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
    };
  }, []);
  return null;
}

/** 「アルバム」の見出しと、その右の LINE連携ボタン（2027-01-01、ユーザー指示「アルバムの右側に設置して コンパクトにしたい」）。LINE の設定がまだのあいだは、端末だけの保存だと伝える */
export function AlbumLine() {
  const { linked, sync } = useAlbum();
  const [state, setState] = useState<"loading" | "off" | "on">("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const result = q.get("line");
    // 一度も連携していない人は、サーバーに聞かずにログインのボタンを出す（呼び出しを減らす。2027-01-02〜）。
    // ?line= を消す前に決める
    const check = needLoginCheck();
    if (result) {
      setNotice(MESSAGE[result] ?? null);
      setAsking(result === "confirm");
      window.history.replaceState(null, "", window.location.pathname);
    }
    if (!check) {
      setState("on");
      return;
    }
    void checkLogin().then((me) => {
      setState(me.ready ? "on" : "off");
      if (me.ready && me.user) void syncAlbum();
    });
  }, []);

  const run = async (job: () => Promise<boolean>, done: string) => {
    setBusy(true);
    setMenu(false);
    setNotice((await job()) ? done : "通信がうまくいきませんでした。電波のよい所でもう一度おためしください。");
    setBusy(false);
  };

  const on = state === "on" && linked;
  return (
    <section className="al-line">
      <div className="al-title">
        <h1 className="page-title">アルバム</h1>
        {on ? (
          <button type="button" className={`al-pill on ${sync}`} aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <i aria-hidden="true" />
            {sync === "failed" ? "未保存" : "LINE連携中"}
            <span aria-hidden="true">▾</span>
          </button>
        ) : state === "on" && !asking ? (
          <button type="button" className="al-pill" disabled={busy} onClick={() => void startLogin("/album")}>
            LINEでログイン
          </button>
        ) : null}
        {on && menu ? (
          <>
            <div className="al-menu-bg" onClick={() => setMenu(false)} />
            <div className="al-menu">
              <p>
                <span className={`al-sync ${sync}`}>{sync === "saving" ? "保存中…" : sync === "failed" ? "まだ保存できていません" : "保存ずみ"}</span>
              </p>
              <p>機種変更しても、同じLINEでログインするとアルバムが戻ります。</p>
              {sync === "failed" ? (
                <button type="button" className="al-sub" onClick={() => void syncAlbum()}>
                  もう一度保存する
                </button>
              ) : null}
              <div className="al-links">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("ログアウトすると、この端末からアルバムが見えなくなります。もう一度LINEでログインすると戻ります。"))
                      void run(logout, "ログアウトしました。");
                  }}
                >
                  ログアウト
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("サーバーに保存したアルバムを全部消して、LINE連携をやめます。この端末のアルバムは残ります。"))
                      void run(deleteServerData, "サーバーのデータを全部消しました。この端末のアルバムは残っています。");
                  }}
                >
                  連携をやめてデータを消す
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>

      {notice ? (
        <p className="al-notice" role="status">
          {notice}
        </p>
      ) : null}
      {asking ? (
        <div className="al-ask">
          <h2>ログインをつづけますか？</h2>
          <p>ホーム画面のカドソバなど、別の画面で始めたLINEログインです。ご自分で始めたものなら「はい」を押してください。</p>
          <button
            type="button"
            className="al-line-btn"
            disabled={busy}
            onClick={() => {
              setAsking(false);
              void run(confirmLogin, "ログインできました。ホーム画面のカドソバに戻ると、そちらでもつながっています。");
            }}
          >
            はい、ログインする
          </button>
          <button type="button" className="al-sub" onClick={() => setAsking(false)}>
            いいえ
          </button>
        </div>
      ) : state === "on" && !linked ? (
        <small>
          ログインすると、機種変更しても消えません。
          <br />
          名前・メールなどの個人情報は一切取りません。<Link href="/privacy#album">詳しく</Link>
        </small>
      ) : state === "off" ? (
        <small>LINE連携は準備中です。いまはこの端末の中に保存されます。</small>
      ) : null}
    </section>
  );
}
