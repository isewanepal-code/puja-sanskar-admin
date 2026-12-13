'use client';

import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { TableKit } from '@tiptap/extension-table';
import StarterKit from '@tiptap/starter-kit';
import { useTranslations } from 'next-intl';
import { useEffect, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

type RichEditorProps = {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  invalid?: boolean;
  placeholder?: string;
};

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Older entries were written as plain paragraphs; give them their <p> tags before editing.
const toHtml = (value: string) =>
  !value || /<[a-z]/i.test(value)
    ? value
    : value
        .split(/\n{2,}/)
        .map((part) => `<p>${escape(part).replace(/\n/g, '<br>')}</p>`)
        .join('');

// Writes HTML with only the tags the website shows: paragraphs, headings, bold, italic,
// lists, tables, quotes and links.
export function RichEditor({ id, value, onChange, invalid, placeholder }: RichEditorProps) {
  const t = useTranslations('richEditor');
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, protocols: ['https'] },
      }),
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: toHtml(value),
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': t('label'),
        'data-placeholder': placeholder ?? '',
        class:
          'prose-editor min-h-40 max-h-[28rem] overflow-y-auto px-3 py-2 text-sm leading-relaxed outline-none',
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  });

  // A saved draft or a reset may change the value from outside.
  useEffect(() => {
    if (editor && !editor.isFocused && value !== (editor.isEmpty ? '' : editor.getHTML())) {
      editor.commands.setContent(toHtml(value), { emitUpdate: false });
    }
  }, [editor, value]);

  return (
    <div
      className={cn(
        'rounded-md border border-border bg-card transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15',
        invalid && 'border-destructive',
      )}
    >
      {editor ? <Toolbar editor={editor} /> : null}
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const t = useTranslations('richEditor');
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bullets: e.isActive('bulletList'),
      numbers: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      link: e.isActive('link'),
      table: e.isActive('table'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();
  const askLink = () => {
    if (on.link) return void chain().unsetLink().run();
    const href = window.prompt(t('linkPrompt'), 'https://')?.trim();
    if (href && /^https:\/\//i.test(href)) chain().setLink({ href }).run();
  };

  return (
    <div
      role="toolbar"
      aria-label={t('label')}
      className="flex flex-wrap gap-1 border-b border-border p-1"
    >
      <Tool label={t('bold')} active={on.bold} onClick={() => chain().toggleBold().run()}>
        <b>B</b>
      </Tool>
      <Tool label={t('italic')} active={on.italic} onClick={() => chain().toggleItalic().run()}>
        <i>I</i>
      </Tool>
      <Tool
        label={t('h2')}
        active={on.h2}
        onClick={() => chain().toggleHeading({ level: 2 }).run()}
      >
        H2
      </Tool>
      <Tool
        label={t('h3')}
        active={on.h3}
        onClick={() => chain().toggleHeading({ level: 3 }).run()}
      >
        H3
      </Tool>
      <Tool
        label={t('bullets')}
        active={on.bullets}
        onClick={() => chain().toggleBulletList().run()}
      >
        •
      </Tool>
      <Tool
        label={t('numbers')}
        active={on.numbers}
        onClick={() => chain().toggleOrderedList().run()}
      >
        1.
      </Tool>
      <Tool label={t('quote')} active={on.quote} onClick={() => chain().toggleBlockquote().run()}>
        ❝
      </Tool>
      <Tool
        label={on.table ? t('removeTable') : t('table')}
        active={on.table}
        onClick={() =>
          on.table
            ? chain().deleteTable().run()
            : chain().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()
        }
      >
        ▦
      </Tool>
      {on.table ? (
        <Tool label={t('addRow')} onClick={() => chain().addRowAfter().run()}>
          +↓
        </Tool>
      ) : null}
      <Tool label={on.link ? t('unlink') : t('link')} active={on.link} onClick={askLink}>
        🔗
      </Tool>
      <Tool label={t('undo')} disabled={!on.canUndo} onClick={() => chain().undo().run()}>
        ↶
      </Tool>
      <Tool label={t('redo')} disabled={!on.canRedo} onClick={() => chain().redo().run()}>
        ↷
      </Tool>
    </div>
  );
}

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active ?? undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-sm hover:bg-muted disabled:opacity-40',
        active && 'bg-primary/10 text-primary',
      )}
    >
      {children}
    </button>
  );
}
