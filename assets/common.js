// Các hàm dùng chung cho trang dòng thời gian và trang tải lên.
(function () {
  const MONTHS = ['tháng 1', 'tháng 2', 'tháng 3', 'tháng 4', 'tháng 5', 'tháng 6',
    'tháng 7', 'tháng 8', 'tháng 9', 'tháng 10', 'tháng 11', 'tháng 12'];
  const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

  function parseDate(iso) {
    const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
    return new Date(y || 1970, (m || 1) - 1, d || 1);
  }

  const Family = {
    MONTHS,
    parseDate,
    formatDate(iso, withWeekday) {
      const d = parseDate(iso);
      const s = `${d.getDate()} ${MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
      return withWeekday ? `${WEEKDAYS[d.getDay()]}, ${s}` : s;
    },
    monthLabel(iso) {
      const d = parseDate(iso);
      return MONTHS[d.getMonth()].replace(/^t/, 'T');
    },
    todayISO() {
      const d = new Date();
      return toISO(d);
    },
    toISO,
    escapeHTML(s) {
      return String(s ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      }[c]));
    },
    // Sắp xếp: mới nhất lên đầu
    sortEvents(events) {
      return [...events].sort((a, b) =>
        (b.date || '').localeCompare(a.date || '') ||
        (b.createdAt || '').localeCompare(a.createdAt || ''));
    },
    formatBytes(n) {
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
      return (n / 1024 / 1024).toFixed(1) + ' MB';
    },
  };

  function toISO(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  window.Family = Family;
})();
