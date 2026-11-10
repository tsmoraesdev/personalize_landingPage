import Reveal from "./Reveal";
import { whatsappGeneralLink } from "../lib/config";

export default function FinalCta() {
  return (
    <section className="final-cta" id="pedido">
      <Reveal>
        <span className="hero-overline">AGORA É SUA VEZ</span>

        <h2>
          Sua ideia.
          <br />
          <em>Sua agenda.</em>
        </h2>

        <p>Escolha seu modelo e compre online, ou fale com a gente pelo WhatsApp.</p>

        <div className="final-actions">
          <a className="button button-accent final-button" href="#produtos">
            Comprar online
            <span>↓</span>
          </a>

          <a
            className="button button-ghost final-button"
            href={whatsappGeneralLink()}
            target="_blank"
            rel="noreferrer"
            data-track="clicou_whatsapp"
          >
            Falar no WhatsApp
            <span>↗</span>
          </a>
        </div>
      </Reveal>
    </section>
  );
}
