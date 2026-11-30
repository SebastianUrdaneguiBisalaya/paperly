import { Button } from '@paperly/ui/components/button';
import Image from 'next/image';
import Link from 'next/link';
import { getLocale, getT } from '@/lib/i18n';
import { LanguageSwitch } from './language-switch';

const AUTHOR = { name: 'Sebastian Urdanegui', url: 'https://sebastianurdanegui.com' } as const;
// Read once when the module loads: a prerendered page cannot read the clock while rendering.
const YEAR = new Date().getFullYear();

/** The page header: the Paperly mark and name, and the two ways in. */
export async function SiteHeader() {
	const locale = await getLocale();
	const t = await getT();
	return (
		<header className='absolute inset-x-0 top-0 z-50'>
			<div className='mx-auto flex h-16 w-full max-w-[75rem] items-center justify-between gap-4 px-5 sm:px-8'>
				<Link aria-label={t('landing.header.home')} className='flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/60' href={`/${locale}`}>
					<Image alt='' className='invert' height={24} priority src='/paperly-logo.png' width={24} />
					<span className='font-heading font-semibold text-base tracking-tight'>Paperly</span>
				</Link>
				<div className='flex items-center gap-1.5'>
					<Button className='text-white/70 hover:bg-transparent hover:text-white' nativeButton={false} render={<Link href='/auth/sign-in' />} size='sm' variant='ghost'>
						{t('landing.header.signIn')}
					</Button>
					<Button className='rounded-lg bg-white px-3 font-medium text-black hover:bg-white/85' nativeButton={false} render={<Link href='/auth/sign-up' />} size='sm'>
						{t('landing.header.signUp')}
					</Button>
				</div>
			</div>
		</header>
	);
}

/** The footer: the year and the language, who built Paperly, and the legal pages. */
export async function SiteFooter() {
	const locale = await getLocale();
	const t = await getT();
	return (
		<footer>
			<div className='mx-auto flex max-w-[75rem] flex-col items-center gap-3 px-5 py-6 text-muted-foreground text-xs sm:grid sm:grid-cols-3 sm:px-8'>
				<div className='flex items-center gap-4 sm:justify-self-start'>
					<span>{t('landing.footer.rights', { year: YEAR })}</span>
					<LanguageSwitch />
				</div>
				<p className='sm:justify-self-center'>
					{t('landing.footer.builtBy')}{' '}
					<a className='text-foreground underline-offset-4 hover:underline' href={AUTHOR.url} rel='noopener' target='_blank'>
						{AUTHOR.name}
					</a>
				</p>
				<nav aria-label='Legal' className='flex gap-4 sm:justify-self-end'>
					<Link className='underline-offset-4 hover:text-foreground hover:underline' href={`/${locale}/terms`}>
						{t('landing.footer.terms')}
					</Link>
					<Link className='underline-offset-4 hover:text-foreground hover:underline' href={`/${locale}/privacy`}>
						{t('landing.footer.privacy')}
					</Link>
				</nav>
			</div>
		</footer>
	);
}
