import { Alert as NativeAlert, Platform } from 'react-native';
import { t } from './i18n';

// React Native Web's Alert implementation is a no-op. Keep phone-native alerts
// while making confirmations and error messages usable in the browser preview.
export const Alert = {
  alert(...args: Parameters<typeof NativeAlert.alert>) {
    const [sourceTitle, sourceMessage, sourceButtons, options] = args;
    const title = t(sourceTitle), message = sourceMessage ? t(sourceMessage) : sourceMessage;
    const buttons = sourceButtons?.map(b => ({ ...b, text: b.text ? t(b.text) : b.text }));
    if (Platform.OS !== 'web' || typeof window === 'undefined') return NativeAlert.alert(title, message, buttons, options);
    const text = message ? `${title}\n\n${message}` : title;
    const action = buttons?.find(b => b.style !== 'cancel');
    const cancel = buttons?.find(b => b.style === 'cancel');
    if (action && cancel) {
      if (window.confirm(text)) action.onPress?.();
      else cancel.onPress?.();
    } else {
      window.alert(text);
      action?.onPress?.();
    }
  },
};
