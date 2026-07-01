import * as XLSX from 'xlsx';

function money(n) { return Number(n || 0).toFixed(2); }

export function exportAllowanceExcel(records, month) {
  const rows = records.map((r, i) => ({
    '序號': i + 1,
    '義工姓名': r.profiles?.name || '',
    '服務日期': r.service_date,
    '服務內容': r.service_name,
    '服務類別': r.service_type,
    '服務地點': r.location || '',
    '開始時間': r.start_time,
    '結束時間': r.end_time,
    '服務時數': Number(r.hours || 0),
    '交通津貼': Number(r.allowance || 0),
    '狀態': r.status,
    '義工簽署': '',
    '日期': '',
    '工作員核實': ''
  }));
  const totalHours = records.reduce((sum, r) => sum + Number(r.hours || 0), 0);
  const totalAllowance = records.reduce((sum, r) => sum + Number(r.allowance || 0), 0);
  rows.push({ '序號': '', '義工姓名': '總計', '服務時數': totalHours, '交通津貼': Number(money(totalAllowance)) });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [6, 14, 14, 24, 14, 18, 10, 10, 10, 10, 10, 14, 12, 14].map(wch => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '津貼簽收表');
  XLSX.writeFile(wb, `義工服務時數津貼簽收表_${month}.xlsx`);
}
