import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Términos y condiciones · Paperly' };

export default function TermsPage() {
	return (
		<main className='mx-auto w-full max-w-3xl px-6 py-12'>
			<h1 className='font-heading font-semibold text-3xl tracking-tight'>Términos y condiciones</h1>
		</main>
	);
}
