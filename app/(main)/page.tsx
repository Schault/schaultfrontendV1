import ShoeScroll from "@/components/ShoeScroll";
import ScrollProgressBar from "@/components/ScrollProgressBar";
import ScrollOverlays from "@/components/ScrollOverlays";
import EveryLayerSection from "@/components/EveryLayerSection";
import CollectionHero from "@/components/CollectionHero";
import AboutSection from "@/components/AboutSection";
import FAQ from "@/components/FAQ";
import Footer from "@/components/Footer";
import FeatureGrid from "@/components/FeatureGrid";
import StatsSection from "@/components/StatsSection";
import CTAFooter from "@/components/CTAFooter";
import WaitlistBanner from "@/components/WaitlistBanner";

export default async function Home() {

  return (
    <main className="bg-[#f1f1f1]">
      <WaitlistBanner />
      <ShoeScroll>
        <ScrollProgressBar />
        <ScrollOverlays />
      </ShoeScroll>
      <EveryLayerSection />

      {/* Section A - THE SYSTEM */}
      <FeatureGrid />

      {/* Section B - THE NUMBERS */}
      <StatsSection />

      <CollectionHero />

      <AboutSection />
      <FAQ />

      {/* Section C - CTA FOOTER */}
      <CTAFooter />

      <Footer />
    </main>
  );
}
