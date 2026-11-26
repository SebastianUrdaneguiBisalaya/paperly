import type { Metadata } from 'next';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('legal.terms') };
}

export default async function TermsPage() {
	const t = await getT();
	return (
		<main className='mx-auto w-full max-w-3xl px-6 py-12'>
			<h1 className='font-heading font-semibold text-3xl tracking-tight'>{t('legal.terms')}</h1>
		</main>
	);
}
