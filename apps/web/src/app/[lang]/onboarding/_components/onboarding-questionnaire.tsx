'use client';

import type { ApiResponse } from '@paperly/api';
import type { Translator } from '@paperly/i18n';
import { useLocale, useTranslation } from '@paperly/i18n/react';
import { ANSWER_LANGUAGES, DOCUMENT_TYPES, FIELDS, type OnboardingAnswers, onboardingAnswersSchema, REFERRAL_SOURCES, USE_CASES } from '@paperly/profiles/onboarding';
import {
	Questionnaire,
	QuestionnaireActions,
	QuestionnaireChoice,
	QuestionnaireChoices,
	QuestionnaireDescription,
	QuestionnaireInput,
	QuestionnaireItem,
	QuestionnaireNext,
	QuestionnairePrevious,
	QuestionnaireProgress,
	QuestionnaireSkip,
	QuestionnaireSubmit,
	QuestionnaireTitle,
} from '@paperly/ui/components/questionnaire';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { CountrySelect } from './country-select';

/** The questions answered with choices: their values and whether they can be skipped. */
const CHOICES = {
	answerLanguage: { required: true, values: ANSWER_LANGUAGES },
	documentTypes: { multiple: true, required: false, values: DOCUMENT_TYPES },
	field: { required: true, values: FIELDS },
	referralSource: { required: false, values: REFERRAL_SOURCES },
	useCase: { required: true, values: USE_CASES },
} as const;

type ChoiceName = keyof typeof CHOICES;

/** The translated texts of a choice question. */
interface ChoiceTexts {
	readonly description?: string;
	readonly labels: Readonly<Record<string, string>>;
	readonly title: string;
}

/** The country step, answered with a select instead of choices. */
const COUNTRY_ITEM = 'country';

/** Question order; the country goes after the documents. */
const BEFORE_COUNTRY: readonly ChoiceName[] = ['useCase', 'field', 'answerLanguage', 'documentTypes'];
const AFTER_COUNTRY: readonly ChoiceName[] = ['referralSource'];

const ITEMS = [...BEFORE_COUNTRY.map(toItemDefinition), { name: COUNTRY_ITEM, required: true }, ...AFTER_COUNTRY.map(toItemDefinition)];

function toItemDefinition(name: ChoiceName) {
	const { required, values } = CHOICES[name];
	return { choices: values.map(value => ({ value })), name, required };
}

/** Labels keyed by option value. */
function labelsOf<T extends string>(values: readonly T[], label: (value: T) => string): Readonly<Record<string, string>> {
	return Object.fromEntries(values.map(value => [value, label(value)]));
}

/** Every choice question's texts in the current locale. Keys are typed, so a missing option label fails to typecheck. */
function choiceTexts(t: Translator): Readonly<Record<ChoiceName, ChoiceTexts>> {
	return {
		answerLanguage: {
			description: t('onboarding.questions.answerLanguage.description'),
			labels: labelsOf(ANSWER_LANGUAGES, value => t(`onboarding.options.answerLanguage.${value}`)),
			title: t('onboarding.questions.answerLanguage.title'),
		},
		documentTypes: {
			description: t('onboarding.questions.documentTypes.description'),
			labels: labelsOf(DOCUMENT_TYPES, value => t(`onboarding.options.documentTypes.${value}`)),
			title: t('onboarding.questions.documentTypes.title'),
		},
		field: {
			labels: labelsOf(FIELDS, value => t(`onboarding.options.field.${value}`)),
			title: t('onboarding.questions.field.title'),
		},
		referralSource: {
			labels: labelsOf(REFERRAL_SOURCES, value => t(`onboarding.options.referralSource.${value}`)),
			title: t('onboarding.questions.referralSource.title'),
		},
		useCase: {
			labels: labelsOf(USE_CASES, value => t(`onboarding.options.useCase.${value}`)),
			title: t('onboarding.questions.useCase.title'),
		},
	};
}

