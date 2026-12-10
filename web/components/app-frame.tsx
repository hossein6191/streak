"use client";

// The calendar on the wall: a nail, the wire binding, the red month band with the site's name and the pages as
// tabs, and the sheet below it where each page is drawn.

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { WalletButton, WrongChainBanner } from "@/components/wallet";
import { addressUrl } from "@/lib/chain";
import { REPO_URL, contractAddress } from "@/lib/config";
import { short } from "@/lib/format";

const NAV: { href: string; label: string }[] = [
  { href: "/", label: "Try it" },
  { href: "/streaks", label: "Every streak" },
  { href: "/mine", label: "Mine" },
  { href: "/start", label: "Start a streak" },
  { href: "/how", label: "How it judges" },
];

const current = (path: string, href: string) =>
  href === "/" ? path === "/" : href === "/streaks" ? path.startsWith("/streaks") || path.startsWith("/streak/") : path.startsWith(href);

export function AppFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1080px] flex-col px-2 pt-5 pb-12 sm:px-5">
      <div className="nail" aria-hidden="true" />
      <div className="calendar flex flex-1 flex-col">
        <div className="binding" aria-hidden="true" />
        <header className="month px-4 pt-3 pb-2 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="flex items-baseline gap-3 text-white no-underline" aria-label="Streak, try it">
              <span className="head text-[46px] leading-none font-extrabold tracking-wide uppercase" style={{ fontFamily: "var(--font-head)" }}>
                Streak
              </span>
              <span className="hidden text-[15px] italic opacity-90 sm:inline">write every day, or your stake goes to a cause</span>
            </Link>
            <WalletButton />
          </div>
          <nav aria-label="Pages" className="mt-2 flex gap-x-5 gap-y-1 overflow-x-auto [scrollbar-width:none]">
            {NAV.map((t) => (
              <Link key={t.href} href={t.href} className="nav-word no-underline" aria-current={current(path, t.href) ? "page" : undefined}>
                {t.label}
              </Link>
            ))}
          </nav>
        </header>
        <WrongChainBanner />
        <main id="main" className="flex-1 px-4 pt-6 pb-8 sm:px-8">
          {children}
        </main>
        <footer className="sheet grid gap-2 px-4 py-3 text-[13.5px] text-ink-2 sm:grid-cols-[1fr_auto] sm:px-8">
          <p>Judged by the validators of GenLayer Studio, chain 61999. Test GEN only.</p>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
            <a className="link mono text-[12px]" href={addressUrl(contractAddress())} target="_blank" rel="noreferrer">
              contract {short(contractAddress())}
            </a>
            {REPO_URL && (
              <a className="link" href={REPO_URL} target="_blank" rel="noreferrer">
                source
              </a>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
