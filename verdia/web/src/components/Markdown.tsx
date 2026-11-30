import { useMemo } from "react";
import { renderMarkdown } from "../lib/markdown";

/** Renders the safe Markdown subset. renderMarkdown escapes all model text first (lib/markdown.ts). */
export function Markdown({ text }: { text: string }) {
  const html = useMemo(() => renderMarkdown(text), [text]);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}
