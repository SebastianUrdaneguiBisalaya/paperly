/**
 * Spanish messages for the error codes returned by the Better Auth client.
 *
 * @module
 */

/** The part of a Better Auth client error the forms use. */
export interface AuthClientError {
	readonly code?: string;
	readonly status?: number;
}

const MESSAGES: Readonly<Record<string, string>> = {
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
};

/**
 * Returns the message to show for a failed auth request.
 *
 * @param error - The error returned by the auth client.
 */
export function authErrorMessage(error: AuthClientError): string {
	const message = error.code ? MESSAGES[error.code] : undefined;
	if (message) return message;
	if (error.status === 429) return 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.';
	return 'Algo salió mal. Inténtalo de nuevo.';
}
