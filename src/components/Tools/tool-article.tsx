// app/blog/[slug]/page.tsx
import { cache } from "react"
import { notFound } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import type { Metadata } from "next"
import { and, desc, eq, ne } from "drizzle-orm"
import { db } from "@/db"
import { posts, categories, users } from "@/db/schema"
import { ChevronRight, ListOrdered } from "lucide-react"
import PostFaqSection from "@/components/Blog/post-faq-section"

// Build post pages ahead of time and refresh them every 5 minutes.
export const revalidate = 300

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "")

// Pre-render every published post at build time.
// New posts not yet built are rendered on first visit, then cached.
export async function generateStaticParams() {
  const rows = await db
    .select({ slug: posts.slug })
    .from(posts)
    .where(eq(posts.status, "published"))

  return rows.map((row) => ({ slug: row.slug }))
}

/**
 * Turns a JSON-LD object into a string that is safe to put inside a
 * <script> tag. Escaping "<" stops a "</script>" in the data from
 * breaking out of the tag.
 */
function toJsonLdString(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c")
}

/**
 * Parses the custom schema saved in the dashboard.
 * Returns null if it is empty or invalid, so a bad value never breaks the page.
 */
function parseCustomSchema(raw: string | null): object | null {
  if (!raw) {
    return null
  }

  try {
    const parsed: unknown = JSON.parse(raw)

    if (typeof parsed !== "object" || parsed === null) {
      return null
    }

    return parsed
  } catch {
    return null
  }
}

// Makes a relative path absolute using the site URL. Absolute URLs are left alone.
function toAbsoluteUrl(value: string): string {
  if (/^https?:\/\//i.test(value)) {
    return value
  }

  return `${SITE_URL}${value.startsWith("/") ? value : `/${value}`}`
}

// Cleans every link in the post body: keeps only href/target/rel/title/id,
// and removes <mark>, <span>, <font>, <u> wrappers the editor puts inside links
// (highlights / inline colors). The page CSS then styles the link.
function cleanLinks(html: string): string {
  return html.replace(
    /<a(\s[^>]*)?>([\s\S]*?)<\/a>/gi,
    (_match, attrs: string | undefined, inner: string) => {
      const kept = attrs
        ? (
            attrs.match(
              /\s(?:href|target|rel|title|id)\s*=\s*("[^"]*"|'[^']*')/gi
            ) || []
          ).join("")
        : ""

      const cleanInner = inner.replace(
        /<\/?(?:mark|span|font|u)\b[^>]*>/gi,
        ""
      )

      return `<a${kept}>${cleanInner}</a>`
    }
  )
}

// Removes inline styles / fixed widths / colors the editor adds to table markup
// (these override the Tailwind classes), then wraps each table in a full-width
// scroll container.
function wrapTablesForMobileScroll(html: string): string {
  const stripAttrs = (attrs: string) =>
    attrs.replace(
      /\s(?:style|width|height|bgcolor|colwidth|align|valign)\s*=\s*("[^"]*"|'[^']*')/gi,
      ""
    )

  return html.replace(
    /<table(\s[^>]*)?>([\s\S]*?)<\/table>/gi,
    (_match, attrs: string | undefined, innerHtml: string) => {
      const cleanInner = innerHtml
        .replace(/<colgroup[\s\S]*?<\/colgroup>/gi, "")
        .replace(/<col\b[^>]*>/gi, "")
        .replace(
          /<(thead|tbody|tfoot|tr|th|td)(\s[^>]*)?>/gi,
          (_m, tag: string, a: string | undefined) =>
            `<${tag}${a ? stripAttrs(a) : ""}>`
        )

      const cleanAttrs = attrs ? stripAttrs(attrs) : ""

      return `<div class="my-5 w-full max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-deep-teal/20 bg-white shadow-[0_2px_10px_rgba(6,63,58,0.08)] [-webkit-overflow-scrolling:touch]"><table${cleanAttrs}>${cleanInner}</table></div>`
    }
  )
}

