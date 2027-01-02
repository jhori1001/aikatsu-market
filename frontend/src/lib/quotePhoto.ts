import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/** 書き出しのときに置いた、引用する公式の写真（scripts/products/images.py build）。取れていなければ null で、写真なしのページになる */
export function quotePhoto(slug: string): { file: string; w: number; h: number } | null {
  const dir = path.join(process.cwd(), "public/quote");
  const index = path.join(dir, "index.json");
  if (!existsSync(index)) return null;
  const hit = (JSON.parse(readFileSync(index, "utf8")) as Record<string, { file: string; w: number; h: number }>)[slug];
  return hit && existsSync(path.join(dir, hit.file)) ? hit : null;
}
