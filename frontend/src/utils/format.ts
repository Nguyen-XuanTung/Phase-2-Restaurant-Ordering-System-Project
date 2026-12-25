const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

const vnDateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function formatVnd(amount: number): string {
  return vndFormatter.format(amount);
}

/**
 * Backend trả timestamp UTC; chuyển sang múi giờ Việt Nam (Asia/Ho_Chi_Minh).
 */
export function formatDateTimeVN(isoUtc: string | null | undefined): string {
  if (!isoUtc) return '—';
  let normalized = isoUtc.trim();
  if (!normalized) return '—';

  // Nếu chuỗi ISO chưa có thông tin múi giờ (Z hoặc +hh:mm / -hh:mm), xem như UTC.
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
  if (!hasTimezone) {
    normalized = normalized.replace(' ', 'T') + 'Z';
  }

  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return isoUtc;
  }

  return vnDateTimeFormatter.format(date);
}
