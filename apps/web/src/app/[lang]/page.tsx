import { redirect } from 'next/navigation';

/** The app has no landing page (it lives in `apps/www`): the root opens the app, and signed-out visitors reach sign-in through the proxy. */
export default function RootPage() {
	redirect('/home');
}
