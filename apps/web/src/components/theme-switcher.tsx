'use client';

import { Button } from '@paperly/ui/components/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from 'next-themes';

const THEMES = [
	{ icon: MonitorIcon, label: 'Sistema', value: 'system' },
	{ icon: SunIcon, label: 'Claro', value: 'light' },
	{ icon: MoonIcon, label: 'Oscuro', value: 'dark' },
] as const;

/** Lets the user pick the system, light or dark theme. */
export function ThemeSwitcher() {
	const { setTheme, theme } = useTheme();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button aria-label='Cambiar tema' size='icon' variant='ghost' />}>
				<SunIcon className='dark:hidden' />
				<MoonIcon className='hidden dark:block' />
			</DropdownMenuTrigger>
			<DropdownMenuContent align='end' className='w-36'>
				<DropdownMenuRadioGroup onValueChange={setTheme} value={theme ?? 'system'}>
					{THEMES.map(({ icon: Icon, label, value }) => (
						<DropdownMenuRadioItem key={value} value={value}>
							<Icon />
							{label}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
