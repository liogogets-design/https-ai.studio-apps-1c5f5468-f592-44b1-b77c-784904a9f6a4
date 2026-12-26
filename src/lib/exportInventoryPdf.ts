import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { EquipmentItem } from '../types.ts';

interface ExportInventoryOptions {
  items: EquipmentItem[];
  todayIso: string;
  scopeLabel?: string;
}

function resolveStockStatus(item: EquipmentItem, todayIso: string): string {
  if (item.operationalStatus === 'maintenance') {
    return 'Maintenance Hold';
  }
  if (item.operationalStatus === 'retired') {
    return 'Retired';
  }

  const checkedOut = item.activeBookings.find(
    (b) =>
      b.status === 'checked_out' ||
      (b.startDate <= todayIso && b.endDate >= todayIso)
  );
  if (checkedOut) {
    return `Checked Out (Back ${checkedOut.endDate})`;
  }

  if (item.activeBookings.length > 0) {
    return `In Stock (${item.activeBookings.length} upcoming)`;
  }

  return 'In Stock (Ready)';
}

export function exportInventoryPdf({
  items,
  todayIso,
  scopeLabel = 'Full Studio Catalog',
}: ExportInventoryOptions): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;

  let inStockCount = 0;
  let checkedOutCount = 0;
  let maintenanceCount = 0;
  let retiredCount = 0;
  let totalReplacementValue = 0;

  for (const item of items) {
    totalReplacementValue += item.replacementValue;
    if (item.operationalStatus === 'maintenance') {
      maintenanceCount += 1;
    } else if (item.operationalStatus === 'retired') {
      retiredCount += 1;
    } else {
      const outNow = item.activeBookings.some(
        (b) =>
          b.status === 'checked_out' ||
          (b.startDate <= todayIso && b.endDate >= todayIso)
      );
      if (outNow) {
        checkedOutCount += 1;
      } else {
        inStockCount += 1;
      }
    }
  }

  // Header band
  doc.setFillColor(24, 24, 27);
  doc.rect(0, 0, pageWidth, 68, 'F');

  doc.setTextColor(250, 250, 249);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('FrameLocker — Equipment Inventory Report', marginX, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(212, 212, 216);
  doc.text(
    `Generated: ${todayIso}   |   Scope: ${scopeLabel}   |   Total Cataloged Units: ${items.length}`,
    marginX,
    52
  );

  // Stock levels & total value summary table
  autoTable(doc, {
    startY: 84,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'Total Units',
        'In Stock (Ready)',
        'On Shoot / Checked Out',
        'Maintenance Hold',
        'Retired',
        'Total Replacement Value',
      ],
    ],
    body: [
      [
        String(items.length),
        String(inStockCount),
        String(checkedOutCount),
        String(maintenanceCount),
        String(retiredCount),
        `$${totalReplacementValue.toLocaleString()}`,
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [245, 245, 244],
      textColor: [63, 63, 70],
      fontSize: 8.5,
      fontStyle: 'bold',
      lineColor: [228, 228, 231],
      lineWidth: 0.75,
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
      textColor: [24, 24, 27],
      fontSize: 11,
      fontStyle: 'bold',
      lineColor: [228, 228, 231],
      lineWidth: 0.75,
      cellPadding: 8,
    },
    columnStyles: {
      5: { halign: 'right', textColor: [180, 83, 9] },
    },
  });

  const summaryFinalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;

  // Detailed inventory table
  const bodyRows = items.map((item) => [
    item.assetTag,
    item.name,
    `${item.brand} · ${item.category}`,
    resolveStockStatus(item, todayIso),
    item.conditionGrade,
    item.locationBay,
    `$${item.replacementValue.toLocaleString()}`,
  ]);

  autoTable(doc, {
    startY: summaryFinalY + 18,
    margin: { left: marginX, right: marginX, bottom: 48 },
    head: [
      [
        'Asset Tag',
        'Equipment Name',
        'Brand & Category',
        'Stock Level & Status',
        'Condition',
        'Vault Shelf',
        'Replacement Value',
      ],
    ],
    body: bodyRows,
    foot: [
      [
        '',
        `TOTAL REPLACEMENT VALUE (${items.length} units)`,
        '',
        `${inStockCount} Ready · ${checkedOutCount} Out · ${maintenanceCount} Maint.`,
        '',
        '',
        `$${totalReplacementValue.toLocaleString()}`,
      ],
    ],
    showFoot: 'lastPage',
    theme: 'striped',
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [39, 39, 42],
      lineColor: [228, 228, 231],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [24, 24, 27],
      textColor: [250, 250, 249],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    footStyles: {
      fillColor: [245, 245, 244],
      textColor: [24, 24, 27],
      fontStyle: 'bold',
      fontSize: 9,
      lineColor: [212, 212, 216],
      lineWidth: 0.75,
    },
    columnStyles: {
      0: { cellWidth: 68, fontStyle: 'bold' },
      1: { cellWidth: 165 },
      2: { cellWidth: 120 },
      3: { cellWidth: 130 },
      4: { cellWidth: 72 },
      5: { cellWidth: 92 },
      6: { cellWidth: 85, halign: 'right', fontStyle: 'bold' },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(113, 113, 122);
      doc.text(
        'FrameLocker Studio Inventory & Lending Ledger',
        marginX,
        pageHeight - 22
      );
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 22,
        { align: 'right' }
      );
    },
  });

  doc.save(`framelocker-inventory-${todayIso}.pdf`);
}
