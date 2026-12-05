import React, { useState } from 'react';
import { ExternalLink, Heart, X } from 'lucide-react';
import { SupportDeveloper3DWidget } from '../support-developer-3d-widget/SupportDeveloper3DWidget';
import type { SupportMotionMode } from '../support-developer-3d-widget/support-developer-3d.js';

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MOTION_MODES: { id: SupportMotionMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'wave', label: 'Wave' },
  { id: 'heartbeat', label: 'Heartbeat' },
  { id: 'hover', label: 'Hover' },
  { id: 'ripple', label: 'Ripple' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'shimmer', label: 'Shimmer' },
  { id: 'tilt', label: 'Tilt' },
];

export const SupportModal: React.FC<SupportModalProps> = ({ isOpen, onClose }) => {
  const [motionMode, setMotionMode] = useState<SupportMotionMode>('auto');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-[#FBF9F5] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 p-6 sm:p-7 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#78716C] dark:text-stone-400">
              Support SGSS & YouBooks
            </p>
            <h2
              id="support-modal-title"
              className="mt-1 font-serif text-2xl font-medium text-[#1C1917] dark:text-[#EDEAE4]"
            >
              Support the Developer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support dialog"
            className="p-1.5 rounded-lg text-[#78716C] hover:text-[#1C1917] dark:hover:text-[#EDEAE4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="w-full h-[210px] rounded-lg bg-[#111215] border border-[#E5DEC9] dark:border-stone-800 overflow-hidden">
          <SupportDeveloper3DWidget
            motionMode={motionMode}
            speed={1.0}
            intensity={1.0}
            background="transparent"
            showStudioFloor={true}
            enableOrbit={true}
            enableSoundFeedback={true}
            masterVolume={70}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MOTION_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMotionMode(m.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                motionMode === m.id
                  ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                  : 'border-[#E5DEC9] dark:border-stone-700 text-[#78716C] dark:text-stone-300 hover:text-[#1C1917] dark:hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <p className="text-sm text-[#44403C] dark:text-stone-300 leading-relaxed">
          YouBooks is built and maintained independently. If this open reading room helps your study
          and daily reading, you can support ongoing development and hosting directly.
        </p>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5DEC9] dark:border-stone-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#D6CEBE] dark:border-stone-700 text-[#1C1917] dark:text-[#EDEAE4] cursor-pointer"
          >
            Close
          </button>
          <a
            href="https://donate-to-sgss.walusimbileon1.workers.dev/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12] transition-colors"
          >
            <Heart className="w-4 h-4" />
            <span>Support SGSS</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
