import { Clock, FileQuestion, Terminal } from "lucide-react";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import ContentCard from "@/components/ContentCard";
import DoneCheck from "@/components/gamification/DoneCheck";
import { getDomain } from "@/lib/constants/domains";
import { getExercises, getLessons, getQuiz } from "@/lib/content/registry";

interface Props {
  params: Promise<{ domain: string }>;
}

export default async function DomainPage({ params }: Props) {
  const { domain: domainSlug } = await params;
  const domain = getDomain(domainSlug);
  if (!domain) notFound();
  const lessons = getLessons(domain.id);
  const exercises = getExercises(domain.id);
  const quiz = getQuiz(domain.id);

  return (
    <>
      <PageHeader title={domain.name} subtitle={domain.tagline} domain={domain}
        breadcrumbs={[{ label: "Learn", href: "/learn" }, { label: domain.shortName }]} />
      {lessons.length === 0 && exercises.length === 0 && quiz.length === 0 ? (
        <div className="rounded-xl border border-dashed border-edge p-8 text-center text-sm text-muted">
          No content for this domain yet.
        </div>
      ) : (
        <div className="space-y-10">
          {lessons.length > 0 && <section>
            <h2 className="mb-4 text-xl font-semibold">Lessons</h2>
            <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {lessons.map((lesson, i) => (
                <li key={lesson.id}>
                  <ContentCard href={`/learn/${domain.id}/${lesson.id}`} title={lesson.title}
                    color={domain.color} icon={<span className="font-mono text-sm">{String(i + 1).padStart(2, "0")}</span>}
                    meta={<div className="flex items-center gap-2 border-t border-edge pt-3">
                      <Clock className="h-3.5 w-3.5" /> {lesson.estMinutes} min
                      <DoneCheck type="lesson" id={lesson.id} />
                    </div>} />
                </li>
              ))}
            </ol>
          </section>}
          {exercises.length > 0 && <section>
            <h2 className="mb-4 text-xl font-semibold">Terminal exercises</h2>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {exercises.map((ex) => (
                <li key={ex.id}>
                  <ContentCard href={`/practice/${domain.id}/${ex.id}`} title={ex.title}
                    color="#3fdc97" icon={<Terminal className="h-5 w-5" />}
                    meta={<div className="flex flex-wrap items-center gap-2 border-t border-edge pt-3">
                      <span className="capitalize">{ex.difficulty}</span> · {ex.points} pts · ~{Math.round(ex.timeBudgetSeconds / 60)} min
                      <DoneCheck type="exercise" id={ex.id} />
                    </div>} />
                </li>
              ))}
            </ul>
          </section>}
          {quiz.length > 0 && <section>
            <h2 className="mb-4 text-xl font-semibold">Check your knowledge</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <ContentCard href={`/quiz/${domain.id}`} title="Concept quiz" color="#4f8ff7"
                icon={<FileQuestion className="h-5 w-5" />} meta={`${quiz.length} questions`} />
            </div>
          </section>}
        </div>
      )}
    </>
  );
}
