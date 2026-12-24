import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Loader2, Shield, X } from 'lucide-react';
import type { ReaderArticle } from '../core/types';
import { apiFetchReader } from '../hooks/useVantaStore';

interface ReaderModalProps {
  url: string | null;
  language: 'ru' | 'en';
  onClose: () => void;
  onOpenExternal: (url: string) => void;
}

export function ReaderModal({ url, language, onClose, onOpenExternal }: ReaderModalProps) {
  const [article, setArticle] = useState<ReaderArticle | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    setLoading(true);
    setArticle(null);
    apiFetchReader(url)
      .then((res) => {
        if (!cancelled) setArticle(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!url) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="vanta-glass animate-aether-in flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl shadow-obsidian"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <BookOpen className="h-4 w-4 shrink-0 text-aether-accent" />
            <span className="truncate font-mono text-xs text-vanta-muted">{url}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onOpenExternal(url)}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 px-2.5 py-1.5 text-xs text-vanta-muted transition hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{language === 'ru' ? 'Открыть' : 'Open'}</span>
            </button>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-vanta-muted transition hover:bg-white/10 hover:text-white"
              aria-label="Close reader"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-7 py-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-vanta-muted">
              <Loader2 className="h-6 w-6 animate-spin text-aether-accent" />
              <span className="text-sm">
                {language === 'ru' ? 'Очищаю страницу от трекеров и рекламы…' : 'Stripping trackers and formatting article…'}
              </span>
            </div>
          ) : article ? (
            <article className="mx-auto max-w-2xl">
              <div className="mb-3 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-vanta-faint">
                <span>{article.domain}</span>
                <span>·</span>
                <span>{article.readingTimeMin} min read</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Shield className="h-3 w-3" />
                  {article.blockedElements} scripts stripped
                </span>
              </div>
              <h1 className="text-2xl font-semibold leading-tight text-white">{article.title}</h1>
              <div className="mt-5 space-y-4 text-[15px] leading-[1.75] text-slate-300">
                {article.content.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
}
