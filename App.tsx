import React, { useState, useCallback, useEffect } from 'react';
import { LANGUAGES } from './constants.ts';
import type { LanguageCode, Turn, Favorite } from './types.ts';
import { useLiveTranslator } from './hooks/useLiveTranslator.ts';
import LanguageSelector from './components/LanguageSelector.tsx';
import TranscriptionDisplay from './components/TranscriptionDisplay.tsx';
import MicrophoneIcon from './components/icons/MicrophoneIcon.tsx';
import StopIcon from './components/icons/StopIcon.tsx';
import SwapIcon from './components/icons/SwapIcon.tsx';
import CameraTranslator from './components/CameraTranslator.tsx';
import TextTranslator from './components/TextTranslator.tsx';
import FavoritesList from './components/FavoritesList.tsx';
import WordOfTheDay from './components/WordOfTheDay.tsx';
import GrammarChecker from './components/GrammarChecker.tsx';
import PencilIcon from './components/icons/PencilIcon.tsx';
import BookOpenIcon from './components/icons/BookOpenIcon.tsx';
import StarIcon from './components/icons/StarIcon.tsx';
import CameraIcon from './components/icons/CameraIcon.tsx';

type Theme = 'light' | 'dark' | 'yellow' | 'blue';

const App: React.FC = () => {
  const [mode, setMode] = useState<'voice' | 'camera' | 'text' | 'favorites' | 'wordoftheday' | 'grammar'>('voice');
  const [sourceLangCode, setSourceLangCode] = useState<LanguageCode>('vi-VN');
  const [targetLangCode, setTargetLangCode] = useState<LanguageCode>('en-US');

  const [history, setHistory] = useState<Turn[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [theme, setTheme] = useState<Theme>('blue');

  useEffect(() => {
    const storedTheme = localStorage.getItem('app-theme') as Theme | null;
    const defaultTheme = storedTheme || 'blue';
    setTheme(defaultTheme);
  }, []);

  useEffect(() => {
    document.documentElement.className = theme;
    localStorage.setItem('app-theme', theme);
  }, [theme]);

  useEffect(() => {
    try {
      const storedFavorites = localStorage.getItem('translatorFavorites');
      if (storedFavorites) {
        setFavorites(JSON.parse(storedFavorites));
      }
    } catch (error) {
      console.error("Failed to load favorites from localStorage", error);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('translatorFavorites', JSON.stringify(favorites));
    } catch (error) {
      console.error("Failed to save favorites to localStorage", error);
    }
  }, [favorites]);

  const isFavorite = useCallback((turn: Pick<Turn, 'input' | 'output' | 'sourceLang' | 'targetLang'>) => {
    return favorites.some(fav => 
        fav.sourceText === turn.input && 
        fav.targetText === turn.output &&
        fav.sourceLang.code === turn.sourceLang.code &&
        fav.targetLang.code === turn.targetLang.code
    );
  }, [favorites]);

  const toggleFavorite = useCallback((turn: Turn) => {
    const existingIndex = favorites.findIndex(fav => 
        fav.sourceText === turn.input && 
        fav.targetText === turn.output &&
        fav.sourceLang.code === turn.sourceLang.code &&
        fav.targetLang.code === turn.targetLang.code
    );

    if (existingIndex > -1) {
      setFavorites(prev => prev.filter((_, index) => index !== existingIndex));
    } else {
      const newFavorite: Favorite = {
        id: turn.id,
        sourceLang: turn.sourceLang,
        targetLang: turn.targetLang,
        sourceText: turn.input,
        targetText: turn.output,
      };
      setFavorites(prev => [newFavorite, ...prev]);
    }
  }, [favorites]);
  
  const removeFavorite = useCallback((id: string) => {
    setFavorites(prev => prev.filter(fav => fav.id !== id));
  }, []);

  const handleTurnUpdate = useCallback((turn: Turn) => {
    setHistory(prev => {
        const existingIndex = prev.findIndex(t => t.id === turn.id);
        if (existingIndex > -1) {
            const newHistory = [...prev];
            newHistory[existingIndex] = turn;
            return newHistory;
        } else {
            return [...prev, turn];
        }
    });
  }, []);
  
  const handleHistoryReset = useCallback(() => {
    setHistory([]);
  },[]);

  const sourceLang = LANGUAGES.find(l => l.code === sourceLangCode)!;
  const targetLang = LANGUAGES.find(l => l.code === targetLangCode)!;

  const { isConnecting, isTranslating, error, startTranslation, stopTranslation } = useLiveTranslator({
    sourceLang,
    targetLang,
    onTurnUpdate: handleTurnUpdate,
    onHistoryReset: handleHistoryReset
  });

  const handleSwapLanguages = () => {
    setSourceLangCode(targetLangCode);
    setTargetLangCode(sourceLangCode);
  };
  
  const handleControlButtonClick = () => {
    if (isTranslating) {
      stopTranslation();
    } else {
      startTranslation();
    }
  }
  
  const renderContent = () => {
    switch (mode) {
      case 'voice':
        return (
            <>
                <TranscriptionDisplay
                    history={history}
                    sourceLang={sourceLang}
                    targetLang={targetLang}
                    isTranslating={isTranslating}
                    toggleFavorite={toggleFavorite}
                    isFavorite={isFavorite}
                />
                
                {!isTranslating && history.length === 0 && (
                    <div className="flex-1 flex flex-col items-center justify-center text-[var(--muted-foreground)] text-center p-4">
                    <MicrophoneIcon className="h-16 w-16 mb-4"/>
                    <p className="text-lg">Click the button below to start translating</p>
                    </div>
                )}


                <footer className="flex items-center justify-center border-t border-[var(--border)] p-4">
                <button
                    onClick={handleControlButtonClick}
                    disabled={isConnecting}
                    className={`relative flex h-20 w-20 items-center justify-center rounded-full font-bold text-[var(--primary-foreground)] transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-opacity-50
                    ${isTranslating ? 'bg-[var(--destructive)] hover:bg-[var(--destructive-hover)] focus:ring-red-400' : 'bg-[var(--primary)] hover:bg-[var(--primary-hover)] focus:ring-blue-400'}
                    ${isConnecting ? 'cursor-not-allowed bg-gray-500' : ''}
                    `}
                >
                    {isTranslating && (
                    <span className="absolute h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
                    )}
                    
                    <span className="relative z-10">
                    {isConnecting ? (
                        <svg className="animate-spin h-8 w-8" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                    ) : isTranslating ? (
                        <StopIcon className="h-8 w-8" />
                    ) : (
                        <MicrophoneIcon className="h-8 w-8" />
                    )}
                    </span>
                </button>
                </footer>
            </>
        );
      case 'camera':
        return <CameraTranslator sourceLang={sourceLang} targetLang={targetLang} />;
      case 'text':
        return <TextTranslator sourceLang={sourceLang} targetLang={targetLang} isFavorite={isFavorite} toggleFavorite={toggleFavorite}/>;
      case 'favorites':
        return <FavoritesList favorites={favorites} removeFavorite={removeFavorite} />;
      case 'wordoftheday':
        return <WordOfTheDay />;
      case 'grammar':
        return <GrammarChecker />;
      default:
        return null;
    }
  }

  return (
    <div className="flex h-screen w-full flex-col bg-[var(--background)] text-[var(--foreground)]">
      <header className="relative border-b border-[var(--border)] bg-[var(--card-background)] p-4 shadow-md">
        <h1 className="text-center text-2xl font-bold tracking-wider text-[var(--card-foreground)]">Vietnamese Translator</h1>
        <p className="text-center text-sm text-[var(--muted-foreground)]">Real-time voice and image translation</p>
        <div className="absolute top-4 right-4 flex items-center gap-2">
            <button onClick={() => setTheme('light')} className={`w-6 h-6 rounded-full bg-gray-100 border border-gray-300 transition ${theme === 'light' ? 'ring-2 ring-offset-2 ring-offset-[var(--card-background)] ring-blue-500' : ''}`} aria-label="Light theme"></button>
            <button onClick={() => setTheme('blue')} className={`w-6 h-6 rounded-full bg-sky-200 border border-sky-400 transition ${theme === 'blue' ? 'ring-2 ring-offset-2 ring-offset-[var(--card-background)] ring-blue-500' : ''}`} aria-label="Blue theme"></button>
            <button onClick={() => setTheme('yellow')} className={`w-6 h-6 rounded-full bg-yellow-300 border border-yellow-400 transition ${theme === 'yellow' ? 'ring-2 ring-offset-2 ring-offset-[var(--card-background)] ring-blue-500' : ''}`} aria-label="Yellow theme"></button>
            <button onClick={() => setTheme('dark')} className={`w-6 h-6 rounded-full bg-gray-800 border border-gray-600 transition ${theme === 'dark' ? 'ring-2 ring-offset-2 ring-offset-[var(--card-background)] ring-blue-500' : ''}`} aria-label="Dark theme"></button>
        </div>
      </header>
      
      <div className="w-full max-w-4xl mx-auto flex flex-col flex-1">
        {mode !== 'wordoftheday' && mode !== 'grammar' && (
          <div className="p-4 border-b border-[var(--border)]">
            <div className="flex items-center justify-center gap-4">
              <div className="flex-1">
                <label htmlFor="source-lang" className="block text-sm font-medium text-[var(--muted-foreground)] mb-1">From</label>
                <LanguageSelector id="source-lang" value={sourceLangCode} onChange={setSourceLangCode} />
              </div>
              <button
                onClick={handleSwapLanguages}
                className="mt-5 p-2 rounded-full text-[var(--muted-foreground)] hover:bg-[var(--tab-hover-background)] hover:text-[var(--foreground)] transition-colors duration-200"
                aria-label="Swap languages"
              >
                <SwapIcon className="h-6 w-6" />
              </button>
              <div className="flex-1">
                <label htmlFor="target-lang" className="block text-sm font-medium text-[var(--muted-foreground)] mb-1">To</label>
                <LanguageSelector id="target-lang" value={targetLangCode} onChange={setTargetLangCode} />
              </div>
            </div>
          </div>
        )}

        <div className="border-b border-[var(--border)] flex flex-wrap">
            <button 
                onClick={() => setMode('voice')}
                className={`flex-1 p-3 text-sm font-medium transition-colors duration-200 focus:outline-none flex items-center justify-center gap-2 ${mode === 'voice' ? 'bg-[var(--active-tab-background)] text-[var(--active-tab-foreground)]' : 'text-[var(--tab-foreground)] hover:bg-[var(--tab-hover-background)]'}`}
            >
                <MicrophoneIcon className="w-4 h-4" /> Voice
            </button>
            <button 
                onClick={() => setMode('camera')}
                className={`flex-1 p-3 text-sm font-medium transition-colors duration-200 focus:outline-none flex items-center justify-center gap-2 ${mode === 'camera' ? 'bg-[var(--active-tab-background)] text-[var(--active-tab-foreground)]' : 'text-[var(--tab-foreground)] hover:bg-[var(--tab-hover-background)]'}`}
            >
                <CameraIcon className="w-4 h-4" /> Camera
            </button>
            <button 
                onClick={() => setMode('text')}
                className={`flex-1 p-3 text-sm font-medium transition-colors duration-200 focus:outline-none ${mode === 'text' ? 'bg-[var(--active-tab-background)] text-[var(--active-tab-foreground)]' : 'text-[var(--tab-foreground)] hover:bg-[var(--tab-hover-background)]'}`}
            >
                Text
            </button>
            <button 
                onClick={() => setMode('wordoftheday')}
                className={`flex-1 p-3 text-sm font-medium transition-colors duration-200 focus:outline-none flex items-center justify-center gap-2 ${mode === 'wordoftheday' ? 'bg-[var(--active-tab-background)] text-[var(--active-tab-foreground)]' : 'text-[var(--tab-foreground)] hover:bg-[var(--tab-hover-background)]'}`}
            >
                <BookOpenIcon className="w-4 h-4" /> Word of the Day
            </button>
             <button 
                onClick={() => setMode('grammar')}
                className={`flex-1 p-3 text-sm font-medium transition-colors duration-200 focus:outline-none flex items-center justify-center gap-2 ${mode === 'grammar' ? 'bg-[var(--active-tab-background)] text-[var(--active-tab-foreground)]' : 'text-[var(--tab-foreground)] hover:bg-[var(--tab-hover-background)]'}`}
            >
                <PencilIcon className="w-4 h-4" /> Check Grammar
            </button>
            <button 
                onClick={() => setMode('favorites')}
                className={`flex-1 p-3 text-sm font-medium transition-colors duration-200 focus:outline-none flex items-center justify-center gap-2 ${mode === 'favorites' ? 'bg-[var(--active-tab-background)] text-[var(--active-tab-foreground)]' : 'text-[var(--tab-foreground)] hover:bg-[var(--tab-hover-background)]'}`}
            >
                <StarIcon className="w-4 h-4" /> Favorites
            </button>
        </div>


        {error && mode === 'voice' && (
          <div className="m-4 p-3 bg-[var(--error-background)] border border-[var(--error-border)] rounded-lg text-[var(--error)] text-center">
            <strong>Error:</strong> {error}
          </div>
        )}

        {renderContent()}
      </div>
    </div>
  );
};

export default App;