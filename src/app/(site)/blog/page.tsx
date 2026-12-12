import Link from "next/link";
import { db } from "@/db";
import { posts, categories, postCategories } from "@/db/schema";
import { eq, desc, asc, inArray } from "drizzle-orm";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import BlogList from "./blog-list";

const SITE_URL = "https://www.islam-religion.com";
const PAGE_URL = `${SITE_URL}/blog`;

export const metadata: Metadata = {
  title: "Hajj & Umrah Blog: Guides and Tips | Islam Religion",
  description:
    "Read clear guides, practical tips and stories to help you prepare for Hajj and Umrah, from packing and duas to travel and rituals.",
  alternates: { canonical: "/blog" },
  openGraph: {
    type: "website",
    url: PAGE_URL,
    siteName: "Islam Religion",
    title: "Hajj & Umrah Blog: Guides and Tips | Islam Religion",
    description:
      "Read clear guides, practical tips and stories to help you prepare for Hajj and Umrah, from packing and duas to travel and rituals.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Hajj & Umrah Blog: Guides and Tips | Islam Religion",
    description:
      "Read clear guides, practical tips and stories to help you prepare for Hajj and Umrah, from packing and duas to travel and rituals.",
  },
};

const blogSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: "Hajj & Umrah Blog: Guides and Tips | Islam Religion",
      description:
        "Read clear guides, practical tips and stories to help you prepare for Hajj and Umrah, from packing and duas to travel and rituals.",
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${PAGE_URL}#blog` },
      breadcrumb: { "@id": `${PAGE_URL}#breadcrumb` },
    },
    {
      "@type": "Blog",
      "@id": `${PAGE_URL}#blog`,
      url: PAGE_URL,
      name: "Islam Religion Blog",
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Islam Religion",
      url: SITE_URL,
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
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Blog", item: PAGE_URL },
      ],
    },
  ],
};

export const revalidate = 300;

async function getPublishedPosts() {
  // Primary category stays in categoryName / categorySlug (unchanged),
  // and every selected category is added as categoryNames / categorySlugs.
  const rows = await db
    .select({
      id: posts.id,
      title: posts.title,
      slug: posts.slug,
      excerpt: posts.excerpt,
      featuredImage: posts.featuredImage,
      categoryName: categories.name,
      categorySlug: categories.slug,
    })
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(eq(posts.status, "published"))
    .orderBy(desc(posts.publishedAt));

  if (rows.length === 0) {
    return [];
  }

  const links = await db
    .select({
      postId: postCategories.postId,
      name: categories.name,
      slug: categories.slug,
    })
    .from(postCategories)
    .innerJoin(categories, eq(postCategories.categoryId, categories.id))
    .where(
      inArray(
        postCategories.postId,
        rows.map((row) => row.id)
      )
    )
    .orderBy(asc(categories.name));

  const byPost = new Map<string, { names: string[]; slugs: string[] }>();

  for (const link of links) {
    const entry = byPost.get(link.postId) ?? { names: [], slugs: [] };
    entry.names.push(link.name);
    entry.slugs.push(link.slug);
    byPost.set(link.postId, entry);
  }

  return rows.map((row) => {
    const entry = byPost.get(row.id) ?? { names: [], slugs: [] };

    // Old posts may only have the primary category, so make sure it is included.
    if (row.categorySlug && !entry.slugs.includes(row.categorySlug)) {
      entry.slugs.unshift(row.categorySlug);
      entry.names.unshift(row.categoryName ?? row.categorySlug);
    }

    return {
      ...row,
      categoryNames: entry.names,
      categorySlugs: entry.slugs,
    };
  });
}

async function getCategories() {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
    })
    .from(categories)
    .orderBy(asc(categories.name));
}

export default async function BlogPage() {
  const [allPosts, allCategories] = await Promise.all([
    getPublishedPosts(),
    getCategories(),
  ]);

  return (
    <div>
      {/* Hero */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(blogSchema).replace(/</g, "\\u003c"),
        }}
      />
      <section className="relative overflow-hidden bg-deep-teal pb-16 pt-10 sm:pb-20 sm:pt-14">
        <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex items-center justify-center gap-2 text-sm text-white/70 sm:mb-4"
          >
            <Link href="/" className="transition-colors hover:text-gold">
              Home
            </Link>

            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />

            <span className="relative inline-block text-gold">
              Blog
              <svg
                aria-hidden="true"
                viewBox="0 0 120 10"
                preserveAspectRatio="none"
                fill="none"
                className="pointer-events-none absolute left-1/2 top-full mt-[0.1em] h-[0.18em] w-[90%] -translate-x-1/2 text-gold"
              >
                <path
                  d="M2 5 Q12 0 22 5 T42 5 T62 5 T82 5 T102 5 T118 5"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </span>
          </nav>
          <h1 className="font-heading text-3xl font-medium text-white sm:text-4xl lg:text-5xl">
            Explore Our{" "}
            <span className="relative inline-block text-[#2BB589]">
              Blog
              <svg
                aria-hidden="true"
                viewBox="0 0 120 10"
                preserveAspectRatio="none"
                fill="none"
                className="pointer-events-none absolute left-1/2 top-full mt-[0.05em] h-[0.18em] w-[70%] -translate-x-1/2 text-gold"
              >
                <path
                  d="M2 5 Q12 0 22 5 T42 5 T62 5 T82 5 T102 5 T118 5"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </span>
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm font-normal leading-6 text-white/70 sm:mt-4 sm:text-base">
            Practical guides, authentic reflections, and everything you need to
            prepare for Hajj and Umrah with confidence.
          </p>
        </div>

        {/* Wavy bottom */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-[-1px] left-0 z-10 block h-[36px] w-full text-warm-white sm:h-[48px] lg:h-[64px]"
        >
          <path
            fill="currentColor"
            d="M0 40 C120 80 240 80 360 50 C480 20 600 20 720 45 C840 70 960 70 1080 45 C1200 20 1320 20 1440 50 L1440 80 L0 80 Z"
          />
        </svg>
      </section>

      {/* Category filter + posts grid */}
      <BlogList posts={allPosts} categories={allCategories} />
    </div>
  );
}