import Reveal from "./Reveal";
import { INSTAGRAM_EMBED_URL, INSTAGRAM_REEL_URL } from "../lib/config";

export default function ReelSection() {
  return (
    <section className="reel-section" id="video">
      <Reveal className="reel-copy">
        <span className="hero-overline">POR TRÁS DA PERSONALIZE</span>

        <h2>
          Veja de perto.
          <br />
          <em>Conheça nosso universo.</em>
        </h2>

        <a
          className="button button-accent"
          href={INSTAGRAM_REEL_URL}
          target="_blank"
          rel="noreferrer"
        >
          Ver no Instagram
          <span>↗</span>
        </a>
      </Reveal>

      <Reveal className="reel-frame-wrap">
        <div className="reel-frame">
          <iframe
            src={INSTAGRAM_EMBED_URL}
            title="Vídeo da Personalize no Instagram"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      </Reveal>
    </section>
  );
}
