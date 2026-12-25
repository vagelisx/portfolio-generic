/**
 * Shared safe rendering helpers for the public site & admin live preview.
 */

window.PortfolioRender = (() => {
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(raw) {
    if (!raw) return "";
    const trimmed = String(raw).trim();
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
    try {
      const parsed = new URL(trimmed, window.location.origin);
      if (["http:", "https:", "mailto:"].includes(parsed.protocol)) {
        return trimmed;
      }
    } catch {
      return "";
    }
    return "";
  }

  function formatDate(isoDate) {
    if (!isoDate) return "";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function renderInline(raw) {
    let text = escapeHtml(raw);
    // Inline images ![alt](url)
    text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
      const safe = safeUrl(url);
      if (!safe) return "";
      return `<img src="${escapeHtml(safe)}" alt="${alt}" />`;
    });
    // Links [label](url)
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const safe = safeUrl(url);
      if (!safe) return label;
      const isExternal = /^https?:\/\//i.test(safe);
      const target = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `<a href="${escapeHtml(safe)}"${target}>${label}</a>`;
    });
    // Inline code
    text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Bold & italic
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return text;
  }

  /**
   * Safe Markdown-lite renderer: escapes HTML first, then converts common blocks.
   */
  function renderMarkdown(markdown) {
    const src = String(markdown ?? "").replace(/\r\n/g, "\n");
    if (!src.trim()) return "";

    const lines = src.split("\n");
    const out = [];
    let inCode = false;
    let codeBuf = [];
    let listType = null;
    let paraBuf = [];

    function flushParagraph() {
      if (!paraBuf.length) return;
      const joined = paraBuf.join(" ").trim();
      if (joined) {
        // Standalone image line ![alt](url)
        const imgMatch = joined.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
        if (imgMatch) {
          const safe = safeUrl(imgMatch[2]);
          if (safe) {
            const alt = escapeHtml(imgMatch[1]);
            out.push(
              `<figure><img src="${escapeHtml(safe)}" alt="${alt}" loading="lazy" />${
                alt ? `<figcaption>${alt}</figcaption>` : ""
              }</figure>`
            );
          }
        } else {
          out.push(`<p>${renderInline(joined)}</p>`);
        }
      }
      paraBuf = [];
    }

    function closeList() {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    }

    for (const rawLine of lines) {
      if (rawLine.trim().startsWith("```")) {
        flushParagraph();
        closeList();
        if (inCode) {
          out.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }

      if (inCode) {
        codeBuf.push(rawLine);
        continue;
      }

      const line = rawLine.trim();

      if (!line) {
        flushParagraph();
        closeList();
        continue;
      }

      const headingMatch = line.match(/^(#{2,3})\s+(.+)$/);
      if (headingMatch) {
        flushParagraph();
        closeList();
        const tag = headingMatch[1].length === 2 ? "h2" : "h3";
        out.push(`<${tag}>${renderInline(headingMatch[2])}</${tag}>`);
        continue;
      }

      const quoteMatch = line.match(/^>\s*(.+)$/);
      if (quoteMatch) {
        flushParagraph();
        closeList();
        out.push(`<blockquote>${renderInline(quoteMatch[1])}</blockquote>`);
        continue;
      }

      const ulMatch = line.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        flushParagraph();
        if (listType !== "ul") {
          closeList();
          out.push("<ul>");
          listType = "ul";
        }
        out.push(`<li>${renderInline(ulMatch[1])}</li>`);
        continue;
      }

      const olMatch = line.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        flushParagraph();
        if (listType !== "ol") {
          closeList();
          out.push("<ol>");
          listType = "ol";
        }
        out.push(`<li>${renderInline(olMatch[1])}</li>`);
        continue;
      }

      closeList();
      paraBuf.push(line);
    }

    flushParagraph();
    closeList();
    if (inCode) {
      out.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
    }
    return out.join("\n");
  }

  function showToast(el, message, isError = false) {
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("error", Boolean(isError));
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.classList.remove("show");
    }, 2600);
  }

  return {
    escapeHtml,
    safeUrl,
    formatDate,
    renderMarkdown,
    showToast,
  };
})();
