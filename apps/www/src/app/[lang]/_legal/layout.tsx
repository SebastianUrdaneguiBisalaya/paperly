/**
 * Shared layout of the legal pages, always dark. The pages are hidden while Paperly offers no hosted service: `_legal`
 * is a private folder, so Next.js does not route it. Rename it to `(legal)` and link it from the footer to publish them.
 */
export default function LegalLayout({ children }: LayoutProps<'/[lang]'>) {
	return <div className='dark min-h-dvh bg-background text-foreground [color-scheme:dark]'>{children}</div>;
}
