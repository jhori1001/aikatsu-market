"use client";

import Link from "next/link";
import { useAlbum } from "@/lib/album";
import { AlbumImg, Stepper } from "@/components/AlbumParts";
import type { AlbumCard } from "@/lib/albumCards";

type Mate = Pick<AlbumCard, "official_code" | "name" | "code_suffix" | "is_parallel" | "is_landscape" | "has_front" | "has_back" | "img_ver">;

/** カードのページの「もってる」。1枚以上なら枚数を変えられる */
export function AlbumOwn({ code, name }: { code: string; name: string }) {
  const { items, ready, set } = useAlbum();
  const count = items[code] ?? 0;
  if (!ready) return <div className="al-own" aria-hidden="true" />;
  return (
    <div className={`al-own ${count ? "has" : ""}`}>
      <div>
        <b>{count ? "アルバムに入っています" : "このカード、もってる？"}</b>
        <small>{count ? <Link href="/album">アルバムを見る</Link> : "押すとアルバムに1枚入ります"}</small>
      </div>
      {count ? (
        <Stepper code={code} count={count} set={set} name={name} />
      ) : (
        <button type="button" className="al-add" onClick={() => set(code, 1)}>
          ＋ もってる
        </button>
      )}
    </div>
  );
}

/** 同じコーデのカードを、ここからまとめてアルバムに入れられる */
export function AlbumCoord({ series, cards }: { series: string; cards: Mate[] }) {
  const { items, ready, set } = useAlbum();
  const own = cards.filter((c) => items[c.official_code]).length;
  return (
    <>
      <h2 className="section-title">
        同じコーデ{" "}
        <small>
          {series}
          {ready ? `　${own} / ${cards.length}枚` : ""}
        </small>
      </h2>
      <div className="al-mates">
        {cards.map((c) => (
          <div key={c.official_code} className="al-mate">
            <Link href={`/cards/${encodeURIComponent(c.official_code)}`}>
              <span className="al-mate-img">
                <AlbumImg card={c} />
              </span>
              <span className="al-mate-name">{c.name}</span>
            </Link>
            <Stepper code={c.official_code} count={ready ? (items[c.official_code] ?? 0) : 0} set={set} name={c.name ?? c.official_code} />
          </div>
        ))}
      </div>
    </>
  );
}
