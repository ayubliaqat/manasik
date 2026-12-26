// app/blog/[slug]/page.tsx
import { cache } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { and, asc, desc, eq, inArray, ne, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { posts, categories, users, postCategories } from "@/db/schema";
import { ChevronRight, ListOrdered } from "lucide-react";
import PostFaqSection from "@/components/Blog/post-faq-section";

// Build post pages ahead of time and refresh them every 5 minutes.
export const revalidate = 300;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
const TABLE_HEADER_BG = "#063f3a";
const TABLE_ROW_ODD = "#ffffff";
const TABLE_ROW_EVEN = "#e6f2ef";
const TABLE_TEXT = "#172b2a";
const RELATED_LIMIT = 6;

export async function generateStaticParams() {
  const rows = await db
    .select({ slug: posts.slug })
    .from(posts)
    .where(eq(posts.status, "published"));
  return rows.map((row) => ({ slug: row.slug }));
}

function toJsonLdString(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function parseCustomSchema(raw: string | null): object | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function toAbsoluteUrl(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return `${SITE_URL}${value.startsWith("/") ? value : `/${value}`}`;
}

function cleanLinks(html: string): string {
  return html.replace(
    /<a(\s[^>]*)?>([\s\S]*?)<\/a>/gi,
    (_match, attrs: string | undefined, inner: string) => {
      const kept = attrs
        ? (
            attrs.match(
              /\s(?:href|target|rel|title|id)\s*=\s*("[^"]*"|'[^']*')/gi,
            ) || []
          ).join("")
        : "";
      const cleanInner = inner.replace(
        /<\/?(?:mark|span|font|u)\b[^>]*>/gi,
        "",
      );
      return `<a${kept}>${cleanInner}</a>`;
    },
  );
}

function cellsToHeader(row: string): string {
  return row.replace(
    /<td(\s[^>]*)?>([\s\S]*?)<\/td>/gi,
    (_cell, attrs: string | undefined, content: string) =>
      `<th${attrs ?? ""}>${content}</th>`,
  );
}

// Moves the header row into <thead>.
function ensureThead(inner: string): string {
  if (/<thead\b/i.test(inner)) {
    return inner.replace(
      /(<thead\b[^>]*>[\s\S]*?<tr\b[^>]*>)([\s\S]*?)(<\/tr>[\s\S]*?<\/thead>)/i,
      (_match, before: string, cells: string, after: string) =>
        `${before}${cellsToHeader(cells)}${after}`,
    );
  }

  const firstRow = inner.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/i)?.[0];
  if (!firstRow) return inner;

  const headerRow = cellsToHeader(firstRow);
  const rest = inner.replace(firstRow, "");

  if (/<tbody\b/i.test(rest) || /<tfoot\b/i.test(rest)) {
    return `<thead>${headerRow}</thead>${rest}`;
  }

  const remaining = rest.trim();
  return `<thead>${headerRow}</thead>${
    remaining ? `<tbody>${remaining}</tbody>` : ""
  }`;
}

function addStyle(attrs: string, css: string): string {
  const match = attrs.match(/\sstyle\s*=\s*("([^"]*)"|'([^']*)')/i);
  if (match) {
    const existing = (match[2] ?? match[3] ?? "").trim();
    const separator = existing && !existing.endsWith(";") ? ";" : "";
    return attrs.replace(match[0], ` style="${existing}${separator}${css}"`);
  }
  return `${attrs} style="${css}"`;
}

function styleTables(html: string): string {
  const stripAttrs = (attrs: string) =>
    attrs.replace(
      /\s(?:width|height|bgcolor|colwidth)\s*=\s*("[^"]*"|'[^']*')/gi,
      "",
    );

  const styleInner = (inner: string, color: string) =>
    inner.replace(
      /<(p|strong|b|em|i|span)(\s[^>]*)?>/gi,
      (_m, tag: string, a: string | undefined) =>
        `<${tag}${addStyle(a ?? "", `color:${color} !important;margin:0 !important;`)}>`,
    );

  return html.replace(
    /<table(\s[^>]*)?>([\s\S]*?)<\/table>/gi,
    (_match, _attrs: string | undefined, innerHtml: string) => {
      const cleaned = innerHtml
        .replace(/<colgroup[\s\S]*?<\/colgroup>/gi, "")
        .replace(/<col\b[^>]*>/gi, "")
        .replace(
          /<(thead|tbody|tfoot|tr|th|td)(\s[^>]*)?>/gi,
          (_m, tag: string, a: string | undefined) =>
            `<${tag}${a ? stripAttrs(a) : ""}>`,
        );

      let bodyRow = 0;
      const colored = ensureThead(cleaned)
        .replace(
          /<th(\s[^>]*)?>([\s\S]*?)<\/th>/gi,
          (_m, a: string | undefined, inner: string) =>
            `<th${addStyle(
              a ?? "",
              `background-color:${TABLE_HEADER_BG} !important;color:#ffffff !important;padding:12px 16px;font-weight:600;vertical-align:middle;border:0;`,
            )}>${styleInner(inner, "#ffffff")}</th>`,
        )
        .replace(
          /<tr(\s[^>]*)?>([\s\S]*?)<\/tr>/gi,
          (match, a: string | undefined, inner: string) => {
            if (/<th\b/i.test(inner)) return match;
            const bg = bodyRow % 2 === 0 ? TABLE_ROW_ODD : TABLE_ROW_EVEN;
            bodyRow += 1;
            const cells = inner.replace(
              /<td(\s[^>]*)?>([\s\S]*?)<\/td>/gi,
              (_c, ca: string | undefined, content: string) =>
                `<td${addStyle(
                  ca ?? "",
                  `background-color:${bg} !important;color:${TABLE_TEXT} !important;padding:12px 16px;vertical-align:middle;border:0;`,
                )}>${styleInner(content, TABLE_TEXT)}</td>`,
            );
            return `<tr${a ?? ""}>${cells}</tr>`;
          },
        );

      return `<div class="blog-table my-5 w-full max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-deep-teal/20 bg-white shadow-[0_2px_10px_rgba(6,63,58,0.08)] [-webkit-overflow-scrolling:touch]"><table style="width:100%;min-width:520px;margin:0;border-collapse:collapse;text-align:left;font-size:14px;">${colored}</table></div>`;
    },
  );
}

type TocItem = { id: string; text: string; level: 2 | 3 };

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function addHeadingIdsAndBuildToc(html: string) {
  const toc: TocItem[] = [];
  const used = new Set<string>();

  const result = html.replace(
    /<h([23])(\b[^>]*)>([\s\S]*?)<\/h\1>/gi,
    (_match, level: string, attrs: string, inner: string) => {
      const text = inner
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      if (!text) return `<h${level}${attrs}>${inner}</h${level}>`;

      const existing = attrs.match(/\sid=["']([^"']+)["']/i);
      let id = existing ? existing[1] : slugifyHeading(text) || "section";

      if (!existing) {
        const base = id;
        let count = 2;
        while (used.has(id)) {
          id = `${base}-${count}`;
          count += 1;
        }
      }

      used.add(id);
      toc.push({ id, text, level: Number(level) as 2 | 3 });

      return existing
        ? `<h${level}${attrs}>${inner}</h${level}>`
        : `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
    },
  );

  return { html: result, toc };
}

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
      categoryId: posts.categoryId,
      categoryName: categories.name,
      authorName: users.name,
    })
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(users, eq(posts.authorId, users.id))
    .where(eq(posts.slug, slug))
    .limit(1);
  return post;
});

