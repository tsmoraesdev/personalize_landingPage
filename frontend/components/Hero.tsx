import Reveal from "@/frontend/components/Reveal";

export default function Hero() {
  return (
    <section className="hero dark-hero" id="inicio">
      <div className="hero-background-image" />
      <div className="hero-overlay" />

      <div className="hero-copy">
        <Reveal>
          <span className="hero-overline"></span>
        </Reveal>

        <Reveal className="hero-title-reveal">
          <h1>
            Sua rotina.
            <br />
            <em>Seu universo.</em>
          </h1>
        </Reveal>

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

      <div className="hero-product-area">
        <div className="hero-product-stage">
          <div className="hero-product-frame">
            <img
              src="/agendas/agenda-gryffindor.webp"
              alt="Agenda personalizada"
            />
            <i className="tilt-glare" aria-hidden="true" />
          </div>
        </div>
      </div>

      <div className="hero-scroll">
        <span></span>
        <i />
        <span></span>
      </div>
    </section>
  );
}