type TocItem = {
  id: string
  text: string
  level: 2 | 3
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
}

// Adds an id to every h2/h3 in the post body (keeps existing ids)
// and returns the table of contents built from those headings.
function addHeadingIdsAndBuildToc(html: string): {
  html: string
  toc: TocItem[]
} {
  const toc: TocItem[] = []
  const used = new Set<string>()

  const result = html.replace(
    /<h([23])(\b[^>]*)>([\s\S]*?)<\/h\1>/gi,
    (_match, level: string, attrs: string, inner: string) => {
      const text = inner
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim()

      if (!text) {
        return `<h${level}${attrs}>${inner}</h${level}>`
      }

      const existing = attrs.match(/\sid=["']([^"']+)["']/i)
      let id = existing ? existing[1] : slugifyHeading(text) || "section"

      if (!existing) {
        const base = id
        let count = 2
        while (used.has(id)) {
          id = `${base}-${count}`
          count += 1
        }
      }

      used.add(id)
      toc.push({ id, text, level: Number(level) as 2 | 3 })

      return existing
        ? `<h${level}${attrs}>${inner}</h${level}>`
        : `<h${level}${attrs} id="${id}">${inner}</h${level}>`
    }
  )

  return { html: result, toc }
}

// cache() makes generateMetadata and the page share ONE database query.
const getPost = cache(async (slug: string) => {
  const [post] = await db
    .select({
      id: posts.id,
      title: posts.title,
      slug: posts.slug,
      excerpt: posts.excerpt,
      content: posts.content,
      featuredImage: posts.featuredImage,
      status: posts.status,
      seoTitle: posts.seoTitle,
      metaDescription: posts.metaDescription,
      focusKeyphrase: posts.focusKeyphrase,
      canonicalUrl: posts.canonicalUrl,
      robotsIndex: posts.robotsIndex,
      robotsFollow: posts.robotsFollow,
      breadcrumbTitle: posts.breadcrumbTitle,
      ogTitle: posts.ogTitle,
      ogDescription: posts.ogDescription,
      ogImage: posts.ogImage,
      twitterTitle: posts.twitterTitle,
      twitterDescription: posts.twitterDescription,
      twitterImage: posts.twitterImage,
      schemaType: posts.schemaType,
      customSchema: posts.customSchema,
      faqs: posts.faqs,
      publishedAt: posts.publishedAt,
      categoryName: categories.name,
      authorName: users.name,
    })
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(users, eq(posts.authorId, users.id))
    .where(eq(posts.slug, slug))
    .limit(1)

  return post
})

// Other published posts (newest first) for the related posts section.
// Only the fields the cards need are selected.
async function getOtherPosts(currentSlug: string) {
  return db
    .select({
      id: posts.id,
      title: posts.title,
      slug: posts.slug,
      featuredImage: posts.featuredImage,
    })
    .from(posts)
    .where(and(eq(posts.status, "published"), ne(posts.slug, currentSlug)))
    .orderBy(desc(posts.publishedAt))
    .limit(6)
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = await getPost(slug)

  if (!post) {
    return {}
  }

  const canonicalUrl = post.canonicalUrl || `/blog/${post.slug}`

  return {
    title: post.seoTitle || post.title,
    description: post.metaDescription || post.excerpt || undefined,
    keywords: post.focusKeyphrase || undefined,
    alternates: { canonical: canonicalUrl },
    robots: {
      index: post.robotsIndex !== "noindex",
      follow: post.robotsFollow !== "nofollow",
    },
    openGraph: {
      title: post.ogTitle || post.seoTitle || post.title,
      description:
        post.ogDescription ||
        post.metaDescription ||
        post.excerpt ||
        undefined,
      url: canonicalUrl,
      images: post.ogImage
        ? [{ url: post.ogImage }]
        : post.featuredImage
          ? [{ url: post.featuredImage }]
          : undefined,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title:
        post.twitterTitle ||
        post.ogTitle ||
        post.seoTitle ||
        post.title,
      description:
        post.twitterDescription ||
        post.ogDescription ||
        post.metaDescription ||
        post.excerpt ||
        undefined,
      images:
        post.twitterImage || post.ogImage || post.featuredImage
          ? [post.twitterImage || post.ogImage || post.featuredImage!]
          : undefined,
    },
  }
}

