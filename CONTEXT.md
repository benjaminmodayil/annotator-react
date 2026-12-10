# Context

## Glossary

- **Annotation session**: The in-memory lifecycle of one annotator run: toggling annotation mode, hovering, selecting draft targets, writing a note, saving or editing stored annotations, linking extra elements, previewing, and collecting. All transitions live in the session state machine module (annotator-session.ts) behind annotatorReducer; the SourceAnnotator component and its DOM adapters dispatch intent actions and render the resulting AnnotatorState.
- **Fallback capture target**: The degraded AnnotationTarget the capture module produces when capturing an element's source information fails: source is null, the source stack and component path are empty, and the element info keeps only the tag name and trimmed text, with empty html and selector. The capture module owns this shape (captureAnnotationTargetWithFallback reports it with resolved: false), and the annotation session stores and collects it like any other target so a note is never lost to a capture failure.
