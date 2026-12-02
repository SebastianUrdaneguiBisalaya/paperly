/** Shared layout of the legal pages, always dark whatever the visitor's theme, like the auth and onboarding pages. */
export default function LegalLayout({ children }: LayoutProps<'/[lang]'>) {
	return <div className='dark min-h-dvh bg-background text-foreground [color-scheme:dark]'>{children}</div>;
}
