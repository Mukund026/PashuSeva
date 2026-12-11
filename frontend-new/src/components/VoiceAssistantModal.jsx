import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { CheckCircle2, Mic, MicOff, Send, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_LANGUAGES } from '../i18n';
import Modal from './Modal';
import { speakText, stopSpeaking } from '../services/ttsService';

const SPEECH_LOCALE = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', kn: 'kn-IN' };

const SAMPLE_COMMANDS = {
  en: 'This sheep was born in March. Its mother ID is 102.',
  kn: 'ಈ ಕುರಿ ಮಾರ್ಚ್ ತಿಂಗಳಲ್ಲಿ ಹುಟ್ಟಿದೆ. ಇದರ ತಾಯಿ ಕುರಿ 102.',
  mr: 'ही मेंढी मार्च महिन्यात जन्मली आहे. तिच्या आईचा क्रमांक 102 आहे.',
  hi: 'यह भेड़ मार्च महीने में पैदा हुई थी। इसकी मां का नंबर 102 है।'
};

export default function VoiceAssistantModal({ open, onClose, onSavedAnimal }) {
  const navigate = useNavigate();
  const { api, language } = useAuth();

  const [voiceLangOverride, setVoiceLangOverride] = useState(null);
  const voiceLang = voiceLangOverride || language || 'en';
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [draft, setDraft] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
      stopSpeaking();
    };
  }, []);

  function startListening() {
    if (!navigator.onLine) {
      toast.info('Internet unavailable for browser speech recognition; type or paste your command below.');
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.info('Speech recognition is not supported in this browser. Type your command below.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = SPEECH_LOCALE[voiceLang] || 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || '';
      setTranscript(spoken);
      setListening(false);
      if (spoken) analyzeText(spoken);
    };
    rec.onerror = () => {
      setListening(false);
      toast.info('Could not capture voice; please try again or type below.');
    };
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    rec.start();
  }

  async function analyzeText(textToAnalyze = transcript) {
    if (!textToAnalyze.trim()) return;
    try {
      setProcessing(true);
      const res = await api.post('/api/voice/parse', { text: textToAnalyze, language: voiceLang });
      setResult(res.data);
      setDraft(res.data?.draft || null);
      if (res.data?.spokenResponse) {
        speakText(res.data.spokenResponse, voiceLang, {
          onStart: () => setSpeaking(true),
          onEnd: () => setSpeaking(false)
        });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Voice command failed');
    } finally {
      setProcessing(false);
    }
  }

  async function confirmAndSaveRegistration() {
    if (!draft) return;
    try {
      setProcessing(true);
      const res = await api.post('/api/animals', {
        species: draft.species,
        gender: draft.gender,
        breed: draft.breed || 'Deccani',
        colour: draft.colour || 'White',
        estimatedBirthMonth: draft.estimatedBirthMonth || undefined,
        estimatedBirthYear: draft.estimatedBirthYear || undefined,
        motherId: draft.motherMatch?._id || undefined,
        motherUnknown: !draft.motherMatch,
        fatherUnknown: true,
        acquisitionType: draft.acquisitionType || 'born_in_herd'
      });
      toast.success(`Saved ${res.data.animal.animalCode} after confirmation!`);
      setDraft(null);
      setResult(null);
      setTranscript('');
      onSavedAnimal?.(res.data.animal);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save animal');
    } finally {
      setProcessing(false);
    }
  }

  return (
    <Modal open={open} title="Multilingual AI Voice Assistant" onClose={onClose}>
      <div className="space-y-4">
        {!navigator.onLine && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-xs text-amber-900">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>You are offline. Browser speech-to-text requires internet; text input fallback remains active.</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={voiceLang}
            onChange={(e) => setVoiceLangOverride(e.target.value)}
            className="border border-stone-300 rounded-xl px-3 py-2 text-sm font-semibold bg-white"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeLabel} ({l.label})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setTranscript(SAMPLE_COMMANDS[voiceLang] || SAMPLE_COMMANDS.en)}
            className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            Insert Sample Command
          </button>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={listening ? () => recognitionRef.current?.stop?.() : startListening}
            className={`w-20 h-20 rounded-full flex items-center justify-center text-white shadow-md transition cursor-pointer ${
              listening ? 'bg-rose-600 animate-pulse' : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
            aria-label="Toggle microphone"
          >
            {listening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
          </button>
        </div>

        <div className="text-center text-xs text-slate-500">
          {listening
            ? 'Listening... speak now'
            : speechSupported
            ? 'Tap the microphone to speak, or type/edit a command below.'
            : 'Browser speech recognition unavailable; type your command below.'}
        </div>

        <div className="flex gap-2">
          <input
            className="flex-1 border border-stone-300 rounded-xl px-3 py-2.5 text-sm"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Speak or type command (register, search, alerts, find vet)..."
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => analyzeText(transcript)}
            className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold px-4 py-2.5 rounded-xl cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Run</span>
          </button>
        </div>

        {result?.spokenResponse && (
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 text-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-emerald-800">Intent: {result.intent}</span>
              {speaking ? (
                <button type="button" onClick={() => { stopSpeaking(); setSpeaking(false); }} className="text-xs font-bold text-rose-600 inline-flex items-center gap-1 cursor-pointer">
                  <VolumeX className="w-3.5 h-3.5" /> Stop
                </button>
              ) : (
                <button type="button" onClick={() => speakText(result.spokenResponse, voiceLang)} className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1 cursor-pointer">
                  <Volume2 className="w-3.5 h-3.5" /> Replay
                </button>
              )}
            </div>
            <p className="text-slate-800">{result.spokenResponse}</p>
          </div>
        )}

        {draft && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-3 text-sm">
            <div className="font-bold text-amber-950">Confirm Extracted Animal Details Before Saving</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold">Species</label>
                <select className="w-full border rounded-lg px-2 py-1.5 bg-white" value={draft.species} onChange={(e) => setDraft({ ...draft, species: e.target.value })}>
                  <option value="sheep">Sheep</option>
                  <option value="goat">Goat</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold">Gender</label>
                <select className="w-full border rounded-lg px-2 py-1.5 bg-white" value={draft.gender} onChange={(e) => setDraft({ ...draft, gender: e.target.value })}>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold">Breed</label>
                <input className="w-full border rounded-lg px-2 py-1.5 bg-white" value={draft.breed || ''} onChange={(e) => setDraft({ ...draft, breed: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold">Colour</label>
                <input className="w-full border rounded-lg px-2 py-1.5 bg-white" value={draft.colour || ''} onChange={(e) => setDraft({ ...draft, colour: e.target.value })} />
              </div>
            </div>
            <div className="text-xs text-slate-700">
              Birth: {draft.estimatedBirthMonth || '?'}/{draft.estimatedBirthYear || '?'} • Mother:{' '}
              {draft.motherMatch ? `${draft.motherMatch.name || draft.motherMatch.animalCode}` : draft.motherRef ? `${draft.motherRef} (not matched in herd)` : 'Unknown'}
            </div>
            <button
              type="button"
              disabled={processing}
              onClick={confirmAndSaveRegistration}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-xl cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm & Save Animal</span>
            </button>
          </div>
        )}

        {result?.animals?.length > 0 && (
          <div className="space-y-1.5">
            {result.animals.map((a) => (
              <button key={a._id} type="button" onClick={() => { onClose(); navigate(`/animal/${a._id}`); }} className="w-full text-left p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 cursor-pointer">
                Open {a.name || a.animalCode} ({a.species})
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
