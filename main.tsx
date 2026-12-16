import { createRoot } from 'react-dom/client';
import { setAuthTokenGetter } from '@workspace/api-client-react';
import { Preferences } from '@capacitor/preferences';

import App from './App';

import './index.css';

// The packaged app talks to a remote server, so requests are cross-origin —
// browsers/WebViews won't reliably send the session cookie on those requests.
// Use a Bearer token instead: it's saved to device storage on login/register
// (see Login.tsx) and attached to every request automatically from here.
setAuthTokenGetter(async () => {
  const { value } = await Preferences.get({ key: 'authToken' });
  return value ?? null;
});

createRoot(document.getElementById('root')!).render(<App />);
