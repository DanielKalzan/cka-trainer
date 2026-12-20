import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

interface ContentCardProps {
  href: string;
  title: string;
  description?: string;
  icon: ReactNode;
  color?: string;
  meta?: ReactNode;
}

export default function ContentCard({ href, title, description, icon, color = "#4f8ff7", meta }: ContentCardProps) {
  return (
    <Link href={href}
      className="group flex h-full min-w-0 flex-col rounded-2xl border border-edge bg-surface p-5 transition-colors hover:border-faint hover:bg-raised/60">
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{ color, backgroundColor: color + "1a" }} aria-hidden="true">{icon}</span>
        <ArrowUpRight className="h-4 w-4 text-muted transition-colors group-hover:text-accent" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold leading-snug text-ink">{title}</h3>
      {description && <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>}
      {meta && <div className="mt-auto pt-4 text-xs text-muted">{meta}</div>}
    </Link>
  );
}
