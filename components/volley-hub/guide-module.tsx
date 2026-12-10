import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Lightbulb, type LucideIcon } from "lucide-react"
import type { GuideStep } from "./guide-content"

type GuideModuleProps = {
  id: string
  title: string
  tag: string
  description: string
  href: string
  icon: LucideIcon
  steps: GuideStep[]
}

function GuideShot({ image, priority }: { image: NonNullable<GuideStep["image"]>; priority?: boolean }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]">
      <figcaption className="border-b border-[var(--hub-border)] px-3 py-1.5 font-mono text-[10px] text-[var(--hub-muted)]">
        {image.path}
      </figcaption>
      <a
        href={image.src}
        target="_blank"
        rel="noreferrer"
        aria-label={`Abrir em tamanho real: ${image.alt}`}
        className="block"
      >
        <Image
          src={image.src}
          alt={image.alt}
          width={1440}
          height={900}
          sizes="(min-width: 1024px) 560px, 100vw"
          priority={priority}
          className="h-auto w-full"
        />
      </a>
    </figure>
  )
}

export function GuideModule({ id, title, tag, description, href, icon: Icon, steps }: GuideModuleProps) {
  return (
    <article
      id={id}
      className="scroll-mt-20 rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] p-4 sm:p-6"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--hub-border)] pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--hub-accent-soft)]">
            <Icon className="size-5 text-[var(--hub-accent)]" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--hub-accent)]">{tag}</p>
            <h3 className="text-lg font-black uppercase italic tracking-tight text-[var(--hub-text)]">{title}</h3>
            <p className="mt-1 max-w-2xl text-pretty text-sm leading-relaxed text-[var(--hub-muted)]">{description}</p>
          </div>
        </div>
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--hub-border-strong)] px-3 py-1.5 text-xs font-bold text-[var(--hub-text)] transition-colors hover:border-[var(--hub-accent)] hover:text-[var(--hub-accent)]"
        >
          Abrir módulo
          <ArrowRight className="size-3.5" />
        </Link>
      </header>

      <ol className="mt-5 flex flex-col gap-6">
        {steps.map((step, i) => (
          <li
            key={step.title}
            className={
              step.image
                ? "grid items-center gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-6"
                : "grid gap-4"
            }
          >
            {step.image && <GuideShot image={step.image} />}
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[var(--hub-accent-soft)] font-mono text-sm font-black text-[var(--hub-accent)]">
                  {i + 1}
                </span>
                <h4 className="text-balance text-base font-extrabold text-[var(--hub-text)]">{step.title}</h4>
              </div>
              <p className="mt-2 text-pretty text-sm leading-relaxed text-[var(--hub-muted)]">{step.text}</p>
              {step.tip && (
                <p className="mt-3 flex items-start gap-2 rounded-lg bg-[var(--hub-accent-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--hub-text)]">
                  <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-[var(--hub-accent)]" />
                  <span className="text-pretty">{step.tip}</span>
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </article>
  )
}
