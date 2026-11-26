/**
 * Types every `t` key from the English resource.
 *
 * @module
 */

import type { Translation } from './resources/en';

declare module 'i18next' {
	interface CustomTypeOptions {
		defaultNS: 'translation';
		resources: { translation: Translation };
	}
}
