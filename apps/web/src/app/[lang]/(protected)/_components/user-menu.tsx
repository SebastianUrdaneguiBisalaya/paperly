'use client';

import { meQuery } from '@paperly/client';
import { isLocale, LOCALES, type Locale, serializeLocaleCookie } from '@paperly/i18n';
import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Avatar, AvatarFallback, AvatarImage } from '@paperly/ui/components/avatar';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from '@paperly/ui/components/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@paperly/ui/components/sidebar';
import { toast } from '@paperly/ui/components/toast';
import { useQuery } from '@tanstack/react-query';
import { ChevronsUpDownIcon, CreditCardIcon, LanguagesIcon, LogOutIcon, PaletteIcon, SlidersHorizontalIcon, UserIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { authClient } from '@/lib/auth-client';
import { useSettingsParam } from '../_lib/use-settings-param';

const THEMES = ['light', 'dark', 'system'] as const;
type Theme = (typeof THEMES)[number];

function isTheme(value: string): value is Theme {
	return THEMES.some(theme => theme === value);
}

interface UserMenuProps {
	readonly user: { readonly email: string; readonly image: string | null; readonly name: string };
}

/**
 * The user in the sidebar footer: the account, preferences and billing settings, theme, language and sign out.
 * It follows the account query, so a new avatar or name shows without reloading; `user` (the session) is shown until it loads.
 */
export function UserMenu({ user: sessionUser }: UserMenuProps) {
	const { data: me } = useQuery(meQuery());
	const user = me?.user ?? sessionUser;
	const { t } = useTranslation();
	const locale = useLocale();
	const router = useRouter();
	const [, openSettings] = useSettingsParam();
	const { isMobile } = useSidebar();
	const { setTheme, theme = 'system' } = useTheme();

	const themeLabels: Readonly<Record<Theme, string>> = { dark: t('app.userMenu.themeDark'), light: t('app.userMenu.themeLight'), system: t('app.userMenu.themeSystem') };

	const changeLocale = (value: string) => {
		if (!isLocale(value) || value === locale) return;
		saveLocale(value);
		// The root layout is prerendered per locale, so the page loads again in the new one.
		window.location.reload();
	};

	const signOut = async () => {
		const { error } = await authClient.signOut();
		if (error) {
			toast.add({ title: t('app.userMenu.signOutFailed'), type: 'error' });
			return;
		}
		router.replace('/auth/sign-in');
		router.refresh();
	};

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<SidebarMenuButton
								className='border border-sidebar-border group-data-[collapsible=icon]:border-0 data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground'
								size='lg'
							/>
						}
					>
						<UserAvatar user={user} />
						<UserSummary user={user} />
						<ChevronsUpDownIcon className='ms-auto size-4' />
					</DropdownMenuTrigger>
					<DropdownMenuContent align='end' className='min-w-56' side={isMobile ? 'bottom' : 'right'} sideOffset={4}>
						<DropdownMenuGroup>
							<DropdownMenuLabel className='flex items-center gap-2 font-normal'>
								<UserAvatar user={user} />
								<UserSummary user={user} />
							</DropdownMenuLabel>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuItem onClick={() => void openSettings('account')}>
								<UserIcon />
								{t('app.settings.nav.account')}
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => void openSettings('preferences')}>
								<SlidersHorizontalIcon />
								{t('app.settings.nav.preferences')}
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => void openSettings('billing')}>
								<CreditCardIcon />
								{t('app.settings.nav.billing')}
							</DropdownMenuItem>
							<DropdownMenuSub>
								<DropdownMenuSubTrigger>
									<PaletteIcon />
									{t('app.userMenu.theme')}
								</DropdownMenuSubTrigger>
								<DropdownMenuSubContent>
									<DropdownMenuRadioGroup onValueChange={(value: string) => isTheme(value) && setTheme(value)} value={theme}>
										{THEMES.map(option => (
											<DropdownMenuRadioItem key={option} value={option}>
												{themeLabels[option]}
											</DropdownMenuRadioItem>
										))}
									</DropdownMenuRadioGroup>
								</DropdownMenuSubContent>
							</DropdownMenuSub>
							<DropdownMenuSub>
								<DropdownMenuSubTrigger>
									<LanguagesIcon />
									{t('app.userMenu.language')}
								</DropdownMenuSubTrigger>
								<DropdownMenuSubContent>
									<DropdownMenuRadioGroup onValueChange={changeLocale} value={locale}>
										{LOCALES.map(option => (
											<DropdownMenuRadioItem key={option} value={option}>
												{t(`app.languages.${option}`)}
											</DropdownMenuRadioItem>
										))}
									</DropdownMenuRadioGroup>
								</DropdownMenuSubContent>
							</DropdownMenuSub>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={signOut}>
							<LogOutIcon />
							{t('app.userMenu.signOut')}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}

/** Saves the locale in the cookie the proxy reads. */
function saveLocale(locale: Locale) {
	document.cookie = serializeLocaleCookie(locale);
}

function UserAvatar({ user }: UserMenuProps) {
	return (
		<Avatar className='size-8'>
			{user.image ? <AvatarImage alt={user.name} src={user.image} /> : null}
			<AvatarFallback>{initials(user.name)}</AvatarFallback>
		</Avatar>
	);
}

function UserSummary({ user }: UserMenuProps) {
	return (
		<div className='grid flex-1 text-start text-sm leading-tight'>
			<span className='truncate font-medium'>{user.name}</span>
			<span className='truncate text-muted-foreground text-xs'>{user.email}</span>
		</div>
	);
}

/** Up to two initials, e.g. `Ana María` → `AM`. */
function initials(name: string): string {
	return name
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map(part => part.charAt(0).toUpperCase())
		.join('');
}
