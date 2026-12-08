import Link from "next/link";
import { INSTAGRAM_REEL_URL } from "@/shared/site";
import { StickyCartCta } from "@/frontend/components/CartButtons";

export default function Footer() {
  return (
    <>
      <footer className="footer dark-footer">
        <a className="footer-brand" href="#inicio">
          <img src="/logo-personalize-trim.png" alt="Personalize" />
        </a>

        <span>© 2026 Personalize</span>

        <Link className="footer-legal" href="/privacidade">
          Política de privacidade
        </Link>

        <a href={INSTAGRAM_REEL_URL} target="_blank" rel="noreferrer">
          Instagram ↗
        </a>
      </footer>

      <StickyCartCta />
    </>
  );
}
