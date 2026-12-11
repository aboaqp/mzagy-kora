import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { UpdatePrompt } from '../components/UpdatePrompt';

export function UpdatePromptContainer() {
  const [dismissed, setDismissed] = useState(false);
  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW() {
      // Registration only; update prompting is handled by needRefresh below.
    },
  });

  if (!needRefresh[0] || dismissed) {
    return null;
  }

  return (
    <UpdatePrompt
      onReload={() => {
        void updateServiceWorker(true);
      }}
      onDismiss={() => setDismissed(true)}
    />
  );
}
