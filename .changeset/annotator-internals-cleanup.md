---
"@mikuexe/annotator-react": patch
---

Lean out annotator internals. Save-time target recapture goes through `captureAnnotationTarget` directly instead of wrapping the result in a throwaway annotation, the unused `StoredTargetInput` alias and redundant `enabled` pass-through are gone, and the hover-rect dispatch is memoized. No public API or annotation output changes.
