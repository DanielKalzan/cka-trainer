"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Check, Copy } from "lucide-react";
import CopyButton from "./CopyButton";
import { copyText } from "@/lib/client/clipboard";

function InlineCopy({ text }: { text: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  async function copy() {
    setStatus(await copyText(text) ? "copied" : "failed");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 1800);
  }
  return (
    <button type="button" onClick={copy} title={`Copy ${text}`} aria-label={`Copy ${text}`}
      className="inline-flex items-center gap-1 rounded bg-raised px-1.5 py-0.5 align-baseline font-mono text-[0.85em] text-term-green hover:ring-1 hover:ring-accent focus-visible:outline-2 focus-visible:outline-accent">
      {text}
      {status === "copied" ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3 opacity-60" />}
      <span className="sr-only" aria-live="polite">{status === "copied" ? "Copied" : status === "failed" ? "Copy failed" : ""}</span>
    </button>
  );
}

function CopyablePre({ children }: { children?: React.ReactNode }) {
  const pre = useRef<HTMLPreElement>(null);
  return (
    <div className="relative mb-4 rounded-lg border border-edge bg-term-bg">
      <div className="flex justify-end px-2 pt-1">
        <CopyButton text={() => pre.current?.textContent?.replace(/\n$/, "") ?? ""} />
      </div>
      <pre ref={pre} className="overflow-x-auto px-4 pb-4 font-mono text-[13px] leading-relaxed">{children}</pre>
    </div>
  );
}

/** Renders lesson/scenario markdown with the app's dark styling. */
export default function MarkdownView({ children }: { children: string }) {
  return (
    <ReactMarkdown
      components={{
        h2: (props) => (
          <h2 className="mb-3 mt-8 text-lg font-semibold tracking-tight" {...props} />
        ),
        h3: (props) => (
          <h3 className="mb-2 mt-6 text-base font-semibold" {...props} />
        ),
        p: (props) => <p className="mb-4 leading-relaxed text-ink/90" {...props} />,
        ul: (props) => <ul className="mb-4 list-disc space-y-1.5 pl-5" {...props} />,
        ol: (props) => <ol className="mb-4 list-decimal space-y-1.5 pl-5" {...props} />,
        li: (props) => <li className="leading-relaxed text-ink/90" {...props} />,
        strong: (props) => <strong className="font-semibold text-ink" {...props} />,
        a: (props) => (
          <a className="text-accent underline underline-offset-2" target="_blank" rel="noreferrer" {...props} />
        ),
        table: (props) => (
          <div className="mb-4 overflow-x-auto">
            <table className="w-full border-collapse text-sm" {...props} />
          </div>
        ),
        th: (props) => (
          <th className="border-b border-edge px-3 py-2 text-left font-semibold" {...props} />
        ),
        td: (props) => <td className="border-b border-edge/60 px-3 py-2" {...props} />,
        pre: ({ children }) => <CopyablePre>{children}</CopyablePre>,
        code: ({ className, children, ...rest }) => {
          // Inline code has no language className and no surrounding <pre>
          const isBlock = className?.includes("language-") || String(children).endsWith("\n");
          return isBlock ? (
            <code className={`${className ?? ""} text-term-green`} {...rest}>
              {children}
            </code>
          ) : <InlineCopy text={String(children)} />;
        },
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
