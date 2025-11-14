import React from 'react';
import type { Favorite } from '../types.ts';
import StarIcon from './icons/StarIcon.tsx';

interface FavoritesListProps {
  favorites: Favorite[];
  removeFavorite: (id: string) => void;
}

const FavoritesList: React.FC<FavoritesListProps> = ({ favorites, removeFavorite }) => {
  if (favorites.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-[var(--muted-foreground)] text-center p-4">
        <StarIcon className="w-16 h-16 mb-4" filled={false} />
        <h2 className="text-xl font-semibold text-[var(--foreground)]">No Favorites Yet</h2>
        <p>Your saved translations will appear here.</p>
        <p className="mt-2 text-sm">Tap the star icon next to a translation to save it.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      <h2 className="text-xl font-semibold text-[var(--foreground)] px-2">Favorites</h2>
      {favorites.map((fav) => (
        <div key={fav.id} className="bg-[var(--card-background)] rounded-lg p-4 relative group transition-colors hover:bg-[var(--tab-hover-background)] border border-[var(--border)]">
          <div className="flex justify-between items-start">
            <div className="flex-1 pr-4">
              <p className="text-sm font-semibold text-blue-400 mb-1">{fav.sourceLang.name}</p>
              <p className="text-[var(--muted-foreground)] mb-3">{fav.sourceText}</p>
              <p className="text-sm font-semibold text-[var(--muted-foreground)] mb-1">{fav.targetLang.name}</p>
              <p className="text-[var(--foreground)]">{fav.targetText}</p>
            </div>
            <button
              onClick={() => removeFavorite(fav.id)}
              className="p-2 text-yellow-400 hover:text-yellow-300 transition-colors opacity-50 group-hover:opacity-100 focus:opacity-100"
              aria-label="Remove from favorites"
            >
              <StarIcon className="w-6 h-6" filled />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default FavoritesList;