"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ExternalLink, Eye, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui";
import { documentLabel, fetchDocumentPreview, type VerificationDocument } from "@/services/verification";

export function DocumentPreview({ doc }: { doc: VerificationDocument }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" aria-haspopup="dialog" aria-label={"View " + doc.filename}
        onClick={() => setOpen(true)}>
        <Eye className="mr-1.5 h-4 w-4" aria-hidden />View
      </Button>
      {open && doc.mediaId && (
        <PreviewDialog key={doc.id} doc={doc} mediaId={doc.mediaId} dismiss={() => setOpen(false)} />
      )}
    </>
  );
}

function PreviewDialog({ doc, mediaId, dismiss }: {
  doc: VerificationDocument;
  mediaId: string;
  dismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [file, setFile] = useState<Awaited<ReturnType<typeof fetchDocumentPreview>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    let active = true;
    fetchDocumentPreview(mediaId).then(
      (result) => { if (active) setFile(result); },
      () => { if (active) setFailed(true); },
    );
    return () => {
      active = false;
      element.close();
    };
  }, [mediaId]);

  return (
    <dialog ref={dialog} aria-labelledby={title} onCancel={dismiss}
      onClick={(event) => { if (event.target === event.currentTarget) dismiss(); }}
      className="fixed inset-0 m-auto w-[94vw] max-w-4xl overflow-hidden rounded-2xl bg-white p-0 shadow-xl backdrop:bg-slate-950/60">
      <header className="flex items-center gap-4 border-b border-neutral-200 p-4">
        <div className="min-w-0 flex-1">
          <h2 id={title} className="font-bold text-kampmax-navy">{documentLabel(doc.type)}</h2>
          <p className="truncate text-xs text-neutral-500">{doc.filename}</p>
        </div>
        <button type="button" aria-label="Close preview" className="rounded-full p-2 hover:bg-neutral-100" onClick={dismiss}>
          <X className="h-5 w-5" />
        </button>
      </header>
      <div className="relative grid h-[65dvh] place-items-center bg-slate-100">
        {failed ? (
          <p role="alert" className="p-6 text-sm">Couldn’t preview this document. Close and try again.</p>
        ) : (
          <>
            {!loaded && <span role="status" className="absolute flex items-center gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />Loading preview…
            </span>}
            {file && (file.pdf ? (
              <iframe src={file.url} title={doc.filename} referrerPolicy="no-referrer"
                className="relative h-full w-full" onLoad={() => setLoaded(true)} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file.url} alt={doc.filename} referrerPolicy="no-referrer"
                className="relative max-h-[65dvh] max-w-full object-contain" onLoad={() => setLoaded(true)}
                onError={() => setFailed(true)} />
            ))}
          </>
        )}
      </div>
      {file && (
        <footer className="flex justify-end p-4">
          <a href={file.url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-kampmax-blue">
            Open in new tab <ExternalLink className="h-4 w-4" />
          </a>
        </footer>
      )}
    </dialog>
  );
}
