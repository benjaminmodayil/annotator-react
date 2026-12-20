---
"@mikuexe/annotator-react": patch
---

Internal only: stabilize the annotator session's dispatch callbacks so the target-event and escape effects stop re-subscribing on every render, capture draft targets directly at save instead of building throwaway annotations, and add reducer tests for the duplicate-target guards. No public API or behavior change.
