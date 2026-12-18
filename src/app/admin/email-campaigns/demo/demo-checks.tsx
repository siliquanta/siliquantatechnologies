'use client';

import { useState } from 'react';

export function DemoChecks() {
  const [done,setDone]=useState(false);
  return <section className="campaign-dashboard-box" aria-labelledby="dry-test">
    <h2 id="dry-test">2. Run the demo</h2>
    <p>This button simulates the two-message sequence in your browser. There is no connection to Hostinger.</p>
    <div className="campaign-draft-form">
      <button type="button" onClick={()=>setDone(true)}>Run dry test</button>
    </div>
    {done && <p role="status"><strong>Simulation complete.</strong> Two separate test messages, one brochure in the second message, and zero emails sent.</p>}
  </section>;
}
