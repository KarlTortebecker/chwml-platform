import * as XLSX from 'xlsx';
import type { ExportColumn } from '../components/DataTable';
import i18n from '../i18n';

// ── Excel ──────────────────────────────────────────────────────────────────

export function exportToExcel<T>(
  data: T[],
  columns: ExportColumn<T>[],
  filename: string,
): void {
  const headers = columns.map((c) => c.label);
  const rows = data.map((row) =>
    columns.map((c) => {
      const v = c.value(row);
      return v == null ? '' : String(v);
    }),
  );

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);

  // Auto column widths
  ws['!cols'] = headers.map((h, i) => ({
    wch: Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length)) + 2,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, i18n.t('common:exportFile.sheetName'));
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

// ── HTML print via hidden iframe (no popup blocker issues) ────────────────

export function printTable<T>(
  data: T[],
  columns: ExportColumn<T>[],
  title: string,
  subtitle?: string,
): void {
  const rows = data.map((row) =>
    columns.map((c) => {
      const v = c.value(row);
      return v == null ? '' : String(v);
    }),
  );

  const tHead = `<tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr>`;
  const tBody = rows
    .map((r) => `<tr>${r.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
    .join('');

  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'fr-FR';
  const exportDate = new Date().toLocaleDateString(locale, {
    day: '2-digit', month: 'long', year: 'numeric',
  });
  const recordsCount = i18n.t('common:exportFile.recordsCount', { count: data.length });
  const exportedOn = i18n.t('common:exportFile.exportedOn', { date: exportDate });

  const html = `<!DOCTYPE html>
<html lang="${i18n.language?.startsWith('en') ? 'en' : 'fr'}">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 9pt; color: #111; }
    .header { margin-bottom: 14px; }
    .header h1 { font-size: 14pt; color: #7a5400; }
    .header .meta { font-size: 8.5pt; color: #555; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; }
    thead th {
      background: #eeab14; color: #1c1507;
      padding: 6px 8px; text-align: left;
      font-size: 8.5pt; font-weight: 600;
    }
    tbody td { padding: 5px 8px; border-bottom: 1px solid #e5e7eb; font-size: 8.5pt; }
    tbody tr:nth-child(even) td { background: #fdf4d9; }
    .footer { margin-top: 12px; font-size: 8pt; color: #888; text-align: right; }
    @page { size: A4 landscape; margin: 1.2cm; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="header">
    <h1>${esc(title)}</h1>
    <div class="meta">${subtitle ? esc(subtitle) + ' — ' : ''}${esc(recordsCount)} — ${esc(exportedOn)}</div>
  </div>
  <table>
    <thead>${tHead}</thead>
    <tbody>${tBody}</tbody>
  </table>
  <div class="footer">${esc(i18n.t('common:exportFile.footer'))}</div>
</body>
</html>`;

  // Hidden iframe — not blocked by popup blockers
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;border:none;';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  // Give the browser time to render before printing
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      // Remove after a short delay to allow the print dialog to open
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }
  };
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
