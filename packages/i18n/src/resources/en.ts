/**
 * English translations: the reference resource. Its shape types every key, so
 * `es` must have exactly the same keys.
 *
 * @module
 */

export const en = {
	metadata: {
		description: 'Talk with your documents, with memory.',
	},
	legal: {
		privacy: 'Privacy policy',
		terms: 'Terms and conditions',
	},
	auth: {
		backToSignIn: 'Back to sign in',
		or: 'or',
		continueWithGoogle: 'Continue with Google',
		fields: {
			confirmPassword: 'Confirm password',
			email: 'Email',
			emailPlaceholder: 'you@email.com',
			name: 'Name',
			newPassword: 'New password',
			password: 'Password',
		},
		validation: {
			email: 'Enter a valid email.',
			maxLength_one: 'Use at most {{count}} character.',
			maxLength_other: 'Use at most {{count}} characters.',
			minLength_one: 'Use at least {{count}} character.',
			minLength_other: 'Use at least {{count}} characters.',
			name: 'Enter your name.',
			otp: 'Enter the {{count}} digits of the code.',
			password: 'Enter your password.',
			passwordsMismatch: 'The passwords do not match.',
		},
		/** Keyed by the Better Auth client error codes. */
		errors: {
			ACCOUNT_TEMPORARILY_LOCKED: 'Too many failed attempts. Try again later.',
			EMAIL_NOT_VERIFIED: 'Your email is not verified yet.',
			INVALID_CODE: 'The code is not valid.',
			INVALID_EMAIL: 'Enter a valid email.',
			INVALID_EMAIL_OR_PASSWORD: 'Incorrect email or password.',
			INVALID_OTP: 'The code is not valid.',
			INVALID_TWO_FACTOR_COOKIE: 'Your verification expired. Sign in again.',
			OTP_EXPIRED: 'The code expired. Request a new one.',
			OTP_HAS_EXPIRED: 'The code expired. Request a new one.',
			PASSWORD_TOO_LONG: 'The password is too long.',
			PASSWORD_TOO_SHORT: 'The password is too short.',
			TOO_MANY_ATTEMPTS: 'Too many attempts. Request a new code.',
			TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: 'Too many attempts. Request a new code.',
			USER_ALREADY_EXISTS: 'An account with this email already exists.',
			USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'An account with this email already exists.',
		},
		tooManyRequests: 'Too many requests. Wait a moment and try again.',
		unexpectedError: 'Something went wrong. Try again.',
		signIn: {
			description: 'Back to your research space. Every answer, with its source.',
			forgotPassword: 'Forgot your password?',
			noAccount: 'Don’t have an account?',
			submit: 'Sign in',
			title: 'Sign in',
		},
		signUp: {
			description: 'A research space that grows with your documents and backs every answer.',
			hasAccount: 'Already have an account?',
			submit: 'Create account',
			title: 'Create account',
		},
		forgotPassword: {
			description: 'We’ll send you a code to create a new password.',
			submit: 'Send code',
			title: 'Recover password',
		},
		resetPassword: {
			submit: 'Change password',
			success: 'Your password was updated. Sign in with the new one.',
			title: 'Change password',
		},
		verifyEmail: {
			title: 'Verify your email',
		},
		signInVerify: {
			metaTitle: 'Verify sign-in',
			title: 'Verify your sign-in',
		},
		emailStep: {
			expires_one: 'It expires in {{count}} minute.',
			expires_other: 'It expires in {{count}} minutes.',
			missingDescription: 'We couldn’t find the email for this step.',
			missingTitle: 'Incomplete link',
			restart: 'Start over',
			sent: 'We sent a code to <email>{{email}}</email>.',
			sentIfAccountExists: 'If <email>{{email}}</email> has an account, we sent it a code.',
		},
		otp: {
			label: 'Verification code',
			resend: 'Resend code',
			resendIn: 'Resend code in {{seconds}} s',
			resent: 'We sent you a new code.',
			submit: 'Verify',
		},
	},
	app: {
		languages: {
			en: 'English',
			es: 'Español',
		},
		workspaces: {
			create: 'Create workspace',
			createFailed: 'We couldn’t create the workspace. Try again.',
			label: 'Workspaces',
			limitReached_one: 'Your plan allows {{count}} workspace.',
			limitReached_other: 'Your plan allows {{count}} workspaces.',
			settings: 'Workspace settings',
			createDialog: {
				cancel: 'Cancel',
				description: 'Each workspace keeps its own documents, chats and reports.',
				name: 'Name',
				namePlaceholder: 'My research',
				nameRequired: 'Enter a name.',
				nameTooLong: 'Use at most {{count}} characters.',
				submit: 'Create',
				title: 'Create workspace',
			},
		},
		sidebar: {
			chats: 'Chats',
			documents: 'Documents',
			reports: 'Reports',
		},
		documents: {
			add: 'Add documents',
			count: '{{count}}/{{max}}',
			countLabel: '{{count}} of {{max}} documents of your plan',
			delete: 'Delete',
			deleteFailed: 'We couldn’t delete the document. Try again.',
			dropHere: 'Drop your PDFs to upload them',
			limits: 'PDF up to {{size}} and {{pages}} pages. Your plan allows {{max}} documents per workspace.',
			loadFailed: 'We couldn’t load the documents.',
			menu: 'Document actions',
			open: 'Open',
			deleteDialog: {
				cancel: 'Cancel',
				confirm: 'Delete',
				description: '“{{name}}” and everything extracted from it will be removed from this workspace. This can’t be undone.',
				title: 'Delete this document?',
			},
			empty: {
				action: 'Upload PDFs',
				description: 'Drop PDFs here or pick them to start asking questions about them.',
				title: 'No documents yet',
			},
			rejected: {
				dismiss: 'Dismiss',
				document_limit: '{{name}}: your plan allows {{max}} documents per workspace.',
				title_one: '{{count}} file wasn’t uploaded',
				title_other: '{{count}} files weren’t uploaded',
				too_large: '{{name}}: larger than {{size}}, your plan’s limit per file.',
				unsupported_type: '{{name}}: only PDF files can be uploaded.',
			},
			status: {
				failed: 'Failed',
				processing: 'Processing',
				ready: 'Ready',
				uploading: 'Uploading',
			},
			upload: {
				done: 'Ready',
				progress: 'Upload progress',
				remove: 'Remove',
				uploading: 'Uploading · {{percent}}%',
				failure: {
					processing_failed: 'We couldn’t process this file.',
					quota_exceeded: 'Your plan doesn’t allow this file.',
					upload_failed: 'The upload failed.',
				},
				stage: {
					extracting: 'Reading the pages…',
					indexing: 'Indexing…',
					pages: 'Reading the scanned pages…',
					queued: 'Waiting to be processed…',
					ready: 'Ready',
				},
			},
		},
		viewer: {
			citedText: 'Cited text (scanned page)',
			close: 'Close {{name}}',
			loading: 'Opening the document…',
			more: 'More documents',
			next: 'Next page',
			noResults: 'No documents found.',
			openFailed: 'We couldn’t open this document.',
			page: 'Page {{page}} of {{count}}',
			previous: 'Previous page',
			search: 'Search documents',
			untitled: 'Document',
			failed: {
				description: 'Delete it and upload it again.',
				title: 'We couldn’t process this document',
			},
			processing: {
				description: 'It will open here once its pages are read.',
				title: 'Processing the document',
			},
		},
		credits: {
			label: 'Credits',
			value: '{{used}} / {{granted}}',
		},
		userMenu: {
			language: 'Language',
			settings: 'Settings',
			signOut: 'Sign out',
			signOutFailed: 'We couldn’t sign you out. Try again.',
			theme: 'Theme',
			themeDark: 'Dark',
			themeLight: 'Light',
			themeSystem: 'System',
		},
		home: {
			emptyDescription: 'Create a workspace to start adding your documents.',
			emptyTitle: 'You have no workspaces yet',
		},
	},
	onboarding: {
		metaTitle: 'Welcome',
		title: 'Welcome',
		description: 'A few quick questions to tailor Paperly to the way you research.',
		progress: 'Question {{current}} of {{total}}',
		previous: 'Previous',
		skip: 'Skip',
		next: 'Next',
		submit: 'Finish',
		invalidAnswers: 'Check your answers and try again.',
		saveFailed: 'We couldn’t save your answers. Try again.',
		questions: {
			answerLanguage: {
				description: 'You can change it later.',
				title: 'Which language do you prefer for the answers?',
			},
			country: {
				placeholder: 'Select your country',
				title: 'Which country do you use Paperly from?',
			},
			documentTypes: {
				description: 'Choose all that apply.',
				title: 'Which documents will you upload the most?',
			},
			field: {
				title: 'What field do you work or study in?',
			},
			referralSource: {
				title: 'How did you hear about Paperly?',
			},
			useCase: {
				title: 'What will you use Paperly for?',
			},
		},
		/** Keyed by the option values of `@paperly/profiles/onboarding`. */
		options: {
			answerLanguage: {
				document: 'The same language as the document',
				en: 'English',
				es: 'Spanish',
			},
			documentTypes: {
				books: 'Books',
				legal: 'Contracts and legal documents',
				notes: 'Notes',
				papers: 'Papers',
				reports: 'Reports',
			},
			field: {
				business: 'Business and finance',
				engineering: 'Engineering and technology',
				health: 'Medicine and health',
				humanities: 'Humanities',
				law: 'Law',
				other: 'Other',
				social_sciences: 'Social sciences',
			},
			referralSource: {
				friend_or_colleague: 'A friend or colleague',
				other: 'Other',
				search_engine: 'Search engine (Google, Bing…)',
				social_media: 'Social media',
				university_or_work: 'My university or job',
			},
			useCase: {
				academic_research: 'Academic research',
				personal: 'Personal use',
				professional: 'Professional work',
				study: 'Studies',
			},
		},
	},
};

/** The shape every locale's translations must have. */
export type Translation = typeof en;
