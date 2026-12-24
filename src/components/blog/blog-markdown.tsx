import { Fragment, type ReactNode } from "react";

function safeHref(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (trimmed.startsWith("https://") || trimmed.startsWith("mailto:")) return trimmed;
  return null;
}

function inlineParts(text: string, keyPrefix: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/g);

  return tokens.filter(Boolean).map((token, index) => {
    const key = `${keyPrefix}-${index}`;

    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return <strong key={key}>{token.slice(2, -2)}</strong>;
    }

    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return <code key={key}>{token.slice(1, -1)}</code>;
    }

    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = safeHref(link[2]);
      return href ? (
        <a href={href} key={key} rel={href.startsWith("https://") ? "noreferrer" : undefined} target={href.startsWith("https://") ? "_blank" : undefined}>
          {link[1]}
        </a>
      ) : (
        <Fragment key={key}>{link[1]}</Fragment>
      );
    }

    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return <em key={key}>{token.slice(1, -1)}</em>;
    }

    return <Fragment key={key}>{token}</Fragment>;
  });
}

function startsBlock(line: string): boolean {
  return (
    /^#{1,3}\s+/.test(line) ||
    /^>\s+/.test(line) ||
    /^-\s+/.test(line) ||
    /^\d+\.\s+/.test(line)
  );
}

export function BlogMarkdown({
  body,
}: {
  body: string;
}) {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  let blockIndex = 0;

  while (index < lines.length) {
    const line = lines[index].trimEnd();

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const content = inlineParts(heading[2], `heading-${index}`);
      blocks.push(
        level === 1 ? (
          <h2 key={`block-${blockIndex++}`}>{content}</h2>
        ) : level === 2 ? (
          <h3 key={`block-${blockIndex++}`}>{content}</h3>
        ) : (
          <h4 key={`block-${blockIndex++}`}>{content}</h4>
        ),
      );
      index += 1;
      continue;
    }

    if (/^>\s+/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^>\s+/.test(lines[index].trimEnd())) {
        quoteLines.push(lines[index].trimEnd().replace(/^>\s+/, ""));
        index += 1;
      }
      blocks.push(
        <blockquote key={`block-${blockIndex++}`}>
          {inlineParts(quoteLines.join(" "), `quote-${index}`)}
        </blockquote>,
      );
      continue;
    }

    if (/^-\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^-\s+/.test(lines[index].trimEnd())) {
        items.push(lines[index].trimEnd().replace(/^-\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={`block-${blockIndex++}`}>
          {items.map((item, itemIndex) => (
            <li key={`${index}-${itemIndex}`}>{inlineParts(item, `ul-${index}-${itemIndex}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trimEnd())) {
        items.push(lines[index].trimEnd().replace(/^\d+\.\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={`block-${blockIndex++}`}>
          {items.map((item, itemIndex) => (
            <li key={`${index}-${itemIndex}`}>{inlineParts(item, `ol-${index}-${itemIndex}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const paragraph: string[] = [line.trim()];
    index += 1;

    while (
      index < lines.length &&
      lines[index].trim() &&
      !startsBlock(lines[index].trimEnd())
    ) {
      paragraph.push(lines[index].trim());
      index += 1;
    }

    blocks.push(
      <p key={`block-${blockIndex++}`}>
        {inlineParts(paragraph.join(" "), `paragraph-${index}`)}
      </p>,
    );
  }

  return (
    <div className="space-y-5 text-[15.5px] leading-[1.85] text-foreground/90 [&_a]:font-medium [&_a]:text-teal-700 [&_a]:underline [&_a]:underline-offset-2 dark:[&_a]:text-teal-400 [&_blockquote]:rounded-r-xl [&_blockquote]:border-l-4 [&_blockquote]:border-emerald-600 [&_blockquote]:bg-secondary/50 [&_blockquote]:px-5 [&_blockquote]:py-3.5 [&_blockquote]:text-foreground/85 [&_blockquote]:italic [&_code]:rounded [&_code]:bg-secondary [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-foreground [&_h4]:mt-5 [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-foreground [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6">
      {blocks}
    </div>
  );
}
