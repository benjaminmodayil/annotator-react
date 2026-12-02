---
"@mikuexe/annotator-react": patch
---

Extract the annotation session state machine (reducer, actions, transition helpers) from SourceAnnotator.tsx into `annotator-session.ts` and cover it with direct reducer tests. No public API or behavior change.
