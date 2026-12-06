import Reveal from "@/frontend/components/Reveal";
import ScrubText from "@/frontend/components/ScrubText";

export default function Hero() {
  return (
    <section className="hero dark-hero" id="inicio">
      <div className="hero-background-image" />
      <div className="hero-overlay" />

      <div className="hero-copy">
        <Reveal>
          <span className="hero-overline">Personalize</span>
        </Reveal>

        <ScrubText as="h1" auto lines={[[{ text: "Sua rotina." }], [{ text: "Seu universo.", em: true }]]} />

        <Reveal>
          <p>Agendas criadas para carregar aquilo que faz parte de você.</p>
        </Reveal>

        <Reveal className="hero-button-reveal">
          <a className="button button-accent" href="#colecao">
            Descobrir a coleção
            <span>↓</span>
          </a>
        </Reveal>
      </div>


      <div className="hero-scroll">
        <span>01</span>
        <i />
        <span>SCROLL</span>
      </div>
    </section>
  );
}
