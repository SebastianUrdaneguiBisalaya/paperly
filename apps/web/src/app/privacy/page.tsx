import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Política de privacidad · Paperly' };

export default function PrivacyPage() {
	return (
		<main className='mx-auto w-full max-w-3xl px-6 py-12'>
			<h1 className='font-heading font-semibold text-3xl tracking-tight'>Política de privacidad</h1>
		</main>
	);
}
