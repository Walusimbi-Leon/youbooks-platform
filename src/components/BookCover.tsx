import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { BookRecord } from '../types/books';

interface BookCoverProps {
  book: BookRecord;
  className?: string;
}

export const BookCover: React.FC<BookCoverProps> = ({ book, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const accent = book.coverAccent || '#78350F';

  if (book.coverUrl && !imgFailed) {
    return (
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden rounded-md bg-[#EAE4D7] dark:bg-stone-800 border border-[#DFD7C5] dark:border-stone-800 ${className}`}
      >
        <img
          src={book.coverUrl}
          alt={`Cover of ${book.title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  // Fine-press typographic cloth cover design (no placeholder look)
  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-md border border-black/15 dark:border-white/10 flex flex-col justify-between p-5 select-none ${className}`}
      style={{
        backgroundColor: accent,
        backgroundImage:
          'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.12) 0%, transparent 55%), linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(0,0,0,0.22) 100%)',
      }}
    >
      {/* Subtle spine crease */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-3 w-px bg-white/15"
      />
      <div className="pl-2 pt-1">
        <div className="text-[11px] font-sans uppercase tracking-[0.18em] text-amber-100/75 truncate">
          {book.publisher || 'YouBooks Edition'}
        </div>
      </div>

      <div className="pl-2 my-auto py-4 border-y border-amber-100/20">
        <h3 className="font-serif text-lg sm:text-xl font-medium leading-snug text-[#FBF9F5] line-clamp-4 text-balance">
          {book.title}
        </h3>
        <p className="mt-2.5 text-xs font-sans text-amber-100/80 truncate">
          {book.author}
        </p>
      </div>

      <div className="pl-2 flex items-center justify-between text-[11px] font-mono text-amber-100/70">
        <span>{book.format}</span>
        <BookOpen className="w-3.5 h-3.5 opacity-75" />
      </div>
    </div>
  );
};
