export const DEFAULT_CURRENCY = 'PHP';

const currencyFormatters = new Map<string, Intl.NumberFormat>();

function currencyFormatter(currency: string) {
  let formatter = currencyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    currencyFormatters.set(currency, formatter);
  }
  return formatter;
}

/** `$4,850.00`, or `-$85.50` / `+$650.00` when `signed`. */
export function formatMoney(value: number, currency = DEFAULT_CURRENCY, options: { signed?: boolean } = {}) {
  const formatted = currencyFormatter(currency).format(Math.abs(value));
  if (options.signed) return `${value < 0 ? '-' : '+'}${formatted}`;
  return value < 0 ? `-${formatted}` : formatted;
}

export function currencySymbol(currency = DEFAULT_CURRENCY) {
  return (
    currencyFormatter(currency)
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value ?? currency
  );
}

export function formatPercent(value: number, options: { signed?: boolean; digits?: number } = {}) {
  const digits = options.digits ?? 1;
  const rounded = Number.isFinite(value) ? value : 0;
  const text = `${Math.abs(rounded).toFixed(digits)}%`;
  if (!options.signed) return rounded < 0 ? `-${text}` : text;
  return `${rounded < 0 ? '-' : '+'}${text}`;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortDateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** `Dec 25, 2026` */
export const formatDate = (iso: string | Date) => dateFormatter.format(new Date(iso));
/** `Dec 24` */
export const formatShortDate = (iso: string | Date) => shortDateFormatter.format(new Date(iso));
/** `December 2026` */
export const formatMonth = (date: Date) => monthFormatter.format(date);
/** `Dec 24, 2026, 6:15 PM` */
export const formatDateTime = (iso: string | Date) => dateTimeFormatter.format(new Date(iso));

/** `2h ago`, `3d ago` */
export function formatRelative(iso: string, now = new Date()) {
  const diffMs = now.getTime() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.round(diffMs / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatShortDate(iso);
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || 'there';
}
