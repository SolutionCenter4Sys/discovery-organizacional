"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { Bold, Link2, List, ListOrdered } from "lucide-react";
import { toast } from "sonner";

interface Props {
  content: string;
  editable: boolean;
  onChange: (html: string) => void;
}

const LINK_PROTOCOL_RE = /^(https?:|mailto:)/i;

export function SubflowRichtextEditor({ content, editable, onChange }: Props) {
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastExternalRef = useRef(content);

  const editor = useEditor({
    editable,
    content,
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
        autolink: true,
        protocols: ["http", "https", "mailto"],
        validate: (url) => LINK_PROTOCOL_RE.test(url),
      }),
    ],
    editorProps: {
      attributes: {
        class:
          "nodrag nopan nokey prose prose-sm max-w-none min-h-[80px] outline-none",
        "data-placeholder": "Descreva o subprocesso…",
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        onChange(ed.getHTML());
      }, 400);
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  useEffect(() => {
    if (!editor) return;
    if (content === lastExternalRef.current) return;
    const current = editor.getHTML();
    if (content !== current) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
    lastExternalRef.current = content;
  }, [content, editor]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const insertLink = useCallback(() => {
    if (!editor) return;
    const url = window.prompt("URL do link:", "https://");
    if (!url) return;
    if (!LINK_PROTOCOL_RE.test(url)) {
      toast.warning("Use um link http, https ou mailto");
      return;
    }
    editor.chain().focus().setLink({ href: url }).run();
  }, [editor]);

  if (!editor) return null;

  return (
    <div className="subflow-richtext min-h-[80px] flex-1">
      {editable && (
        <BubbleMenu editor={editor}>
          <div className="nodrag nopan flex items-center gap-1 rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md">
            <ToolbarIcon
              title="Negrito (Ctrl+B)"
              active={editor.isActive("bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold className="h-3 w-3" />
            </ToolbarIcon>
            <ToolbarIcon
              title="Lista com marcadores"
              active={editor.isActive("bulletList")}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List className="h-3 w-3" />
            </ToolbarIcon>
            <ToolbarIcon
              title="Lista numerada"
              active={editor.isActive("orderedList")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered className="h-3 w-3" />
            </ToolbarIcon>
            <ToolbarIcon title="Inserir link" onClick={insertLink}>
              <Link2 className="h-3 w-3" />
            </ToolbarIcon>
            {editor.isActive("link") && (
              <ToolbarIcon
                title="Remover link"
                onClick={() => editor.chain().focus().unsetLink().run()}
              >
                <span className="text-[10px]">✕</span>
              </ToolbarIcon>
            )}
          </div>
        </BubbleMenu>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

function ToolbarIcon({
  title,
  active,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      className={`flex h-6 w-6 items-center justify-center rounded ${
        active
          ? "bg-white/5 text-foursys-accent"
          : "text-foursys-text-muted hover:bg-white/5 hover:text-foursys-text"
      }`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
