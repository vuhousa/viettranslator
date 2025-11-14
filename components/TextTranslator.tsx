import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import type { LanguageOption, Turn } from '../types.ts';
import SendIcon from './icons/SendIcon.tsx';
import XCircleIcon from './icons/XCircleIcon.tsx';
import StarIcon from './icons/StarIcon.tsx';
import MicrophoneIcon from './icons/MicrophoneIcon.tsx';
import StopIcon from './icons/StopIcon.tsx';

// FIX: Add type definitions for the SpeechRecognition API to resolve TS errors.
// These interfaces describe the shape of the API for TypeScript.
interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

interface SpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  start(): void;
  stop(): void;
}

interface SpeechRecognitionStatic {
  new(): SpeechRecognition;
}

// Extend window type for webkitSpeechRecognition
declare global {
  interface Window {
    SpeechRecognition: SpeechRecognitionStatic;
    webkitSpeechRecognition: SpeechRecognitionStatic;
  }
}

interface TextTranslatorProps {
  sourceLang: LanguageOption;
  targetLang: LanguageOption;
  toggleFavorite: (turn: Turn) => void;
  isFavorite: (turn: Pick<Turn, 'input' | 'output' | 'sourceLang' | 'targetLang'>) => boolean;
}

const TextTranslator: React.FC<TextTranslatorProps> = ({ sourceLang, targetLang, toggleFavorite, isFavorite }) => {
  const [inputText, setInputText] = useState('');
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const isSpeechRecognitionSupported = !!SpeechRecognition;


  const handleTranslate = async () => {
    if (!inputText.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);
    setTranslatedText(null);

    try {
      if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set.");
      }
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      const prompt = `Translate the following text from ${sourceLang.name} to ${targetLang.name}. Respond with only the translated text, without any additional explanation or context.\n\nText to translate: "${inputText}"`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      setTranslatedText(response.text);

    } catch (err: any) {
      console.error("Gemini API error:", err);
      setError(`Translation failed: ${err.message}. Please try again.`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleFavorite = () => {
    if (!translatedText) return;
    const turnToFavorite: Turn = {
      id: `${sourceLang.code}-${targetLang.code}-${inputText}-${translatedText}`,
      input: inputText,
      output: translatedText,
      sourceLang: sourceLang,
      targetLang: targetLang,
    };
    toggleFavorite(turnToFavorite);
  };

  const handleClear = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    }
    setInputText('');
    setTranslatedText(null);
    setError(null);
  };
  
  const handleToggleListening = () => {
    if (!isSpeechRecognitionSupported) {
        setError("Speech recognition is not supported in this browser.");
        return;
    }

    if (isListening) {
        recognitionRef.current?.stop();
        return;
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;

    recognition.lang = sourceLang.code;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
        setIsListening(true);
        setError(null); // Clear previous errors
    };

    recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
    };

    recognition.onerror = (event) => {
        setError(`Speech recognition error: ${event.error}. Please ensure microphone permission is granted.`);
    };

    recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
            .map(result => result[0])
            .map(result => result.transcript)
            .join('');
        setInputText(transcript);
    };

    recognition.start();
  };

  useEffect(() => {
    if (recognitionRef.current) {
        recognitionRef.current.stop();
    }
    setInputText('');
    setTranslatedText(null);
    setError(null);
  }, [sourceLang, targetLang]);

  return (
    <div className="flex flex-col flex-1">
      <div className="flex-1 p-4 space-y-4">
        <div className="relative">
            <label htmlFor="input-text" className="block text-sm font-medium text-[var(--muted-foreground)] mb-1">{sourceLang.name}</label>
            <textarea
                id="input-text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`Enter text to translate or use the microphone...`}
                className="w-full h-40 p-3 bg-[var(--card-background)] border border-[var(--border)] rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:outline-none text-[var(--foreground)]"
                disabled={isLoading}
            />
            {inputText && !isLoading && (
                <button onClick={handleClear} className="absolute top-8 right-3 text-[var(--muted-foreground)] hover:text-[var(--foreground)]" aria-label="Clear input">
                    <XCircleIcon className="w-5 h-5" />
                </button>
            )}
        </div>

        <div className="relative">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="output-text" className="block text-sm font-medium text-[var(--muted-foreground)]">{targetLang.name}</label>
              {translatedText && !isLoading && (
                  <button
                    onClick={handleToggleFavorite}
                    className="p-1 rounded-full text-gray-500 hover:text-yellow-400 hover:bg-gray-800/50 transition-colors"
                    aria-label="Toggle favorite"
                  >
                    <StarIcon className="w-5 h-5" filled={isFavorite({ input: inputText, output: translatedText, sourceLang, targetLang })} />
                  </button>
              )}
            </div>
            <div id="output-text" className="w-full h-40 p-3 bg-[var(--card-background)] border border-[var(--border)] rounded-lg overflow-y-auto">
                {isLoading ? (
                    <div className="animate-pulse space-y-3 pt-1">
                        <div className="h-4 bg-[var(--border)] rounded w-3/4"></div>
                        <div className="h-4 bg-[var(--border)] rounded w-1/2"></div>
                        <div className="h-4 bg-[var(--border)] rounded w-5/6"></div>
                    </div>
                ) : translatedText ? (
                    <p className="text-[var(--foreground)] whitespace-pre-wrap">{translatedText}</p>
                ) : (
                    <p className="text-[var(--muted-foreground)]">Translation will appear here.</p>
                )}
            </div>
        </div>
      </div>
      
      {error && (
        <div className="mx-4 mb-2 p-3 bg-[var(--error-background)] border border-[var(--error-border)] rounded-lg text-[var(--error)] text-center">
            <strong>Error:</strong> {error}
        </div>
      )}

      <footer className="flex items-center justify-center border-t border-[var(--border)] p-4 h-[112px] gap-4">
        {isSpeechRecognitionSupported && sourceLang.name === 'English' && (
            <button
                onClick={handleToggleListening}
                disabled={isLoading}
                className={`relative flex h-16 w-16 items-center justify-center rounded-full text-[var(--primary-foreground)] transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-opacity-50
                ${isListening ? 'bg-[var(--destructive)] hover:bg-[var(--destructive-hover)] focus:ring-red-400' : 'bg-gray-600 hover:bg-gray-500 focus:ring-gray-400'}
                ${isLoading ? 'cursor-not-allowed bg-gray-700 opacity-50' : ''}
                `}
                aria-label={isListening ? 'Stop recording' : 'Start recording'}
            >
                {isListening && (
                    <span className="absolute h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
                )}
                <span className="relative z-10">
                    {isListening ? (
                        <StopIcon className="h-7 w-7" />
                    ) : (
                        <MicrophoneIcon className="h-7 w-7" />
                    )}
                </span>
            </button>
        )}
        <button
            onClick={handleTranslate}
            disabled={isLoading || !inputText.trim()}
            className="flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold transition-colors hover:bg-[var(--primary-hover)] disabled:bg-gray-500 disabled:cursor-not-allowed text-lg"
        >
            {isLoading ? (
                 <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Translating...</span>
                 </>
            ) : (
                <>
                    <span>Translate</span>
                    <SendIcon className="w-5 h-5" />
                </>
            )}
        </button>
      </footer>
    </div>
  );
};

export default TextTranslator;