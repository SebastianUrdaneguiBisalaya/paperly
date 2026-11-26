/**
 * Spanish labels of the onboarding options. Keyed by the option values of
 * `@paperly/profiles/onboarding`, so a missing label fails to typecheck.
 *
 * @module
 */

import type { AnswerLanguage, DocumentType, Field, ReferralSource, UseCase } from '@paperly/profiles/onboarding';

export const USE_CASE_LABELS: Readonly<Record<UseCase, string>> = {
	academic_research: 'Investigación académica',
	personal: 'Uso personal',
	professional: 'Trabajo profesional',
	study: 'Estudios',
};

export const FIELD_LABELS: Readonly<Record<Field, string>> = {
	business: 'Negocios y finanzas',
	engineering: 'Ingeniería y tecnología',
	health: 'Medicina y salud',
	humanities: 'Humanidades',
	law: 'Derecho',
	other: 'Otra',
	social_sciences: 'Ciencias sociales',
};

export const ANSWER_LANGUAGE_LABELS: Readonly<Record<AnswerLanguage, string>> = {
	document: 'El mismo idioma del documento',
	en: 'Inglés',
	es: 'Español',
};

export const DOCUMENT_TYPE_LABELS: Readonly<Record<DocumentType, string>> = {
	books: 'Libros',
	legal: 'Contratos y documentos legales',
	notes: 'Apuntes',
	papers: 'Papers',
	reports: 'Informes',
};

export const REFERRAL_SOURCE_LABELS: Readonly<Record<ReferralSource, string>> = {
	friend_or_colleague: 'Un amigo o colega',
	other: 'Otro',
	search_engine: 'Buscador (Google, Bing…)',
	social_media: 'Redes sociales',
	university_or_work: 'Mi universidad o trabajo',
};
