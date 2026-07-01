import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

function money(n) { return Number(n || 0).toFixed(2); }

export function exportAllowancePDF(records, month) {
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(16);
  doc.text(`Volunteer Service Hours Allowance Form ${month}`, 14, 16);
  doc.setFontSize(10);
  doc.text('Note: For Chinese display, install a CJK font or use Excel export for official Chinese form.', 14, 24);
  const body = records.map((r, i) => [
    i + 1,
    r.profiles?.name || '',
    r.service_date,
    r.service_name,
    r.service_type,
    r.location || '',
    r.hours,
    `$${money(r.allowance)}`,
    '', '', ''
  ]);
  body.push(['', 'Total', '', '', '', '', records.reduce((s,r)=>s+Number(r.hours||0),0), `$${money(records.reduce((s,r)=>s+Number(r.allowance||0),0))}`, '', '', '']);
  autoTable(doc, {
    startY: 30,
    head: [['#', 'Volunteer', 'Date', 'Service', 'Type', 'Location', 'Hours', 'Allowance', 'Signature', 'Date', 'Staff Verify']],
    body,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [40, 40, 40] }
  });
  doc.save(`義工服務時數津貼簽收表_${month}.pdf`);
}
