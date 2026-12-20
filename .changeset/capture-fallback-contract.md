---
"@mikuexe/annotator-react": patch
---

Concentrate the degraded capture-target contract in capture.ts: a new `captureAnnotationTargetWithFallback` returns the captured target or the module's built-in fallback with a `resolved` flag, replacing the duplicated try/catch blocks and hand-rolled fallback shape in SourceAnnotator. No public API or behavior change.
