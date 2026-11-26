const MEGABYTE = 1024 * 1024;

/** A file size in megabytes for the UI, e.g. `25 MB`. */
export function formatMegabytes(bytes: number, locale: string): string {
	return new Intl.NumberFormat(locale, { maximumFractionDigits: 1, style: 'unit', unit: 'megabyte' }).format(bytes / MEGABYTE);
}
