"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

interface Props {
  chart: string;
  id: string;
  className?: string;
}

let mermaidReady = false;

export function MermaidDiagram({ chart, id, className = "" }: Props) {
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string>("");

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { default: mermaid } = await import("mermaid");
        if (!mermaidReady) {
          mermaid.initialize({
            startOnLoad: false,
            theme: "base",
            darkMode: true,
            themeVariables: {
              background: "transparent",
              primaryColor: "#1F3C88",
              primaryTextColor: "#F1F5F9",
              primaryBorderColor: "#3D5A9E",
              lineColor: "#64748B",
              secondaryColor: "#1E293B",
              tertiaryColor: "#0F172A",
              noteBorderColor: "#334155",
              noteTextColor: "#94A3B8",
              fontFamily: "Inter, ui-sans-serif, sans-serif",
              fontSize: "13px",
              edgeLabelBackground: "#1E293B",
              clusterBkg: "#1E293B",
              clusterBorder: "#334155",
              titleColor: "#F1F5F9",
            },
          });
          mermaidReady = true;
        }
        const uid = `mermaid-${id}-${Math.random().toString(36).slice(2)}`;
        const { svg: rendered } = await mermaid.render(uid, chart);
        if (mounted) setSvg(rendered);
      } catch (e) {
        if (mounted) setError(String(e));
      }
    })();
    return () => { mounted = false; };
  }, [chart, id]);

  if (error) {
    return (
      <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 text-xs text-red-400">
        Diagram error: {error}
      </div>
    );
  }

  if (!svg) {
    return (
      <div className={`flex items-center justify-center rounded-xl bg-white/3 border border-white/8 h-48 ${className}`}>
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div
      className={`mermaid-wrap overflow-x-auto rounded-xl bg-white/3 border border-white/8 p-4 ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
