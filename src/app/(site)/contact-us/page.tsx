import type { Metadata } from "next"
import { Bug, Lightbulb, LifeBuoy, Mail } from "lucide-react"
import ToolHero from "@/components/Tools/tool-hero"
import ContactForm from "@/components/Contact/contact-form"

const SITE_URL = "https://www.islam-religion.com"
const PAGE_URL = `${SITE_URL}/contact-us`

export const metadata: Metadata = {
  title: "Contact Us | Islam Religion",
  description:
    "Get in touch with Islam Religion. Ask for help, report a mistake in a tool or guide, or share an idea to make the site better.",
  alternates: { canonical: "/contact-us" },
  openGraph: {
    type: "website",
    url: "https://www.islam-religion.com/contact-us",
    siteName: "Islam Religion",
    title: "Contact Us | Islam Religion",
    description:
      "Get in touch with Islam Religion. Ask for help, report a mistake in a tool or guide, or share an idea to make the site better.",
  },
  twitter: {
    card: "summary",
    title: "Contact Us | Islam Religion",
    description:
      "Get in touch with Islam Religion. Ask for help, report a mistake in a tool or guide, or share an idea to make the site better.",
  },
}

// Change this to your real address
const CONTACT_EMAIL = "hello@islam-religion.com"

/**
 * Schema for the Contact Us page.
 * No ratings, reviews or FAQ markup.
 * Organization and WebSite use the same @id values as the About Us page.
 */
const contactPageSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ContactPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: "Contact Us | Islam Religion",
      description:
        "Get in touch with Islam Religion. Ask for help, report a mistake in a tool or guide, or share an idea to make the site better.",
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      breadcrumb: { "@id": `${PAGE_URL}#breadcrumb` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Islam Religion",
      url: SITE_URL,
      description:
        "Free Islamic tools and clear Hajj and Umrah guides for Muslims in the UK.",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: PAGE_URL,
        availableLanguage: "English",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Islam Religion",
      url: SITE_URL,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: SITE_URL,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Contact Us",
          item: PAGE_URL,
        },
      ],
    },
  ],
}

const linkClass =
  "font-semibold text-emerald underline decoration-gold decoration-2 underline-offset-4 transition-colors hover:text-deep-teal"

const items = [
  {
    Icon: LifeBuoy,
    title: "Need help?",
    text: "Stuck with a tool or can't find a guide? Tell us what you were trying to do.",
    tone: "bg-emerald/10 text-emerald",
  },
  {
    Icon: Lightbulb,
    title: "Have a suggestion?",
    text: "Got an idea for a new tool or a topic you'd like us to cover? We'd love to hear it.",
    tone: "bg-gold/20 text-deep-teal",
  },
  {
    Icon: Bug,
    title: "Found a mistake?",
    text: "Tell us which page it was on and what you saw, and we'll fix it.",
    tone: "bg-emerald/10 text-emerald",
  },
]

export default function ContactUsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(contactPageSchema).replace(/</g, "\\u003c"),
        }}
      />

      <ToolHero
        title="Contact"
        highlight="Us"
        description="Got a question, spotted a mistake or have an idea for a new tool? Send us a message and we'll get back to you."
      />

      <section className="mx-auto max-w-7xl px-5 pb-10 pt-6 sm:px-8 lg:px-10 xl:px-12">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          {/* Text: left */}
          <div className="space-y-5 text-sm leading-relaxed text-charcoal">
            <h2 className="font-heading text-lg font-semibold leading-snug text-deep-teal sm:text-xl">
              We&apos;re happy to help
            </h2>

            {items.map(({ Icon, title, text, tone }) => (
              <div key={title} className="flex items-start gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-heading text-base font-semibold text-deep-teal">
                    {title}
                  </h3>
                  <p className="mt-0.5">{text}</p>
                </div>
              </div>
            ))}

            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/20 text-deep-teal">
                <Mail className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-heading text-base font-semibold text-deep-teal">
                  Prefer email?
                </h3>
                <p className="mt-0.5">
                  Write to us at{" "}
                  <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
                    {CONTACT_EMAIL}
                  </a>
                </p>
              </div>
            </div>
          </div>

          {/* Form: right */}
          <div>
            <h2 className="mb-4 font-heading text-lg font-semibold leading-snug text-deep-teal sm:text-xl">
              Send us a message
            </h2>
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  )
}