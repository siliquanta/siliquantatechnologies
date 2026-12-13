export default function ContentLoading({label='Loading workspace',list=false}:{label?:string;list?:boolean}) {
  return <section className="portal-content-loading" role="status" aria-label={label}>
    <p>{label}…</p>
    <div className="portal-loading-heading" aria-hidden="true"/>
    {list?<div className="portal-list-skeleton" aria-hidden="true">{Array.from({length:7},(_,i)=><div key={i}><span/><span/><span/></div>)}</div>:<><div className="portal-loading-grid" aria-hidden="true"><div/><div/><div/></div><div className="portal-loading-body" aria-hidden="true"/></>}
  </section>;
}
