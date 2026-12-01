import type { AnnotationTarget } from "./types";

// Pure annotation-session state machine; DOM rect reads arrive via actions.

export type Rect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

export type RectReader = (
  element: Element,
  frameElement: HTMLIFrameElement | null
) => Rect;

export type DraftTarget = {
  element: Element;
  rect: Rect;
  frameElement: HTMLIFrameElement | null;
  target: AnnotationTarget | null;
  loading: boolean;
};

export type DraftSelection = {
  targets: DraftTarget[];
  editingId?: string;
};

export type StoredTarget = {
  targetElement: Element;
  rect: Rect;
  frameElement: HTMLIFrameElement | null;
  data: AnnotationTarget;
};

export type StoredAnnotation = {
  id: string;
  note: string;
  targets: StoredTarget[];
};

export type AnnotatorState = {
  isAnnotating: boolean;
  hoverRect: Rect | null;
  selected: DraftSelection | null;
  note: string;
  annotations: StoredAnnotation[];
  previewedAnnotation: StoredAnnotation | null;
  status: string | null;
  linkingAnnotationId: string | null;
};

export type AnnotatorAction =
  | { type: "reset"; isAnnotating: boolean }
  | { type: "setHoverRect"; rect: Rect | null }
  | { type: "setNote"; note: string }
  | { type: "setStatus"; status: string | null }
  | { type: "clearPreview" }
  | { type: "previewAnnotation"; annotation: StoredAnnotation }
  | { type: "cancelDraft" }
  | { type: "refreshRects"; readRect: RectReader }
  | { type: "selectTarget"; target: DraftTarget; append: boolean }
  | {
      type: "resolveDraftTarget";
      element: Element;
      target: AnnotationTarget | null;
      status: string;
    }
  | { type: "saveAnnotation"; annotation: StoredAnnotation; editingId?: string }
  | {
      type: "editAnnotation";
      annotation: StoredAnnotation;
      selection: DraftSelection;
    }
  | { type: "startLinking"; annotationId: string }
  | {
      type: "linkTarget";
      annotationId: string;
      target: StoredTarget;
      status: string;
    }
  | { type: "deleteAnnotation"; annotationId: string }
  | { type: "closeWithEscape" };

export const initialAnnotatorState: AnnotatorState = {
  isAnnotating: false,
  hoverRect: null,
  selected: null,
  note: "",
  annotations: [],
  previewedAnnotation: null,
  status: null,
  linkingAnnotationId: null,
};

type AnnotatorActionHandler<T extends AnnotatorAction["type"]> = (
  state: AnnotatorState,
  action: Extract<AnnotatorAction, { type: T }>
) => AnnotatorState;

type AnnotatorActionHandlers = {
  [Type in AnnotatorAction["type"]]: AnnotatorActionHandler<Type>;
};

const annotatorActionHandlers = {
  reset: (_state, action) => ({
    ...initialAnnotatorState,
    isAnnotating: action.isAnnotating,
  }),
  setHoverRect: (state, action) =>
    state.hoverRect === action.rect
      ? state
      : { ...state, hoverRect: action.rect },
  setNote: (state, action) =>
    state.note === action.note ? state : { ...state, note: action.note },
  setStatus: (state, action) =>
    state.status === action.status
      ? state
      : { ...state, status: action.status },
  clearPreview: (state) => ({ ...state, previewedAnnotation: null }),
  previewAnnotation: (state, action) => ({
    ...state,
    previewedAnnotation: action.annotation,
  }),
  cancelDraft: (state) => ({ ...state, selected: null }),
  refreshRects: (state, action) => ({
    ...state,
    hoverRect: null,
    selected: state.selected
      ? {
          ...state.selected,
          targets: state.selected.targets.map((targetEntry) => ({
            ...targetEntry,
            rect: action.readRect(
              targetEntry.element,
              targetEntry.frameElement
            ),
          })),
        }
      : null,
    annotations: state.annotations.map((annotation) => ({
      ...annotation,
      targets: annotation.targets.map((targetEntry) => ({
        ...targetEntry,
        rect: action.readRect(
          targetEntry.targetElement,
          targetEntry.frameElement
        ),
      })),
    })),
  }),
  selectTarget: (state, action) => {
    if (
      action.append &&
      state.selected?.targets.some(
        (targetEntry) => targetEntry.element === action.target.element
      )
    ) {
      return { ...state, status: "Resolving source…" };
    }

    const nextSelected =
      action.append && state.selected
        ? {
            ...state.selected,
            targets: [...state.selected.targets, action.target],
          }
        : { targets: [action.target] };

    return {
      ...state,
      selected: nextSelected,
      note: action.append ? state.note : "",
      status: "Resolving source…",
    };
  },
  resolveDraftTarget: (state, action) => ({
    ...state,
    status: action.status,
    selected: state.selected && {
      ...state.selected,
      targets: state.selected.targets.map((targetEntry) =>
        targetEntry.element === action.element
          ? {
              ...targetEntry,
              target: action.target ?? targetEntry.target,
              loading: false,
            }
          : targetEntry
      ),
    },
  }),
  saveAnnotation: (state, action) => ({
    ...state,
    annotations: action.editingId
      ? state.annotations.map((item) =>
          item.id === action.editingId ? action.annotation : item
        )
      : [...state.annotations, action.annotation],
    selected: null,
    note: "",
    previewedAnnotation: null,
    status: action.editingId ? "Annotation updated." : "Annotation saved.",
  }),
  editAnnotation: (state, action) => ({
    ...state,
    linkingAnnotationId: null,
    selected: action.selection,
    note: action.annotation.note,
    previewedAnnotation: null,
    status: "Editing annotation.",
  }),
  startLinking: (state, action) => ({
    ...state,
    selected: null,
    previewedAnnotation: null,
    linkingAnnotationId: action.annotationId,
    status: "Click another element to link it to this annotation.",
  }),
  linkTarget: (state, action) => ({
    ...state,
    annotations: state.annotations.map((annotation) =>
      annotation.id !== action.annotationId ||
      annotation.targets.some(
        (targetEntry) =>
          targetEntry.targetElement === action.target.targetElement
      )
        ? annotation
        : { ...annotation, targets: [...annotation.targets, action.target] }
    ),
    linkingAnnotationId: null,
    previewedAnnotation: null,
    status: action.status,
  }),
  deleteAnnotation: (state, action) => ({
    ...state,
    annotations: state.annotations.filter(
      (annotation) => annotation.id !== action.annotationId
    ),
    selected:
      state.selected?.editingId === action.annotationId ? null : state.selected,
    previewedAnnotation:
      state.previewedAnnotation?.id === action.annotationId
        ? null
        : state.previewedAnnotation,
    linkingAnnotationId:
      state.linkingAnnotationId === action.annotationId
        ? null
        : state.linkingAnnotationId,
    status: "Annotation deleted.",
  }),
  closeWithEscape: (state) =>
    state.previewedAnnotation
      ? { ...state, previewedAnnotation: null }
      : { ...state, isAnnotating: false },
} satisfies AnnotatorActionHandlers;

export function annotatorReducer(
  state: AnnotatorState,
  action: AnnotatorAction
): AnnotatorState {
  const handler = annotatorActionHandlers[action.type] as (
    currentState: AnnotatorState,
    currentAction: AnnotatorAction
  ) => AnnotatorState;
  return handler(state, action);
}
