"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/lib/site";

/**
 * ひとことポスト（2027-01-01〜、ユーザー指示「簡単に問い合わせできる 簡易問い合わせ設置して欲しいな アルバムのところに」）。
 * 名前もメールもログインもいらない。受け取るのはカドソバの functions/aikatsu/api（/post）、保存は Cloudflare D1 の posts
 */
const KINDS = [
  ["wish", "ほしい機能", "例: カードにメモを書けるようにしてほしい"],
  ["bug", "うまく動かない", "例: 1弾のバインダーで、カードを押しても開かない"],
  ["card", "カードのまちがい", "例: E1-30 のアイドル名がちがう"],
  ["other", "感想・その他", "例: 本棚がかわいい！"],
] as const;
const MAX = 500;

const Mail = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <path d="M10 20a14 14 0 0 1 28 0v17a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="#ff8fbf" stroke="#e8408a" strokeWidth="2.4" />
    <rect x="16" y="19" width="16" height="4" rx="2" fill="#b02c68" />
    <path d="M24 35.5c-5-3.6-6.6-5.6-6.6-8 0-1.9 1.4-3 3-3 1.5 0 2.8.9 3.6 2.2.8-1.3 2.1-2.2 3.6-2.2 1.6 0 3 1.1 3 3 0 2.4-1.6 4.4-6.6 8z" fill="#fff" />
  </svg>
);

export function PostBox() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("wish");
  const [text, setText] = useState("");
  const [state, setState] = useState<"write" | "sending" | "done">("write");
  const [error, setError] = useState("");
  const size = [...text.trim()].length;

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const send = async () => {
    setState("sending");
    setError("");
    const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/post`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, body: text }),
    }).catch(() => null);
    if (res?.ok) {
      setText("");
      setState("done");
      return;
    }
    // 書いた文は消さずに残す
    setState("write");
    setError(res?.status === 429 ? "いまは混みあっています。時間をおいて、もう一度送ってください。" : "送れませんでした。電波のよい所で、もう一度おためしください。");
  };

  return (
    <>
      <button
        type="button"
        className="bs-trade pb-open"
        onClick={() => {
          setState("write");
          setError("");
          setOpen(true);
        }}
      >
        <Mail size={40} />
        <span>
          ひとことポスト
          <small>ほしい機能・こまったことを送れます</small>
        </span>
        <i aria-hidden="true">›</i>
      </button>

      {open ? (
        <div className="al-sheet-bg" onClick={() => setOpen(false)}>
          <div className="al-sheet pb" role="dialog" aria-modal="true" aria-label="ひとことポスト" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="al-close" aria-label="とじる" autoFocus onClick={() => setOpen(false)}>
              ×
            </button>
            {state === "done" ? (
              <div className="pb-done" role="status">
                <Mail size={84} />
                <b>とどきました！</b>
                <p>
                  ありがとうございます。
                  <br />
                  サイトづくりの参考にします。
                </p>
                <button type="button" className="al-sub" onClick={() => setOpen(false)}>
                  とじる
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (size > 0 && size <= MAX && state === "write") void send();
                }}
              >
                <h2>
                  <Mail size={30} />
                  ひとことポスト
                </h2>
                <p className="pb-lead">ほしい機能や、こまっていることを教えてください</p>
                <div className="tr-tags">
                  {KINDS.map(([k, t]) => (
                    <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>
                      {t}
                    </button>
                  ))}
                </div>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={KINDS.find(([k]) => k === kind)![2]} aria-label="内容" />
                <p className={`pb-count ${size > MAX ? "over" : ""}`}>
                  {size} / {MAX}文字
                </p>
                <p className="pb-note">
                  名前・メールアドレスはいりません（書かないでください）。ぜんぶ読んでいますが、お返事はできません。
                  {SITE.email ? (
                    <>
                      お返事がほしいときは<a href={`mailto:${SITE.email}`}>メール</a>へ。
                    </>
                  ) : null}
                </p>
                {error ? (
                  <p className="tr-warn" role="alert">
                    {error}
                  </p>
                ) : null}
                <button type="submit" className="tr-main" disabled={size === 0 || size > MAX || state === "sending"}>
                  {state === "sending" ? "送っています…" : "送る"}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
