import { getT } from '@/lib/i18n';
import { REPOSITORY_URL } from '@/lib/repository';
import { AsciiLogo } from './ascii-logo';
import { WaitlistForm } from './waitlist-form';

/** The anchor the header button scrolls to. */
export const WAITLIST_ID = 'waitlist';

/**
 * The waitlist of the hosted version, under the hero: on wide screens the Paperly mark drawn in ASCII, slowly zooming
 * in and out, with a tagline on the left and the form on the right; on narrow ones only the form.
 */
export async function WaitlistSection() {
	const t = await getT();
	return (
		<section aria-labelledby='waitlist-title' className='scroll-mt-16' id={WAITLIST_ID}>
			<div className='mx-auto grid w-full max-w-[75rem] items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2 lg:gap-16'>
				<div className='hidden flex-col items-center gap-6 lg:flex'>
					<div className='relative aspect-square w-full max-w-md overflow-hidden'>
						<AsciiLogo className='landing-breathe absolute inset-0' />
					</div>
					<p className='max-w-sm text-center text-sm text-white/60 leading-relaxed'>{t('landing.waitlist.tagline')}</p>
				</div>
				<div className='mx-auto flex w-full max-w-md flex-col gap-8'>
					<div className='flex flex-col gap-3 text-center lg:text-left'>
						<h2 className='font-heading font-semibold text-[clamp(1.6rem,3vw,2.2rem)] leading-tight tracking-[-0.03em]' id='waitlist-title'>
							{t('landing.waitlist.title')}
						</h2>
						<p className='text-sm text-white/70 leading-relaxed'>{t('landing.waitlist.description')}</p>
						<a className='text-sm text-white underline-offset-4 hover:underline' href={REPOSITORY_URL} rel='noopener' target='_blank'>
							{t('landing.waitlist.code')}
						</a>
					</div>
					<WaitlistForm />
				</div>
			</div>
		</section>
	);
}
