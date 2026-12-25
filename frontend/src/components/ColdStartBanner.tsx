import { useEffect, useState } from 'react';
import { Loader2, Server } from 'lucide-react';
import { subscribeColdStart, type ColdStartState } from '../api/client';

export function ColdStartBanner() {
  const [state, setState] = useState<ColdStartState>({ isWaking: false, startedAt: null });
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    return subscribeColdStart((next) => {
      setState(next);
      if (next.isWaking && next.startedAt) {
        setElapsedSec(Math.max(0, Math.floor((Date.now() - next.startedAt) / 1000)));
      } else {
        setElapsedSec(0);
      }
    });
  }, []);

  useEffect(() => {
    if (!state.isWaking || !state.startedAt) return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - state.startedAt!) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.isWaking, state.startedAt]);

  if (!state.isWaking) return null;

  return (
    <div
      className="border-b border-amber-200 bg-amber-50/95 px-4 py-2.5 text-amber-900"
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2.5 text-center text-sm">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-700" />
        <Server className="hidden h-4 w-4 shrink-0 text-amber-700 sm:block" />
        <span>
          <strong>Đang khởi động máy chủ, vui lòng chờ…</strong> ({elapsedSec}s) — Máy chủ miễn phí
          trên Render có thể mất 2–3 phút để thức dậy ở request đầu tiên.
        </span>
      </div>
    </div>
  );
}
