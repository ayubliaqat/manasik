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

export function TiptapEditor({
  content,
  onChange,
}: {
  content: string
  onChange: (html: string) => void
}) {
  const [tableMenuOpen, setTableMenuOpen] = useState(false)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const editor = useEditor({
    immediatelyRender: false,

    extensions: [
      StarterKit,

      LinkExt.configure({
        openOnClick: false,
      }),

      ImageExt,

      Placeholder.configure({
        placeholder: "Start writing your guide...",
      }),

      CharacterCount,

      Table.configure({
        resizable: true,
      }),

      TableRow,
      TableCell,
      TableHeader,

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
          "prose prose-sm max-w-none focus:outline-none min-h-[360px] text-charcoal prose-headings:text-charcoal prose-a:text-emerald prose-table:border prose-td:border prose-th:border prose-td:border-soft-beige prose-th:border-soft-beige prose-th:bg-soft-beige/50",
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

      {/* Toolbar */}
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
          onClick={() =>
            tiptapEditor.chain().focus().toggleBold().run()
          }
        >
          <Bold className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Italic"
          active={tiptapEditor.isActive("italic")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleItalic().run()
          }
        >
          <Italic className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Underline"
          active={tiptapEditor.isActive("underline")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleUnderline().run()
          }
        >
          <UnderlineIcon className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Strikethrough"
          active={tiptapEditor.isActive("strike")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleStrike().run()
          }
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Highlight"
          active={tiptapEditor.isActive("highlight")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleHighlight().run()
          }
        >
          <Highlighter className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Subscript"
          active={tiptapEditor.isActive("subscript")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleSubscript().run()
          }
        >
          <SubIcon className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Superscript"
          active={tiptapEditor.isActive("superscript")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleSuperscript().run()
          }
        >
          <SupIcon className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-soft-beige mx-1" />

        {/* Alignment */}
        <ToolbarButton
          title="Align Left"
          active={tiptapEditor.isActive({
            textAlign: "left",
          })}
          onClick={() =>
            tiptapEditor.chain().focus().setTextAlign("left").run()
          }
        >
          <AlignLeft className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Align Center"
          active={tiptapEditor.isActive({
            textAlign: "center",
          })}
          onClick={() =>
            tiptapEditor.chain().focus().setTextAlign("center").run()
          }
        >
          <AlignCenter className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Align Right"
          active={tiptapEditor.isActive({
            textAlign: "right",
          })}
          onClick={() =>
            tiptapEditor.chain().focus().setTextAlign("right").run()
          }
        >
          <AlignRight className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Justify"
          active={tiptapEditor.isActive({
            textAlign: "justify",
          })}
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
          onClick={() =>
            tiptapEditor.chain().focus().toggleBulletList().run()
          }
        >
          <List className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Numbered List"
          active={tiptapEditor.isActive("orderedList")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleOrderedList().run()
          }
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Quote"
          active={tiptapEditor.isActive("blockquote")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleBlockquote().run()
          }
        >
          <Quote className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Code Block"
          active={tiptapEditor.isActive("codeBlock")}
          onClick={() =>
            tiptapEditor.chain().focus().toggleCodeBlock().run()
          }
        >
          <Code className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Horizontal Rule"
          onClick={() =>
            tiptapEditor.chain().focus().setHorizontalRule().run()
          }
        >
          <Minus className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-soft-beige mx-1" />

        {/* Link */}
        <ToolbarButton
          title="Insert Link"
          active={tiptapEditor.isActive("link")}
          onClick={() => {
            const url = window.prompt("Enter URL")

            if (url) {
              tiptapEditor
                .chain()
                .focus()
                .setLink({ href: url })
                .run()
            }
          }}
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
            onClick={() => setTableMenuOpen((open) => !open)}
          >
            <TableIcon className="h-3.5 w-3.5" />
          </ToolbarButton>

          {tableMenuOpen && (
            <div className="absolute z-20 top-9 left-0 w-48 rounded-xl border border-soft-beige bg-card shadow-lg py-1.5">
              <button
                type="button"
                onClick={() => {
                  tiptapEditor
                    .chain()
                    .focus()
                    .insertTable({
                      rows: 3,
                      cols: 3,
                      withHeaderRow: true,
                    })
                    .run()

                  setTableMenuOpen(false)
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-charcoal hover:bg-soft-beige/60"
              >
                Insert 3x3 table
              </button>

              <button
                type="button"
                onClick={() => {
                  tiptapEditor
                    .chain()
                    .focus()
                    .addRowAfter()
                    .run()
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-charcoal hover:bg-soft-beige/60"
              >
                Add row
              </button>

              <button
                type="button"
                onClick={() => {
                  tiptapEditor
                    .chain()
                    .focus()
                    .addColumnAfter()
                    .run()
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-charcoal hover:bg-soft-beige/60"
              >
                Add column
              </button>

              <button
                type="button"
                onClick={() => {
                  tiptapEditor
                    .chain()
                    .focus()
                    .deleteRow()
                    .run()
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-charcoal hover:bg-soft-beige/60"
              >
                Delete row
              </button>

              <button
                type="button"
                onClick={() => {
                  tiptapEditor
                    .chain()
                    .focus()
                    .deleteColumn()
                    .run()
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-charcoal hover:bg-soft-beige/60"
              >
                Delete column
              </button>

              <button
                type="button"
                onClick={() => {
                  tiptapEditor
                    .chain()
                    .focus()
                    .deleteTable()
                    .run()

                  setTableMenuOpen(false)
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 flex items-center gap-1.5"
              >
                <Trash2 className="h-3 w-3" />
                Delete table
              </button>
            </div>
          )}
        </div>

        <div className="w-px h-5 bg-soft-beige mx-1" />

        {/* Undo / Redo */}
        <ToolbarButton
          title="Undo"
          onClick={() =>
            tiptapEditor.chain().focus().undo().run()
          }
        >
          <Undo className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Redo"
          onClick={() =>
            tiptapEditor.chain().focus().redo().run()
          }
        >
          <Redo className="h-3.5 w-3.5" />
        </ToolbarButton>
      </div>

      {/* Editor */}
      <div
        className="px-4 py-3 bg-warm-white"
        onClick={() => setTableMenuOpen(false)}
      >
        <EditorContent editor={tiptapEditor} />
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