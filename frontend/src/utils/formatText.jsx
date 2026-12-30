// Bidi-safe rich text renderer for Arabic RTL + embedded English/numbers/units/coords/filenames.
// Prevents RTL scrambling such as "%65", "2.1 (~1344 ppm TDS) dS/m", or flipped lat/lng.

const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|`[^`]+`|\d{1,3}\.\d{2,}\s*°?[NS],?\s*\d{1,3}\.\d{2,}\s*°?[EW]|pH\s*\d+(?:\.\d+)?|\bEC\s*:?\s*\d+(?:\.\d+)?\s*(?:dS\/m)?|~?\d+(?:[.,]\d+)?\s*(?:dS\/m|ppm(?:\s*TDS)?|meq\/L|kg\/fed|m³\/fed|m³|km\/h|mm|%)|[A-Za-z0-9_.-]+\.(?:pdf|docx?|json|txt|csv|md))/g;

export function renderBidiText(rawText) {
  const str = String(rawText || '');
  return str.split(INLINE_TOKEN_RE).map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**')) {
      const inner = part.slice(2, -2);
      return (
        <strong key={idx} className="font-bold text-white">
          {renderBidiPlain(inner)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <bdi
          key={idx}
          dir="ltr"
          className="inline-block px-1.5 py-0.5 mx-0.5 rounded bg-madar-navy/90 border border-sky-500/25 text-madar-glow font-mono text-[0.88em] leading-snug align-baseline"
        >
          {part.slice(1, -1)}
        </bdi>
      );
    }
    // Any matched LTR technical token (coords, EC, pH, units, %, filenames)
    if (
      /^\d/.test(part) ||
      /^~/.test(part) ||
      /^pH|^EC/i.test(part) ||
      /\.(pdf|docx?|json|txt|csv|md)$/i.test(part)
    ) {
      return (
        <bdi key={idx} dir="ltr" className="inline-block font-mono tabular-nums text-[0.94em] tracking-tight">
          {part}
        </bdi>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function renderBidiPlain(inner) {
  return inner.split(/(`[^`]+`|[A-Za-z0-9_.-]+\.(?:pdf|docx?|json|txt|csv|md)|\d+(?:\.\d+)?\s*(?:%|dS\/m|ppm|m³))/g).map((seg, i) => {
    if (!seg) return null;
    if (seg.startsWith('`') && seg.endsWith('`')) {
      return (
        <bdi key={i} dir="ltr" className="inline-block font-mono text-emerald-200 px-1 rounded bg-madar-navy/80">
          {seg.slice(1, -1)}
        </bdi>
      );
    }
    if (/^[A-Za-z0-9_~]/.test(seg) && (/\.(pdf|docx?|json|txt|csv|md)$/i.test(seg) || /(?:%|dS\/m|ppm|m³)/.test(seg))) {
      return <bdi key={i} dir="ltr" className="inline-block font-mono tabular-nums">{seg}</bdi>;
    }
    return <span key={i}>{seg}</span>;
  });
}
