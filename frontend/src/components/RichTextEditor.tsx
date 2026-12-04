import { EditorContent, useEditor } from '@tiptap/react';
import type { Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import { Icon } from './Icon';
import type { IconName } from './Icon';

interface RichTextEditorProps {
  initialContent: string;
  onChange: (html: string, text: string) => void;
}

interface ToolbarButtonProps {
  icon: IconName;
  label: string;
  active?: boolean;
  disabled?: boolean;
  toggle?: boolean;
  onClick: () => void;
}

function ToolbarButton({ icon, label, active = false, disabled = false, toggle = false, onClick }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      className={`tool-btn${active ? ' is-active' : ''}`}
      aria-pressed={toggle ? active : undefined}
      aria-label={label}
      title={label}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <Icon name={icon} size={16} />
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const run = () => editor.chain().focus();

  return (
    <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
      <ToolbarButton icon="bold" label="Bold" toggle active={editor.isActive('bold')} onClick={() => run().toggleBold().run()} />
      <ToolbarButton icon="italic" label="Italic" toggle active={editor.isActive('italic')} onClick={() => run().toggleItalic().run()} />
      <ToolbarButton icon="underline" label="Underline" toggle active={editor.isActive('underline')} onClick={() => run().toggleUnderline().run()} />
      <ToolbarButton icon="strike" label="Strikethrough" toggle active={editor.isActive('strike')} onClick={() => run().toggleStrike().run()} />
      <span className="tool-sep" />
      <ToolbarButton icon="h1" label="Heading 1" toggle active={editor.isActive('heading', { level: 1 })} onClick={() => run().toggleHeading({ level: 1 }).run()} />
      <ToolbarButton icon="h2" label="Heading 2" toggle active={editor.isActive('heading', { level: 2 })} onClick={() => run().toggleHeading({ level: 2 }).run()} />
      <span className="tool-sep" />
      <ToolbarButton icon="list" label="Bullet list" toggle active={editor.isActive('bulletList')} onClick={() => run().toggleBulletList().run()} />
      <ToolbarButton icon="listOrdered" label="Numbered list" toggle active={editor.isActive('orderedList')} onClick={() => run().toggleOrderedList().run()} />
      <ToolbarButton icon="quote" label="Quote" toggle active={editor.isActive('blockquote')} onClick={() => run().toggleBlockquote().run()} />
      <ToolbarButton icon="code" label="Code block" toggle active={editor.isActive('codeBlock')} onClick={() => run().toggleCodeBlock().run()} />
      <ToolbarButton icon="minus" label="Divider" onClick={() => run().setHorizontalRule().run()} />
      <span className="tool-sep" />
      <ToolbarButton icon="undo" label="Undo" disabled={!editor.can().undo()} onClick={() => run().undo().run()} />
      <ToolbarButton icon="redo" label="Redo" disabled={!editor.can().redo()} onClick={() => run().redo().run()} />
    </div>
  );
}

export function RichTextEditor({ initialContent, onChange }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit, Underline, Placeholder.configure({ placeholder: 'Start writing your note…' })],
    content: initialContent,
    editorProps: {
      attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note content' },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML(), e.getText()),
    onCreate: ({ editor: e }) => onChange(e.getHTML(), e.getText()),
  });

  if (!editor) return null;

  return (
    <div className="editor-shell">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} className="editor-content" />
    </div>
  );
}
