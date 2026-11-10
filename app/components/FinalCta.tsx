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

        <p>Escolha seu modelo e fale com a gente pelo WhatsApp.</p>

        <a
          className="button button-accent final-button"
          href={whatsappGeneralLink()}
          target="_blank"
          rel="noreferrer"
        >
          Fazer meu pedido
          <span>↗</span>
        </a>
      </Reveal>
    </section>
  );
}
