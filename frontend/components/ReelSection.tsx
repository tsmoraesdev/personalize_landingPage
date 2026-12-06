import Reveal from "@/frontend/components/Reveal";
import ScrubText from "@/frontend/components/ScrubText";
import { INSTAGRAM_EMBED_URL, INSTAGRAM_REEL_URL } from "@/shared/site";

export default function ReelSection() {
  return (
    <section className="reel-section" id="video">
      <Reveal className="reel-copy">
        <span className="hero-overline">Por trás da Personalize</span>

        <ScrubText lines={[[{ text: "Veja de perto." }], [{ text: "Conheça nosso universo.", em: true }]]} />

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
