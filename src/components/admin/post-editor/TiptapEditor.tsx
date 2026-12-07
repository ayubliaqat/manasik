"use client"

import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { Link as LinkExt } from "@tiptap/extension-link"
import { Image as ImageExt } from "@tiptap/extension-image"
import { Placeholder } from "@tiptap/extension-placeholder"
import { CharacterCount } from "@tiptap/extensions"
import { Table } from "@tiptap/extension-table"
import { TableRow } from "@tiptap/extension-table-row"
import { TableCell } from "@tiptap/extension-table-cell"
import { TableHeader } from "@tiptap/extension-table-header"
import { Underline } from "@tiptap/extension-underline"
import { TextAlign } from "@tiptap/extension-text-align"
import { Highlight } from "@tiptap/extension-highlight"
import { Subscript } from "@tiptap/extension-subscript"
import { Superscript } from "@tiptap/extension-superscript"
import { TextStyle } from "@tiptap/extension-text-style"
import { Color } from "@tiptap/extension-color"
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Highlighter,
  List,
  ListOrdered,
  Quote,
  LinkIcon,
  ImageIcon,
  Undo,
  Redo,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Minus,
  Code,
  TableIcon,
  Trash2,
  Loader2,
} from "lucide-react"
import { useRef, useState } from "react"

const headingOptions = [
  { label: "Paragraph", value: "paragraph" },
  { label: "Heading 1", value: "h1" },
  { label: "Heading 2", value: "h2" },
  { label: "Heading 3", value: "h3" },
  { label: "Heading 4", value: "h4" },
  { label: "Heading 5", value: "h5" },
  { label: "Heading 6", value: "h6" },
]

type LinkPopupState = {
  key: number
  top: number
  left: number
  /** Cursor is inside an existing link (edit mode) */
  isEditing: boolean
  /** Text is selected (so we link it, no text field needed) */
  hasSelection: boolean
  url: string
  newWindow: boolean
  nofollow: boolean
}

type LinkFormValues = {
  url: string
  text: string
  newWindow: boolean
  nofollow: boolean
}

const POPUP_WIDTH = 320

/**
 * Adds https:// when the user types something like "example.com".
 * Leaves relative links, anchors, mailto: and tel: untouched.
 */
function normalizeUrl(raw: string) {
  const value = raw.trim()

  if (!value) return ""

  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(value)) return value

  return `https://${value}`
}

/**
 * Toolbar button must live outside TiptapEditor.
 * Defining it inside the component creates a new component
 * on every render and causes React's component-during-render error.
 */
