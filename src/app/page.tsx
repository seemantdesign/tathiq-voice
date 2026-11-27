import { ClosingCard } from "@/ui/components/ClosingCard";
import { ConversationDemo } from "@/ui/components/ConversationDemo";
import { Faq } from "@/ui/components/Faq";
import { Hero } from "@/ui/components/Hero";
import { HowWeWork } from "@/ui/components/HowWeWork";
import { RewritingRules } from "@/ui/components/RewritingRules";
import { ScrollReveals } from "@/ui/components/ScrollReveals";
import { SiteFooter } from "@/ui/components/SiteFooter";
import { SiteHeader } from "@/ui/components/SiteHeader";

export default function Home() {
  return (
    <>
      <ScrollReveals />
      <SiteHeader />
      <main>
        <Hero />
        <HowWeWork />
        <RewritingRules />
        <ConversationDemo />
        <Faq />
        <ClosingCard />
      </main>
      <SiteFooter />
    </>
  );
}
