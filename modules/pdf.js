/**
 * Module: Download as PDF
 *
 * Generates a PDF document from conversation content using jsPDF
 * and triggers a local file download.
 *
 * Units: points (pt) throughout. A4 = 595.28 x 841.89 pt.
 * Emoji/Unicode: stripped to replacement character since jsPDF's
 * built-in fonts (Helvetica, Courier) only support Latin-1.
 */

window.CGExport = window.CGExport || {};

(function () {
  'use strict';

  // Page layout constants (A4 in points)
  var MARGIN = 40;
  var PAGE_WIDTH = 595.28;
  var PAGE_HEIGHT = 841.89;
  var CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

  // Font sizes (in pt)
  var FONT_TITLE = 16;
  var FONT_ROLE = 11;
  var FONT_BODY = 10;
  var FONT_CODE = 8.5;
  var LINE_HEIGHT = 1.5; // multiplier

  // Colors [R, G, B]
  var COLOR = {
    title: [30, 30, 30],
    userLabel: [37, 99, 235],
    assistantLabel: [22, 163, 74],
    body: [50, 50, 50],
    code: [40, 40, 40],
    codeBg: [245, 245, 245],
    separator: [200, 200, 200],
  };

  /**
   * Strip emoji and non-Latin-1 characters that jsPDF can't render.
   * Replaces them with empty string to avoid garbled output.
   */
  function sanitizeText(text) {
    if (!text) return '';
    // Remove emoji, symbols, and characters outside Latin-1 range
    // Keep basic ASCII and Latin-1 supplement (U+0000 to U+00FF)
    return text.replace(/[^\u0000-\u00FF]/g, '');
  }

  /**
   * Parse HTML content into renderable blocks.
   */
  function parseHtmlToBlocks(html) {
    var container = document.createElement('div');
    container.innerHTML = html;
    var blocks = [];

    function processNode(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        var text = node.textContent.trim();
        if (text) blocks.push({ type: 'paragraph', text: text });
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;

      var tag = node.tagName.toLowerCase();

      if (tag === 'pre') {
        var codeEl = node.querySelector('code');
        var classAttr = (codeEl || node).getAttribute('class') || '';
        var langMatch = classAttr.match(/language-(\S+)/);
        blocks.push({
          type: 'code',
          text: (codeEl || node).textContent,
          lang: langMatch ? langMatch[1] : '',
        });
        return;
      }

      if (tag === 'code' && node.parentElement.tagName.toLowerCase() !== 'pre') {
        return;
      }

      if (/^h[1-6]$/.test(tag)) {
        blocks.push({ type: 'heading', level: parseInt(tag[1], 10), text: node.textContent.trim() });
        return;
      }

      if (tag === 'table') {
        var rows = [];
        node.querySelectorAll('tr').forEach(function (tr) {
          var cells = [];
          tr.querySelectorAll('th, td').forEach(function (cell) { cells.push(cell.textContent.trim()); });
          rows.push(cells);
        });
        if (rows.length > 0) blocks.push({ type: 'table', rows: rows });
        return;
      }

      if (tag === 'ul' || tag === 'ol') {
        var items = [];
        node.querySelectorAll(':scope > li').forEach(function (li, i) {
          var prefix = tag === 'ol' ? (i + 1) + '. ' : '  - ';
          items.push(prefix + li.textContent.trim());
        });
        blocks.push({ type: 'list', items: items });
        return;
      }

      if (tag === 'blockquote') {
        blocks.push({ type: 'blockquote', text: node.textContent.trim() });
        return;
      }

      if (tag === 'p' || tag === 'div') {
        var text = node.textContent.trim();
        if (text) blocks.push({ type: 'paragraph', text: text });
        return;
      }

      if (tag === 'hr') {
        blocks.push({ type: 'separator' });
        return;
      }

      // Recurse for other elements
      node.childNodes.forEach(function (child) { processNode(child); });
    }

    container.childNodes.forEach(function (child) { processNode(child); });

    if (blocks.length === 0) {
      var text = container.textContent.trim();
      if (text) blocks.push({ type: 'paragraph', text: text });
    }

    return blocks;
  }

  /**
   * Check if enough space remains; add page if needed.
   */
  function ensureSpace(doc, y, needed) {
    if (y + needed > PAGE_HEIGHT - MARGIN) {
      doc.addPage();
      return MARGIN;
    }
    return y;
  }

  /**
   * Calculate the line spacing in points for a given font size.
   */
  function lineSpacing(fontSize) {
    return fontSize * LINE_HEIGHT;
  }

  /**
   * Render wrapped text. Returns new Y position.
   */
  function renderText(doc, rawText, x, y, fontSize, color, maxWidth, options) {
    options = options || {};
    var text = sanitizeText(rawText);
    if (!text.trim()) return y;

    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);

    if (options.bold) {
      doc.setFont('helvetica', 'bold');
    } else if (options.italic) {
      doc.setFont('helvetica', 'oblique');
    } else {
      doc.setFont('helvetica', 'normal');
    }

    var lines = doc.splitTextToSize(text, maxWidth);
    var spacing = lineSpacing(fontSize);

    for (var i = 0; i < lines.length; i++) {
      y = ensureSpace(doc, y, spacing);
      doc.text(lines[i], x, y);
      y += spacing;
    }

    return y;
  }

  /**
   * Render a code block with background. Returns new Y position.
   */
  function renderCodeBlock(doc, rawText, y) {
    var text = sanitizeText(rawText);
    if (!text.trim()) return y;

    doc.setFontSize(FONT_CODE);
    doc.setFont('courier', 'normal');

    var padding = 8;
    var innerWidth = CONTENT_WIDTH - padding * 2;
    var lines = doc.splitTextToSize(text, innerWidth);
    var spacing = lineSpacing(FONT_CODE);
    var blockHeight = lines.length * spacing + padding * 2;

    // Check if the whole block fits, or at least start it
    y = ensureSpace(doc, y, Math.min(blockHeight, spacing * 3 + padding * 2));

    // Draw background
    var bgY = y - padding;
    doc.setFillColor(COLOR.codeBg[0], COLOR.codeBg[1], COLOR.codeBg[2]);

    // If block fits on current page, draw it all at once
    if (y + blockHeight - padding <= PAGE_HEIGHT - MARGIN) {
      doc.roundedRect(MARGIN, bgY, CONTENT_WIDTH, blockHeight, 3, 3, 'F');
    } else {
      // Block spans pages — draw bg per page as we go
      var remainOnPage = PAGE_HEIGHT - MARGIN - y;
      doc.roundedRect(MARGIN, bgY, CONTENT_WIDTH, remainOnPage + padding, 3, 3, 'F');
    }

    doc.setTextColor(COLOR.code[0], COLOR.code[1], COLOR.code[2]);

    var prevPage = doc.internal.getCurrentPageInfo().pageNumber;
    for (var i = 0; i < lines.length; i++) {
      y = ensureSpace(doc, y, spacing);
      var curPage = doc.internal.getCurrentPageInfo().pageNumber;
      if (curPage !== prevPage) {
        // New page — draw bg for continuation
        var linesLeft = lines.length - i;
        var remainHeight = linesLeft * spacing + padding;
        doc.setFillColor(COLOR.codeBg[0], COLOR.codeBg[1], COLOR.codeBg[2]);
        doc.roundedRect(MARGIN, MARGIN - padding, CONTENT_WIDTH, Math.min(remainHeight, PAGE_HEIGHT - MARGIN * 2 + padding), 3, 3, 'F');
        doc.setTextColor(COLOR.code[0], COLOR.code[1], COLOR.code[2]);
        doc.setFont('courier', 'normal');
        doc.setFontSize(FONT_CODE);
        prevPage = curPage;
      }
      doc.text(lines[i], MARGIN + padding, y);
      y += spacing;
    }

    y += padding;
    doc.setFont('helvetica', 'normal');
    return y;
  }

  /**
   * Render a table using jsPDF-AutoTable. Returns new Y position.
   */
  function renderTable(doc, rows, y) {
    if (!rows || rows.length === 0) return y;

    y = ensureSpace(doc, y, 40);

    // Sanitize all cell text
    var cleanRows = rows.map(function (row) {
      return row.map(function (cell) { return sanitizeText(cell); });
    });

    var head = [cleanRows[0]];
    var body = cleanRows.slice(1);

    doc.autoTable({
      head: head,
      body: body,
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      styles: { fontSize: FONT_CODE, cellPadding: 3, font: 'helvetica' },
      headStyles: { fillColor: [60, 60, 60], textColor: [255, 255, 255] },
      theme: 'grid',
    });

    return doc.lastAutoTable.finalY + 8;
  }

  /**
   * Render all blocks for a message. Returns new Y position.
   */
  function renderBlocks(doc, blocks, y) {
    for (var b = 0; b < blocks.length; b++) {
      var block = blocks[b];

      switch (block.type) {
        case 'heading':
          y += 4;
          var hSize = Math.max(FONT_BODY, FONT_ROLE + 2 - (block.level - 1));
          y = renderText(doc, block.text, MARGIN, y, hSize, COLOR.body, CONTENT_WIDTH, { bold: true });
          y += 2;
          break;

        case 'paragraph':
          y = renderText(doc, block.text, MARGIN, y, FONT_BODY, COLOR.body, CONTENT_WIDTH);
          y += 4;
          break;

        case 'code':
          y += 4;
          y = renderCodeBlock(doc, block.text, y);
          y += 4;
          break;

        case 'table':
          y = renderTable(doc, block.rows, y);
          break;

        case 'list':
          for (var li = 0; li < block.items.length; li++) {
            y = renderText(doc, block.items[li], MARGIN + 8, y, FONT_BODY, COLOR.body, CONTENT_WIDTH - 16);
            y += 1;
          }
          y += 3;
          break;

        case 'blockquote':
          y += 3;
          var startY = y;
          y = renderText(doc, block.text, MARGIN + 14, y, FONT_BODY, [100, 100, 100], CONTENT_WIDTH - 20, { italic: true });
          doc.setDrawColor(180, 180, 180);
          doc.setLineWidth(2);
          doc.line(MARGIN + 5, startY - 2, MARGIN + 5, y);
          y += 4;
          break;

        case 'separator':
          y += 4;
          doc.setDrawColor(COLOR.separator[0], COLOR.separator[1], COLOR.separator[2]);
          doc.setLineWidth(0.5);
          doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
          y += 8;
          break;

        default:
          if (block.text) {
            y = renderText(doc, block.text, MARGIN, y, FONT_BODY, COLOR.body, CONTENT_WIDTH);
            y += 4;
          }
      }
    }
    return y;
  }

  /**
   * Generate the full PDF document.
   */
  function generatePdf(content, filename) {
    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF({ unit: 'pt', format: 'a4' });

    var y = MARGIN;

    // Title
    y = renderText(doc, content.title, MARGIN, y, FONT_TITLE, COLOR.title, CONTENT_WIDTH, { bold: true });
    y += 8;

    // Separator after title
    doc.setDrawColor(COLOR.separator[0], COLOR.separator[1], COLOR.separator[2]);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
    y += 12;

    // Messages
    for (var m = 0; m < content.messages.length; m++) {
      var msg = content.messages[m];
      y = ensureSpace(doc, y, 30);

      // Role label
      var isUser = msg.role === 'user';
      var labelColor = isUser ? COLOR.userLabel : COLOR.assistantLabel;
      var label = isUser ? 'User' : 'Assistant';
      y = renderText(doc, label, MARGIN, y, FONT_ROLE, labelColor, CONTENT_WIDTH, { bold: true });
      y += 4;

      // Message content
      var blocks = parseHtmlToBlocks(msg.html);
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