function ToolbarButton({
  onClick,
  active,
  children,
  title,
  disabled,
}: {
  onClick: () => void
  active?: boolean
  children: React.ReactNode
  title: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`h-8 w-8 flex items-center justify-center rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed ${
        active
          ? "bg-emerald/15 text-emerald"
          : "text-muted-teal hover:bg-soft-beige/60 hover:text-charcoal"
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Table menu item. Also lives outside the editor component.
 */
function TableMenuItem({
  onClick,
  children,
  danger,
}: {
  onClick: () => void
  children: React.ReactNode
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left px-3 py-1.5 text-xs flex items-center gap-1.5 ${
        danger
          ? "text-red-600 hover:bg-red-50"
          : "text-charcoal hover:bg-soft-beige/60"
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Small radio option used inside the link popup.
 */
function LinkRadio({
  name,
  checked,
  onChange,
  label,
}: {
  name: string
  checked: boolean
  onChange: () => void
  label: string
}) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-charcoal cursor-pointer">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="h-3.5 w-3.5 accent-emerald"
      />
      {label}
    </label>
  )
}

/**
 * WordPress-style link popup. Opens under the selected text.
 * Lives outside TiptapEditor for the same reason as ToolbarButton.
 */
function LinkPopover({
  state,
  onApply,
  onRemove,
  onClose,
}: {
  state: LinkPopupState
  onApply: (values: LinkFormValues) => void
  onRemove: () => void
  onClose: () => void
}) {
  const [url, setUrl] = useState(state.url)
  const [text, setText] = useState("")
  const [newWindow, setNewWindow] = useState(state.newWindow)
  const [nofollow, setNofollow] = useState(state.nofollow)

  const needsText = !state.isEditing && !state.hasSelection
  const canApply = url.trim() !== "" && (!needsText || text.trim() !== "")
  const radioId = `link-${state.key}`

  function submit() {
    if (!canApply) return
    onApply({ url, text, newWindow, nofollow })
  }

  return (
    <div
      className="absolute z-20 rounded-xl border border-soft-beige bg-card shadow-lg p-3 space-y-3"
      style={{
        top: state.top,
        left: state.left,
        width: POPUP_WIDTH,
        maxWidth: "100%",
      }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault()
          onClose()
        }

        if (e.key === "Enter") {
          e.preventDefault()
          submit()
        }
      }}
    >
      <div>
        <label className="block text-[11px] font-medium text-charcoal mb-1">
          Link URL
        </label>
        <input
          type="text"
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          className="w-full rounded-lg border border-soft-beige bg-warm-white px-2.5 py-1.5 text-sm text-charcoal placeholder:text-muted-teal focus:outline-none focus:ring-2 focus:ring-emerald focus:border-emerald transition"
        />
      </div>

      {needsText && (
        <div>
          <label className="block text-[11px] font-medium text-charcoal mb-1">
            Link text
          </label>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Text to show"
            className="w-full rounded-lg border border-soft-beige bg-warm-white px-2.5 py-1.5 text-sm text-charcoal placeholder:text-muted-teal focus:outline-none focus:ring-2 focus:ring-emerald focus:border-emerald transition"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-charcoal">Open link in</p>
          <LinkRadio
            name={`${radioId}-target`}
            checked={!newWindow}
            onChange={() => setNewWindow(false)}
            label="This window"
          />
          <LinkRadio
            name={`${radioId}-target`}
            checked={newWindow}
            onChange={() => setNewWindow(true)}
            label="New window"
          />
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-charcoal">Link type</p>
          <LinkRadio
            name={`${radioId}-rel`}
            checked={!nofollow}
            onChange={() => setNofollow(false)}
            label="Follow"
          />
          <LinkRadio
            name={`${radioId}-rel`}
            checked={nofollow}
            onChange={() => setNofollow(true)}
            label="Nofollow"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        {state.isEditing ? (
          <button
            type="button"
            onClick={onRemove}
            className="text-xs text-red-600 hover:underline"
          >
            Remove link
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg px-3 text-xs text-charcoal hover:bg-soft-beige/60 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canApply}
            className="h-8 rounded-lg bg-emerald px-3 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {state.isEditing ? "Update" : "Apply"}
          </button>
        </div>
      </div>
    </div>
  )
}

export function TiptapEditor({
  content,
  onChange,
}: {
  content: string
  onChange: (html: string) => void
}) {
  const [tableMenuOpen, setTableMenuOpen] = useState(false)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [linkPopup, setLinkPopup] = useState<LinkPopupState | null>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const editorAreaRef = useRef<HTMLDivElement>(null)

  const editor = useEditor({
    immediatelyRender: false,

    extensions: [
      // StarterKit (Tiptap v3) already bundles its own Link and Underline.
      // The bundled Link opens links on click, so it is turned off here and
      // only the configured LinkExt below is used.
      StarterKit.configure({
        link: false,
        underline: false,
      }),

      LinkExt.configure({
        // Never open a link when it is clicked inside the editor.
        // The popup handles it instead.
        openOnClick: false,
        // No forced target/rel. Each link gets its own values
        // from the link popup (this window / new window, follow / nofollow).
        HTMLAttributes: {
          target: null,
          rel: null,
        },
      }),

      ImageExt,

      Placeholder.configure({
        placeholder: "Start writing your guide...",
      }),

      CharacterCount,

      /**
       * TABLE
       * Header row  : deep teal with white text
       * Body rows   : white, emerald tint, white, emerald tint...
       * (The header is row 1, so the first data row is row 2 = white.)
       * The first row must be real header cells (<th>). For older tables,
       * click in the first row and use "Toggle header row" in the table menu.
       */
      Table.configure({
        resizable: true,
        HTMLAttributes: {
          class: "w-full border-collapse text-left text-sm",
        },
      }),

      TableRow.configure({
        HTMLAttributes: {
          class: "odd:!bg-emerald/10 even:!bg-white",
        },
      }),

      TableHeader.configure({
        HTMLAttributes: {
          class:
            "!bg-deep-teal !px-4 !py-3 !text-left !align-middle !font-semibold !text-white !border-0 [&_p]:!m-0 [&_p]:!text-white",
        },
      }),

      TableCell.configure({
        HTMLAttributes: {
          class:
            "!px-4 !py-3 !align-middle !text-charcoal !border-0 [&_p]:!m-0 [&_p]:!text-charcoal",
        },
      }),

      Underline,

      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),

      Highlight.configure({
        multicolor: false,
      }),

      Subscript,
      Superscript,
      TextStyle,
      Color,
    ],

    content,

    editorProps: {
      attributes: {
        class:
          "prose prose-sm max-w-none focus:outline-none min-h-[360px] text-charcoal prose-headings:text-charcoal prose-a:text-emerald " +
          // table wrapper scrolls sideways instead of breaking the layout
          "[&_.tableWrapper]:my-3 [&_.tableWrapper]:overflow-x-auto [&_.tableWrapper]:rounded-xl [&_.tableWrapper]:border [&_.tableWrapper]:border-deep-teal/20 [&_.tableWrapper]:bg-white " +
          "[&_table]:!my-0 [&_table]:!w-full [&_table]:!border-collapse " +
          // header cells stay deep teal even if saved classes are missing
          "[&_th]:!bg-deep-teal [&_th]:!px-4 [&_th]:!py-3 [&_th]:!text-left [&_th]:!font-semibold [&_th]:!text-white [&_th]:!border-0 [&_th_p]:!m-0 [&_th_p]:!text-white",
      },
    },

    onUpdate: ({ editor }) => {
      onChange(editor.getHTML())
    },
  })

  // Tiptap editor is initially null.
  // Return before using it anywhere.
  if (!editor) {
    return null
  }

  // Keep a stable non-null reference for TypeScript.
  const tiptapEditor = editor

  function currentHeadingValue() {
    for (let level = 1; level <= 6; level++) {
      if (tiptapEditor.isActive("heading", { level })) {
        return `h${level}`
      }
    }

    return "paragraph"
  }

  function setHeading(value: string) {
    if (value === "paragraph") {
      tiptapEditor.chain().focus().setParagraph().run()
      return
    }

    const level = Number(
      value.replace("h", "")
    ) as 1 | 2 | 3 | 4 | 5 | 6

    tiptapEditor.chain().focus().toggleHeading({ level }).run()
  }

  /**
   * Opens the link popup under the current selection / cursor.
   * Works for a new link and for editing an existing one.
   */
  function openLinkPopup() {
    const { from, to, empty } = tiptapEditor.state.selection
    const isEditing = tiptapEditor.isActive("link")
    const attrs = tiptapEditor.getAttributes("link")
    const rel = typeof attrs.rel === "string" ? attrs.rel : ""

    const area = editorAreaRef.current?.getBoundingClientRect()
    const start = tiptapEditor.view.coordsAtPos(from)
    const end = tiptapEditor.view.coordsAtPos(to)

    let top = 8
    let left = 0

    if (area) {
      top = end.bottom - area.top + 8

      const maxLeft = Math.max(0, area.width - POPUP_WIDTH)
      left = Math.min(Math.max(0, start.left - area.left), maxLeft)
    }

    setTableMenuOpen(false)

    setLinkPopup({
      key: Date.now(),
      top,
      left,
      isEditing,
      hasSelection: !empty,
      url: isEditing && typeof attrs.href === "string" ? attrs.href : "",
      newWindow: isEditing && attrs.target === "_blank",
      nofollow: isEditing && rel.split(/\s+/).includes("nofollow"),
    })
  }

  function closeLinkPopup() {
    setLinkPopup(null)
    tiptapEditor.chain().focus().run()
  }

  function applyLink({ url, text, newWindow, nofollow }: LinkFormValues) {
    if (!linkPopup) return

    const href = normalizeUrl(url)

    if (!href) return

    const relParts: string[] = []

    if (newWindow) relParts.push("noopener")
    if (nofollow) relParts.push("nofollow")

    const attrs = {
      href,
      target: newWindow ? "_blank" : null,
      rel: relParts.length > 0 ? relParts.join(" ") : null,
    }

    if (linkPopup.isEditing) {
      tiptapEditor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink(attrs)
        .run()
    } else if (linkPopup.hasSelection) {
      tiptapEditor.chain().focus().setLink(attrs).run()
    } else {
      tiptapEditor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: text.trim(),
          marks: [{ type: "link", attrs }],
        })
        .run()
    }

    setLinkPopup(null)
  }

  function removeLink() {
    tiptapEditor.chain().focus().extendMarkRange("link").unsetLink().run()
    setLinkPopup(null)
  }

  async function handleImageUpload(file: File) {
    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.")
      return
    }

    setIsUploadingImage(true)

    try {
      const formData = new FormData()
      formData.append("file", file)

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || "Image upload failed")
      }

      if (!data.url) {
        throw new Error("Upload succeeded but no image URL was returned")
      }

      tiptapEditor
        .chain()
        .focus()
        .setImage({ src: data.url })
        .run()
    } catch (err) {
      console.error("Image upload failed:", err)
      alert(err instanceof Error ? err.message : "Image upload failed")
    } finally {
      setIsUploadingImage(false)

      if (imageInputRef.current) {
        imageInputRef.current.value = ""
      }
    }
  }

  return (
    <div className="rounded-xl border border-soft-beige overflow-visible">
      {/* Hidden image input */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]

          if (file) {
            handleImageUpload(file)
          }
        }}
      />

      {/* Sticky Toolbar */}
      <div className="sticky top-[49px] z-30 flex items-center gap-0.5 flex-wrap border-b border-soft-beige bg-soft-beige px-2 py-1.5">
        {/* Heading */}
        <select
          value={currentHeadingValue()}
          onChange={(e) => setHeading(e.target.value)}
          className="h-8 rounded-lg border border-soft-beige bg-card px-2 text-xs text-charcoal focus:outline-none focus:ring-2 focus:ring-emerald mr-1"
        >
          {headingOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <div className="w-px h-5 bg-soft-beige mx-1" />

        {/* Text formatting */}
        <ToolbarButton
          title="Bold"
          active={tiptapEditor.isActive("bold")}
          onClick={() => tiptapEditor.chain().focus().toggleBold().run()}
        >
          <Bold className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Italic"
          active={tiptapEditor.isActive("italic")}
          onClick={() => tiptapEditor.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Underline"
          active={tiptapEditor.isActive("underline")}
          onClick={() => tiptapEditor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Strikethrough"
          active={tiptapEditor.isActive("strike")}
          onClick={() => tiptapEditor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Highlight"
          active={tiptapEditor.isActive("highlight")}
          onClick={() => tiptapEditor.chain().focus().toggleHighlight().run()}
        >
          <Highlighter className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Subscript"
          active={tiptapEditor.isActive("subscript")}
          onClick={() => tiptapEditor.chain().focus().toggleSubscript().run()}
        >
          <SubIcon className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Superscript"
          active={tiptapEditor.isActive("superscript")}
          onClick={() => tiptapEditor.chain().focus().toggleSuperscript().run()}
        >
          <SupIcon className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-soft-beige mx-1" />

        {/* Alignment (works for paragraphs, headings and text inside table cells) */}
        <ToolbarButton
          title="Align Left"
          active={tiptapEditor.isActive({ textAlign: "left" })}
          onClick={() => tiptapEditor.chain().focus().setTextAlign("left").run()}
        >
          <AlignLeft className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Align Center"
          active={tiptapEditor.isActive({ textAlign: "center" })}
          onClick={() =>
            tiptapEditor.chain().focus().setTextAlign("center").run()
          }
        >
          <AlignCenter className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Align Right"
          active={tiptapEditor.isActive({ textAlign: "right" })}
          onClick={() =>
            tiptapEditor.chain().focus().setTextAlign("right").run()
          }
        >
          <AlignRight className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Justify"
          active={tiptapEditor.isActive({ textAlign: "justify" })}
          onClick={() =>
            tiptapEditor.chain().focus().setTextAlign("justify").run()
          }
        >
          <AlignJustify className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-soft-beige mx-1" />

        {/* Lists */}
        <ToolbarButton
          title="Bullet List"
          active={tiptapEditor.isActive("bulletList")}
          onClick={() => tiptapEditor.chain().focus().toggleBulletList().run()}
        >
          <List className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Numbered List"
          active={tiptapEditor.isActive("orderedList")}
          onClick={() => tiptapEditor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Quote"
          active={tiptapEditor.isActive("blockquote")}
          onClick={() => tiptapEditor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Code Block"
          active={tiptapEditor.isActive("codeBlock")}
          onClick={() => tiptapEditor.chain().focus().toggleCodeBlock().run()}
        >
          <Code className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Horizontal Rule"
          onClick={() => tiptapEditor.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-soft-beige mx-1" />

        {/* Link */}
        <ToolbarButton
          title="Insert Link"
          active={tiptapEditor.isActive("link")}
          onClick={openLinkPopup}
        >
          <LinkIcon className="h-3.5 w-3.5" />
        </ToolbarButton>

        {/* Image */}
        <ToolbarButton
          title={isUploadingImage ? "Uploading image..." : "Insert Image"}
          disabled={isUploadingImage}
          onClick={() => {
            imageInputRef.current?.click()
          }}
        >
          {isUploadingImage ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ImageIcon className="h-3.5 w-3.5" />
          )}
        </ToolbarButton>

        {/* Table */}
        <div className="relative">
          <ToolbarButton
            title="Table"
            active={tiptapEditor.isActive("table")}
            onClick={() => setTableMenuOpen((open) => !open)}
          >
            <TableIcon className="h-3.5 w-3.5" />
          </ToolbarButton>

          {tableMenuOpen && (
            <div className="absolute z-20 top-9 left-0 w-48 rounded-xl border border-soft-beige bg-card shadow-lg py-1.5">
              <TableMenuItem
                onClick={() => {
                  tiptapEditor
                    .chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run()

                  setTableMenuOpen(false)
                }}
              >
                Insert 3x3 table
              </TableMenuItem>

              <TableMenuItem
                onClick={() => {
                  tiptapEditor.chain().focus().toggleHeaderRow().run()
                  setTableMenuOpen(false)
                }}
              >
                Toggle header row
              </TableMenuItem>

              <TableMenuItem
                onClick={() => tiptapEditor.chain().focus().addRowAfter().run()}
              >
                Add row
              </TableMenuItem>

              <TableMenuItem
                onClick={() =>
                  tiptapEditor.chain().focus().addColumnAfter().run()
                }
              >
                Add column
              </TableMenuItem>

              <TableMenuItem
                onClick={() => tiptapEditor.chain().focus().deleteRow().run()}
              >
                Delete row
              </TableMenuItem>

              <TableMenuItem
                onClick={() =>
                  tiptapEditor.chain().focus().deleteColumn().run()
                }
              >
                Delete column
              </TableMenuItem>

              <TableMenuItem
                danger
                onClick={() => {
                  tiptapEditor.chain().focus().deleteTable().run()
                  setTableMenuOpen(false)
                }}
              >
                <Trash2 className="h-3 w-3" />
                Delete table
              </TableMenuItem>
            </div>
          )}
        </div>

        <div className="w-px h-5 bg-soft-beige mx-1" />

        {/* Undo / Redo */}
        <ToolbarButton
          title="Undo"
          onClick={() => tiptapEditor.chain().focus().undo().run()}
        >
          <Undo className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Redo"
          onClick={() => tiptapEditor.chain().focus().redo().run()}
        >
          <Redo className="h-3.5 w-3.5" />
        </ToolbarButton>
      </div>

      {/* Editor */}
      <div
        ref={editorAreaRef}
        className="relative px-4 py-3 bg-warm-white"
        onClick={(e) => {
          setTableMenuOpen(false)

          // Clicking an existing link opens the popup in edit mode.
          // Clicking anywhere else in the editor closes it.
          const clickedLink = (e.target as HTMLElement).closest("a")

          if (clickedLink) {
            // Never let the browser follow the link from inside the editor.
            e.preventDefault()

            requestAnimationFrame(() => {
              if (tiptapEditor.isActive("link")) {
                openLinkPopup()
              }
            })
          } else {
            setLinkPopup(null)
          }
        }}
      >
        <EditorContent editor={tiptapEditor} />

        {linkPopup && (
          <LinkPopover
            key={linkPopup.key}
            state={linkPopup}
            onApply={applyLink}
            onRemove={removeLink}
            onClose={closeLinkPopup}
          />
        )}
      </div>

      {/* Word count */}
      <div className="border-t border-soft-beige bg-soft-beige/30 px-4 py-1.5 text-right">
        <span className="text-[11px] text-muted-teal">
          {tiptapEditor.storage.characterCount.words()} words
        </span>
      </div>
    </div>
  )
}