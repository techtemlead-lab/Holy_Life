"use client";

import { useRef, useState } from "react";

type Tool = {
  label: string;
  before: string;
  after?: string;
  placeholder: string;
};

const TOOLS: Tool[] = [
  { label: "H2", before: "## ", placeholder: "Section heading" },
  { label: "Bold", before: "**", after: "**", placeholder: "important text" },
  { label: "Italic", before: "*", after: "*", placeholder: "emphasis" },
  { label: "Quote", before: "> ", placeholder: "Quoted text" },
  { label: "Bullet", before: "- ", placeholder: "List item" },
  { label: "Link", before: "[", after: "](https://example.com)", placeholder: "link text" },
];

export function BlogEditor({
  initialValue = "",
}: {
  initialValue?: string;
}) {
  const [value, setValue] = useState(initialValue);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function applyTool(tool: Tool) {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end) || tool.placeholder;
    const before = value.slice(0, start);
    const after = value.slice(end);
    const next = `${before}${tool.before}${selected}${tool.after ?? ""}${after}`;

    setValue(next);

    requestAnimationFrame(() => {
      const cursorStart = start + tool.before.length;
      const cursorEnd = cursorStart + selected.length;
      textarea.focus();
      textarea.setSelectionRange(cursorStart, cursorEnd);
    });
  }

  return (
    <div className="blog-editor">
      <div className="blog-editor-toolbar" aria-label="Article formatting tools">
        {TOOLS.map((tool) => (
          <button
            className="blog-editor-tool"
            key={tool.label}
            onClick={() => applyTool(tool)}
            type="button"
          >
            {tool.label}
          </button>
        ))}
      </div>

      <textarea
        className="blog-editor-textarea"
        maxLength={60000}
        name="body"
        onChange={(event) => setValue(event.target.value)}
        placeholder={"Write the article here.\n\nUse the toolbar for headings, emphasis, links, quotes, and lists."}
        ref={textareaRef}
        rows={22}
        spellCheck
        value={value}
      />

      <div className="blog-editor-foot">
        <span>Safe Markdown only — raw HTML is not rendered.</span>
        <span>{value.length.toLocaleString("en-US")} / 60,000</span>
      </div>
    </div>
  );
}
