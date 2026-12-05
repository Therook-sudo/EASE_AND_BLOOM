import { PublicEmailPreferences } from '../../../components/settings/PublicEmailPreferences';

/**
 * Public email preferences page. It works without signing in: the secret
 * token from the email link is the key.
 */
export default async function EmailPreferencesPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ unsubscribe?: string | string[] }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const unsubscribe = query?.unsubscribe === 'digest' ? 'digest' : null;
  return <PublicEmailPreferences token={token} unsubscribe={unsubscribe} />;
}
