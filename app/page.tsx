import Header from "@/frontend/components/Header";
import Hero from "@/frontend/components/Hero";
import AgendaStack from "@/frontend/components/AgendaStack";
import Products from "@/frontend/components/Products";
import Manifesto from "@/frontend/components/Manifesto";
import ReelSection from "@/frontend/components/ReelSection";
import FinalCta from "@/frontend/components/FinalCta";
import Footer from "@/frontend/components/Footer";
import Immersion from "@/frontend/features/immersion/Immersion";
import ChatWidget from "@/frontend/features/assistant/ChatWidget";
import CheckoutProvider from "@/frontend/features/checkout/CheckoutProvider";

export default function Home() {
  return (
    <CheckoutProvider>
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
      <Immersion />
      <ChatWidget />
    </CheckoutProvider>
  );
}