async function getPostCategoryList(post: {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
}) {
  const rows = await db
    .select({ id: categories.id, name: categories.name })
    .from(postCategories)
    .innerJoin(categories, eq(postCategories.categoryId, categories.id))
    .where(eq(postCategories.postId, post.id))
    .orderBy(asc(categories.name));

  const list: { id: string; name: string }[] = [...rows];

  if (post.categoryId && !list.some((c) => c.id === post.categoryId)) {
    list.push({ id: post.categoryId, name: post.categoryName ?? "" });
  }

  list.sort((a, b) => {
    if (a.id === post.categoryId) return -1;
    if (b.id === post.categoryId) return 1;
    return 0;
  });

  return list.filter((c) => c.name);
}

type RelatedPost = {
  id: number | string;
  title: string;
  slug: string;
  featuredImage: string | null;
};

async function getOtherPosts(currentSlug: string, categoryIds: string[]) {
  const fields = {
    id: posts.id,
    title: posts.title,
    slug: posts.slug,
    featuredImage: posts.featuredImage,
  };
  let related: {
    id: string;
    title: string;
    slug: string;
    featuredImage: string | null;
  }[] = [];

  if (categoryIds.length > 0) {
    const rows = await db
      .selectDistinct({ ...fields, publishedAt: posts.publishedAt })
      .from(posts)
      .innerJoin(postCategories, eq(postCategories.postId, posts.id))
      .where(
        and(
          eq(posts.status, "published"),
          ne(posts.slug, currentSlug),
          inArray(postCategories.categoryId, categoryIds),
        ),
      )
      .orderBy(desc(posts.publishedAt))
      .limit(RELATED_LIMIT);

    related = rows.map(({ id, title, slug, featuredImage }) => ({
      id,
      title,
      slug,
      featuredImage,
    }));
  }

  if (related.length >= RELATED_LIMIT) return related;

  const fillers = await db
    .select(fields)
    .from(posts)
    .where(
      and(
        eq(posts.status, "published"),
        ne(posts.slug, currentSlug),
        related.length > 0
          ? notInArray(
              posts.id,
              related.map((p) => p.id),
            )
          : undefined,
      ),
    )
    .orderBy(desc(posts.publishedAt))
    .limit(RELATED_LIMIT - related.length);

  return [...related, ...fillers];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return {};

  const canonicalUrl = post.canonicalUrl || `/blog/${post.slug}`;
  const description = post.metaDescription || post.excerpt || undefined;
  const image = post.ogImage || post.featuredImage;
  const twitterImage = post.twitterImage || image;

  return {
    title: post.seoTitle || post.title,
    description,
    keywords: post.focusKeyphrase || undefined,
    alternates: { canonical: canonicalUrl },
    robots: {
      index: post.robotsIndex !== "noindex",
      follow: post.robotsFollow !== "nofollow",
    },
    openGraph: {
      title: post.ogTitle || post.seoTitle || post.title,
      description: post.ogDescription || description,
      url: canonicalUrl,
      images: image ? [{ url: image }] : undefined,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: post.twitterTitle || post.ogTitle || post.seoTitle || post.title,
      description: post.twitterDescription || post.ogDescription || description,
      images: twitterImage ? [twitterImage] : undefined,
    },
  };
}

