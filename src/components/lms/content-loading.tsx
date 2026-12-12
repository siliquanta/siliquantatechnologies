export default function ContentLoading({label='Loading workspace'}:{label?:string}) {
  return <section className="portal-content-loading" role="status" aria-label={label}>
    <p>{label}…</p>
    <div className="portal-loading-heading" aria-hidden="true"/>
    <div className="portal-loading-grid" aria-hidden="true"><div/><div/><div/></div>
    <div className="portal-loading-body" aria-hidden="true"/>
  </section>;
}
