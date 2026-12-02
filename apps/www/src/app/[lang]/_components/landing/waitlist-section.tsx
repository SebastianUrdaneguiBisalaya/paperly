import { getT } from '@/lib/i18n';
import { WaitlistForm } from './waitlist-form';

/** The anchor the header button scrolls to. */
export const WAITLIST_ID = 'waitlist';

/** The waitlist of the hosted version, under the hero, on a warm gold glow like the hero's mist. */
export async function WaitlistSection() {
	const t = await getT();
	return (
		<section aria-labelledby='waitlist-title' className='landing-waitlist relative isolate scroll-mt-16 overflow-hidden' id={WAITLIST_ID}>
			<div className='mx-auto flex w-full max-w-md flex-col gap-8 px-5 py-20 sm:px-8 sm:py-28'>
				<div className='flex flex-col gap-3 text-center'>
					<h2 className='font-heading font-semibold text-[clamp(1.6rem,3vw,2.2rem)] leading-tight tracking-[-0.03em]' id='waitlist-title'>
						{t('landing.waitlist.title')}
					</h2>
					<p className='text-sm text-white/70 leading-relaxed'>{t('landing.waitlist.description')}</p>
				</div>
				<WaitlistForm />
			</div>
		</section>
	);
}
