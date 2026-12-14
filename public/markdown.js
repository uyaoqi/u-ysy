(function () {
  const escapeHtml = (value) => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

  function safeUrl(value) {
    try {
      const url = new URL(value, window.location.origin);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function renderMath(source, display = false) {
    const greek = {
      alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", theta: "θ",
      lambda: "λ", mu: "μ", pi: "π", sigma: "σ", phi: "φ", omega: "ω",
      Delta: "Δ", Sigma: "Σ", Omega: "Ω", times: "×", cdot: "·", pm: "±",
      infty: "∞", le: "≤", ge: "≥", neq: "≠", sum: "∑", int: "∫"
    };
    let position = 0;
    const atom = () => {
      while (/\s/.test(source[position] || "")) position++;
      if (source[position] === "{") {
        position++;
        const inner = sequence(true);
        if (source[position] === "}") position++;
        return `<mrow>${inner}</mrow>`;
      }
      if (source[position] === "\\") {
        position++;
        const command = source.slice(position).match(/^[a-zA-Z]+/);
        if (!command) return "<mo>\\</mo>";
        position += command[0].length;
        if (command[0] === "frac") return `<mfrac>${atom()}${atom()}</mfrac>`;
        if (command[0] === "sqrt") return `<msqrt>${atom()}</msqrt>`;
        if (command[0] === "text") {
          const group = source.slice(position).match(/^\{([^}]*)\}/);
          if (!group) return "<mtext></mtext>";
          position += group[0].length;
          return `<mtext>${escapeHtml(group[1])}</mtext>`;
        }
        if (command[0] === "left" || command[0] === "right") return atom();
        return greek[command[0]]
          ? `<mi>${escapeHtml(greek[command[0]])}</mi>`
          : `<mi>${escapeHtml(`\\${command[0]}`)}</mi>`;
      }
      const character = source[position] || "";
      if (!character) return "<mrow></mrow>";
      position++;
      if (/[0-9]/.test(character)) return `<mn>${character}</mn>`;
      if (/[a-zA-Z]/.test(character)) return `<mi>${character}</mi>`;
      return `<mo>${escapeHtml(character)}</mo>`;
    };
    const sequence = (stopAtBrace = false) => {
      const terms = [];
      while (position < source.length && !(stopAtBrace && source[position] === "}")) {
        if (/\s/.test(source[position])) {
          position++;
          continue;
        }
        if (source[position] === "^" || source[position] === "_") {
          const operator = source[position++];
          const base = terms.pop() || "<mi>□</mi>";
          const exponent = atom();
          terms.push(operator === "^" ? `<msup>${base}${exponent}</msup>` : `<msub>${base}${exponent}</msub>`);
        } else {
          terms.push(atom());
        }
      }
      return terms.join("");
    };
    const math = sequence();
    return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="${display ? "block" : "inline"}" aria-label="公式"><mrow>${math}</mrow></math>`;
  }

  function inlineMarkdown(value) {
    const formulas = [];
    const source = String(value).replace(/\$([^$\n]+)\$/g, (match, formula) => `\u0000MATH${formulas.push(renderMath(formula)) - 1}\u0000`);
    let text = escapeHtml(source);
    text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
    text = text.replace(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, (match, alt, source) => {
      const url = safeUrl(source);
      if (!url) return match;
      if (/^(audio|音频)$/i.test(alt)) return `<audio controls preload="none" src="${escapeHtml(url)}"></audio>`;
      if (/^(video|视频)$/i.test(alt)) return `<video controls preload="metadata" src="${escapeHtml(url)}"></video>`;
      return `<img loading="lazy" alt="${alt}" src="${escapeHtml(url)}">`;
    });
    text = text.replace(/@\[(audio|video)\]\((https?:\/\/[^)\s]+)\)/gi, (match, kind, source) => {
      const url = safeUrl(source);
      if (!url) return match;
      return kind.toLowerCase() === "audio"
        ? `<audio controls preload="none" src="${escapeHtml(url)}"></audio>`
        : `<video controls preload="metadata" src="${escapeHtml(url)}"></video>`;
    });
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (match, label, destination) => {
      const url = safeUrl(destination);
      return url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
    });
    text = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
    text = text.replace(/\u0000MATH(\d+)\u0000/g, (_, index) => formulas[Number(index)]);
    return text;
  }

  function render(markdown) {
    const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
    const output = [];
    let paragraph = [];
    let list = [];
    let code = null;
    let quote = [];

    const flushParagraph = () => {
      if (paragraph.length) output.push(`<p>${paragraph.map(inlineMarkdown).join("<br>")}</p>`);
      paragraph = [];
    };
    const flushList = () => {
      if (list.length) output.push(`<ul>${list.map((item) => `<li>${inlineMarkdown(item)}</li>`).join("")}</ul>`);
      list = [];
    };
    const flushQuote = () => {
      if (quote.length) output.push(`<blockquote><p>${quote.map(inlineMarkdown).join("<br>")}</p></blockquote>`);
      quote = [];
    };
    const flushText = () => {
      flushParagraph();
      flushList();
      flushQuote();
    };

    for (const line of lines) {
      const fence = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
      if (fence && code === null) {
        flushText();
        code = { language: fence[1], lines: [] };
        continue;
      }
      if (/^```\s*$/.test(line) && code) {
        const content = escapeHtml(code.lines.join("\n"));
        if (code.language === "math" || code.language === "latex") {
          output.push(`<div class="math-block">${renderMath(code.lines.join("\n"), true)}</div>`);
        } else {
          const language = code.language ? ` class="language-${escapeHtml(code.language)}"` : "";
          output.push(`<pre><code${language}>${content}</code></pre>`);
        }
        code = null;
        continue;
      }
      if (code) {
        code.lines.push(line);
        continue;
      }
      if (!line.trim()) {
        flushText();
        continue;
      }
      const heading = line.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        flushText();
        const level = heading[1].length;
        output.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
      } else if (/^[-*_]{3,}\s*$/.test(line)) {
        flushText();
        output.push("<hr>");
      } else if (/^\s*>\s?/.test(line)) {
        flushParagraph();
        flushList();
        quote.push(line.replace(/^\s*>\s?/, ""));
      } else if (/^\s*[-*+]\s+/.test(line)) {
        flushParagraph();
        flushQuote();
        list.push(line.replace(/^\s*[-*+]\s+/, ""));
      } else {
        flushList();
        flushQuote();
        paragraph.push(line);
      }
    }
    if (code) output.push(`<pre><code>${escapeHtml(code.lines.join("\n"))}</code></pre>`);
    flushText();
    return output.join("");
  }

  function installEditor(root) {
    const textarea = root.querySelector("textarea");
    const preview = root.querySelector("[data-markdown-preview]");
    const buttons = root.querySelectorAll("[data-markdown-insert]");
    if (!textarea || !preview) return;
    const update = () => {
      preview.innerHTML = render(textarea.value);
    };
    for (const button of buttons) {
      button.addEventListener("click", () => {
        const [before, after] = button.dataset.markdownInsert.split("|");
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const selected = textarea.value.slice(start, end);
        textarea.setRangeText(`${before}${selected || "文本"}${after}`, start, end, "select");
        textarea.focus();
        update();
      });
    }
    textarea.addEventListener("input", update);
    update();
  }

  window.SiteMarkdown = { render, installEditor, safeUrl };
  document.querySelectorAll("[data-markdown-editor]").forEach(installEditor);
})();
