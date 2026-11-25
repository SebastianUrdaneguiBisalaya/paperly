import { auth } from '@paperly/auth';
import { toNextJsHandler } from 'better-auth/next-js';

/**
 * Better Auth endpoints (`/api/auth/*`): email sign-up and its OTP
 * verification, email sign-in with the OTP second factor, Google, password
 * reset by OTP, session and sign-out. The flows are configured in `@paperly/auth`.
 */
export const { GET, POST } = toNextJsHandler(auth);
