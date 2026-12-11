const LANG_LOCALE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
  kn: 'kn-IN'
};

export function isTtsSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking() {
  if (isTtsSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, lang = 'en', { onStart, onEnd, onError } = {}) {
  if (!text) return false;
  if (!isTtsSupported()) {
    onError?.('Speech synthesis is not supported on this browser.');
    return false;
  }

  // Prevent overlapping speech announcements
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const targetLocale = LANG_LOCALE_MAP[lang] || 'en-IN';
  utterance.lang = targetLocale;
  utterance.rate = 0.95;

  const voices = window.speechSynthesis.getVoices();
  const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
  const prefixVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
  if (exactVoice || prefixVoice) {
    utterance.voice = exactVoice || prefixVoice;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
  return true;
}
