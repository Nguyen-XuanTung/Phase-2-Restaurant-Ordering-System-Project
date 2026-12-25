import type { ReactNode } from 'react';
import { ColdStartBanner } from './ColdStartBanner';
import { Navbar } from './Navbar';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-espresso">
      <Navbar />
      <ColdStartBanner />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <footer className="border-t border-warm-border bg-white/70 py-5 text-center text-xs text-muted">
        <div className="mx-auto max-w-6xl px-4">
          ByteMe — Hệ thống đặt món nhà hàng • Thời gian hiển thị theo múi giờ Việt Nam
          (Asia/Ho_Chi_Minh)
        </div>
      </footer>
    </div>
  );
}
