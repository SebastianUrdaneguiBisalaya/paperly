/**
 * Spanish translations. Typed as {@link Translation}, so a missing or extra
 * key fails to typecheck.
 *
 * @module
 */

import type { Translation } from './en';

export const es: Translation = {
	metadata: {
		description: 'Conversa con tus documentos, con memoria.',
	},
	legal: {
		privacy: 'Política de privacidad',
		terms: 'Términos y condiciones',
	},
	auth: {
		backToSignIn: 'Volver a iniciar sesión',
		or: 'o',
		continueWithGoogle: 'Continuar con Google',
		fields: {
			confirmPassword: 'Confirmar contraseña',
			email: 'Correo electrónico',
			emailPlaceholder: 'tu@correo.com',
			name: 'Nombre',
			newPassword: 'Nueva contraseña',
			password: 'Contraseña',
		},
		validation: {
			email: 'Ingresa un correo válido.',
			maxLength_one: 'Usa como máximo {{count}} carácter.',
			maxLength_other: 'Usa como máximo {{count}} caracteres.',
			minLength_one: 'Usa al menos {{count}} carácter.',
			minLength_other: 'Usa al menos {{count}} caracteres.',
			name: 'Ingresa tu nombre.',
			otp: 'Ingresa los {{count}} dígitos del código.',
			password: 'Ingresa tu contraseña.',
			passwordsMismatch: 'Las contraseñas no coinciden.',
		},
		errors: {
			ACCOUNT_TEMPORARILY_LOCKED: 'Demasiados intentos fallidos. Inténtalo de nuevo más tarde.',
			EMAIL_NOT_VERIFIED: 'Tu correo aún no está verificado.',
			INVALID_CODE: 'El código no es válido.',
			INVALID_EMAIL: 'Ingresa un correo válido.',
			INVALID_EMAIL_OR_PASSWORD: 'Correo o contraseña incorrectos.',
			INVALID_OTP: 'El código no es válido.',
			INVALID_TWO_FACTOR_COOKIE: 'Tu verificación expiró. Vuelve a iniciar sesión.',
			OTP_EXPIRED: 'El código expiró. Solicita uno nuevo.',
			OTP_HAS_EXPIRED: 'El código expiró. Solicita uno nuevo.',
			PASSWORD_TOO_LONG: 'La contraseña es demasiado larga.',
			PASSWORD_TOO_SHORT: 'La contraseña es demasiado corta.',
			TOO_MANY_ATTEMPTS: 'Demasiados intentos. Solicita un código nuevo.',
			TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: 'Demasiados intentos. Solicita un código nuevo.',
			USER_ALREADY_EXISTS: 'Ya existe una cuenta con este correo.',
			USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Ya existe una cuenta con este correo.',
		},
		tooManyRequests: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
		unexpectedError: 'Algo salió mal. Inténtalo de nuevo.',
		signIn: {
			description: 'Vuelve a tu espacio de investigación. Cada respuesta, con su fuente.',
			forgotPassword: '¿Olvidaste tu contraseña?',
			noAccount: '¿No tienes una cuenta?',
			submit: 'Iniciar sesión',
			title: 'Iniciar sesión',
		},
		signUp: {
			description: 'Un espacio de investigación que crece con tus documentos y respalda cada respuesta.',
			hasAccount: '¿Ya tienes una cuenta?',
			submit: 'Crear cuenta',
			title: 'Crear cuenta',
		},
		forgotPassword: {
			description: 'Te enviaremos un código para crear una contraseña nueva.',
			submit: 'Enviar código',
			title: 'Recuperar contraseña',
		},
		resetPassword: {
			submit: 'Cambiar contraseña',
			success: 'Tu contraseña se actualizó. Inicia sesión con la nueva.',
			title: 'Cambiar contraseña',
		},
		verifyEmail: {
			title: 'Verifica tu correo',
		},
		signInVerify: {
			metaTitle: 'Verificar inicio de sesión',
			title: 'Verifica tu inicio de sesión',
		},
		emailStep: {
			expires_one: 'Vence en {{count}} minuto.',
			expires_other: 'Vence en {{count}} minutos.',
			missingDescription: 'No encontramos el correo de este paso.',
			missingTitle: 'Enlace incompleto',
			restart: 'Volver a empezar',
			sent: 'Enviamos un código a <email>{{email}}</email>.',
			sentIfAccountExists: 'Si <email>{{email}}</email> tiene una cuenta, le enviamos un código.',
		},
		otp: {
			label: 'Código de verificación',
			resend: 'Reenviar código',
			resendIn: 'Reenviar código en {{seconds}} s',
			resent: 'Te enviamos un código nuevo.',
			submit: 'Verificar',
		},
	},
	app: {
		languages: {
			en: 'English',
			es: 'Español',
		},
		workspaces: {
			create: 'Crear workspace',
			createFailed: 'No pudimos crear el workspace. Inténtalo de nuevo.',
			label: 'Workspaces',
			limitReached_one: 'Tu plan permite {{count}} workspace.',
			limitReached_other: 'Tu plan permite {{count}} workspaces.',
			settings: 'Configuración del workspace',
			createDialog: {
				cancel: 'Cancelar',
				description: 'Cada workspace guarda sus propios documentos, chats y reportes.',
				name: 'Nombre',
				namePlaceholder: 'Mi investigación',
				nameRequired: 'Ingresa un nombre.',
				nameTooLong: 'Usa como máximo {{count}} caracteres.',
				submit: 'Crear',
				title: 'Crear workspace',
			},
		},
		sidebar: {
			chats: 'Chats',
			documents: 'Documentos',
			reports: 'Reportes',
		},
		credits: {
			label: 'Créditos',
			value: '{{used}} / {{granted}}',
		},
		userMenu: {
			language: 'Idioma',
			settings: 'Configuración',
			signOut: 'Cerrar sesión',
			signOutFailed: 'No pudimos cerrar tu sesión. Inténtalo de nuevo.',
			theme: 'Tema',
			themeDark: 'Oscuro',
			themeLight: 'Claro',
			themeSystem: 'Sistema',
		},
		home: {
			emptyDescription: 'Crea un workspace para empezar a agregar tus documentos.',
			emptyTitle: 'Aún no tienes workspaces',
		},
	},
	onboarding: {
		metaTitle: 'Bienvenido',
		title: 'Te damos la bienvenida',
		description: 'Unas preguntas rápidas para adaptar Paperly a tu forma de investigar.',
		progress: 'Pregunta {{current}} de {{total}}',
		previous: 'Anterior',
		skip: 'Omitir',
		next: 'Siguiente',
		submit: 'Finalizar',
		invalidAnswers: 'Revisa tus respuestas e inténtalo de nuevo.',
		saveFailed: 'No pudimos guardar tus respuestas. Inténtalo de nuevo.',
		questions: {
			answerLanguage: {
				description: 'Podrás cambiarlo más adelante.',
				title: '¿En qué idioma prefieres las respuestas?',
			},
			country: {
				placeholder: 'Selecciona tu país',
				title: '¿Desde qué país usas Paperly?',
			},
			documentTypes: {
				description: 'Elige todas las que apliquen.',
				title: '¿Qué documentos subirás más?',
			},
			field: {
				title: '¿En qué área trabajas o estudias?',
			},
			referralSource: {
				title: '¿Cómo conociste Paperly?',
			},
			useCase: {
				title: '¿Para qué usarás Paperly?',
			},
		},
		options: {
			answerLanguage: {
				document: 'El mismo idioma del documento',
				en: 'Inglés',
				es: 'Español',
			},
			documentTypes: {
				books: 'Libros',
				legal: 'Contratos y documentos legales',
				notes: 'Apuntes',
				papers: 'Papers',
				reports: 'Informes',
			},
			field: {
				business: 'Negocios y finanzas',
				engineering: 'Ingeniería y tecnología',
				health: 'Medicina y salud',
				humanities: 'Humanidades',
				law: 'Derecho',
				other: 'Otra',
				social_sciences: 'Ciencias sociales',
			},
			referralSource: {
				friend_or_colleague: 'Un amigo o colega',
				other: 'Otro',
				search_engine: 'Buscador (Google, Bing…)',
				social_media: 'Redes sociales',
				university_or_work: 'Mi universidad o trabajo',
			},
			useCase: {
				academic_research: 'Investigación académica',
				personal: 'Uso personal',
				professional: 'Trabajo profesional',
				study: 'Estudios',
			},
		},
	},
};
