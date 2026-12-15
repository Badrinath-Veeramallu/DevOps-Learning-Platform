import React from "react";

export function renderInlineCode(text) {
  if (!text || typeof text !== "string") return text;
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) =>
    part.startsWith("`") && part.endsWith("`") ? (
      <code key={idx} className="content-inline-code">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    )
  );
}
