import { ThemeSwitcher } from '@/components/theme-switcher';

/** Shared layout of the authentication pages: full available height, content centered. */
export default function AuthLayout({ children }: LayoutProps<'/'>) {
	return (
		<div className='relative flex h-dvh flex-col overflow-y-auto'>
			<header className='flex justify-end p-4'>
				<ThemeSwitcher />
			</header>
			<main className='flex flex-1 items-center justify-center px-6 pb-16'>
				<div className='w-full max-w-sm'>{children}</div>
			</main>
		</div>
	);
}
