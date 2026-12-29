import React, { useState, useRef, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { uploadDocumentWithoutNER, getLatestLocalDocument, deleteDocument } from './api.js';
import DocumentView from './pages/DocumentView.jsx';
import TopHeaderBar from './components/TopHeaderBar.jsx';
import { AnnotationProvider } from './context/AnnotationContext.jsx';

export default function App() {
  const [current, setCurrent] = useState(null);
  const [savedSession, setSavedSession] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const fileInputRef = useRef(null);

  // Check if a previous local IndexedDB session exists so a refresh never loses work.
  useEffect(() => {
    let alive = true;
    getLatestLocalDocument().then((doc) => {
      if (alive && doc) setSavedSession(doc);
    });
    return () => {
      alive = false;
    };
  }, []);

  /*
   * Uploads the file without queuing model inference and opens it straight into
   * the workspace (validation for pipeline-tagged files, manual annotation for
   * raw passages, or resuming any already-saved annotations).
   */
  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;

    setLoading(true);
    setError('');
    try {
      const doc = await uploadDocumentWithoutNER(file);
      setCurrent(doc);
      setPreviewMode(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDocChange = (updatedDoc) => {
    setCurrent(updatedDoc);
  };

  const triggerUploadModal = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <AnnotationProvider>
      <div className="flex min-h-screen flex-col">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.jsonl,application/json,application/x-jsonlines,text/plain"
          className="hidden"
          onChange={onFile}
          disabled={loading}
        />

        <TopHeaderBar
          doc={current}
          onOpenUpload={triggerUploadModal}
          onTogglePreview={() => setPreviewMode(!previewMode)}
          isPreviewOpen={previewMode}
        />

        {error && (
          <div className="mx-auto w-full max-w-[1560px] px-5 pt-5 lg:px-8">
            <div className="rounded-md border-l-2 border-hand bg-sheet px-4 py-3 text-[13px] text-ink">
              {error}
            </div>
          </div>
        )}

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 px-4 backdrop-blur-sm"
          >
            <div className="flex items-center gap-2.5 rounded-md border border-rule bg-sheet px-6 py-4 shadow-[0_24px_60px_-24px_rgba(28,38,33,0.45)]">
              <Loader2 className="h-4 w-4 animate-spin text-ink-soft" aria-hidden="true" />
              <p className="font-serif text-[17px] text-ink">Processing...</p>
            </div>
          </div>
        )}

        {current ? (
          <DocumentView
            key={current._id}
            doc={current}
            onChange={handleDocChange}
            onOpenUpload={triggerUploadModal}
            previewMode={previewMode}
          />
        ) : (
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-16">
            <div className="rounded-md border border-rule bg-sheet px-7 py-9">
              <h1 className="font-serif text-[28px] leading-tight tracking-tight text-ink">
                Mark up an advisory, one line at a time
              </h1>
              <p className="mt-2.5 max-w-[46ch] text-[13.5px] leading-relaxed text-ink-soft">
                Open a JSON or JSONL file of agricultural text and mark up the entities, or open a
                file the pipeline has already tagged and validate what it found.
              </p>
              <button
                type="button"
                onClick={triggerUploadModal}
                className="mt-6 rounded-md bg-ink px-4 py-2 text-[13px] font-medium text-paper transition hover:bg-ink/90"
              >
                Open a file
              </button>
              <p className="mt-3 text-[11.5px] text-ink-faint">
                Takes <span className="font-mono">.json</span> and{' '}
                <span className="font-mono">.jsonl</span> files. Processed locally in your browser.
              </p>

              {savedSession && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5">
                  <div className="min-w-0">
                    <p className="text-[12px] text-ink-faint">Last saved session</p>
                    <p className="truncate text-[13px] font-medium text-ink" title={savedSession.filename}>
                      {savedSession.filename}
                    </p>
                    <p className="font-mono text-[11.5px] tabular-nums text-ink-soft">
                      {(savedSession.segments?.length || 0).toLocaleString()} passages
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrent(savedSession);
                        setPreviewMode(false);
                      }}
                      className="rounded-md border border-ink bg-sheet px-3 py-1.5 text-[12.5px] font-medium text-ink transition hover:bg-paper"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteDocument(savedSession._id).catch(() => {});
                        setSavedSession(null);
                      }}
                      className="rounded-md px-2 py-1.5 text-[12px] text-ink-faint transition hover:text-hand"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AnnotationProvider>
  );
}
