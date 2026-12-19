// VoiceButton.jsx - speech to text with the browser's built-in Web Speech API (free, no server).
// Works in Chrome and Edge.
//   onText(text)     -> called with each finished sentence (the page adds it to its text)
//   onInterim(text)  -> optional: the words you are saying RIGHT NOW (to show a live transcript)
//   onError(message) -> optional: microphone problems
//   continuous       -> keep listening until the button is clicked again (used in Notes)
import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

// Turns spoken words into tidy text:
//  - says "comma", "full stop", "question mark", "colon", "new line", "bullet point" -> real symbols
//  - capital letter at the start of each sentence, and a full stop at the end of a phrase
function formatSpeech(raw, addPeriod) {
  let t = ' ' + raw.trim() + ' ';
  const rules = [
    [/\s+(full stop)\s+/gi, '. '],
    [/\s+comma\s+/gi, ', '],
    [/\s+question mark\s+/gi, '? '],
    [/\s+exclamation (mark|point)\s+/gi, '! '],
    [/\s+colon\s+/gi, ': '],
    [/\s+(new line|next line)\s+/gi, '\n'],
    [/\s+(new bullet|next bullet|bullet point|bullet)\s+/gi, '\n- '],
  ];
  for (let i = 0; i < 2; i++) rules.forEach(([pattern, symbol]) => { t = t.replace(pattern, ' ' + symbol); });
  t = t.replace(/\s+([.,?!:])/g, '$1').replace(/[ \t]+\n/g, '\n').trim();
  t = t.replace(/(^|[.?!]\s+|\n(?:- )?)([a-z])/g, (m, before, letter) => before + letter.toUpperCase());
    if (addPeriod && /[A-Za-z0-9\u0600-\u06FF]$/.test(t)) t += '.'; // full stop only for notes, not task names
  return t;
}

// Some browsers (mostly Edge) fail with "network" when live/continuous listening is on.
// So we try the richest mode first and automatically fall back to simpler ones.
const MODES = [
  { continuous: true, interim: true },   // 1. keeps listening + live words (Chrome)
  { continuous: false, interim: true },  // 2. one phrase at a time + live words
  { continuous: false, interim: false }, // 3. simplest (the original working mode)
];
let savedLevel = 0; // remembers which mode worked, so the next click starts there

// English as spoken in Pakistan. (If a browser does not know it, we fall back to en-US.)
export default function VoiceButton({ onText, onInterim, onError, continuous = false, lang = 'en-PK' }) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const wantRef = useRef(false);   // true from the click on the mic until the click that stops it
  const silenceRef = useRef(0);    // how many times in a row nothing was heard
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

  // stop listening when the page is left
  useEffect(() => () => {
    wantRef.current = false;
    if (recognitionRef.current) recognitionRef.current.abort();
  }, []);

  if (!Speech) return null; // browser has no speech support: hide the button

  function start(level, language) {
    const mode = MODES[level];
    const recognition = new Speech();
    let handedOver = false; // true when we restart in another mode after an error

    recognition.lang = language;
    recognition.continuous = continuous && mode.continuous;
    recognition.interimResults = mode.interim;

    recognition.onresult = (event) => {
      savedLevel = level; // this mode works
      silenceRef.current = 0;
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) onText(formatSpeech(piece, continuous));
        else interim += piece;
      }
      if (onInterim) onInterim(interim);
    };

    // Browsers stop listening by themselves after a pause. While the student has not clicked
    // the mic to stop, we simply start listening again.
    recognition.onend = () => {
      if (handedOver) return;
      if (onInterim) onInterim('');
      if (wantRef.current) {
        setTimeout(() => { if (wantRef.current) start(level, language); }, 300);
        return;
      }
      setListening(false);
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;
      if (event.error === 'no-speech') {
        silenceRef.current += 1;
        if (silenceRef.current >= 3) { wantRef.current = false; setListening(false); } // long silence: stop
        return; // otherwise onend restarts it
      }
      if (event.error === 'language-not-supported' && language !== 'en-US') {
        handedOver = true;
        setTimeout(() => start(level, 'en-US'), 200);
        return;
      }
      if (event.error === 'network' && level < MODES.length - 1) {
        handedOver = true;
        savedLevel = level + 1;
        setTimeout(() => start(level + 1, language), 200); // try again in a simpler mode
        return;
      }
      wantRef.current = false;
      setListening(false);
      if (onInterim) onInterim('');
      if (onError) {
        onError(event.error === 'not-allowed'
          ? 'Microphone is blocked. Click the lock icon in the address bar and allow the microphone.'
          : event.error === 'network'
            ? 'Voice service could not be reached. Check your internet (turn off VPN) or try Google Chrome.'
            : 'Voice input stopped: ' + event.error);
      }
    };

    recognitionRef.current = recognition;
    try { recognition.start(); } catch (e) { /* already started */ }
  }

  function toggle() {
    if (listening) {
      wantRef.current = false;
      if (recognitionRef.current) recognitionRef.current.stop();
      setListening(false);
      return;
    }
    wantRef.current = true;
    silenceRef.current = 0;
    setListening(true);
    start(savedLevel, lang);
  }

  return (
    <button type="button" className={'icon-btn mic' + (listening ? ' on' : '')} onClick={toggle}
      title={listening ? 'Listening... click to stop' : 'Speak to write'} aria-label="Speak">
      <Icon name="mic" size={18} />
    </button>
  );
}