# Cinematic V4 preview and restore points

Do not merge or publish V4 to production without explicit owner approval.

| Restore point | Git commit | Vercel deployment |
| --- | --- | --- |
| Live production, recorded before V4 work | `e226362b5507dbac62d4808bfdbf3b3744f890aa` (`main`) | `dpl_5qqastcpaVdt9B1YSecw4g1Yjj2x` |
| Approved V3.3 design, preserved intact in its separate preview | `0c8b85afce3b95b64a23bec94de399eb22364cab` (`fix/original-theme-v33-animation`) | `dpl_3EvnYZ6KL247YQcF6mBqN4CYTaTg` |

V4 starts from the exact V3.3 preview commit. The live domain and both original refs remain unchanged. If V4 is rejected, no rollback is needed. After any later production release, restore the recorded **production** deployment if the owner asks to revert to the prior live version; the separately recorded V3.3 preview is not the pre-V4 live deployment.

The three original WebP files were extracted byte-for-byte from the supplied Engineering Edition. The two original SVG drawings and all technical annotations are in the isolated component. The SVG gradient IDs are scoped, and the metal drawing has additional viewBox padding so the top layer remains visible when separated. No demo shell, remote art, external dependencies, shared styles, backend, auth or deployment configuration was carried over.

## V4-only correction

The `preview/cinematic-v4-only` branch changes only the homepage integration and its tests. V4 takes over the opening experience from the first frame and is the only cinematic animation on the homepage. The original headline, introduction and enquiry/course buttons are part of V4's first chapter. No production deployment or V3.3 change is included. The earlier combined preview is superseded.
