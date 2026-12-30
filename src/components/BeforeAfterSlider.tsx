import { useCallback, useRef, useState } from 'react';
import { Columns2, MoveHorizontal, SlidersHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  altText?: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = 'Before (Reported)',
  afterLabel = 'After (Repaired)',
  altText = 'Campus maintenance issue comparison',
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);
  const [viewMode, setViewMode] = useState<'slider' | 'side'>('slider');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, Math.round(pct * 10) / 10)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) {
      draggingRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already released
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">
          {viewMode === 'slider'
            ? 'Drag the handle left or right to compare reported vs. completed work.'
            : 'Viewing reported and completed photos side by side.'}
        </p>
        <div
          role="group"
          aria-label="Comparison view mode"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium"
        >
          <button
            type="button"
            onClick={() => setViewMode('slider')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors ${
              viewMode === 'slider'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Slider
          </button>
          <button
            type="button"
            onClick={() => setViewMode('side')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors ${
              viewMode === 'side'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            Side-by-Side
          </button>
        </div>
      </div>

      {viewMode === 'slider' ? (
        <div className="space-y-2">
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative w-full aspect-[16/10] max-h-[420px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900 select-none touch-none cursor-ew-resize"
          >
            {/* After (base layer) */}
            <img
              src={afterUrl}
              alt={`${altText} — ${afterLabel}`}
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover"
            />

            {/* Before (clipped overlay) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
            >
              <img
                src={beforeUrl}
                alt={`${altText} — ${beforeLabel}`}
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover"
              />
            </div>

            {/* Corner Labels */}
            <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
              {beforeLabel}
            </span>
            <span className="pointer-events-none absolute top-3 right-3 rounded-md bg-emerald-700/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
              {afterLabel}
            </span>

            {/* Vertical Divider & Handle */}
            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(15,23,42,0.45)]"
              style={{ left: `${position}%`, transform: 'translateX(-50%)' }}
            >
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white border-2 border-indigo-700 shadow-lg flex items-center justify-center text-indigo-700">
                <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 px-1">
            <span className="text-[11px] font-medium text-slate-500 shrink-0">Before</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(position)}
              onChange={(e) => setPosition(Number(e.target.value))}
              aria-label="Adjust before and after photo comparison slider"
              className="w-full accent-indigo-700"
            />
            <span className="text-[11px] font-medium text-emerald-700 shrink-0">After</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
            <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-700">
              {beforeLabel}
            </div>
            <img
              src={beforeUrl}
              alt={`${altText} — ${beforeLabel}`}
              className="w-full h-56 object-cover bg-white"
            />
          </div>
          <div className="rounded-xl overflow-hidden border border-emerald-200 bg-emerald-50/30">
            <div className="px-3 py-1.5 bg-emerald-50 border-b border-emerald-200 text-xs font-semibold text-emerald-800">
              {afterLabel}
            </div>
            <img
              src={afterUrl}
              alt={`${altText} — ${afterLabel}`}
              className="w-full h-56 object-cover bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