/** Reads the answers from the questionnaire form; Zod validates them. */
function readAnswers(form: HTMLFormElement) {
	const data = new FormData(form);
	return onboardingAnswersSchema.safeParse({
		answerLanguage: data.get('answerLanguage'),
		country: data.get(COUNTRY_ITEM),
		documentTypes: data.getAll('documentTypes'),
		field: data.get('field'),
		referralSource: data.get('referralSource') || null,
		useCase: data.get('useCase'),
	});
}

/** The onboarding: one question per step, saved with `POST /api/onboarding` at the end. */
export function OnboardingQuestionnaire() {
	const router = useRouter();
	const { t } = useTranslation();
	const locale = useLocale();
	const texts = choiceTexts(t);
	const [country, setCountry] = useState<string | null>(null);
	const [pending, setPending] = useState(false);

	const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const answers = readAnswers(event.currentTarget);
		if (!answers.success) {
			toast.add({ title: t('onboarding.invalidAnswers'), type: 'error' });
			return;
		}

		setPending(true);
		const saved = await save(answers.data);
		if (saved) {
			router.replace('/home');
			return;
		}
		setPending(false);
		toast.add({ title: t('onboarding.saveFailed'), type: 'error' });
	};

	/** The answers language starts on the interface language. */
	const choiceItem = (name: ChoiceName) => <ChoiceItem defaultValue={name === 'answerLanguage' ? locale : undefined} key={name} name={name} texts={texts[name]} />;

	return (
		<Questionnaire items={ITEMS} onSubmit={onSubmit}>
			<QuestionnaireProgress render={(props, state) => <div {...props}>{t('onboarding.progress', { current: state.current, total: state.total })}</div>} />

			{BEFORE_COUNTRY.map(choiceItem)}

			<QuestionnaireItem name={COUNTRY_ITEM} required>
				<QuestionnaireTitle>{t('onboarding.questions.country.title')}</QuestionnaireTitle>
				<CountrySelect onValueChange={setCountry} value={country} />
				{/* The questionnaire only tracks its own inputs: this hidden one carries the selected country. */}
				<QuestionnaireInput aria-hidden='true' className='sr-only' readOnly tabIndex={-1} value={country ?? ''} />
			</QuestionnaireItem>

			{AFTER_COUNTRY.map(choiceItem)}

			<QuestionnaireActions>
				<QuestionnairePrevious>{t('onboarding.previous')}</QuestionnairePrevious>
				<QuestionnaireSkip>{t('onboarding.skip')}</QuestionnaireSkip>
				<QuestionnaireNext>{t('onboarding.next')}</QuestionnaireNext>
				<QuestionnaireSubmit disabled={pending}>
					{pending ? <Spinner /> : null}
					{t('onboarding.submit')}
				</QuestionnaireSubmit>
			</QuestionnaireActions>
		</Questionnaire>
	);
}

interface ChoiceItemProps {
	/** The option checked when the question appears. */
	readonly defaultValue?: string;
	readonly name: ChoiceName;
	readonly texts: ChoiceTexts;
}

function ChoiceItem({ defaultValue, name, texts }: ChoiceItemProps) {
	const { required } = CHOICES[name];
	const multiple = 'multiple' in CHOICES[name];
	return (
		<QuestionnaireItem multiple={multiple} name={name} required={required}>
			<QuestionnaireTitle>{texts.title}</QuestionnaireTitle>
			{texts.description ? <QuestionnaireDescription>{texts.description}</QuestionnaireDescription> : null}
			<QuestionnaireChoices>
				{Object.entries(texts.labels).map(([value, label]) => (
					<QuestionnaireChoice defaultChecked={value === defaultValue} key={value} value={value}>
						{label}
					</QuestionnaireChoice>
				))}
			</QuestionnaireChoices>
		</QuestionnaireItem>
	);
}

/** Sends the answers; an already completed onboarding also counts as saved. */
async function save(answers: OnboardingAnswers): Promise<boolean> {
	try {
		const response = await fetch('/api/onboarding', { body: JSON.stringify(answers), headers: { 'Content-Type': 'application/json' }, method: 'POST' });
		const body: ApiResponse<{ readonly completed: boolean }> = await response.json();
		return body.ok || body.error.code === 'conflict';
	} catch {
		return false;
	}
}
