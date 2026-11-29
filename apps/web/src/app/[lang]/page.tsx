import { Button } from '@paperly/ui/components/button';
import Link from 'next/link';
import { getT } from '@/lib/i18n';

/**
 * The public root, a placeholder until the landing page. It never redirects:
 * "Open Paperly" goes to `/home`, which opens the last workspace, or sign-in
 * without a session.
 */
export default async function LandingPage() {
	const t = await getT();
	return (
		<main className='flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center'>
			<h1 className='font-heading font-semibold text-3xl tracking-tight'>Paperly</h1>
			<p className='text-muted-foreground'>{t('metadata.description')}</p>
			<Button nativeButton={false} render={<Link href='/home' />}>
				{t('landing.open')}
			</Button>
		</main>
	);
}
