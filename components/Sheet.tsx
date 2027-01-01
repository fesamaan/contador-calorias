"use client";
import { useEffect, useRef } from "react";

export default function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet-body">
        <header className="row between"><h2>{title}</h2><button className="ghost" onClick={onClose}>Fechar</button></header>
        {children}
      </div>
    </dialog>
  );
}
