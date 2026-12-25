import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Loader2, X } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="chrome-surface animate-aether-in flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex min-w-0 items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0 chrome-text-muted" />
            <span className="truncate text-xs chrome-text-muted">{url}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onOpenExternal(url)}
              className="chrome-input chrome-hover flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{language === 'ru' ? 'Открыть сайт' : 'Open site'}</span>
            </button>
            <button onClick={onClose} className="chrome-hover flex h-8 w-8 items-center justify-center rounded-lg chrome-text-muted" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-6 py-6 sm:px-10">
          {loading ? (
            <div className="flex items-center justify-center gap-2.5 py-16 text-sm chrome-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{language === 'ru' ? 'Загрузка статьи…' : 'Loading article…'}</span>
            </div>
          ) : article ? (
            <article className="mx-auto max-w-2xl">
              <div className="mb-2 text-xs chrome-text-muted">
                {article.domain} · {article.readingTimeMin} {language === 'ru' ? 'мин чтения' : 'min read'}
              </div>
              <h1 className="text-2xl font-semibold leading-tight chrome-text">{article.title}</h1>
              <div className="mt-5 space-y-4 text-[15px] leading-[1.72] chrome-text-secondary">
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
