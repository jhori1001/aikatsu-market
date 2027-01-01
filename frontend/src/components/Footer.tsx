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

        <p className="footer-note">
          当サイトは個人が運営する非公式のファンサイトです。「{SITE.game}」の発行元・制作元、
          その他の権利者とは一切関係ありません。
        </p>

        {/* Amazonアソシエイトの決まりの一文。商品ページは「PR」だけにして、ここに1回だけ出す（2027-01-01、ユーザー指示） */}
        <p className="footer-note">Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。</p>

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
