/** Shared layout of the authentication pages: full available height, content centered. */
export default function AuthLayout({ children }: LayoutProps<'/auth'>) {
	return (
		<main className='flex h-dvh items-center justify-center overflow-y-auto px-6 py-12'>
			<div className='w-full max-w-sm'>{children}</div>
		</main>
	);
}
