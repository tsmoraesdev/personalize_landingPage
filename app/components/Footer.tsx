import { INSTAGRAM_REEL_URL, whatsappGeneralLink } from "../lib/config";

export default function Footer() {
  return (
    <>
      <footer className="footer dark-footer">
        <a className="footer-brand" href="#inicio">
          <img src="/logo-personalize-trim.png" alt="Personalize" />
        </a>

        <span>© 2026 Personalize</span>

        <a href={INSTAGRAM_REEL_URL} target="_blank" rel="noreferrer">
          Instagram ↗
        </a>
      </footer>

      <a
        className="mobile-sticky-cta"
        href={whatsappGeneralLink()}
        target="_blank"
        rel="noreferrer"
        data-track="clicou_whatsapp"
      >
        Fazer meu pedido
        <span>↗</span>
      </a>
    </>
  );
}
