import { isLocale, LOCALE_COOKIE, resolveLocale } from '@paperly/i18n';
import { type NextRequest, NextResponse } from 'next/server';

/**
 * Redirects a page without a language to the visitor's one: `/` to `/es` or
 * `/en`, `/terms` to `/es/terms` or `/en/terms`, so the URL shows the
 * language. The saved cookie wins over the browser's `Accept-Language`.
 */
export function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	const [, first = ''] = pathname.split('/');
	if (isLocale(first)) return NextResponse.next();

	const locale = resolveLocale({ acceptLanguage: request.headers.get('accept-language'), cookie: request.cookies.get(LOCALE_COOKIE)?.value });
	const url = request.nextUrl.clone();
	url.pathname = pathname === '/' ? `/${locale}` : `/${locale}${pathname}`;
	return NextResponse.redirect(url);
}

export const config = {
	/** Pages only: skips API routes, Next.js internals and files such as `favicon.ico`. */
	matcher: ['/((?!api|_next|.*\\..*).*)'],
};
