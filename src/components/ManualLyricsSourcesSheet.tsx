import React, { useState } from 'react';
import { ArrowLeft, Check, GripVertical } from 'lucide-react';
import type { LyricsProviderId, LyricsSourceConfig } from '../types/media';

interface ManualLyricsSourcesSheetProps {
  sources: LyricsSourceConfig[];
  onClose: () => void;
  onToggleSource: (id: LyricsProviderId) => void;
  onReorderSources: (fromIndex: number, toIndex: number) => void;
}

export const ManualLyricsSourcesSheet: React.FC<ManualLyricsSourcesSheetProps> = ({
  sources,
  onClose,
  onToggleSource,
  onReorderSources,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manual lyrics sources"
      data-testid="manual-lyrics-sources-screen"
      className="fixed inset-0 z-[60] flex flex-col bg-black text-white overflow-y-auto"
    >
      <header className="sticky top-0 z-10 flex items-center gap-4 bg-black/95 px-4 py-4 backdrop-blur-md">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back from manual lyrics sources"
          className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h2 className="font-slab text-2xl font-normal tracking-tight text-white">
          Manual lyrics sources
        </h2>
      </header>

      <div className="mx-auto w-full max-w-2xl flex-1 pb-32">
        {sources.map((source, idx) => {
          const isDropTarget = overIdx === idx && dragIdx !== null && dragIdx !== idx;
          return (
            <div
              key={source.id}
              draggable
              data-testid={`lyrics-source-row-${source.id}`}
              onDragStart={() => {
                setDragIdx(idx);
                setOverIdx(idx);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (overIdx !== idx) setOverIdx(idx);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== idx) {
                  onReorderSources(dragIdx, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              className={`flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-5 transition-colors ${
                isDropTarget ? 'bg-white/[0.08]' : 'bg-[#09090B]/70'
              }`}
            >
              <button
                type="button"
                aria-label={`Reorder ${source.name} (press Arrow Up or Down)`}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && idx > 0) {
                    e.preventDefault();
                    onReorderSources(idx, idx - 1);
                  } else if (e.key === 'ArrowDown' && idx < sources.length - 1) {
                    e.preventDefault();
                    onReorderSources(idx, idx + 1);
                  }
                }}
                onClick={() => {
                  if (idx > 0) onReorderSources(idx, idx - 1);
                }}
                className="flex h-10 w-7 shrink-0 cursor-grab items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 active:cursor-grabbing"
              >
                <GripVertical className="h-5 w-5" />
              </button>

              <div className="min-w-0 flex-1 pr-2">
                <div className="font-slab text-[17px] font-medium leading-snug text-white">
                  {source.name}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">
                  {source.description}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={source.enabled}
                aria-label={`Toggle ${source.name}`}
                data-testid={`lyrics-source-toggle-${source.id}`}
                onClick={() => onToggleSource(source.id)}
                className={`relative flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors duration-200 ${
                  source.enabled
                    ? 'bg-[#D4D7D5]'
                    : 'border-2 border-zinc-500 bg-zinc-900'
                }`}
              >
                <span
                  className={`flex items-center justify-center rounded-full transition-all duration-200 ${
                    source.enabled
                      ? 'h-6 w-6 translate-x-6 bg-[#27292A] text-[#D4D7D5]'
                      : 'h-4 w-4 translate-x-0.5 bg-zinc-400 text-transparent'
                  }`}
                >
                  {source.enabled && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
