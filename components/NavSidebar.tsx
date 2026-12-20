"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen, ChevronDown, FileQuestion, Flame, LayoutDashboard,
  Menu, Terminal, Timer, User, X, Zap,
} from "lucide-react";
import { currentStreak } from "@/lib/gamification/streak";
import { levelProgress } from "@/lib/gamification/xp";
import { useProgressStore } from "@/store/useProgressStore";

const NAV_GROUPS = [
  { label: "Workspace", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }] },
  { label: "Training", items: [
    { href: "/learn", label: "Learn", icon: BookOpen },
    { href: "/practice", label: "Practice", icon: Terminal },
    { href: "/exam", label: "Mock Exam", icon: Timer },
  ] },
  { label: "Resources", items: [
    { href: "/cheatsheet", label: "Cheatsheet", icon: FileQuestion },
    { href: "/profile", label: "Profile", icon: User },
  ] },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" :
    pathname === href || pathname.startsWith(href + "/") ||
    (href === "/learn" && pathname.startsWith("/quiz/"));
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3 rounded-lg font-semibold" aria-label="CKA Trainer home">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-term-green/10 text-term-green">
        <Terminal className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="font-mono text-sm tracking-tight">cka<span className="text-term-green">-trainer</span></span>
    </Link>
  );
}

function Navigation({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <div className="mb-2 px-3 text-xs font-medium text-muted">{group.label}</div>
          <div className="space-y-1">
            {group.items.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link key={href} href={href} onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${active ? "bg-accent/15 text-accent" : "text-muted hover:bg-raised hover:text-ink"}`}>
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function ProgressSummary() {
  const xp = useProgressStore((s) => s.xp);
  const dates = useProgressStore((s) => s.activityDates);
  const { level, ratio } = levelProgress(xp);
  const streak = currentStreak(dates);
  return (
    <Link href="/profile" className="block rounded-xl bg-raised p-3 transition-colors hover:bg-edge">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span className="flex items-center gap-1.5 text-accent"><Zap className="h-4 w-4" /> Level {level}</span>
        <span className="flex items-center gap-1.5 text-warning"><Flame className="h-4 w-4" /> {streak}d</span>
      </div>
      <div role="progressbar" aria-label="Progress to next level" aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-edge">
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
      <div className="mt-1.5 text-xs text-muted">{xp} XP earned</div>
    </Link>
  );
}

function MobileNavigation({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const current = NAV_GROUPS.flatMap((g) => g.items).find((item) => isActive(pathname, item.href));
  return (
    <div className="border-b border-edge bg-surface md:hidden">
      <div className="flex min-h-16 items-center justify-between gap-3 px-4">
        <Brand />
        <button type="button" aria-expanded={open} aria-controls="mobile-navigation"
          onClick={() => setOpen(!open)}
          className="flex min-h-11 items-center gap-2 rounded-lg border border-edge px-3 text-sm text-ink">
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          {current?.label ?? "Menu"}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && <div id="mobile-navigation" className="max-h-[65vh] space-y-4 overflow-y-auto border-t border-edge p-4">
        <Navigation pathname={pathname} onNavigate={() => setOpen(false)} />
        <ProgressSummary />
      </div>}
    </div>
  );
}

export default function NavSidebar() {
  const pathname = usePathname();
  return (
    <>
      <MobileNavigation key={pathname} pathname={pathname} />
      <aside className="hidden h-full w-60 shrink-0 flex-col border-r border-edge bg-surface md:flex">
        <div className="border-b border-edge px-5 py-5"><Brand /></div>
        <div className="flex-1 overflow-y-auto px-3 py-6"><Navigation pathname={pathname} /></div>
        <div className="border-t border-edge p-3"><ProgressSummary /></div>
      </aside>
    </>
  );
}
