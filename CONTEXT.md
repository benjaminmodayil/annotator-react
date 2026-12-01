## Annotation session state machine

Pure reducer module (`src/annotatorSession.ts`) owning one annotator session's transitions: draft selection, stored annotations, preview, linking, note, and status. DOM rect reads never happen inside it — the `refreshRects` / `editAnnotation` actions carry a `readRect` function / ready-made `selection` supplied by the component.