function TocBox({
  toc,
  className = "",
}: {
  toc: TocItem[];
  className?: string;
}) {
  return (
    <nav
      aria-label="Table of contents"
      className={`rounded-xl border border-deep-teal/20 bg-white p-3 ${className}`}
    >
      <p className="mb-2 flex items-center gap-1.5 border-b border-deep-teal/10 pb-2 text-xs font-semibold text-deep-teal">
        <ListOrdered className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Table of Contents
      </p>
      <ul>
        {toc.map((item) => (
          <li key={item.id} className={item.level === 3 ? "pl-3" : ""}>
            <a
              href={`#${item.id}`}
              className="flex items-start gap-2 py-0.5 text-xs leading-snug text-charcoal transition-colors hover:text-emerald"
            >
              <span
                aria-hidden="true"
                className={`mt-[5px] shrink-0 rounded-full bg-emerald ${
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
    </nav>
  );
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
  );
}

const PROSE_CLASSES = `
  prose prose-sm sm:prose-base max-w-none text-charcoal
  prose-p:my-3 prose-p:leading-7 sm:prose-p:leading-7
  prose-headings:font-medium prose-headings:tracking-tight prose-headings:text-deep-teal
  prose-h2:font-semibold prose-h3:font-semibold prose-h4:font-semibold
  prose-h2:mb-3 prose-h2:mt-7 prose-h2:text-xl sm:prose-h2:text-2xl
  prose-h3:mb-2 prose-h3:mt-5 prose-h3:text-lg sm:prose-h3:text-xl
  prose-h4:mb-2 prose-h4:mt-4
  [&_h2]:scroll-mt-24 [&_h3]:scroll-mt-24
  [&_a]:!font-semibold [&_a]:!text-emerald [&_a]:!bg-transparent [&_a]:!underline
  [&_a]:!decoration-gold [&_a]:!decoration-2 [&_a]:!underline-offset-4
  [&_a]:transition-colors [&_a:hover]:!text-deep-teal
  [&_a_*]:!text-inherit [&_a_*]:!bg-transparent [&_a_*]:!font-semibold
  [&_mark]:!bg-transparent [&_mark]:!text-inherit
  [&_th_a]:!text-white [&_th_a]:!decoration-white/60 [&_th_a:hover]:!text-gold-light
  prose-strong:font-medium prose-strong:text-charcoal
  prose-li:my-0.5 prose-li:leading-7 prose-li:marker:text-emerald
  [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6
  [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6
  [&_li>ul]:my-1 [&_li>ol]:my-1
  [&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:border-emerald
  [&_blockquote]:bg-soft-beige/40 [&_blockquote]:px-4 [&_blockquote]:py-2
  [&_blockquote]:text-muted-teal
  [&_hr]:my-6 [&_hr]:border-soft-beige
  [&_thead]:!border-0 [&_tr]:!border-0
  [&_code]:rounded [&_code]:bg-soft-beige [&_code]:px-1.5 [&_code]:py-0.5
  [&_code]:text-[0.9em] [&_code]:text-charcoal
  [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-deep-teal [&_pre]:p-4
  [&_img]:my-5 [&_img]:rounded-xl
  [&_figure]:my-5
  [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-xs
  [&_figcaption]:text-muted-teal
`;

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post || post.status !== "published") notFound();

  const postCategoryList = await getPostCategoryList(post);
  const otherPosts = await getOtherPosts(
    slug,
    postCategoryList.map((c) => c.id),
  );
  const categoryNames = postCategoryList.map((c) => c.name);
  const pageUrl = toAbsoluteUrl(post.canonicalUrl || `/blog/${post.slug}`);
  const rawImage = post.featuredImage || post.ogImage;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": post.schemaType || "BlogPosting",
    "@id": `${pageUrl}#article`,
    url: pageUrl,
    mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
    isPartOf: SITE_URL ? { "@type": "WebSite", url: SITE_URL } : undefined,
    headline: post.seoTitle || post.title,
    name: post.title,
    description: post.metaDescription || post.excerpt || undefined,
    keywords: post.focusKeyphrase || undefined,
    image: rawImage ? toAbsoluteUrl(rawImage) : undefined,
    articleSection:
      categoryNames.length > 1
        ? categoryNames
        : categoryNames[0] || post.categoryName || undefined,
    datePublished: post.publishedAt
      ? new Date(post.publishedAt).toISOString()
      : undefined,
    author: post.authorName
      ? { "@type": "Person", name: post.authorName }
      : undefined,
  };

  const customJsonLd = parseCustomSchema(post.customSchema);
  const lazyContent = post.content.replace(
    /<img(?![^>]*\sloading=)/gi,
    '<img loading="lazy" decoding="async"',
  );
  const { html: content, toc } = addHeadingIdsAndBuildToc(
    styleTables(cleanLinks(lazyContent)),
  );

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-deep-teal pb-14 pt-8 sm:pb-16 sm:pt-10">
        <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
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

          <div className="mt-3 flex flex-col items-center gap-1 text-xs text-white/70 sm:text-sm">
            <span>By {post.authorName || "Admin"}</span>
            {post.publishedAt && (
              <time dateTime={new Date(post.publishedAt).toISOString()}>
                {new Date(post.publishedAt).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </time>
            )}
          </div>
        </div>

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
      <div className="min-h-screen bg-warm-white px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toJsonLdString(jsonLd) }}
        />
        {customJsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: toJsonLdString(customJsonLd) }}
          />
        )}

        <div className="mx-auto w-full max-w-7xl">
          <div className="mb-4">
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald transition-colors hover:text-rich-emerald"
            >
              ← Back to blogs
            </Link>
          </div>

          {/* Article on the left, separate sticky contents on the right */}
          <div
            className={
              toc.length > 0
                ? "lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-10"
                : ""
            }
          >
            <article className="min-w-0 rounded-2xl border-[1.5px] border-deep-teal/60 bg-card p-5 shadow-[inset_0_0_14px_rgba(6,63,58,0.2),0_2px_4px_rgba(6,63,58,0.1),0_12px_26px_rgba(6,63,58,0.18)] sm:p-8 lg:p-6">
              {post.featuredImage && (
                <div className="relative mb-5 aspect-[16/9] w-full overflow-hidden rounded-2xl bg-soft-beige">
                  <Image
                    src={post.featuredImage}
                    alt={post.title}
                    fill
                    priority
                    quality={75}
                    sizes="(min-width: 1280px) 900px, (min-width: 1024px) 65vw, 100vw"
                    className="object-cover"
                  />
                </div>
              )}

              {toc.length > 0 && (
                <TocBox toc={toc} className="mb-5 lg:hidden" />
              )}

              <div
                className={PROSE_CLASSES}
                dangerouslySetInnerHTML={{ __html: content }}
              />
            </article>

            {toc.length > 0 && (
              <aside className="hidden lg:block">
                <TocBox toc={toc} className="sticky top-24" />
              </aside>
            )}
          </div>

          {/* Separate FAQs */}
          {/* Separate FAQs */}
          {/* Separate FAQs */}
          <div className="mx-auto mt-8 w-full max-w-5xl rounded-2xl bg-white p-4 empty:hidden sm:p-6 [&>*]:!m-0 [&>*]:!max-w-none [&>*>*]:!max-w-none">
            <PostFaqSection faqs={post.faqs} />
          </div>

          {/* Related posts */}
          {otherPosts.length > 0 && (
            <section aria-label="Related posts" className="mt-8">
              <h2 className="mb-2 text-sm font-semibold text-deep-teal">
                Related Posts
              </h2>
              <RelatedPostsList items={otherPosts} />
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
      </div>
    </div>
  );
}
