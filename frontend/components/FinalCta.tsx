import Reveal from "@/frontend/components/Reveal";
import ScrubText from "@/frontend/components/ScrubText";
import { whatsappCustomLink } from "@/shared/site";

export default function FinalCta() {
  return (
    <section className="final-cta" id="pedido">
      <Reveal>
        <span className="hero-overline">Agora é sua vez</span>

        <ScrubText lines={[[{ text: "Sua ideia." }], [{ text: "Sua agenda.", em: true }]]} />

        <p>Escolha seu modelo, monte o carrinho com quantas agendas quiser e pague online.</p>

        <div className="final-actions">
          <a className="button button-accent final-button" href="#produtos">
            Escolher minhas agendas
            <span>↑</span>
          </a>
        </div>

        <p className="final-custom">
          Quer uma personalização específica?{" "}
          <a href={whatsappCustomLink()} target="_blank" rel="noreferrer" data-track="clicou_whatsapp">
            Fale com a gente no WhatsApp ↗
          </a>
        </p>
      </Reveal>
    </section>
  );
}
