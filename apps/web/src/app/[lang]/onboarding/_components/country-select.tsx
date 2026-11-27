'use client';

import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@paperly/ui/components/combobox';
import { InputGroupAddon } from '@paperly/ui/components/input-group';
import * as Flags from 'country-flag-icons/react/3x2';
import { type Country, getCountries } from '../_lib/countries';

type FlagComponent = (typeof Flags)['PE'];

/** Every flag by country code. */
const FLAGS: Readonly<Record<string, FlagComponent>> = Flags;

interface CountrySelectProps {
	readonly id?: string;
	readonly onValueChange: (code: string | null) => void;
	readonly value: string | null;
}

/** Searchable country picker: typing filters by name; each option shows the country's flag and its name in the interface language. */
export function CountrySelect({ id, onValueChange, value }: CountrySelectProps) {
	const { t } = useTranslation();
	const countries = getCountries(useLocale());
	const selected = countries.find(country => country.code === value) ?? null;

	return (
		<Combobox
			isItemEqualToValue={(item: Country, current: Country) => item.code === current.code}
			itemToStringLabel={(country: Country) => country.name}
			items={countries}
			onValueChange={country => onValueChange(country?.code ?? null)}
			value={selected}
		>
			<ComboboxInput className='h-11 w-full' id={id} placeholder={t('onboarding.questions.country.placeholder')}>
				{selected ? (
					<InputGroupAddon align='inline-start'>
						<CountryFlag code={selected.code} />
					</InputGroupAddon>
				) : null}
			</ComboboxInput>
			{/* The popup is portaled outside the onboarding's dark container, so it opts into the dark theme itself. */}
			<ComboboxContent className='dark'>
				<ComboboxEmpty>{t('onboarding.questions.country.empty')}</ComboboxEmpty>
				<ComboboxList>
					{(country: Country) => (
						<ComboboxItem key={country.code} value={country}>
							<CountryFlag code={country.code} />
							{country.name}
						</ComboboxItem>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}

function CountryFlag({ code }: { readonly code: string }) {
	const Flag = FLAGS[code];
	return Flag ? <Flag aria-hidden='true' className='h-3.5 w-auto shrink-0 rounded-[2px]' /> : null;
}
