export function PhoneFrame({ title, subtitle, status, children }: { title: string; subtitle?: string; status?: string; children: React.ReactNode }) {
  return <section className="obs-phone" aria-label={title}>
    <div className="obs-phone-screen">
      <div className="obs-phone-notch" aria-hidden="true" />
      <div className="obs-phone-status" aria-hidden="true"><span>Observe</span><span>{status}</span></div>
      <header className="obs-phone-head"><h4>{title}</h4>{subtitle && <p>{subtitle}</p>}</header>
      {children}
      <div className="obs-phone-home" aria-hidden="true" />
    </div>
  </section>
}
