/**
 * Module: Download as PDF
 *
 * Generates a PDF document from conversation content using jsPDF
 * and triggers a local file download.
 */

window.CGExport = window.CGExport || {};

(function () {
  'use strict';

  // Page layout constants (A4 in points: 595.28 x 841.89)
  const MARGIN = 40;
  const PAGE_WIDTH = 595.28;
  const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

  // Font sizes
  const FONT = {
    title: 18,
    roleLabel: 12,
    body: 10,
    code: 9,
    lineHeight: 1.4,
  };

  // Colors
  const COLOR = {
    title: [30, 30, 30],
    userLabel: [37, 99, 235],   // blue
    assistantLabel: [22, 163, 74], // green
    body: [50, 50, 50],
    code: [40, 40, 40],
    codeBg: [245, 245, 245],
    separator: [200, 200, 200],
  };

  /**
   * Parse HTML content into renderable blocks.
   * Returns an array of { type, text, lang?, items?, rows? } objects.
   */
  function parseHtmlToBlocks(html) {
    const container = document.createElement('div');
    container.innerHTML = html;
    const blocks = [];

    function processNode(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent.trim();
        if (text) blocks.push({ type: 'paragraph', text });
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tag = node.tagName.toLowerCase();

      if (tag === 'pre') {
        const codeEl = node.querySelector('code');
        const classAttr = (codeEl || node).getAttribute('class') || '';
        const langMatch = classAttr.match(/language-(\S+)/);
        blocks.push({
          type: 'code',
          text: (codeEl || node).textContent,
          lang: langMatch ? langMatch[1] : '',
        });
        return;
      }

      if (tag === 'code' && node.parentElement.tagName.toLowerCase() !== 'pre') {
        // Inline code — will be handled as part of paragraph text
        return;
      }

      if (tag.match(/^h[1-6]$/)) {
        blocks.push({ type: 'heading', level: parseInt(tag[1], 10), text: node.textContent.trim() });
        return;
      }

      if (tag === 'table') {
        const rows = [];
        node.querySelectorAll('tr').forEach(tr => {
          const cells = [];
          tr.querySelectorAll('th, td').forEach(cell => cells.push(cell.textContent.trim()));
          rows.push(cells);
        });
        if (rows.length > 0) blocks.push({ type: 'table', rows });
        return;
      }

      if (tag === 'ul' || tag === 'ol') {
        const items = [];
        node.querySelectorAll(':scope > li').forEach((li, i) => {
          const prefix = tag === 'ol' ? `${i + 1}. ` : '  •  ';
          items.push(prefix + li.textContent.trim());
        });
        blocks.push({ type: 'list', items });
        return;
      }

      if (tag === 'blockquote') {
        blocks.push({ type: 'blockquote', text: node.textContent.trim() });
        return;
      }

      if (tag === 'p' || tag === 'div') {
        const text = node.textContent.trim();
        if (text) blocks.push({ type: 'paragraph', text });
        return;
      }

      if (tag === 'hr') {
        blocks.push({ type: 'separator' });
        return;
      }

      // Recurse for other elements
      node.childNodes.forEach(child => processNode(child));
    }

    container.childNodes.forEach(child => processNode(child));

    // If no blocks were extracted, create one from the full text
    if (blocks.length === 0) {
      const text = container.textContent.trim();
      if (text) blocks.push({ type: 'paragraph', text });
    }

    return blocks;
  }

  /**
   * Ensure enough space remains on the page; add a new page if needed.
   * Returns the current Y position.
   */
  function ensureSpace(doc, y, needed) {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (y + needed > pageHeight - MARGIN) {
      doc.addPage();
      return MARGIN;
    }
    return y;
  }

  /**
   * Render text with word wrapping. Returns the new Y position.
   */
  function renderText(doc, text, x, y, fontSize, color, maxWidth, options) {
    if (!options) options = {};
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);

    if (options.bold) {
      doc.setFont('helvetica', 'bold');
    } else if (options.italic) {
      doc.setFont('helvetica', 'oblique');
    } else {
      doc.setFont('helvetica', 'normal');
    }

    const lines = doc.splitTextToSize(text, maxWidth);
    const lineSpacing = fontSize * FONT.lineHeight * 0.3528; // pt to mm approx

    for (let i = 0; i < lines.length; i++) {
      y = ensureSpace(doc, y, lineSpacing);
      doc.text(lines[i], x, y);
      y += lineSpacing;
    }

    return y;
  }

  /**
   * Render a code block with background. Returns the new Y position.
   */
  function renderCodeBlock(doc, text, y) {
    doc.setFontSize(FONT.code);
    doc.setFont('courier', 'normal');

    const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 20);
    const lineSpacing = FONT.code * FONT.lineHeight * 0.3528;
    const blockHeight = lines.length * lineSpacing + 10;

    y = ensureSpace(doc, y, Math.min(blockHeight, 100));

    // Draw background rectangle
    doc.setFillColor(COLOR.codeBg[0], COLOR.codeBg[1], COLOR.codeBg[2]);
    doc.roundedRect(MARGIN, y - 5, CONTENT_WIDTH, blockHeight, 3, 3, 'F');

    doc.setTextColor(COLOR.code[0], COLOR.code[1], COLOR.code[2]);
    y += 3;

    for (let i = 0; i < lines.length; i++) {
      y = ensureSpace(doc, y, lineSpacing);
      doc.text(lines[i], MARGIN + 10, y);
      y += lineSpacing;
    }

    y += 5;
    doc.setFont('helvetica', 'normal');
    return y;
  }

  /**
   * Render a table using jsPDF-AutoTable. Returns the new Y position.
   */
  function renderTable(doc, rows, y) {
    if (!rows || rows.length === 0) return y;

    y = ensureSpace(doc, y, 40);

    const head = [rows[0]];
    const body = rows.slice(1);

    doc.autoTable({
      head: head,
      body: body,
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      styles: { fontSize: FONT.code, cellPadding: 3 },
      headStyles: { fillColor: [60, 60, 60], textColor: [255, 255, 255] },
      theme: 'grid',
    });

    return doc.lastAutoTable.finalY + 8;
  }

  /**
   * Render all blocks for a message. Returns the new Y position.
   */
  function renderBlocks(doc, blocks, y) {
    for (const block of blocks) {
      switch (block.type) {
        case 'heading':
          y += 4;
          const hSize = Math.max(FONT.body, FONT.roleLabel - (block.level - 1));
          y = renderText(doc, block.text, MARGIN, y, hSize, COLOR.body, CONTENT_WIDTH, { bold: true });
          y += 2;
          break;

        case 'paragraph':
          y = renderText(doc, block.text, MARGIN, y, FONT.body, COLOR.body, CONTENT_WIDTH);
          y += 3;
          break;

        case 'code':
          y += 2;
          y = renderCodeBlock(doc, block.text, y);
          y += 2;
          break;

        case 'table':
          y = renderTable(doc, block.rows, y);
          break;

        case 'list':
          for (const item of block.items) {
            y = renderText(doc, item, MARGIN + 5, y, FONT.body, COLOR.body, CONTENT_WIDTH - 10);
          }
          y += 3;
          break;

        case 'blockquote':
          // Draw a left border line
          y += 2;
          const startY = y;
          y = renderText(doc, block.text, MARGIN + 12, y, FONT.body, [100, 100, 100], CONTENT_WIDTH - 15, { italic: true });
          doc.setDrawColor(180, 180, 180);
          doc.setLineWidth(2);
          doc.line(MARGIN + 5, startY - 2, MARGIN + 5, y);
          y += 3;
          break;

        case 'separator':
          y += 3;
          doc.setDrawColor(COLOR.separator[0], COLOR.separator[1], COLOR.separator[2]);
          doc.setLineWidth(0.5);
          doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
          y += 6;
          break;

        default:
          if (block.text) {
            y = renderText(doc, block.text, MARGIN, y, FONT.body, COLOR.body, CONTENT_WIDTH);
            y += 3;
          }
      }
    }
    return y;
  }

  /**
   * Generate the full PDF document.
   */
  function generatePdf(content, filename) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });

    let y = MARGIN;

    // Title
    y = renderText(doc, content.title, MARGIN, y, FONT.title, COLOR.title, CONTENT_WIDTH, { bold: true });
    y += 10;

    // Separator after title
    doc.setDrawColor(COLOR.separator[0], COLOR.separator[1], COLOR.separator[2]);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
    y += 12;

    // Messages
    for (const msg of content.messages) {
      y = ensureSpace(doc, y, 30);

      // Role label
      const isUser = msg.role === 'user';
      const labelColor = isUser ? COLOR.userLabel : COLOR.assistantLabel;
      const label = isUser ? 'User' : 'Assistant';
      y = renderText(doc, label, MARGIN, y, FONT.roleLabel, labelColor, CONTENT_WIDTH, { bold: true });
      y += 4;

      // Message content
      const blocks = parseHtmlToBlocks(msg.html);
      y = renderBlocks(doc, blocks, y);

      // Separator between messages
      y += 4;
      y = ensureSpace(doc, y, 10);
      doc.setDrawColor(COLOR.separator[0], COLOR.separator[1], COLOR.separator[2]);
      doc.setLineWidth(0.3);
      doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
      y += 10;
    }

    doc.save(filename + '.pdf');
  }

  // Register the module
  window.CGExport.ModuleRegistry.register({
    id: 'pdf',
    label: 'PDF',
    icon: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 1h7l4 4v12H4V1z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M11 1v4h4" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><text x="9" y="13.5" text-anchor="middle" fill="currentColor" font-size="5.5" font-weight="700" font-family="sans-serif">PDF</text></svg>',
    type: 'download',
    fileExtension: 'pdf',

    async prepare() {
      return true;
    },

    async execute(content, filename) {
      try {
        generatePdf(content, filename);
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
  });
})();
