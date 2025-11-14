import React, { useState } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import PencilIcon from './icons/PencilIcon.tsx';

interface Correction {
    originalFragment: string;
    correctedFragment: string;
    explanation: string;
}

interface GrammarResult {
    correctedText: string;
    corrections: Correction[];
}

const GrammarChecker: React.FC = () => {
    const [inputText, setInputText] = useState('');
    const [result, setResult] = useState<GrammarResult | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleCheckGrammar = async () => {
        if (!inputText.trim() || isLoading) return;

        setIsLoading(true);
        setError(null);
        setResult(null);

        try {
            if (!process.env.API_KEY) {
                throw new Error("API_KEY environment variable not set.");
            }
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            
            const grammarSchema = {
                type: Type.OBJECT,
                properties: {
                  correctedText: {
                    type: Type.STRING,
                    description: 'The full text with all corrections applied.',
                  },
                  corrections: {
                    type: Type.ARRAY,
                    description: 'A list of all corrections made to the original text.',
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        originalFragment: {
                          type: Type.STRING,
                          description: 'The specific part of the original text that was incorrect.',
                        },
                        correctedFragment: {
                          type: Type.STRING,
                          description: 'The corrected version of the fragment.',
                        },
                        explanation: {
                          type: Type.STRING,
                          description: 'A brief, clear explanation of why the change was made.',
                        },
                      },
                      required: ['originalFragment', 'correctedFragment', 'explanation'],
                    },
                  },
                },
                required: ['correctedText', 'corrections'],
            };

            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: `You are an expert English grammar checker. Analyze the following text for grammatical errors, spelling mistakes, and awkward phrasing. Provide a corrected version of the text and a list of all changes with brief, clear explanations for each correction. Here is the text:\n\n"${inputText}"`,
                config: {
                  responseMimeType: "application/json",
                  responseSchema: grammarSchema,
                },
            });

            const parsedResult = JSON.parse(response.text);
            setResult(parsedResult);

        } catch (err: any) {
            console.error("Gemini API error:", err);
            setError(`Grammar check failed: ${err.message}. Please try again.`);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col flex-1">
            <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                <div className="relative">
                    <label htmlFor="input-text" className="block text-sm font-medium text-[var(--muted-foreground)] mb-1">English Text</label>
                    <textarea
                        id="input-text"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        placeholder={`Enter English text to check for errors...`}
                        className="w-full h-48 p-3 bg-[var(--card-background)] border border-[var(--border)] rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:outline-none text-[var(--foreground)]"
                        disabled={isLoading}
                    />
                </div>
                
                {isLoading && (
                     <div className="flex justify-center items-center p-6">
                        <div className="flex flex-col items-center text-[var(--muted-foreground)]">
                            <svg className="animate-spin h-8 w-8 text-[var(--foreground)] mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <p>Checking grammar...</p>
                        </div>
                    </div>
                )}
                
                {error && (
                    <div className="p-3 bg-[var(--error-background)] border border-[var(--error-border)] rounded-lg text-[var(--error)] text-center">
                        <strong>Error:</strong> {error}
                    </div>
                )}

                {result && !isLoading && (
                    <div className="space-y-6">
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Corrected Text</h3>
                            <div className="bg-[var(--card-background)] rounded-lg p-4 border border-[var(--border)]">
                                <p className="text-[var(--foreground)] whitespace-pre-wrap">{result.correctedText}</p>
                            </div>
                        </div>

                        {result.corrections.length > 0 && (
                            <div>
                                <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Changes</h3>
                                <ul className="space-y-4">
                                    {result.corrections.map((correction, index) => (
                                        <li key={index} className="bg-[var(--card-background)] rounded-lg p-4 border border-[var(--border)]">
                                            <div className="flex items-baseline gap-3 mb-2">
                                                <span className="text-[var(--correction-original)] line-through">{correction.originalFragment}</span>
                                                <span className="text-[var(--muted-foreground)]">→</span>
                                                <span className="text-[var(--correction-corrected)] font-medium">{correction.correctedFragment}</span>
                                            </div>
                                            <p className="text-[var(--muted-foreground)] text-sm">{correction.explanation}</p>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                         {result.corrections.length === 0 && (
                            <div className="text-center p-4 bg-[var(--card-background)] rounded-lg border border-[var(--border)]">
                                <p className="text-[var(--success)] font-semibold">No errors found. Great job!</p>
                            </div>
                         )}
                    </div>
                )}

            </div>

            <footer className="flex items-center justify-center border-t border-[var(--border)] p-4">
                <button
                    onClick={handleCheckGrammar}
                    disabled={isLoading || !inputText.trim()}
                    className="flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold transition-colors hover:bg-[var(--primary-hover)] disabled:bg-gray-500 disabled:cursor-not-allowed text-lg"
                >
                    {isLoading ? (
                        <>
                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <span>Checking...</span>
                        </>
                    ) : (
                        <>
                            <PencilIcon className="w-5 h-5" />
                            <span>Check Grammar</span>
                        </>
                    )}
                </button>
            </footer>
        </div>
    );
};

export default GrammarChecker;