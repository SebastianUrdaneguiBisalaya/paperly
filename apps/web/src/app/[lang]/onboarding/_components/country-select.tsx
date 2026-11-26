'use client';

import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@paperly/ui/components/select';
import * as Flags from 'country-flag-icons/react/3x2';
import { getCountries } from '../_lib/countries';

type FlagComponent = (typeof Flags)['PE'];

/** Every flag by country code. */
const FLAGS: Readonly<Record<string, FlagComponent>> = Flags;

interface CountrySelectProps {
	readonly id?: string;
	readonly onValueChange: (code: string | null) => void;
	readonly value: string | null;
}

/** Country picker: each option shows the country's flag and its name in the interface language. */
export function CountrySelect({ id, onValueChange, value }: CountrySelectProps) {
	const { t } = useTranslation();
	const countries = getCountries(useLocale());
	const names: ReadonlyMap<string, string> = new Map(countries.map(country => [country.code, country.name]));
	const placeholder = t('onboarding.questions.country.placeholder');

	return (
		<Select onValueChange={onValueChange} value={value}>
			<SelectTrigger className='h-11 w-full' id={id}>
				<SelectValue placeholder={placeholder}>{(code: string | null) => (code ? <CountryLabel code={code} name={names.get(code)} /> : placeholder)}</SelectValue>
			</SelectTrigger>
			<SelectContent alignItemWithTrigger={false} className='max-h-72'>
				{countries.map(country => (
					<SelectItem key={country.code} value={country.code}>
						<CountryLabel code={country.code} name={country.name} />
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

function CountryLabel({ code, name }: { readonly code: string; readonly name: string | undefined }) {
	const Flag = FLAGS[code];
	return (
		<span className='flex items-center gap-2'>
			{Flag ? <Flag aria-hidden='true' className='h-3.5 w-auto shrink-0 rounded-[2px]' /> : null}
			{name ?? code}
		</span>
	);
}
