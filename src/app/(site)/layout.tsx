import type { Metadata } from "next";
import Header from "@/components/Layout/Header";
import Footer from "@/components/Layout/Footer";
import { AnnouncementBar } from "@/components/Layout/AnnouncementBar";

const SITE_URL = "https://islam-religion.com";
const SITE_NAME = "Islam Religion";
const TITLE = "Islam Religion | Hajj, Umrah Guides & Free Islamic Tools";
const DESCRIPTION =
  "Explore Hajj and Umrah guides, free Islamic tools, authentic Duas, Ziyaraat guides and helpful Islamic resources for your journey.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s | ${SITE_NAME}`,
  },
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
  alternates: {
    canonical: "./",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_GB",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    other: [
      { rel: "icon", url: "/android-chrome-192x192.png", sizes: "192x192" },
      { rel: "icon", url: "/android-chrome-512x512.png", sizes: "512x512" },
    ],
  },
};

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <AnnouncementBar />
      <Header />

      <main className="pb-16">{children}</main>

      <Footer />
    </>
  );
}