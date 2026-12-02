"use client"

import { useMemo, useSyncExternalStore } from "react"
import { PostPreviewView } from "@/app/admin/blog/PostPreviewView"

// Same key the editor's Preview button writes to
const PREVIEW_STORAGE_KEY = "post-preview"

type LivePreview = {
  title?: string
  excerpt?: string
  featuredImage?: string
  content?: string
  categoryName?: string
}

function subscribe(onChange: () => void) {
  // Fires when the editor tab updates the preview data
  window.addEventListener("storage", onChange)
  return () => window.removeEventListener("storage", onChange)
}

function getSnapshot(): string | null {
  try {
    return localStorage.getItem(PREVIEW_STORAGE_KEY)
  } catch {
    return null
  }
}

// undefined = still on the server / hydrating
function getServerSnapshot(): string | null | undefined {
  return undefined
}

export default function LivePostPreviewPage() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const post = useMemo<LivePreview | null>(() => {
    if (!raw) return null

    try {
      return JSON.parse(raw) as LivePreview
    } catch {
      return null
    }
  }, [raw])

  if (raw === undefined) {
    return (
      <div className="mx-auto max-w-5xl py-20 text-center text-sm text-muted-teal">
        Loading preview...
      </div>
    )
  }

  if (!post) {
    return (
      <div className="mx-auto max-w-5xl py-20 text-center">
        <p className="text-sm text-charcoal">No preview data found.</p>
        <p className="mt-1 text-xs text-muted-teal">
          Go back to the editor and click Preview again.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-xs text-charcoal">
          Live preview. Shows the editor fields as they are now, not yet saved
          or published.
        </div>

        <div className="flex items-center gap-2">
          {post.categoryName && (
            <span className="rounded-full bg-soft-beige px-3 py-1 text-xs font-semibold text-muted-teal">
              {post.categoryName}
            </span>
          )}

          <button
            type="button"
            onClick={() => window.close()}
            className="rounded-full border border-soft-beige px-3 py-1 text-xs font-medium text-charcoal transition hover:bg-soft-beige/40"
          >
            Close preview
          </button>
        </div>
      </div>

      <PostPreviewView
        title={post.title?.trim() || "Untitled post"}
        excerpt={post.excerpt}
        featuredImage={post.featuredImage}
        content={post.content ?? ""}
      />
    </div>
  )
}