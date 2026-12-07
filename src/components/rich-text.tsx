import { Fragment, type ReactNode } from "react";

/** Safe CMS text renderer (no HTML injection): paragraphs, "## " headings, "- " lists and **bold**. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={index} className="font-medium text-ink">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  return (
    <div className={className ?? "space-y-4 text-[15px] leading-relaxed text-ink-soft"}>
      {blocks.map((block, index) => {
        const lines = block.split("\n");
        const heading = lines[0]?.startsWith("## ") ? lines[0].slice(3) : null;
        const rest = heading ? lines.slice(1) : lines;
        const isList = rest.length > 0 && rest.every((line) => line.trim().startsWith("- "));
        return (
          <Fragment key={index}>
            {heading && <h2 className="pt-4 font-display text-2xl font-medium text-ink">{inline(heading)}</h2>}
            {rest.length > 0 &&
              (isList ? (
                <ul className="list-disc space-y-2 pl-5 marker:text-gold">
                  {rest.map((line, lineIndex) => (
                    <li key={lineIndex}>{inline(line.trim().slice(2))}</li>
                  ))}
                </ul>
              ) : (
                <p>{inline(rest.join(" "))}</p>
              ))}
          </Fragment>
        );
      })}
    </div>
  );
}
