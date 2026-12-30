import { jsPDF } from 'jspdf';
import { toPng, toJpeg } from 'html-to-image';
import { openWhatsAppChat } from './whatsappUtils';

/**
 * Render an existing DOM element (even if hidden via `hidden print:block`)
 * into a multi-page A4 PDF File with full Bengali font/layout fidelity.
 */
export async function generatePdfFromElement(
  elementId: string,
  filename: string
): Promise<File | null> {
  if (typeof window === 'undefined') return null;

  const sourceEl = document.getElementById(elementId);
  if (!sourceEl) return null;

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-99999px';
  wrapper.style.top = '0';
  wrapper.style.width = '820px';
  wrapper.style.background = '#ffffff';
  wrapper.style.color = '#000000';
  wrapper.style.padding = '12px';
  wrapper.style.zIndex = '-1';

  const clone = sourceEl.cloneNode(true) as HTMLElement;
  clone.style.display = 'block';
  clone.style.visibility = 'visible';
  clone.classList.remove('hidden');
  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  try {
    // Allow images/fonts inside the cloned node to settle
    await new Promise((r) => setTimeout(r, 150));

    const dataUrl = await toPng(clone, {
      quality: 0.98,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (err) => reject(err);
      img.src = dataUrl;
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 6;
    const usableWidth = pageWidth - margin * 2;
    const usableHeight = pageHeight - margin * 2;

    const imgHeightMm = (img.height * usableWidth) / img.width;
    let heightLeft = imgHeightMm;
    let position = margin;

    pdf.addImage(dataUrl, 'PNG', margin, position, usableWidth, imgHeightMm);
    heightLeft -= usableHeight;

    while (heightLeft > 2) {
      position = margin - (imgHeightMm - heightLeft);
      pdf.addPage();
      pdf.addImage(dataUrl, 'PNG', margin, position, usableWidth, imgHeightMm);
      heightLeft -= usableHeight;
    }

    const blob = pdf.output('blob');
    const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
    return new File([blob], safeName, { type: 'application/pdf' });
  } finally {
    document.body.removeChild(wrapper);
  }
}

export function triggerFileDownload(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Render an existing printable DOM element (like InvoiceMemo) into a lightweight, crisp
 * base64-encoded A4 PDF string (~150-300 KB) for fast email attachment delivery.
 */
export async function generatePdfBase64FromElement(
  elementId: string,
  filename: string
): Promise<{ base64: string; filename: string } | null> {
  if (typeof window === 'undefined') return null;
  const sourceEl = document.getElementById(elementId);
  if (!sourceEl) return null;

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-99999px';
  wrapper.style.top = '0';
  wrapper.style.width = '820px';
  wrapper.style.background = '#ffffff';
  wrapper.style.color = '#000000';
  wrapper.style.padding = '12px';
  wrapper.style.zIndex = '-1';

  const clone = sourceEl.cloneNode(true) as HTMLElement;
  clone.style.display = 'block';
  clone.style.visibility = 'visible';
  clone.classList.remove('hidden');
  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  try {
    await new Promise((r) => setTimeout(r, 150));
    let dataUrl: string;
    try {
      dataUrl = await toJpeg(clone, {
        quality: 0.88,
        pixelRatio: 1.5,
        backgroundColor: '#ffffff',
        cacheBust: false,
      });
    } catch {
      // Fallback if external stylesheet/font CORS blocks cssRules reading
      dataUrl = await toJpeg(clone, {
        quality: 0.88,
        pixelRatio: 1.5,
        backgroundColor: '#ffffff',
        cacheBust: false,
        skipFonts: true,
        filter: (node) => (node as HTMLElement)?.tagName !== 'LINK',
      });
    }

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (err) => reject(err);
      img.src = dataUrl;
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 6;
    const usableWidth = pageWidth - margin * 2;
    const usableHeight = pageHeight - margin * 2;
    const imgHeightMm = (img.height * usableWidth) / img.width;
    let heightLeft = imgHeightMm;
    let position = margin;

    pdf.addImage(dataUrl, 'JPEG', margin, position, usableWidth, imgHeightMm, undefined, 'FAST');
    heightLeft -= usableHeight;
    while (heightLeft > 2) {
      position = margin - (imgHeightMm - heightLeft);
      pdf.addPage();
      pdf.addImage(dataUrl, 'JPEG', margin, position, usableWidth, imgHeightMm, undefined, 'FAST');
      heightLeft -= usableHeight;
    }

    const pdfDataUri = pdf.output('datauristring');
    const rawBase64 = pdfDataUri.includes(',') ? pdfDataUri.split(',', 2)[1] : pdfDataUri;
    const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
    return { base64: rawBase64, filename: safeName };
  } catch (err) {
    console.warn('generatePdfBase64FromElement failed:', err);
    return null;
  } finally {
    document.body.removeChild(wrapper);
  }
}

/**
 * Share a generated PDF directly via native Web Share API (Mobile WhatsApp)
 * or download the PDF + open the customer's WhatsApp chat on Desktop.
 */
export async function sharePdfToWhatsApp(params: {
  elementId: string;
  filename: string;
  phone?: string | null;
  fallbackText: string;
}): Promise<'shared' | 'downloaded_and_opened' | 'error'> {
  try {
    const pdfFile = await generatePdfFromElement(params.elementId, params.filename);
    if (!pdfFile) return 'error';

    // Mobile / supported browsers: native share sheet attaches the actual .pdf file directly to WhatsApp
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [pdfFile] })
    ) {
      try {
        await navigator.share({
          files: [pdfFile],
          title: pdfFile.name,
          text: params.fallbackText,
        });
        return 'shared';
      } catch (shareErr: any) {
        // If user cancelled the share sheet, don't force download
        if (shareErr?.name === 'AbortError') {
          return 'shared';
        }
      }
    }

    // Desktop fallback: download the .pdf file AND open the customer's WhatsApp chat
    triggerFileDownload(pdfFile);
    if (params.phone) {
      openWhatsAppChat(params.phone, params.fallbackText);
    }
    return 'downloaded_and_opened';
  } catch {
    return 'error';
  }
}
