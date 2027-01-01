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

function syncSoon(): void {
  if (!isLinked()) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncAlbum(), 1500);
}

// 変えてすぐ画面を閉じても、まだ送っていない分を送る
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    void post("/album", { items: read() }, true).catch(() => undefined);
  });
}

/** ログインしているか。ready=false は LINE連携がまだ使えない（設定前・調べられなかった） */
export async function checkLogin(): Promise<{ ready: boolean; user: boolean }> {
  try {
    const res = await fetch(`${API}/me`, { cache: "no-store" });
    if (!res.ok) return { ready: false, user: false };
    const me = (await res.json()) as { ready: boolean; user: boolean };
    setLinked(me.user);
    return me;
  } catch {
    return { ready: false, user: isLinked() };
  }
}

export const loginUrl = (to: string) => `${API}/login?to=${encodeURIComponent(to)}`;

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
