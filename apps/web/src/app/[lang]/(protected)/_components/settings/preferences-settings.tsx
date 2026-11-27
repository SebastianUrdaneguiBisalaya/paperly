'use client';

import { ANSWER_LANGUAGES, preferencesQuery, useUpdatePreferences } from '@paperly/client';
import { isLocale, LOCALES } from '@paperly/i18n';
import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@paperly/ui/components/card';
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@paperly/ui/components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@paperly/ui/components/select';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { toast } from '@paperly/ui/components/toast';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from 'next-themes';

const THEMES = ['light', 'dark', 'system'] as const;
type Theme = (typeof THEMES)[number];

function isTheme(value: string | null | undefined): value is Theme {
	return THEMES.some(theme => theme === value);
}

type AnswerLanguage = (typeof ANSWER_LANGUAGES)[number];

function isAnswerLanguage(value: string | null): value is AnswerLanguage {
	return ANSWER_LANGUAGES.some(language => language === value);
}

/**
 * The preferences section. The languages are saved with `PATCH /api/profile`;
 * a new interface language reloads the page in it. The theme is kept on this
 * device by `next-themes`.
 */
export function PreferencesSettings() {
	const { t } = useTranslation();
	const locale = useLocale();
	const preferences = useQuery(preferencesQuery());
	const update = useUpdatePreferences();
	const { setTheme, theme = 'system' } = useTheme();

	const failed = () => toast.add({ title: t('app.settings.preferences.saveFailed'), type: 'error' });

	const changeLocale = (value: string | null) => {
		if (value === null || !isLocale(value) || value === locale) return;
		// The root layout is prerendered per locale, so the page loads again in the new one.
		update.mutate({ locale: value }, { onError: failed, onSuccess: () => window.location.reload() });
	};

	const changeAnswerLanguage = (value: string | null) => {
		if (!isAnswerLanguage(value) || value === preferences.data?.answerLanguage) return;
		update.mutate({ answerLanguage: value }, { onError: failed, onSuccess: () => toast.add({ title: t('app.settings.preferences.saved'), type: 'success' }) });
	};

	const localeItems = LOCALES.map(value => ({ label: t(`app.languages.${value}`), value }));
	const answerItems = ANSWER_LANGUAGES.map(value => ({ label: t(`onboarding.options.answerLanguage.${value}`), value }));
	const themeLabels: Readonly<Record<Theme, string>> = { dark: t('app.userMenu.themeDark'), light: t('app.userMenu.themeLight'), system: t('app.userMenu.themeSystem') };
	const themeItems = THEMES.map(value => ({ label: themeLabels[value], value }));

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.preferences.title')}</CardTitle>
				<CardDescription>{t('app.settings.preferences.description')}</CardDescription>
			</CardHeader>
			<CardContent>
				{preferences.isPending ? (
					<Skeleton className='h-48 w-full' />
				) : preferences.isError ? (
					<p className='text-destructive text-sm'>{t('app.settings.preferences.loadFailed')}</p>
				) : (
					<FieldGroup>
						<Field orientation='responsive'>
							<FieldContent>
								<FieldLabel>{t('app.settings.preferences.interfaceLanguage')}</FieldLabel>
								<FieldDescription>{t('app.settings.preferences.interfaceLanguageDescription')}</FieldDescription>
							</FieldContent>
							<Select disabled={update.isPending} items={localeItems} onValueChange={changeLocale} value={locale}>
								<SelectTrigger aria-label={t('app.settings.preferences.interfaceLanguage')} className='min-w-48'>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{localeItems.map(item => (
										<SelectItem key={item.value} value={item.value}>
											{item.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</Field>
						<Field orientation='responsive'>
							<FieldContent>
								<FieldLabel>{t('app.settings.preferences.answerLanguage')}</FieldLabel>
								<FieldDescription>{t('app.settings.preferences.answerLanguageDescription')}</FieldDescription>
							</FieldContent>
							<Select disabled={update.isPending} items={answerItems} onValueChange={changeAnswerLanguage} value={preferences.data.answerLanguage}>
								<SelectTrigger aria-label={t('app.settings.preferences.answerLanguage')} className='min-w-48'>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{answerItems.map(item => (
										<SelectItem key={item.value} value={item.value}>
											{item.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</Field>
						<Field orientation='responsive'>
							<FieldContent>
								<FieldLabel>{t('app.settings.preferences.theme')}</FieldLabel>
								<FieldDescription>{t('app.settings.preferences.themeDescription')}</FieldDescription>
							</FieldContent>
							<Select items={themeItems} onValueChange={value => (isTheme(value) ? setTheme(value) : undefined)} value={isTheme(theme) ? theme : 'system'}>
								<SelectTrigger aria-label={t('app.settings.preferences.theme')} className='min-w-48'>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{themeItems.map(item => (
										<SelectItem key={item.value} value={item.value}>
											{item.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</Field>
					</FieldGroup>
				)}
			</CardContent>
		</Card>
	);
}
