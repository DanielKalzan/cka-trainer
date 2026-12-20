import type { ReactNode } from "react";
import type { Domain } from "@/lib/constants/domains";
import DomainBadge from "@/components/DomainBadge";
import Breadcrumb, { type Crumb } from "@/components/Breadcrumb";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  domain?: Domain;
  breadcrumbs?: Crumb[];
  children?: ReactNode;
}

export default function PageHeader({
  title,
  subtitle,
  domain,
  breadcrumbs,
  children,
}: PageHeaderProps) {
  return (
    <header className="mb-8 space-y-2">
      {breadcrumbs ? <Breadcrumb items={breadcrumbs} /> : null}
      {domain ? <DomainBadge domain={domain} /> : null}
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
      {subtitle ? <p className="max-w-3xl text-sm leading-relaxed text-muted md:text-base">{subtitle}</p> : null}
      {children}
    </header>
  );
}
