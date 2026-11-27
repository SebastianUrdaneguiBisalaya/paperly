'use client';

import { parseAsStringLiteral, useQueryState } from 'nuqs';

/** The settings sections, in the order of the navigation. */
export const SETTINGS_SECTIONS = ['account', 'preferences', 'billing', 'workspaces', 'shortcuts'] as const;

/** A settings section. */
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** The settings section open in the settings dialog (`?settings=`); `null` closes the dialog. */
export function useSettingsParam() {
	return useQueryState('settings', parseAsStringLiteral(SETTINGS_SECTIONS));
}
