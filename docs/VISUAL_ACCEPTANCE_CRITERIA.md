# Visual acceptance criteria
Proposed checklist; no captures or device tests performed in this documentation change.
| Case | Pass condition |
|---|---|
| Light/dark | Text, icon and focus contrast meets target on busy and plain backgrounds |
| Material | Edge/tint respond subtly; no content clipping; opaque fallback works |
| Responsive | 320px to desktop without horizontal overflow or hidden core actions |
| Motion | Interruptible; reduced motion avoids spatial movement |
| Wallet/compare | Selected, loading, empty, error, unavailable and demo states distinct |
| Keyboard | All actions reachable; visible focus; sheets restore focus |
| Spatial | Static equivalent; no canvas-only information |
| Performance | Measure LCP, INP, CLS and animation traces; no regression against baseline |
Attach viewport/browser/OS, screenshots or video, measured metrics, and pass/fail evidence to PR. Visual polish is not proof of correct financial results.
