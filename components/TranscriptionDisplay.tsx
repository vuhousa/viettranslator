import React, { useRef, useEffect } from 'react';
import type { Turn, LanguageOption } from '../types.ts';
import StarIcon from './icons/StarIcon.tsx';

interface TranscriptionDisplayProps {
  history: Turn[];
  sourceLang: LanguageOption;
  targetLang: LanguageOption;
  isTranslating: boolean;
  toggleFavorite: (turn: Turn) => void;
  isFavorite: (turn: Turn) => boolean;
}

const TranscriptionDisplay: React.FC<TranscriptionDisplayProps> = ({
  history,
  sourceLang,
  targetLang,
  isTranslating,
  toggleFavorite,
  isFavorite,
}) => {
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-6">
      {history.map((turn, index) => {
        const isLastItem = index === history.length - 1;
        const isLive = isTranslating && isLastItem;

        return (
          <div key={turn.id} className="group">
            {turn.input && (
                <div className="flex justify-end">
                <div className={`max-w-xl rounded-lg rounded-br-none bg-[var(--bubble-sent-background)] p-3 text-[var(--bubble-sent-foreground)] transition-opacity ${isLive ? 'opacity-70' : ''}`}>
                    <p className="text-sm font-semibold mb-1">{turn.sourceLang.name}</p>
                    <p>{turn.input}</p>
                </div>
                </div>
            )}
            {turn.output && (
                <div className="flex justify-start items-center mt-2 gap-2">
                <div className={`max-w-xl rounded-lg rounded-bl-none bg-[var(--bubble-received-background)] p-3 text-[var(--bubble-received-foreground)] transition-opacity ${isLive ? 'opacity-70' : ''}`}>
                    <p className="text-sm font-semibold mb-1">{turn.targetLang.name}</p>
                    <p>{turn.output}</p>
                </div>
                {!isLive && (
                    <button
                        onClick={() => toggleFavorite(turn)}
                        className="p-1.5 rounded-full text-gray-500 hover:text-yellow-400 hover:bg-gray-800/50 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                        aria-label="Toggle favorite"
                    >
                    <StarIcon className="w-5 h-5" filled={isFavorite(turn)} />
                    </button>
                )}
                </div>
            )}
          </div>
        );
      })}
      
      {isTranslating && history.length === 0 && (
        <div className="flex justify-end">
             <div className="max-w-xl rounded-lg rounded-br-none bg-[var(--bubble-sent-background)] p-3 text-[var(--bubble-sent-foreground)] opacity-50">
                <p className="text-sm font-semibold mb-1">{sourceLang.name}</p>
                <p>...</p>
            </div>
        </div>
      )}

      <div ref={endOfMessagesRef} />
    </div>
  );
};

export default TranscriptionDisplay;