// MarkdownView.jsx - shows simple note formatting safely (no HTML is injected, so no XSS risk).
// Supported:  # Heading   ## Heading   - bullet   1. numbered   **bold**   *italic*

// Turn **bold** and *italic* inside a line into <strong> / <em>
function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

export default function MarkdownView({ text }) {
  const lines = (text || '').split('\n');
  const blocks = [];
  let list = null; // the list we are currently filling

  function closeList() {
    if (list) {
      const Tag = list.type;
      blocks.push(<Tag key={'l' + blocks.length}>{list.items}</Tag>);
      list = null;
    }
  }

  lines.forEach((line, index) => {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+\.\s+(.*)$/);
    const heading = line.match(/^(#{1,3})\s+(.*)$/);

    if (bullet || numbered) {
      const type = bullet ? 'ul' : 'ol';
      if (!list || list.type !== type) {
        closeList();
        list = { type, items: [] };
      }
      list.items.push(<li key={index}>{renderInline((bullet || numbered)[1])}</li>);
      return;
    }

    closeList();
    if (heading) {
      const Tag = 'h' + (heading[1].length + 1); // # -> h2, ## -> h3, ### -> h4
      blocks.push(<Tag key={index}>{renderInline(heading[2])}</Tag>);
    } else if (line.trim() !== '') {
      blocks.push(<p key={index}>{renderInline(line)}</p>);
    }
  });
  closeList();

  return <div className="markdown">{blocks.length ? blocks : <p className="muted">Nothing written yet.</p>}</div>;
}
