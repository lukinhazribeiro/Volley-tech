import type { ReactNode } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-4 md:p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3">
          {title && (
            <h2 className="vt-heading flex items-center gap-2 text-base">
              <span aria-hidden className="h-4 w-1 rounded-full bg-primary" />
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function VerTodos({ href = "#", label = "Ver todos" }: { href?: string; label?: string }) {
  return (
    <Link href={href} className="text-xs font-extrabold italic uppercase tracking-wide text-primary hover:underline">
      {label}
    </Link>
  )
}
