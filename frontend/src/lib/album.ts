"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * アルバム（もっているカードと枚数。2027-01-01〜）。
 *
 * ふだんは見ている人のブラウザの中だけに置く。LINE連携をした人だけ、サーバー（カドソバの
 * functions/aikatsu/api。Cloudflare D1）にも同じ内容を置き、機種変更しても戻せるようにする。
 * カードごとに [枚数, 変えた時刻] を持ち、端末どうしは新しいほうで合わせる。0枚は「外した」印。
 */
const KEY = "aikatsu.album.v1";
const LINKED = "aikatsu.album.linked";
const EVENT = "aikatsu:album";
const API = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api`;
export const MAX_COUNT = 99;

type Saved = Record<string, [number, number]>;
/** コード → 枚数（1枚以上のものだけ） */
export type Album = Record<string, number>;

function read(): Saved {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    const out: Saved = {};
    if (typeof parsed !== "object" || parsed === null) return out;
    for (const [code, v] of Object.entries(parsed)) {
      if (Array.isArray(v) && Number.isInteger(v[0]) && v[0] >= 0 && Number.isFinite(v[1])) out[code] = [v[0], v[1]];
    }
    return out;
  } catch {
    return {};
  }
}

/** 保存できたか（保存できない設定の端末では false） */
function write(next: Saved): boolean {
  let ok = true;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    ok = false;
  }
  window.dispatchEvent(new CustomEvent(EVENT));
  return ok;
}

const counts = (s: Saved): Album => Object.fromEntries(Object.entries(s).filter(([, v]) => v[0] > 0).map(([k, v]) => [k, v[0]]));

export function isLinked(): boolean {
  try {
    return window.localStorage.getItem(LINKED) === "1";
  } catch {
    return false;
  }
}

function setLinked(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(LINKED, "1");
    else window.localStorage.removeItem(LINKED);
  } catch {
    // 印が残せなくても、アルバムのページを開けば /me で分かる
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}

// ---------------------------------------------------------------- LINE連携

export type SyncState = "idle" | "saving" | "saved" | "failed";
let syncState: SyncState = "idle";
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<boolean> | null = null;

function setSync(s: SyncState): void {
  syncState = s;
  window.dispatchEvent(new CustomEvent(EVENT));
}

const post = (path: string, body: unknown, keepalive = false) =>
  fetch(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive });

/** サーバーと合わせる。送っている間に変えた分も、返ってきたものと新しいほうで合わせるので消えない */
export async function syncAlbum(): Promise<boolean> {
  clearTimeout(timer);
  timer = undefined;
  firstPending = undefined;
  // 前の送信が終わってから、いまの中身を送る
  while (running) await running;
  running = (async () => {
    setSync("saving");
    try {
      const res = await post("/album", { items: read() });
      if (res.status === 401) {
        setLinked(false); // ログインの期限切れ。アルバムは端末に残っている
        setSync("idle");
        return false;
      }
      if (!res.ok) throw new Error(String(res.status));
      const { items } = (await res.json()) as { items: Saved };
      const now = read();
      for (const [code, v] of Object.entries(items)) if (!now[code] || v[1] > now[code][1]) now[code] = v;
      write(now);
      setSync("saved");
      return true;
    } catch {
      setSync("failed");
      return false;
    }
  })();
  try {
    return await running;
  } finally {
    running = null;
  }
}

// サーバーへ送るのは、最後に変えてから IDLE_MS たったとき（続けて変えていても、最初に変えてから MAX_WAIT_MS で一度は送る）。
// 2027-01-02〜。それまでは 1.5秒で、ゆっくりタップすると1枚ごとに保存していた（初日 1人平均37回）。
// Cloudflare の無料の上限（Functions の呼び出し・D1 の書き込み、各1日10万）を長く使えるようにするため。
// 端末の中にはタップしたその場で書くので、画面の表示も、あとで送る中身も変わらない。
// サーバーはカードごとに「変えた時刻が新しいほう」を残すので、送るのが遅れても、新しい変更が古い変更に負けることはない
const IDLE_MS = 10_000;
const MAX_WAIT_MS = 30_000;
let firstPending: number | undefined;

function syncSoon(): void {
  if (!isLinked()) return;
  clearTimeout(timer);
  const now = Date.now();
  firstPending ??= now;
  const wait = Math.max(0, Math.min(IDLE_MS, firstPending + MAX_WAIT_MS - now));
  timer = setTimeout(() => void syncAlbum(), wait);
}

// 変えてすぐ画面を閉じたり、別のアプリに切りかえたりしても、まだ送っていない分を送る
// （スマホはアプリを切りかえたまま画面を消すことがあり、pagehide が来ないので visibilitychange でも送る）
function flush(): void {
  if (timer === undefined) return;
  clearTimeout(timer);
  timer = undefined;
  firstPending = undefined;
  void post("/album", { items: read() }, true).catch(() => undefined);
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

/**
 * アルバムのページを開いたとき、サーバーにログインを聞きに行く必要があるか（2027-01-02〜）。
 * 連携中の印がある／LINE から戻ってきたところ（?line=）／ログインの途中、のどれかのときだけ聞く。
 * それ以外（一度も連携していない人）は聞かずに「LINEでログイン」を出す。それまでは開くたびに全員が聞いていた
 */
export function needLoginCheck(): boolean {
  if (isLinked() || pendingLogin()) return true;
  try {
    return new URLSearchParams(window.location.search).has("line");
  } catch {
    return true;
  }
}

/** ログインしているか。ready=false は LINE連携がまだ使えない（設定前・調べられなかった） */
export async function checkLogin(): Promise<{ ready: boolean; user: boolean }> {
  try {
    const res = await fetch(`${API}/me`, { cache: "no-store" });
    if (!res.ok) return { ready: false, user: false };
    const me = (await res.json()) as { ready: boolean; user: boolean };
    setLinked(me.user);
    if (me.user) clearHandoff();
    return me;
  } catch {
    return { ready: false, user: isLinked() };
  }
}

// ホーム画面に追加したカドソバから LINE へ行くと、戻ってくるのは Safari になることがある（クッキーが別なのでログインが届かない）。
// 始めた画面が合言葉を持っておき、ログインがすんだら自分で受け取りに行く（2027-01-01、ユーザー指摘「ログインがうまくいきませんでした」）
const HANDOFF = "aikatsu.album.handoff";
const HANDOFF_MS = 10 * 60 * 1000;
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** LINE のログイン画面へ。to はすんだあとに開くページ */
export async function startLogin(to: string): Promise<void> {
  let h = "";
  try {
    const secret = b64(crypto.getRandomValues(new Uint8Array(32)));
    h = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))));
    window.localStorage.setItem(HANDOFF, JSON.stringify([secret, Date.now()]));
  } catch {
    // 合言葉が作れなくても、同じ画面に戻ってくればログインできる
  }
  window.location.href = `${API}/login?to=${encodeURIComponent(to)}&h=${h}`;
}

const clearHandoff = () => {
  try {
    window.localStorage.removeItem(HANDOFF);
  } catch {
    // 10分で使えなくなる
  }
};

/** 途中のログインがあるか */
export function pendingLogin(): string | null {
  try {
    const [secret, at] = JSON.parse(window.localStorage.getItem(HANDOFF) ?? "[]") as [string, number];
    if (secret && Date.now() - at < HANDOFF_MS) return secret;
    if (secret) clearHandoff();
  } catch {
    // 無いのと同じ
  }
  return null;
}

/** 別の画面ですんだログインを受け取る。受け取れたら true */
export async function claimLogin(): Promise<boolean> {
  const secret = pendingLogin();
  if (!secret) return false;
  const res = await post("/claim", { secret }).catch(() => null);
  if (!res?.ok || !((await res.json()) as { ok: boolean }).ok) return false;
  clearHandoff();
  setLinked(true);
  void syncAlbum();
  return true;
}

/** 戻ってきた画面で「はい」を押したとき */
export async function confirmLogin(): Promise<boolean> {
  const res = await post("/confirm", {}).catch(() => null);
  if (!res?.ok) return false;
  setLinked(true);
  return syncAlbum();
}

/** ログアウト。先に最後の分を保存し、できたときだけ、この端末のアルバムを片付ける（次の人とまざらないように） */
export async function logout(): Promise<boolean> {
  if (!(await syncAlbum())) return false;
  const res = await post("/logout", {}).catch(() => null);
  if (!res?.ok) return false;
  write({});
  setLinked(false);
  setSync("idle");
  return true;
}

/** サーバーに保存した分を全部消して連携をやめる。この端末のアルバムは残す */
export async function deleteServerData(): Promise<boolean> {
  clearTimeout(timer);
  timer = undefined;
  firstPending = undefined;
  while (running) await running;
  const res = await post("/delete", {}).catch(() => null);
  if (!res?.ok) return false;
  setLinked(false);
  setSync("idle");
  return true;
}

// ---------------------------------------------------------------- 画面から使うもの

export function setCount(code: string, n: number): void {
  const next = read();
  next[code] = [Math.max(0, Math.min(MAX_COUNT, Math.round(n))), Date.now()];
  write(next);
  syncSoon();
}

export function useAlbum() {
  const [items, setItems] = useState<Album>({});
  const [ready, setReady] = useState(false);
  const [linked, setLinkedState] = useState(false);
  const [sync, setSyncState] = useState<SyncState>("idle");

  useEffect(() => {
    const pull = () => {
      setItems(counts(read()));
      setLinkedState(isLinked());
      setSyncState(syncState);
    };
    pull();
    setReady(true);
    window.addEventListener(EVENT, pull);
    window.addEventListener("storage", pull);
    return () => {
      window.removeEventListener(EVENT, pull);
      window.removeEventListener("storage", pull);
    };
  }, []);

  const set = useCallback((code: string, n: number) => setCount(code, n), []);
  return { items, ready, linked, sync, set };
}
