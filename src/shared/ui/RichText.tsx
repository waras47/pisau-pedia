import type { ReactNode } from "react";

/**
 * Renders admin-written text with light formatting (no HTML, so it's safe):
 *  - blank line        → new paragraph (visible spacing)
 *  - single line break → kept as a line break
 *  - "# " / "## "      → heading
 *  - "- " / "• "      → bullet list
 *  - **text**          → bold
 */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-foreground">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

const BULLET = /^\s*([-•*])\s+/;
const HEADING = /^\s*#{1,3}\s+/;

export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const blocks = text.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
  return (
    <div className={`flex flex-col gap-4 text-sm leading-relaxed text-muted-foreground ${className}`}>
      {blocks.map((block, bi) => {
        const lines = block.split("\n");
        if (lines.every((l) => BULLET.test(l))) {
          return (
            <ul key={bi} className="flex flex-col gap-1.5">
              {lines.map((l, li) => (
                <li key={li} className="flex items-start gap-2">
                  <span className="mt-2 h-1 w-1 flex-none rounded-full bg-copper" />
                  <span>{inline(l.replace(BULLET, ""))}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <div key={bi} className="flex flex-col gap-1">
            {lines.map((l, li) =>
              HEADING.test(l) ? (
                <h3 key={li} className="mt-1 text-base font-semibold text-foreground">
                  {inline(l.replace(HEADING, ""))}
                </h3>
              ) : (
                <p key={li}>{inline(l) }</p>
              ),
            )}
          </div>
        );
      })}
    </div>
  );
}

/** First paragraph without markup, for short summaries. */
export function plainFirstParagraph(text: string): string {
  const first = text.replace(/\r\n/g, "\n").trim().split(/\n{2,}/)[0] ?? "";
  return first.replace(/^\s*#{1,3}\s+/gm, "").replace(/\*\*/g, "").replace(/\n/g, " ");
}
