import { describe, expect, test } from 'bun:test';
import type { EmailMessage, MailingResult, SentEmail } from '@paperly/mailing';
import { success, type WaitlistResult } from '../errors';
import type { Subscriber } from '../waitlister/client';
import type { SignUpResult } from '../waitlister/schemas';
import { createJoinDependencies, joinWaitlist, renderConfirmation } from './join-waitlist';
import type { JoinWaitlistBody } from './schemas';

const BODY: JoinWaitlistBody = { email: 'ada@example.com', locale: 'en', name: 'Ada' };

function fakes(result: SignUpResult) {
	const signedUp: Subscriber[] = [];
	const sent: EmailMessage[] = [];
	return {
		dependencies: {
			send: (email: EmailMessage): Promise<MailingResult<SentEmail>> => {
				sent.push(email);
				return Promise.resolve({ data: { id: 'email-1' }, ok: true });
			},
			signUp: (subscriber: Subscriber): Promise<WaitlistResult<SignUpResult>> => {
				signedUp.push(subscriber);
				return Promise.resolve(success(result));
			},
		},
		sent,
		signedUp,
	};
}

describe('joinWaitlist', () => {
	test('a filled honeypot succeeds without signing up', async () => {
		const { dependencies, signedUp } = fakes({ is_new_sign_up: true, is_pending_confirmation: false, success: true });
		const result = await joinWaitlist({ ...BODY, website: 'https://spam.example' }, null, dependencies);
		expect(result.ok).toBe(true);
		expect(signedUp).toHaveLength(0);
	});

	test('signs up with the visitor IP', async () => {
		const { dependencies, signedUp } = fakes({ is_new_sign_up: true, is_pending_confirmation: false, success: true });
		await joinWaitlist(BODY, '203.0.113.7', dependencies);
		expect(signedUp).toEqual([{ clientIp: '203.0.113.7', email: 'ada@example.com', name: 'Ada' }]);
	});

	test('sends no email while the template is empty', async () => {
		const { dependencies, sent } = fakes({ is_new_sign_up: true, is_pending_confirmation: false, success: true });
		const result = await joinWaitlist(BODY, null, dependencies);
		expect(result.ok).toBe(true);
		expect(sent).toHaveLength(0);
	});
});

describe('renderConfirmation', () => {
	test('is null while the subject or the text is empty', () => {
		expect(renderConfirmation({ subject: '', text: 'Hi' }, 'Ada')).toBeNull();
		expect(renderConfirmation({ subject: 'Hi', text: ' ' }, 'Ada')).toBeNull();
	});

	test('fills the name, escaping it in the HTML', () => {
		expect(renderConfirmation({ html: '<p>Hi {{name}}</p>', subject: 'Welcome', text: 'Hi {{name}}' }, '<Ada>')).toEqual({
			html: '<p>Hi &lt;Ada&gt;</p>',
			subject: 'Welcome',
			text: 'Hi <Ada>',
		});
	});
});

describe('createJoinDependencies', () => {
	test('needs the Waitlister keys and the sender', () => {
		const result = createJoinDependencies({ RESEND_API_KEY: 're_test', WAITLISTER_API_KEY: 'wl_acct_test' });
		expect(result.ok).toBe(false);
		expect(result.error?.code).toBe('invalid_configuration');
	});
});
