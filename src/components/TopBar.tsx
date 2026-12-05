import React from 'react';
import { SupportDeveloper3DWidget } from '../support-developer-3d-widget/SupportDeveloper3DWidget';

export type ActiveTab = 'library' | 'reading' | 'annotations' | 'about';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'library', label: 'Library' },
    { id: 'reading', label: 'Reading Now' },
    { id: 'annotations', label: 'Annotations' },
    { id: 'about', label: 'Editions' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5DEC9] dark:border-stone-800 bg-[#FBF9F5]/95 dark:bg-[#111215]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('library')}
          className="font-serif text-2xl font-semibold tracking-tight text-[#1C1917] dark:text-[#EDEAE4] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412] rounded"
        >
          YouBooks
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412] rounded ${
                  isActive
                    ? 'text-[#1C1917] dark:text-[#EDEAE4]'
                    : 'text-[#78716C] dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-[#EDEAE4]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-0 h-0.5 bg-[#9A3412] dark:bg-amber-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Direct Support Developer 3D Widget link */}
        <a
          href="https://donate-to-sgss.pages.dev/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Support Developer — Donate to SGSS"
          title="Donate to SGSS"
          className="block w-[144px] h-[58px] shrink-0 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
        >
          <SupportDeveloper3DWidget
            motionMode="auto"
            speed={1.0}
            intensity={1.0}
            background="transparent"
            showStudioFloor={false}
            enableOrbit={false}
            enableSoundFeedback={true}
            masterVolume={60}
          />
        </a>
      </div>

      {/* Compact mobile nav bar */}
      <nav
        className="flex md:hidden items-center justify-around border-t border-[#E5DEC9]/70 dark:border-stone-800/80 px-2 py-1.5"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 rounded transition-colors ${
                isActive
                  ? 'text-[#9A3412] dark:text-amber-400 underline underline-offset-4'
                  : 'text-[#78716C] dark:text-stone-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
