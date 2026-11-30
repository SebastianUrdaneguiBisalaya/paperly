import { isLocale, LOCALE_COOKIE, resolveLocale } from '@paperly/i18n';
import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse } from 'next/server';

/** Pages anyone can open, with what is under them; every other page needs a session. */
const PUBLIC_PATHS = ['/auth', '/terms', '/privacy'];

/** Public pages whose URL shows the language: `/terms` redirects to `/es/terms` or `/en/terms`. */
const LOCALIZED_URLS = ['/', '/terms', '/privacy'];

/** The root is public on its own (the landing page), not what is under it. */
function isPublic(path: string): boolean {
	return path === '/' || PUBLIC_PATHS.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Serves every page in the user's locale without changing the URL: rewrites
 * `/auth/sign-in` to `/es/auth/sign-in` (the `app/[lang]` routes). The saved
 * cookie wins over the browser's `Accept-Language`. The landing page and the
 * legal pages are the exception: they redirect to `/es/...` or `/en/...`, so
 * their URL shows the language.
 *
 * Without a session cookie, protected pages redirect to sign-in before
 * rendering. This only checks that the cookie exists: the protected layout
 * validates the session.
 */
export function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	const [, first = ''] = pathname.split('/');
	const prefixed = isLocale(first);
	const path = prefixed ? pathname.slice(first.length + 1) || '/' : pathname;

	if (!isPublic(path) && !getSessionCookie(request)) {
		const url = request.nextUrl.clone();
		url.pathname = '/auth/sign-in';
		url.search = '';
		return NextResponse.redirect(url);
	}

	if (prefixed) return NextResponse.next();

	const locale = resolveLocale({ acceptLanguage: request.headers.get('accept-language'), cookie: request.cookies.get(LOCALE_COOKIE)?.value });
	const url = request.nextUrl.clone();
	url.pathname = pathname === '/' ? `/${locale}` : `/${locale}${pathname}`;
	return LOCALIZED_URLS.includes(pathname) ? NextResponse.redirect(url) : NextResponse.rewrite(url);
}

export const config = {
	/** Pages only: skips API routes, Next.js internals and files such as `favicon.ico`. */
	matcher: ['/((?!api|_next|.*\\..*).*)'],
};
