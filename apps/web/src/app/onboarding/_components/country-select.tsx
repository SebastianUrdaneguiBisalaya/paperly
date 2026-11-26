'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@paperly/ui/components/select';
import * as Flags from 'country-flag-icons/react/3x2';
import { COUNTRIES } from '../_lib/countries';

type FlagComponent = (typeof Flags)['PE'];

/** Every flag by country code. */
const FLAGS: Readonly<Record<string, FlagComponent>> = Flags;

const NAMES: ReadonlyMap<string, string> = new Map(COUNTRIES.map(country => [country.code, country.name]));

interface CountrySelectProps {
	readonly id?: string;
	readonly onValueChange: (code: string | null) => void;
	readonly value: string | null;
}

/** Country picker: each option shows the country's flag and Spanish name. */
export function CountrySelect({ id, onValueChange, value }: CountrySelectProps) {
	return (
		<Select onValueChange={onValueChange} value={value}>
			<SelectTrigger className='h-11 w-full' id={id}>
				<SelectValue placeholder='Selecciona tu país'>{(code: string | null) => (code ? <CountryLabel code={code} /> : 'Selecciona tu país')}</SelectValue>
			</SelectTrigger>
			<SelectContent alignItemWithTrigger={false} className='max-h-72'>
				{COUNTRIES.map(country => (
					<SelectItem key={country.code} value={country.code}>
						<CountryLabel code={country.code} />
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

function CountryLabel({ code }: { readonly code: string }) {
	const Flag = FLAGS[code];
	return (
		<span className='flex items-center gap-2'>
			{Flag ? <Flag aria-hidden='true' className='h-3.5 w-auto shrink-0 rounded-[2px]' /> : null}
			{NAMES.get(code) ?? code}
		</span>
	);
}
