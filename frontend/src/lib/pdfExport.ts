import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

/** Marks the off-screen report so the cloned copy can be moved into view before capture. */
export const PDF_REPORT_ATTR = 'data-pdf-report';
/** Marks a section or table row that a page break should not cut through. */
export const PDF_BLOCK_ATTR = 'data-pdf-block';

const PAGE_MARGIN_CSS_PX = 40;

/**
 * Renders a DOM element to an A4 PDF and downloads it.
 * The element is captured as an image (so Serbian diacritics render with the page fonts)
 * and split over as many pages as needed, breaking between blocks. Throws if the capture fails.
 */
export async function exportElementToPdf(element: HTMLElement, fileName: string): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    onclone: (doc) => {
      const clone = doc.querySelector<HTMLElement>(`[${PDF_REPORT_ATTR}]`);
      if (clone) {
        clone.style.position = 'relative';
        clone.style.left = '0';
        clone.style.top = '0';
      }
    },
  });

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  // Work in canvas pixels: one A4 page, a margin, and the blocks a page break must not cut through.
  const scale = canvas.width / element.offsetWidth;
  const pageHeightPx = Math.floor((canvas.width * pageHeight) / pageWidth);
  const marginPx = Math.round(PAGE_MARGIN_CSS_PX * scale);
  const origin = element.getBoundingClientRect().top;
  const blocks = [...element.querySelectorAll<HTMLElement>(`[${PDF_BLOCK_ATTR}]`)].map((b) => {
    const rect = b.getBoundingClientRect();
    return { top: (rect.top - origin) * scale, bottom: (rect.bottom - origin) * scale };
  });

  const page = document.createElement('canvas');
  page.width = canvas.width;
  page.height = pageHeightPx;
  const ctx = page.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available.');

  for (let y = 0, index = 0; y < canvas.height; index++) {
    // The report has its own top padding; later pages get the same margin
    const offset = index === 0 ? 0 : marginPx;
    const available = pageHeightPx - offset - marginPx;
    let end = Math.min(y + available, canvas.height);
    if (end < canvas.height) {
      // Break before the outermost block that would be cut, if that block fits on a page
      const cut = blocks.filter((b) => b.top > y && b.top < end && b.bottom > end && b.bottom - b.top <= available);
      if (cut.length > 0) end = Math.min(...cut.map((b) => b.top));
    }
    end = Math.floor(end);
    const sliceHeight = end - y;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, page.width, page.height);
    ctx.drawImage(canvas, 0, y, canvas.width, sliceHeight, 0, offset, canvas.width, sliceHeight);

    if (index > 0) pdf.addPage();
    // JPEG keeps a page around a few hundred KB; PNG at this scale is several MB.
    pdf.addImage(page.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pageWidth, pageHeight);
    y = end;
  }

  pdf.save(fileName);
}
