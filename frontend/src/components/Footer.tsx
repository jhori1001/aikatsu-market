import Link from "next/link";
import { PAGES, SITE } from "@/lib/site";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <nav className="footer-nav">
          {PAGES.map((page) => (
            <Link key={page.href} href={page.href}>
              {page.label}
            </Link>
          ))}
        </nav>

        {/* 姉妹サイト（カドソバ＝日輪。同じ kadosoba.com のトップ）。このサイトは basePath=/aikatsu
            なので、next/link にすると /aikatsu が付いてしまう。<a> で直に書く */}
        <p className="footer-sister">
          <a href="https://kadosoba.com/">鬼滅の刃 日輪バトルスラッシュ（バトスラ）の相場</a>
        </p>

        {/* サイトの目的（2026-11-23、ユーザー指示「転売・投資を目的としたサイトではない、という文言が欲しい」。
            SNS で否定的な声があったため。全ページのフッターに出す） */}
        <p className="footer-purpose">
          このサイトは、カードを集めて遊ぶ人が「いまどのくらいで出回っているか」を知るための相場の記録です。
          転売や投資をすすめるものではありません。表示している金額は参考値で、値上がりを約束するものではありません。
        </p>

        <p className="footer-note">
          当サイトは個人が運営する非公式のファンサイトです。「{SITE.game}」の発行元・制作元、
          その他の権利者とは一切関係ありません。
        </p>

        <p className="footer-rights">
          {SITE.rights.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>

        <p className="footer-copy">
          © {new Date().getFullYear()} {SITE.name}
        </p>
      </div>
    </footer>
  );
}
