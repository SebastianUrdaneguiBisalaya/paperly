/**
 * Zod schemas of the authentication forms. Messages are shown to the user, in Spanish.
 *
 * @module
 */

import { z } from 'zod';

/** Length of every emailed code (Better Auth default). */
export const OTP_LENGTH = 6;

const email = z.email({ error: 'Ingresa un correo válido.' });

/** Better Auth defaults: 8 to 128 characters. */
const newPassword = z.string().min(8, { error: 'Usa al menos 8 caracteres.' }).max(128, { error: 'Usa como máximo 128 caracteres.' });

const otp = z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), { error: `Ingresa los ${OTP_LENGTH} dígitos del código.` });

const passwordsMatch = { error: 'Las contraseñas no coinciden.', path: ['confirmPassword'] };

export const signInSchema = z.object({
	email,
	password: z.string().min(1, { error: 'Ingresa tu contraseña.' }),
});

export const signUpSchema = z
	.object({
		confirmPassword: z.string(),
		email,
		name: z.string().trim().min(1, { error: 'Ingresa tu nombre.' }).max(100, { error: 'Usa como máximo 100 caracteres.' }),
		password: newPassword,
	})
	.refine(values => values.password === values.confirmPassword, passwordsMatch);

export const forgotPasswordSchema = z.object({ email });

export const otpSchema = z.object({ otp });

export const resetPasswordSchema = z
	.object({
		confirmPassword: z.string(),
		otp,
		password: newPassword,
	})
	.refine(values => values.password === values.confirmPassword, passwordsMatch);
