import type { Metadata } from "next";
import ExploreJourney from "@/components/Home/ExploreJourney";
import FaqSection from "@/components/Home/Faqsection";
import FeaturedBlog from "@/components/Home/Featuredarticle";
import HomeHero from "@/components/Home/Home-hero";
import PilgrimagePath from "@/components/Home/PilgrimagePath";
import PlanningTools from "@/components/Home/PlanningTools";
import TrustStats from "@/components/Home/trust-stats";
import { TrustBadges } from "@/components/Home/TrustBadges";
import VerseOfTheDay from "@/components/Home/VerseOfTheDay";
import WhoIsManasikFor from "@/components/Home/WhoIsManasikFor";
import WhyManasik from "@/components/Home/WhyManasik";
import { tools } from "@/components/Tools/alltools";

/* ==========================================================================
   SEO Metadata for the Homepage
   Focus keyword: Hajj and Umrah guides
   ========================================================================== */
const SITE_URL = "https://islam-religion.com";
const SITE_NAME = "Islam Religion";
const TITLE = "Islam Religion | Hajj, Umrah Guides & Free Islamic Tools";
const DESCRIPTION =
  "Explore Hajj and Umrah guides, free Islamic tools, authentic Duas, Ziyaraat guides and helpful Islamic resources for your journey.";

// No logo yet, so the favicon is used. Replace with /logo.png once you have one.
const LOGO_URL = `${SITE_URL}/favicon.ico`;

export const metadata: Metadata = {
  // "absolute" stops the layout's title template from adding the site name twice
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: [
    "Hajj and Umrah guides",
    "Islam Religion",
    "free Islamic tools",
    "Hajj guide",
    "Umrah guide",
    "Islamic Duas",
    "Ziyaraat guides",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    locale: "en_GB",
  },
  twitter: {
    // "summary" because there is no share image yet; switch back to
    // "summary_large_image" when you add one
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
};

/* ==========================================================================
   Structured Data (JSON-LD): Organization + WebSite + WebPage
   ========================================================================== */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: LOGO_URL,
      },
      description: DESCRIPTION,
      // Add your real social profile links here, for example:
      // sameAs: ["https://www.facebook.com/yourpage", "https://www.youtube.com/@yourchannel"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: TITLE,
      description: DESCRIPTION,
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          // "<" is escaped so the JSON can never break out of the script tag
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <main>
        <HomeHero />
        {/* <AyahHighlightSection/> */}
        <TrustBadges />
        <TrustStats toolsCount={tools.length} />
        <PlanningTools />
        <VerseOfTheDay />
        <PilgrimagePath />
        <WhoIsManasikFor />
        <ExploreJourney />
        <WhyManasik />
        <FeaturedBlog />
        <FaqSection />
      </main>
    </>
  );
}