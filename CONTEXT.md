# Context

## Glossary

- **Annotation session**: The in-memory lifecycle of one annotator run: toggling annotation mode, hovering, selecting draft targets, writing a note, saving or editing stored annotations, linking extra elements, previewing, and collecting. All transitions live in the session state machine module (annotator-session.ts) behind annotatorReducer; the SourceAnnotator component and its DOM adapters dispatch intent actions and render the resulting AnnotatorState.
