import { getLocale, getT } from '@/lib/i18n';

/** Prefix of every line of a paragraph rendered as a list. */
const LIST_ITEM = '- ';

/**
 * One section of a legal page. Paragraphs of `body` are separated by a blank line; a paragraph whose lines all start
 * with `- ` is a list.
 */
export interface LegalSection {
	readonly body: string;
	readonly title: string;
}

interface LegalDocumentProps {
	readonly sections: readonly LegalSection[];
	readonly title: string;
	/** `YYYY-MM-DD` of the latest version of the text. */
	readonly updatedAt: string;
}

/** A legal text: its title, the date of its latest version and its sections. */
export async function LegalDocument({ title, updatedAt, sections }: LegalDocumentProps) {
	const [t, locale] = await Promise.all([getT(), getLocale()]);
	const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(updatedAt));
	return (
		<main className='mx-auto w-full max-w-3xl px-6 py-16'>
			<h1 className='font-heading font-semibold text-3xl tracking-tight'>{title}</h1>
			<p className='mt-2 text-muted-foreground text-sm'>{t('legal.lastUpdated', { date })}</p>
			<div className='mt-12 flex flex-col gap-10'>
				{sections.map(section => (
					<section className='flex flex-col gap-3' key={section.title}>
						<h2 className='font-heading font-semibold text-lg tracking-tight'>{section.title}</h2>
						{section.body.split('\n\n').map(paragraph => {
							const lines = paragraph.split('\n');
							if (!lines.every(line => line.startsWith(LIST_ITEM))) {
								return (
									<p className='text-muted-foreground text-sm leading-relaxed' key={paragraph}>
										{paragraph}
									</p>
								);
							}
							return (
								<ul className='flex list-disc flex-col gap-1.5 pl-5 text-muted-foreground text-sm leading-relaxed' key={paragraph}>
									{lines.map(line => (
										<li key={line}>{line.slice(LIST_ITEM.length)}</li>
									))}
								</ul>
							);
						})}
					</section>
				))}
			</div>
		</main>
	);
}
