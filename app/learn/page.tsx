import PageHeader from "@/components/PageHeader";
import ContentCard from "@/components/ContentCard";
import { DOMAINS } from "@/lib/constants/domains";
import { getLessons } from "@/lib/content/registry";

export default function LearnPage() {
  return (
    <>
      <PageHeader title="Learning Path" subtitle="Five domains, weighted like the real exam. Start anywhere." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {DOMAINS.map((domain) => {
          const Icon = domain.icon;
          return (
            <ContentCard key={domain.id} href={`/learn/${domain.id}`} title={domain.name}
              description={domain.tagline} color={domain.color} icon={<Icon className="h-5 w-5" />}
              meta={<div className="flex flex-wrap items-center justify-between gap-2 border-t border-edge pt-3">
                <span>{getLessons(domain.id).length} lessons</span>
                <span className="font-mono">{Math.round(domain.weight * 100)}% of exam</span>
              </div>} />
          );
        })}
      </div>
    </>
  );
}