type RelatedPost = {
  id: number | string
  title: string
  slug: string
  featuredImage: string | null
}

// Simple, compact table of contents: no numbers, H3 slightly indented.
function TocList({ toc }: { toc: TocItem[] }) {
  return (
    <ul className="space-y-0.5">
      {toc.map((item) => (
        <li key={item.id} className={item.level === 3 ? "pl-4" : ""}>
          <a
            href={`#${item.id}`}
            className="flex items-start gap-2 py-0.5 text-sm leading-snug text-charcoal transition-colors hover:text-emerald"
          >
            <span
              aria-hidden="true"
              className={`mt-[7px] shrink-0 rounded-full bg-emerald ${
                item.level === 3 ? "h-1 w-1 opacity-60" : "h-1.5 w-1.5"
              }`}
            />
            <span className={item.level === 2 ? "font-medium" : ""}>
              {item.text}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

function RelatedPostsList({ items }: { items: RelatedPost[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`/blog/${item.slug}`}
            className="group flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-emerald/5"
          >
            <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-soft-beige">
              {item.featuredImage && (
                <Image
                  src={item.featuredImage}
                  alt={item.title}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              )}
            </div>

            <span className="line-clamp-3 text-sm font-medium leading-snug text-charcoal transition-colors group-hover:text-emerald">
              {item.title}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const [post, otherPosts] = await Promise.all([
    getPost(slug),
    getOtherPosts(slug),
  ])

  if (!post || post.status !== "published") {
    notFound()
  }

  const pageUrl = toAbsoluteUrl(post.canonicalUrl || `/blog/${post.slug}`)
  const imageUrl = post.featuredImage
    ? toAbsoluteUrl(post.featuredImage)
    : post.ogImage
      ? toAbsoluteUrl(post.ogImage)
      : undefined

  // Default schema: website URL, blog type, title, meta description, focus keyword, image URL.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": post.schemaType || "BlogPosting",
    "@id": `${pageUrl}#article`,
    url: pageUrl,
    mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
    isPartOf: SITE_URL
      ? { "@type": "WebSite", url: SITE_URL }
      : undefined,
    headline: post.seoTitle || post.title,
    name: post.title,
    description: post.metaDescription || post.excerpt || undefined,
    keywords: post.focusKeyphrase || undefined,
    image: imageUrl,
    articleSection: post.categoryName || undefined,
    datePublished: post.publishedAt
      ? new Date(post.publishedAt).toISOString()
      : undefined,
    author: post.authorName
      ? { "@type": "Person", name: post.authorName }
      : undefined,
  }

  // Custom JSON-LD pasted in the dashboard (FAQPage, HowTo, Event, etc.)
  const customJsonLd = parseCustomSchema(post.customSchema)

  // Lazy-load images inside the post body so they don't block the page.
  const lazyContent = post.content.replace(
    /<img(?![^>]*\sloading=)/gi,
    '<img loading="lazy" decoding="async"'
  )

  // Clean links (remove editor highlights / inline colors).
  const linksCleaned = cleanLinks(lazyContent)

  // Clean + wrap each table without mutating stored HTML.
  const tablesWrapped = wrapTablesForMobileScroll(linksCleaned)

  // Add heading ids and build the table of contents.
  const { html: content, toc } = addHeadingIdsAndBuildToc(tablesWrapped)

  return (
    <div>
      {/* Hero: green, same style as the tool pages and blog list */}
      <section className="relative overflow-hidden bg-deep-teal pb-14 pt-8 sm:pb-16 sm:pt-10">
        <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          {/* Breadcrumb: centred */}
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex flex-wrap items-center justify-center gap-2 text-sm text-white/70 sm:mb-4"
          >
            <Link href="/" className="transition-colors hover:text-gold">
              Home
            </Link>

            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />

            <Link
              href="/blog"
              className="relative inline-block text-gold transition-colors hover:text-white"
            >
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
            </Link>
          </nav>

          <h1 className="mx-auto max-w-3xl font-heading text-xl font-normal leading-snug text-white sm:text-2xl lg:text-3xl">
            {post.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-white/70 sm:text-sm">
            <span>By {post.authorName || "Admin"}</span>

            {post.publishedAt && (
              <>
                <span aria-hidden="true">&middot;</span>

                <time dateTime={new Date(post.publishedAt).toISOString()}>
                  {new Date(post.publishedAt).toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </time>
              </>
            )}
          </div>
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

      {/* Blog view */}
      <div className="bg-white">
        <article className="mx-auto max-w-5xl px-4 pb-10 pt-5 sm:px-6 sm:pb-14 sm:pt-6 lg:px-8">
          {/* JSON-LD: default schema from the schema type */}
          {/* eslint-disable-next-line react/no-danger */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: toJsonLdString(jsonLd),
            }}
          />

          {/* JSON-LD: custom schema pasted in the dashboard */}
          {customJsonLd && (
            // eslint-disable-next-line react/no-danger
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: toJsonLdString(customJsonLd),
              }}
            />
          )}

          <div className="mx-auto w-full min-w-0 max-w-4xl">
            {/* Back button above the image */}
            <div className="mb-4">
              <Link
                href="/blog"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald transition-colors hover:text-rich-emerald"
              >
                ← Back to blogs
              </Link>
            </div>

            {post.featuredImage && (
              <div className="relative mb-6 aspect-[16/9] w-full overflow-hidden rounded-2xl bg-soft-beige">
                <Image
                  src={post.featuredImage}
                  alt={post.title}
                  fill
                  priority
                  quality={75}
                  sizes="(min-width: 896px) 896px, 100vw"
                  className="object-cover"
                />
              </div>
            )}

            {/* Table of contents: the only one, right after the featured image */}
            {toc.length > 0 && (
              <nav
                aria-label="Table of contents"
                className="mb-6 overflow-hidden rounded-2xl border border-deep-teal/20 bg-white shadow-[0_2px_10px_rgba(6,63,58,0.08)]"
              >
                <div className="flex items-center gap-2 bg-deep-teal px-4 py-2.5 text-sm font-semibold text-white">
                  <ListOrdered
                    className="h-4 w-4 shrink-0 text-gold-light"
                    aria-hidden="true"
                  />
                  Table of Contents
                </div>

                <div className="px-4 py-3">
                  <TocList toc={toc} />
                </div>
              </nav>
            )}

            <div
              className="
                prose prose-sm sm:prose-base
                max-w-none
                text-charcoal

                prose-p:my-3
                prose-p:leading-7
                sm:prose-p:leading-7

                prose-headings:font-medium
                prose-headings:tracking-tight
                prose-headings:text-charcoal

                prose-h2:mb-3
                prose-h2:mt-7
                prose-h2:text-xl
                sm:prose-h2:text-2xl

                prose-h3:mb-2
                prose-h3:mt-5
                prose-h3:text-lg
                sm:prose-h3:text-xl

                prose-h4:mb-2
                prose-h4:mt-4

                [&_h2]:scroll-mt-24
                [&_h3]:scroll-mt-24

                [&_a]:!font-semibold
                [&_a]:!text-emerald
                [&_a]:!bg-transparent
                [&_a]:!underline
                [&_a]:!decoration-gold
                [&_a]:!decoration-2
                [&_a]:!underline-offset-4
                [&_a]:transition-colors
                [&_a:hover]:!text-deep-teal
                [&_a_*]:!text-inherit
                [&_a_*]:!bg-transparent
                [&_a_*]:!font-semibold
                [&_mark]:!bg-transparent
                [&_mark]:!text-inherit

                prose-strong:font-medium
                prose-strong:text-charcoal

                prose-li:my-0.5
                prose-li:leading-7
                prose-li:marker:text-emerald

                [&_ul]:my-3
                [&_ul]:list-disc
                [&_ul]:pl-6

                [&_ol]:my-3
                [&_ol]:list-decimal
                [&_ol]:pl-6

                [&_li>ul]:my-1
                [&_li>ol]:my-1

                [&_blockquote]:my-4
                [&_blockquote]:border-l-4
                [&_blockquote]:border-emerald
                [&_blockquote]:bg-soft-beige/40
                [&_blockquote]:px-4
                [&_blockquote]:py-2
                [&_blockquote]:text-muted-teal

                [&_hr]:my-6
                [&_hr]:border-soft-beige

                [&_table]:!m-0
                [&_table]:!w-full
                [&_table]:!min-w-[520px]
                [&_table]:!table-auto
                [&_table]:border-collapse
                [&_table]:text-left
                [&_table]:text-sm
                sm:[&_table]:!min-w-full

                [&_thead]:!border-0
                [&_thead]:!bg-emerald

                [&_th]:!bg-emerald
                [&_th]:!px-4
                [&_th]:!py-3
                [&_th]:!text-left
                [&_th]:!text-sm
                [&_th]:!font-semibold
                [&_th]:!text-white
                [&_th]:!border-b-0
                [&_th:not(:last-child)]:!border-r
                [&_th:not(:last-child)]:!border-white/25
                [&_th_*]:!m-0
                [&_th_*]:!text-white
                [&_th_a[href]]:!decoration-white/60

                [&_td]:!border-b
                [&_td]:!border-deep-teal/20
                [&_td]:!px-4
                [&_td]:!py-3
                [&_td]:!align-top
                [&_td]:!leading-6
                [&_td]:!text-charcoal
                [&_td:not(:last-child)]:!border-r
                [&_td:not(:last-child)]:!border-deep-teal/20
                [&_td:first-child]:!font-medium
                [&_td_p]:!m-0

                [&_tbody_tr]:!bg-white
                [&_tbody_tr:nth-child(even)]:!bg-emerald/5
                [&_tbody_tr:hover]:!bg-emerald/10
                [&_tbody_tr:last-child_td]:!border-b-0

                [&_code]:rounded
                [&_code]:bg-soft-beige
                [&_code]:px-1.5
                [&_code]:py-0.5
                [&_code]:text-[0.9em]
                [&_code]:text-charcoal

                [&_pre]:my-4
                [&_pre]:overflow-x-auto
                [&_pre]:rounded-xl
                [&_pre]:bg-deep-teal
                [&_pre]:p-4

                [&_img]:my-5
                [&_img]:rounded-xl

                [&_figure]:my-5

                [&_figcaption]:mt-2
                [&_figcaption]:text-center
                [&_figcaption]:text-xs
                [&_figcaption]:text-muted-teal
              "
              dangerouslySetInnerHTML={{ __html: content }}
            />

            <PostFaqSection faqs={post.faqs} />

            {/* Related posts: bottom of the page, all screen sizes */}
            {otherPosts.length > 0 && (
              <section
                aria-label="Related posts"
                className="mt-8 overflow-hidden rounded-2xl border border-deep-teal/20 bg-white shadow-[0_2px_10px_rgba(6,63,58,0.08)]"
              >
                <h2 className="bg-deep-teal px-4 py-3 text-sm font-semibold text-white">
                  Related Posts
                </h2>

                <div className="p-3">
                  <RelatedPostsList items={otherPosts} />
                </div>
              </section>
            )}

            <div className="mt-8 border-t border-soft-beige pt-4">
              <Link
                href="/blog"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald transition-colors hover:text-rich-emerald"
              >
                ← Back to all articles
              </Link>
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}