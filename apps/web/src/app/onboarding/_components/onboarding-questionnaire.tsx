'use client';

import type { ApiResponse } from '@paperly/api';
import { type OnboardingAnswers, onboardingAnswersSchema } from '@paperly/profiles/onboarding';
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
import { ANSWER_LANGUAGE_LABELS, DOCUMENT_TYPE_LABELS, FIELD_LABELS, REFERRAL_SOURCE_LABELS, USE_CASE_LABELS } from '../_lib/options';
import { CountrySelect } from './country-select';

interface ChoiceQuestion {
	readonly description?: string;
	readonly labels: Readonly<Record<string, string>>;
	readonly multiple?: boolean;
	readonly name: 'answerLanguage' | 'documentTypes' | 'field' | 'referralSource' | 'useCase';
	readonly required: boolean;
	readonly title: string;
}

const USE_CASE: ChoiceQuestion = { labels: USE_CASE_LABELS, name: 'useCase', required: true, title: '¿Para qué usarás Paperly?' };
const FIELD: ChoiceQuestion = { labels: FIELD_LABELS, name: 'field', required: true, title: '¿En qué área trabajas o estudias?' };
const ANSWER_LANGUAGE: ChoiceQuestion = {
	description: 'Podrás cambiarlo más adelante.',
	labels: ANSWER_LANGUAGE_LABELS,
	name: 'answerLanguage',
	required: true,
	title: '¿En qué idioma prefieres las respuestas?',
};
const DOCUMENT_TYPES: ChoiceQuestion = {
	description: 'Elige todas las que apliquen.',
	labels: DOCUMENT_TYPE_LABELS,
	multiple: true,
	name: 'documentTypes',
	required: false,
	title: '¿Qué documentos subirás más?',
};
const REFERRAL_SOURCE: ChoiceQuestion = { labels: REFERRAL_SOURCE_LABELS, name: 'referralSource', required: false, title: '¿Cómo conociste Paperly?' };

/** The country step, answered with a select instead of choices. */
const COUNTRY_ITEM = 'country';

/** Question order; the country goes after the documents. */
const BEFORE_COUNTRY = [USE_CASE, FIELD, ANSWER_LANGUAGE, DOCUMENT_TYPES] as const;
const AFTER_COUNTRY = [REFERRAL_SOURCE] as const;

const ITEMS = [...BEFORE_COUNTRY.map(toItemDefinition), { name: COUNTRY_ITEM, required: true }, ...AFTER_COUNTRY.map(toItemDefinition)];

function toItemDefinition(question: ChoiceQuestion) {
	return { choices: Object.keys(question.labels).map(value => ({ value })), name: question.name, required: question.required };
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
	const [country, setCountry] = useState<string | null>(null);
	const [pending, setPending] = useState(false);

	const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const answers = readAnswers(event.currentTarget);
		if (!answers.success) {
			toast.add({ title: 'Revisa tus respuestas e inténtalo de nuevo.', type: 'error' });
			return;
		}

		setPending(true);
		const saved = await save(answers.data);
		if (saved) {
			router.replace('/');
			return;
		}
		setPending(false);
		toast.add({ title: 'No pudimos guardar tus respuestas. Inténtalo de nuevo.', type: 'error' });
	};

	return (
		<Questionnaire items={ITEMS} onSubmit={onSubmit}>
			<QuestionnaireProgress render={(props, state) => <div {...props}>{`Pregunta ${state.current} de ${state.total}`}</div>} />

			{BEFORE_COUNTRY.map(question => (
				<ChoiceItem key={question.name} question={question} />
			))}

			<QuestionnaireItem name={COUNTRY_ITEM} required>
				<QuestionnaireTitle>¿Desde qué país usas Paperly?</QuestionnaireTitle>
				<CountrySelect onValueChange={setCountry} value={country} />
				{/* The questionnaire only tracks its own inputs: this hidden one carries the selected country. */}
				<QuestionnaireInput aria-hidden='true' className='sr-only' readOnly tabIndex={-1} value={country ?? ''} />
			</QuestionnaireItem>

			{AFTER_COUNTRY.map(question => (
				<ChoiceItem key={question.name} question={question} />
			))}

			<QuestionnaireActions>
				<QuestionnairePrevious>Anterior</QuestionnairePrevious>
				<QuestionnaireSkip>Omitir</QuestionnaireSkip>
				<QuestionnaireNext>Siguiente</QuestionnaireNext>
				<QuestionnaireSubmit disabled={pending}>
					{pending ? <Spinner /> : null}
					Finalizar
				</QuestionnaireSubmit>
			</QuestionnaireActions>
		</Questionnaire>
	);
}

function ChoiceItem({ question }: { readonly question: ChoiceQuestion }) {
	return (
		<QuestionnaireItem multiple={question.multiple} name={question.name} required={question.required}>
			<QuestionnaireTitle>{question.title}</QuestionnaireTitle>
			{question.description ? <QuestionnaireDescription>{question.description}</QuestionnaireDescription> : null}
			<QuestionnaireChoices>
				{Object.entries(question.labels).map(([value, label]) => (
					<QuestionnaireChoice key={value} value={value}>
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
