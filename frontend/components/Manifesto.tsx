import Reveal from "@/frontend/components/Reveal";
import ScrubText from "@/frontend/components/ScrubText";

export default function Manifesto() {
  return (
    <section className="manifesto">
      <Reveal>
        <span className="manifesto-kicker">Personalize</span>

        <ScrubText
          lines={[
            [{ text: "Algumas coisas a gente" }],
            [{ text: "simplesmente" }, { text: "não quer esquecer.", em: true }],
          ]}
        />
      </Reveal>
    </section>
  );
}
