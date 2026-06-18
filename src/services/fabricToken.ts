import {
  PublicClientApplication,
  type SsoSilentRequest,
} from '@azure/msal-browser';

const FABRIC_SCOPES = [
  'https://api.fabric.microsoft.com/Item.ReadWrite.All',
  'https://api.fabric.microsoft.com/Workspace.ReadWrite.All',
];
const SPA_CLIENT_ID = 'e1ae5856-1ddb-456f-a172-54c05c572a9b';
const AUTHORITY = 'https://login.microsoftonline.com/ce9098b7-c1c3-495f-9eaa-ddd34173d630';

let msalInstance: PublicClientApplication | null = null;

async function getMsalInstance(): Promise<PublicClientApplication> {
  if (msalInstance) return msalInstance;

  msalInstance = new PublicClientApplication({
    auth: {
      clientId: SPA_CLIENT_ID,
      authority: AUTHORITY,
      redirectUri: window.location.origin,
    },
    cache: {
      cacheLocation: 'localStorage',
    },
  });

  await msalInstance.initialize();
  return msalInstance;
}

/**
 * Must be called once at app startup (before React renders) to handle
 * the redirect response if the page is returning from a login redirect.
 */
export async function handleMsalRedirect(): Promise<string | null> {
  const pca = await getMsalInstance();
  const result = await pca.handleRedirectPromise();
  return result?.accessToken ?? null;
}

/**
 * Acquire a Fabric API access token. Tries in order:
 * 1. ssoSilent (hidden iframe with login_hint)
 * 2. acquireTokenSilent (cached account)
 * 3. acquireTokenRedirect (full-page redirect — auto-completes if already signed in)
 */
export async function acquireFabricTokenSilent(
  loginHint: string
): Promise<string> {
  const pca = await getMsalInstance();

  // 1. Try ssoSilent — uses hidden iframe with login_hint
  const request: SsoSilentRequest = {
    scopes: FABRIC_SCOPES,
    loginHint,
  };

  try {
    const result = await pca.ssoSilent(request);
    return result.accessToken;
  } catch {
    // ssoSilent failed — continue to next strategy
  }

  // 2. Try acquireTokenSilent with any cached account
  const accounts = pca.getAllAccounts();
  const account = accounts.find(
    (a) => a.username?.toLowerCase() === loginHint.toLowerCase()
  );

  if (account) {
    try {
      const silentResult = await pca.acquireTokenSilent({
        scopes: FABRIC_SCOPES,
        account,
      });
      return silentResult.accessToken;
    } catch {
      // cached token expired and refresh failed — fall through to redirect
    }
  }

  // 3. Redirect to login — page will navigate away and come back.
  //    Since user is already signed in via Entra ID, this auto-completes.
  await pca.acquireTokenRedirect({
    scopes: FABRIC_SCOPES,
    loginHint,
  });

  // Never reached — page navigates away
  throw new Error('Redirecting...');
}
