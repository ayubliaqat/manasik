import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import { getPostForPreview } from "@/app/admin/blog/actions"

/* Table colors: same as the editor (deep-teal header, white / emerald tint rows) */
const TABLE_HEADER_BG = "#063f3a" // deep-teal
const TABLE_ROW_ODD = "#ffffff"
const TABLE_ROW_EVEN = "#e6f2ef" // emerald (#087f5b) at ~10% on white
const TABLE_TEXT = "#172b2a" // charcoal

function normalizeTableStyles(html: string): string {
  const cleanedHtml = html.replace(
    /<(table|thead|tbody|tfoot|tr|th|td|colgroup|col)\b([^>]*)>/gi,
    (_match, tag: string, attrs: string) => {
      const cleanedAttrs = attrs
        .replace(/\s(?:width|bgcolor)=(["'])[^"']*\1/gi, "")
        .replace(/\sstyle=(["'])(.*?)\1/gi, (_styleMatch, quote, style) => {
          const cleanedStyle = style
            .split(";")
            .map((rule: string) => rule.trim())
            .filter(
              (rule: string) =>
                rule &&
                !/^(width|min-width|max-width|background|background-color)\s*:/i.test(
                  rule
                )
            )
            .join("; ")

          return cleanedStyle ? ` style=${quote}${cleanedStyle}${quote}` : ""
        })

      return `<${tag}${cleanedAttrs}>`
    }
  )

  return cleanedHtml.replace(
    /<table\b([^>]*)>([\s\S]*?)<\/table>/gi,
    (_match, attrs: string, innerHtml: string) =>
      `<div class="blog-table my-4 w-full max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-deep-teal/20 bg-white shadow-[0_2px_10px_rgba(6,63,58,0.08)]"><table${attrs} style="width:100%;min-width:280px;margin:0;border-collapse:collapse;text-align:left;font-size:14px;">${innerHtml}</table></div>`
  )
}

/**
 * TipTap saves the header row inside <tbody>. Move it into <thead>
 * so the body stripes start correctly.
 */
function ensureThead(html: string): string {
  return html.replace(
    /<table\b([^>]*)>([\s\S]*?)<\/table>/gi,
    (match, attrs: string, inner: string) => {
      if (/<thead\b/i.test(inner)) return match

      const firstRow = inner.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/i)?.[0]
      if (!firstRow || !/<th\b/i.test(firstRow)) return match

      const rest = inner.replace(firstRow, "")
      const idx = rest.search(/<tbody\b|<tr\b/i)
      if (idx === -1) return match

      const hasTbody = /^<tbody\b/i.test(rest.slice(idx))
      const body = hasTbody
        ? rest.slice(idx)
        : `<tbody>${rest.slice(idx)}</tbody>`

      return `<table${attrs}>${rest.slice(0, idx)}<thead>${firstRow}</thead>${body}</table>`
    }
  )
}

/**
 * Inline colors so old posts (saved before the editor classes existed)
 * and new posts look the same. Text-align set by the editor on <p>
 * (left / center / right / justify) is kept.
 */
function applyTableColors(html: string): string {
  const stripStyle = (attrs: string) =>
    attrs.replace(/\sstyle=(["'])[\s\S]*?\1/gi, "")

  // Keep text-align from existing inline styles, drop everything else
  const keepAlign = (attrs: string): string => {
    const match = attrs.match(/text-align\s*:\s*(left|right|center|justify)/i)
    return match ? `text-align:${match[1].toLowerCase()};` : ""
  }

  const styleInnerTags = (inner: string, color: string) =>
    inner.replace(
      /<(p|strong|span|b|em|i|u)\b([^>]*)>/gi,
      (_x, tag: string, a: string) =>
        `<${tag}${stripStyle(a)} style="${keepAlign(a)}color:${color} !important;margin:0 !important;">`
    )

  return html.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, (table) => {
    let bodyRow = 0

    return table
      .replace(
        /<th\b([^>]*)>([\s\S]*?)<\/th>/gi,
        (_m, attrs: string, inner: string) =>
          `<th${stripStyle(attrs)} style="background-color:${TABLE_HEADER_BG} !important;color:#ffffff !important;padding:12px 16px;font-weight:600;text-align:left;vertical-align:middle;border:0;">${styleInnerTags(inner, "#ffffff")}</th>`
      )
      .replace(
        /<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi,
        (match, attrs: string, inner: string) => {
          if (/<th\b/i.test(inner)) return match // header row

          const bg = bodyRow % 2 === 0 ? TABLE_ROW_ODD : TABLE_ROW_EVEN
          bodyRow++

          const cells = inner.replace(
            /<td\b([^>]*)>([\s\S]*?)<\/td>/gi,
            (_m, a: string, content: string) =>
              `<td${stripStyle(a)} style="background-color:${bg} !important;color:${TABLE_TEXT};padding:12px 16px;vertical-align:middle;border:0;">${styleInnerTags(content, TABLE_TEXT)}</td>`
          )

          return `<tr${stripStyle(attrs)}>${cells}</tr>`
        }
      )
  })
}

function normalizeLinkStyles(html: string): string {
  const stripColorFromStyleAttr = (tag: string): string =>
    tag.replace(
      /\sstyle=(["'])([^"']*)\1/i,
      (_match, quote: string, styleValue: string) => {
        const cleanedStyle = styleValue
          .split(";")
          .map((rule: string) => rule.trim())
          .filter((rule: string) => rule && !/^color\s*:/i.test(rule))
          .join("; ")

        return cleanedStyle ? ` style=${quote}${cleanedStyle}${quote}` : ""
      }
    )

  return html.replace(
    /<a\b[^>]*>[\s\S]*?<\/a>/gi,
    (anchorBlock) =>
      anchorBlock.replace(/<[^>]+>/g, (tag) => stripColorFromStyleAttr(tag))
  )
}

export default async function BlogPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const post = await getPostForPreview(id)

  if (!post) {
    notFound()
  }

  const formattedContent = applyTableColors(
    normalizeTableStyles(ensureThead(normalizeLinkStyles(post.content)))
  )

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href="/admin/blog"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-teal transition-colors hover:text-emerald"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Posts
        </Link>

        <span className="rounded-full bg-soft-beige px-3 py-1 text-xs font-semibold capitalize text-muted-teal">
          {post.status}
        </span>
      </div>

      <article
        className="
          overflow-hidden rounded-2xl
          border-[1.5px] border-deep-teal/60
          bg-card
          shadow-[inset_0_0_14px_rgba(6,63,58,0.2),0_2px_4px_rgba(6,63,58,0.1),0_12px_26px_rgba(6,63,58,0.18)]
        "
      >
        {post.featuredImage && (
          <div className="relative aspect-[16/7] w-full overflow-hidden bg-soft-beige">
            <Image
              src={post.featuredImage}
              alt={post.title}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 1024px"
              className="object-cover"
            />
          </div>
        )}

        <div className="px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
          <h1 className="mb-5 font-heading text-3xl font-bold leading-tight text-deep-teal sm:text-4xl">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="mb-6 text-[15px] leading-relaxed text-charcoal">
              {post.excerpt}
            </p>
          )}

          <div
            className="
              prose prose-base max-w-none text-charcoal

              prose-headings:font-heading
              prose-headings:font-semibold
              prose-headings:text-deep-teal

              prose-p:text-[15px]
              prose-p:leading-relaxed
              prose-p:text-charcoal

              prose-a:font-semibold
              prose-a:text-emerald
              prose-a:underline
              prose-a:decoration-gold
              prose-a:decoration-2
              prose-a:underline-offset-4
              prose-a:transition-colors
              hover:prose-a:text-deep-teal

              [&_a]:!font-semibold
              [&_a]:!text-emerald
              [&_a]:!underline
              [&_a]:!decoration-gold
              [&_a]:!decoration-2
              [&_a]:!underline-offset-4
              [&_a]:!transition-colors
              [&_a:hover]:!text-deep-teal

              prose-strong:font-semibold
              prose-strong:text-charcoal

              [&_ul]:my-3
              [&_ul]:list-disc
              [&_ul]:pl-6
              [&_ul]:text-[15px]
              [&_ul]:leading-relaxed
              [&_ul]:text-charcoal

              [&_ol]:my-3
              [&_ol]:list-decimal
              [&_ol]:pl-6
              [&_ol]:text-[15px]
              [&_ol]:leading-relaxed
              [&_ol]:text-charcoal

              [&_li]:my-1
              [&_li]:text-charcoal

              [&_thead]:!border-0
              [&_tbody_tr]:!border-0
              [&_tr]:!border-0

              prose-img:rounded-xl
            "
            dangerouslySetInnerHTML={{ __html: formattedContent }}
          />
        </div>
      </article>
    </div>
  )
}