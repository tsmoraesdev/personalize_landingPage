import { whatsappGeneralLink } from "../lib/config";

export default function Header() {
  return (
    <header className="site-header logo-header">
      <a href="#inicio" aria-label="Personalize - Página inicial">
        <img
          src="/logo-personalize-trim.png"
          alt="Logo da Personalize"
          className="top-logo"
        />
      </a>

      <nav className="simple-nav">
        <a href="#colecao">Coleção</a>
        <a href="#produtos">Preços</a>
        <a href="#video">Vídeo</a>
        <a href="#pedido">Pedido</a>
      </nav>

      <a
        className="header-whatsapp"
        href={whatsappGeneralLink()}
        target="_blank"
        rel="noreferrer"
        data-track="clicou_whatsapp"
      >
        WhatsApp ↗
      </a>
    </header>
  );
}
