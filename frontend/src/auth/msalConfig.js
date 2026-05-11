import { PublicClientApplication } from '@azure/msal-browser';

const clientId = import.meta.env.VITE_MICROSOFT_CLIENT_ID;
const tenantId = import.meta.env.VITE_MICROSOFT_TENANT_ID || 'common';
const redirectUri = import.meta.env.VITE_MICROSOFT_REDIRECT_URI || window.location.origin;

export const isMicrosoftEnabled = !!clientId;

let _instance = null;

export async function getMsalInstance() {
  if (!clientId) throw new Error('Microsoft Client ID não configurado');
  if (!_instance) {
    _instance = new PublicClientApplication({
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        redirectUri,
      },
      cache: {
        cacheLocation: 'sessionStorage',
        storeAuthStateInCookie: false,
      },
    });
    await _instance.initialize();
  }
  return _instance;
}

export const loginRequest = {
  scopes: ['openid', 'profile', 'email', 'User.Read'],
};
