// AIのロボット（名乗って来たもの）にはページを出さない（2026-11-16、カドソバの middleware と同じ。lib/aiBots.ts）。
// kadosoba.com/aikatsu から来るものはカドソバ側で先に止まるが、aikatsu-market.vercel.app へ直接来るものはここで止める。
import { NextResponse, type NextRequest } from "next/server";
import { isAiBot } from "@/lib/aiBots";

export function middleware(request: NextRequest) {
  if (isAiBot(request.headers.get("user-agent"))) {
    return new NextResponse("AIによる収集はお断りしています", {
      status: 403,
      headers: { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" },
    });
  }
  return NextResponse.next();
}

export const config = {
  // ページだけに通す（2026-11-16）。Vercel では middleware が配信の作り置きより先に、リクエストごとに動き、
  // その分の CPU が無料枠（Fluid Active CPU 月4時間）から引かれる。1ページで数十枚出るカード画像（/img/cards/…webp）や
  // robots.txt・sitemap.xml・ads.txt など「.拡張子」で終わるものまで通していたので、それを外す
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.[A-Za-z0-9]+$).*)"],
};
