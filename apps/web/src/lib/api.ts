const getBaseUrl = () => {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api`;
  }
  return 'http://localhost:4000/api';
};

/** Fired when the server rejects the saved sign-in */
export const SESSION_EXPIRED_EVENT = 'eb:session-expired';

/** Fired after she saves something (post, reply, profile...), so the challenge can check for points */
export const ACTIVITY_EVENT = 'eb:activity';

const rawBaseUrl = getBaseUrl();
const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

function formatFriendlyErrorMessage(rawMsg: string, status: number): string {
  const lower = rawMsg.toLowerCase();

  if (status === 401 || lower.includes('unauthorized') || lower.includes('invalid email or password')) {
    return 'Incorrect email or password. Please double-check your details and try again.';
  }

  // Only sign-up clashes get the sign-up wording; other messages (e.g. "You have
  // already voted in this poll") are shown as the server wrote them.
  if (lower.includes('username') && (lower.includes('taken') || lower.includes('already exists'))) {
    return 'That username is already taken. Please choose another gentle handle.';
  }
  if (lower.includes('email') && lower.includes('already exists')) {
    return 'An account with this email already exists. Please sign in instead.';
  }

  // Keep the server's own explanation when it gives one (e.g. "Follow Amina first…")
  const isGeneric = !rawMsg || /^(forbidden|not found|forbidden resource)$/i.test(rawMsg.trim()) || lower.startsWith('cannot ');

  if (status === 403) {
    return isGeneric ? 'You do not have permission for this action.' : rawMsg;
  }

  if (status === 404) {
    return isGeneric ? 'The requested post or item was not found.' : rawMsg;
  }

  if (status >= 500 || lower.includes('internal server error')) {
    return 'Our servers are taking a brief rest. Please try again in a moment.';
  }

  if (lower.includes('property') && lower.includes('should not exist')) {
    return 'Please check the information you entered and try again.';
  }

  if (lower.includes('email must be an email')) {
    return 'Please enter a valid email address.';
  }

  if (lower.includes('password must be longer')) {
    return 'Your password must be at least 6 characters long.';
  }

  return rawMsg;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');

  const authToken = token || (typeof window !== 'undefined' ? localStorage.getItem('ease_bloom_token') : null);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  
  try {
    const response = await fetch(`${API_BASE_URL}${cleanEndpoint}`, {
      ...options,
      headers,
    });

    let data: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json().catch(() => null);
    } else {
      const text = await response.text().catch(() => '');
      data = { message: text };
    }

    if (!response.ok) {
      // Her saved sign-in no longer works (e.g. password changed on another device)
      if (response.status === 401 && authToken && !cleanEndpoint.startsWith('/auth/login') && typeof window !== 'undefined') {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
      const rawError = data?.message || data?.error || `Server responded with status ${response.status}`;
      const messageString = Array.isArray(rawError) ? rawError.join(', ') : String(rawError);
      throw new Error(formatFriendlyErrorMessage(messageString, response.status));
    }

    const method = (options.method || 'GET').toUpperCase();
    if (method !== 'GET' && typeof window !== 'undefined' && !cleanEndpoint.startsWith('/challenge')) {
      window.dispatchEvent(new Event(ACTIVITY_EVENT));
    }

    return data as T;
  } catch (err: any) {
    // If it's a network disconnect / offline
    if (err.name === 'TypeError' && err.message?.includes('fetch')) {
      throw new Error('Unable to connect to Ease & Bloom. Please check your internet connection.');
    }
    throw err;
  }
}
