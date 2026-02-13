/**
 * Module: Download as Markdown
 *
 * Converts conversation HTML to GitHub Flavored Markdown using Turndown.js
 * and triggers a local file download.
 */

window.CGExport = window.CGExport || {};

(function () {
  'use strict';

  let turndownService = null;

  /**
   * Initialize the Turndown converter with GFM plugin and custom rules.
   */
  function getTurndown() {
    if (turndownService) return turndownService;

    turndownService = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
      bulletListMarker: '-',
      emDelimiter: '_',
    });

    // Add GFM support (tables, strikethrough, task lists)
    if (typeof turndownPluginGfm !== 'undefined') {
      turndownService.use(turndownPluginGfm.gfm);
    }

    // Custom rule: preserve code block language from ChatGPT's HTML
    // ChatGPT renders code as <pre><div><code class="language-xxx">...</code></div></pre>
    // or <pre><code class="language-xxx">...</code></pre>
    turndownService.addRule('chatgptCodeBlock', {
      filter: function (node) {
        return node.nodeName === 'PRE' && node.querySelector('code');
      },
      replacement: function (content, node) {
        const codeEl = node.querySelector('code');
        const classAttr = codeEl.getAttribute('class') || '';
        const langMatch = classAttr.match(/language-(\S+)/);
        const lang = langMatch ? langMatch[1] : '';
        // Use the code element's text directly to avoid double-escaping
        const code = codeEl.textContent;
        return '\n\n```' + lang + '\n' + code + '\n```\n\n';
      },
    });

    return turndownService;
  }

  /**
   * Convert a single message's HTML to Markdown.
   */
  function htmlToMarkdown(html) {
    const td = getTurndown();
    // Wrap in a container for proper parsing
    const container = document.createElement('div');
    container.innerHTML = html;
    return td.turndown(container);
  }

  /**
   * Format the full conversation as a Markdown document.
   */
  function formatConversation(content) {
    const parts = [];

    // Title
    parts.push(`# ${content.title}\n`);

    // Messages
    content.messages.forEach(msg => {
      const label = msg.role === 'user' ? 'User' : 'Assistant';
      parts.push(`## ${label}\n`);
      parts.push(htmlToMarkdown(msg.html));
      parts.push('\n---\n');
    });

    return parts.join('\n');
  }

  /**
   * Trigger a file download in the browser.
   */
  function downloadFile(text, filename, extension) {
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename + '.' + extension;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Register the module
  window.CGExport.ModuleRegistry.register({
    id: 'markdown',
    label: 'Markdown',
    icon: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="1" y="3" width="16" height="12" rx="1.5" stroke="currentColor" stroke-width="1.5"/><path d="M4 12V6l2.5 3L9 6v6M12 9.5L14 7.5M14 7.5L12 5.5M14 7.5H11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    type: 'download',
    fileExtension: 'md',

    async prepare() {
      return true;
    },

    async execute(content, filename) {
      try {
        const markdown = formatConversation(content);
        downloadFile(markdown, filename, 'md');
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
  });
})();
