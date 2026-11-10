import Header from "./components/Header";
import Hero from "./components/Hero";
import AgendaStack from "./components/AgendaStack";
import Products from "./components/Products";
import Manifesto from "./components/Manifesto";
import ReelSection from "./components/ReelSection";
import FinalCta from "./components/FinalCta";
import Footer from "./components/Footer";

export default function Home() {
  return (
    <main className="dark-site">
      <Header />
      <Hero />
      <AgendaStack />
      <Products />
      <Manifesto />
      <ReelSection />
      <FinalCta />
      <Footer />
    </main>
  );
}
