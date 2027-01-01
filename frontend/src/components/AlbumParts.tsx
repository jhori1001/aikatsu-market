"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { checkLogin, deleteServerData, loginUrl, logout, syncAlbum, useAlbum, MAX_COUNT } from "@/lib/album";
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

export function AlbumImg({ card }: { card: Pick<AlbumCard, "official_code" | "name" | "has_front" | "has_back" | "img_ver" | "code_suffix" | "is_parallel" | "is_landscape"> }) {
  const src = thumbUrl(card);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={card.name ?? card.official_code} loading="lazy" decoding="async" /> : <span className="al-noimg">画像なし</span>;
}

const MESSAGE: Record<string, string> = {
  ok: "LINEとつながりました。アルバムは自動で保存されます。",
  cancel: "LINEログインをやめました。アルバムはこの端末に残っています。",
  error: "LINEログインがうまくいきませんでした。もう一度おためしください。",
};

/** LINE連携の箱（アルバムのトップの下）。LINE の設定がまだのあいだは、端末だけの保存だと伝える */
export function AlbumLine() {
  const { linked, sync } = useAlbum();
  const [state, setState] = useState<"loading" | "off" | "on">("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const result = q.get("line");
    if (result) {
      setNotice(MESSAGE[result] ?? null);
      // LINE から戻ってきたら、結果の出るこの箱まで送る
      setTimeout(() => box.current?.scrollIntoView({ block: "center" }), 100);
      window.history.replaceState(null, "", window.location.pathname);
    }
    void checkLogin().then((me) => {
      setState(me.ready ? "on" : "off");
      if (me.ready && me.user) void syncAlbum();
    });
  }, []);

  const run = async (job: () => Promise<boolean>, done: string) => {
    setBusy(true);
    setNotice((await job()) ? done : "通信がうまくいきませんでした。電波のよい所でもう一度おためしください。");
    setBusy(false);
  };

  return (
    <section className="al-line" ref={box}>
      {notice ? (
        <p className="al-notice" role="status">
          {notice}
        </p>
      ) : null}
      {state === "on" && linked ? (
        <>
          <h2>
            LINE連携中
            <span className={`al-sync ${sync}`}>{sync === "saving" ? "保存中…" : sync === "failed" ? "まだ保存できていません" : "保存ずみ"}</span>
          </h2>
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
        </>
      ) : (
        <>
          <h2>アルバムを消えないようにする</h2>
          <p>いまは、この端末の中だけに保存されています。機種変更をしたり、ブラウザのデータを消したりすると、一緒に消えます。</p>
          {state === "on" ? (
            <>
              <a className="al-line-btn" href={loginUrl("/album")} rel="nofollow">
                LINEでログインして保存
              </a>
              <small>
                LINEの名前・アイコン・友だちは受け取りません。メッセージも送りません。<Link href="/privacy">くわしく</Link>
              </small>
            </>
          ) : state === "off" ? (
            <small>LINE連携は準備中です。</small>
          ) : null}
        </>
      )}
    </section>
  );
}
