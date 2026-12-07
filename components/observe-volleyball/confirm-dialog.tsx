"use client"

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { HelpCircle, Trash2, Undo2 } from "lucide-react"

export type ConfirmOptions = {
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: "default" | "danger" | "undo"
}

type Pending = ConfirmOptions & { resolve: (accepted: boolean) => void }

const icons = { default: HelpCircle, danger: Trash2, undo: Undo2 }

function ConfirmDialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (accepted: boolean) => void }) {
  const titleId = useId()
  const messageId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const tone = options.tone ?? "default"
  const Icon = icons[tone]

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    cancelRef.current?.focus()
    return () => previous?.focus?.()
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") { event.stopPropagation(); onAnswer(false); return }
    if (event.key !== "Tab") return
    const first = cancelRef.current
    const last = confirmRef.current
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
  }

  return (
    <div className="obs-confirm-backdrop" onKeyDown={onKeyDown} onPointerDown={event => { if (event.target === event.currentTarget) onAnswer(false) }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId} className={`obs-confirm obs-confirm-${tone}`}>
        <div className="obs-confirm-icon" aria-hidden="true"><Icon size={26} /></div>
        <h2 id={titleId} className="obs-confirm-title">{options.title}</h2>
        <p id={messageId} className="obs-confirm-message">{options.message}</p>
        <div className="obs-confirm-actions">
          <button ref={cancelRef} type="button" className="button" onClick={() => onAnswer(false)}>{options.cancelLabel ?? "Cancelar"}</button>
          <button ref={confirmRef} type="button" className="button primary obs-confirm-accept" onClick={() => onAnswer(true)}>{options.confirmLabel ?? "Confirmar"}</button>
        </div>
      </div>
    </div>
  )
}

export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null)
  const pendingRef = useRef<Pending | null>(null)

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>(resolve => {
    pendingRef.current?.resolve(false)
    const next = { ...options, resolve }
    pendingRef.current = next
    setPending(next)
  }), [])

  const answer = useCallback((accepted: boolean) => {
    pendingRef.current?.resolve(accepted)
    pendingRef.current = null
    setPending(null)
  }, [])

  const dialog = pending ? <ConfirmDialog options={pending} onAnswer={answer} /> : null
  return { confirm, dialog }
}
