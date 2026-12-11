import Link from "next/link";
import type { ReactNode } from "react";
import type { PostBlock, PostCardRow } from "@/lib/columnPosts";
import { asset } from "@/lib/site";
import { yen } from "@/lib/guideData";
import { Point } from "@/components/GuideParts";

/**
 * 日付つきコラム記事の本文（JSON のブロックを画面にする）。
 * 文の中では **太字** と [文字](/cards/…) のリンクだけ使える（サイトの中へのリンクだけ。外へのリンクは文字のまま出す）。
 */
export function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) out.push(<strong key={i++}>{m[1]}</strong>);
    else if (m[3].startsWith("/")) out.push(<Link key={i++} href={m[3]}>{m[2]}</Link>);
    else out.push(m[2]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

const cardHref = (code: string) => `/cards/${encodeURIComponent(code)}`;
const thumb = (code: string) => asset(`/img/cards/${encodeURIComponent(code)}/front-thumb.webp`);

function CardTable({ rows, noteLabel, caption }: { rows: PostCardRow[]; noteLabel?: string; caption?: string }) {
  const hasNote = rows.some((r) => r.note);
  return (
    <div className="guide-table-wrap">
      <table className="guide-table column-rank">
        {caption ? <caption>{caption}</caption> : null}
        <thead>
          <tr>
            <th>位</th>
            <th>カード</th>
            <th>相場</th>
            {hasNote ? <th>{noteLabel ?? "メモ"}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.code + i}>
              <td className="column-rank-no">{i + 1}</td>
              <th>
                <Link href={cardHref(r.code)} className="column-rank-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(r.code)} alt="" width={r.wide ? 52 : 36} height={r.wide ? 36 : 52} loading="lazy" />
                  <span>
                    {r.name}
                    <small>
                      {r.idol ? `${r.idol}・` : ""}
                      {r.rarity}
                      {r.parallel ? " パラレル" : ""}
                    </small>
                  </span>
                </Link>
              </th>
              <td>
                {r.price ? <strong>{yen(r.price)}</strong> : <span className="faint">—</span>}
                {r.count ? <small className="faint">出品{r.count}件</small> : null}
              </td>
              {hasNote ? (
                <td>
                  <span className={r.tone === "up" ? "diff-up" : r.tone === "down" ? "diff-down" : ""}>{r.note ?? ""}</span>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PostBody({ blocks }: { blocks: PostBlock[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h2":
            return <h2 key={i}>{b.text}</h2>;
          case "h3":
            return <h3 key={i}>{b.text}</h3>;
          case "p":
            return <p key={i}><Inline text={b.text} /></p>;
          case "ul":
          case "ol": {
            const items = b.items.map((t, j) => <li key={j}><Inline text={t} /></li>);
            return b.type === "ul" ? <ul key={i}>{items}</ul> : <ol key={i}>{items}</ol>;
          }
          case "cards":
            return <CardTable key={i} rows={b.rows} noteLabel={b.noteLabel} caption={b.caption} />;
          case "table":
            return (
              <div key={i} className="guide-table-wrap">
                <table className="guide-table column-compact">
                  {b.caption ? <caption>{b.caption}</caption> : null}
                  <thead><tr>{b.head.map((h, j) => <th key={j}>{h}</th>)}</tr></thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>{r.map((c, k) => (k === 0 ? <th key={k}><Inline text={c} /></th> : <td key={k}><Inline text={c} /></td>))}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "point":
            return <Point key={i} title={b.title} tone={b.tone}><Inline text={b.text} /></Point>;
          default:
            return null;
        }
      })}
    </>
  );
}
