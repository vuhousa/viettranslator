import React, { useState, useEffect } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import BookOpenIcon from './icons/BookOpenIcon.tsx';

interface WordData {
  en: {
    word: string;
    phonetic: string;
    partOfSpeech: string;
    definition: string;
    example: string;
  };
  vi: {
    word: string;
    definition: string;
    example: string;
  };
}

const WordOfTheDay: React.FC = () => {
  const [wordData, setWordData] = useState<WordData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchWord = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const today = new Date().toISOString().split('T')[0];
        const cachedData = localStorage.getItem('wordOfTheDay');
        
        if (cachedData) {
          const { date, data } = JSON.parse(cachedData);
          if (date === today) {
            setWordData(data);
            setIsLoading(false);
            return;
          }
        }

        if (!process.env.API_KEY) {
          throw new Error("API_KEY environment variable not set.");
        }
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

        const wordSchema = {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING, description: "A single, interesting English word." },
              phonetic: { type: Type.STRING, description: "The phonetic spelling of the word." },
              partOfSpeech: { type: Type.STRING, description: "The part of speech (e.g., Noun, Verb)." },
              definition: { type: Type.STRING, description: "A clear, concise definition of the word." },
              example: { type: Type.STRING, description: "An example sentence using the word." },
            },
            required: ['word', 'phonetic', 'partOfSpeech', 'definition', 'example'],
        };

        const enResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: "Generate a single, interesting English word of the day suitable for a language learner. Provide its phonetic spelling, part of speech, a clear definition, and an example sentence.",
            config: {
              responseMimeType: "application/json",
              responseSchema: wordSchema,
            },
        });
        
        const enData = JSON.parse(enResponse.text);

        const translationSchema = {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING, description: "Vietnamese translation of the word." },
              definition: { type: Type.STRING, description: "Vietnamese translation of the definition." },
              example: { type: Type.STRING, description: "Vietnamese translation of the example sentence." },
            },
            required: ['word', 'definition', 'example'],
        };

        const viResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Translate the following JSON values into Vietnamese. Do not translate the keys. Maintain the JSON structure.\n\n${JSON.stringify({ word: enData.word, definition: enData.definition, example: enData.example })}`,
            config: {
                responseMimeType: "application/json",
                responseSchema: translationSchema,
            },
        });

        const viData = JSON.parse(viResponse.text);

        const fullData: WordData = {
          en: enData,
          vi: viData,
        };

        setWordData(fullData);
        localStorage.setItem('wordOfTheDay', JSON.stringify({ date: today, data: fullData }));

      } catch (err: any) {
        console.error("Failed to fetch word of the day:", err);
        setError(`Could not fetch the word of the day. ${err.message}`);
      } finally {
        setIsLoading(false);
      }
    };

    fetchWord();
  }, []);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center text-[var(--muted-foreground)]">
            <svg className="animate-spin h-10 w-10 text-[var(--foreground)] mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p>Fetching today's word...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="m-4 p-4 bg-[var(--error-background)] border border-[var(--error-border)] rounded-lg text-[var(--error)] text-center">
          <strong className="block mb-2">Error</strong> {error}
        </div>
      </div>
    );
  }
  
  if (!wordData) {
    return null;
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="bg-[var(--card-background)] rounded-xl p-6 shadow-lg max-w-2xl mx-auto border border-[var(--border)]">
        <div className="flex items-center gap-4 mb-6 pb-4 border-b border-[var(--border)]">
            <BookOpenIcon className="w-8 h-8 text-blue-400" />
            <h2 className="text-2xl font-bold text-[var(--card-foreground)]">Word of the Day</h2>
        </div>

        <div className="mb-6">
            <h3 className="text-4xl font-bold text-blue-400">{wordData.en.word}</h3>
            <p className="text-lg text-[var(--muted-foreground)]">{wordData.en.phonetic} • <span className="italic">{wordData.en.partOfSpeech}</span></p>
            <p className="text-xl text-[var(--card-foreground)] mt-1">{wordData.vi.word}</p>
        </div>

        <div className="space-y-6">
            <div>
                <h4 className="text-sm font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">Definition</h4>
                <p className="text-[var(--muted-foreground)] text-lg leading-relaxed">{wordData.en.definition}</p>
                <p className="text-[var(--foreground)] mt-2 text-lg leading-relaxed">{wordData.vi.definition}</p>
            </div>
            <div>
                <h4 className="text-sm font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">Example</h4>
                <p className="text-[var(--muted-foreground)] text-lg italic leading-relaxed">"{wordData.en.example}"</p>
                <p className="text-[var(--foreground)] mt-2 text-lg italic leading-relaxed">"{wordData.vi.example}"</p>
            </div>
        </div>
      </div>
    </div>
  );
};

export default WordOfTheDay;