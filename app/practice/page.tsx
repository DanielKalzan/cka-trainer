import { Terminal as TerminalIcon } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import ContentCard from "@/components/ContentCard";
import DomainBadge from "@/components/DomainBadge";
import DoneCheck from "@/components/gamification/DoneCheck";
import SandboxTerminal from "@/components/terminal/SandboxTerminal";
import { DOMAINS } from "@/lib/constants/domains";
import { getExercises } from "@/lib/content/registry";

export default function PracticePage() {
  return (
    <>
      <PageHeader title="Practice Sandbox"
        subtitle="Free-form kubectl terminal against a real local kind cluster. No grading, no stakes." />
      <nav aria-label="Practice sections" className="mb-5 flex flex-wrap gap-2">
        <a href="#sandbox" className="rounded-full border border-edge bg-surface px-4 py-2 text-sm text-muted hover:text-ink">Sandbox terminal</a>
        <a href="#exercises" className="rounded-full border border-edge bg-surface px-4 py-2 text-sm text-muted hover:text-ink">Scripted exercises</a>
      </nav>
      <section id="sandbox" className="scroll-mt-4"><SandboxTerminal /></section>
      <section id="exercises" className="mt-10 scroll-mt-4 space-y-8">
        <h2 className="text-xl font-semibold">Scripted exercises</h2>
        {DOMAINS.map((domain) => {
          const exercises = getExercises(domain.id);
          if (!exercises.length) return null;
          return (
            <section key={domain.id}>
              <div className="mb-4"><DomainBadge domain={domain} /></div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {exercises.map((ex) => (
                  <ContentCard key={ex.id} href={`/practice/${domain.id}/${ex.id}`}
                    title={ex.title} color="#3fdc97" icon={<TerminalIcon className="h-5 w-5" />}
                    meta={<div className="flex flex-wrap items-center gap-2 border-t border-edge pt-3">
                      <span className="capitalize">{ex.difficulty}</span><span aria-hidden="true">·</span>
                      <span>{ex.points} pts</span><DoneCheck type="exercise" id={ex.id} />
                    </div>} />
                ))}
              </div>
            </section>
          );
        })}
      </section>
    </>
  );
}
