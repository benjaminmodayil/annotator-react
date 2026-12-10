import type { AnnotationTarget } from "./types";

export type Rect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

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
  | { type: "refreshRects" }
  | {
      type: "selectTarget";
      target: DraftTarget;
      append: boolean;
    }
  | {
      type: "resolveDraftTarget";
      element: Element;
      target: AnnotationTarget | null;
      status: string;
    }
  | { type: "saveAnnotation"; annotation: StoredAnnotation; editingId?: string }
  | { type: "editAnnotation"; annotation: StoredAnnotation }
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

function resetSession(isAnnotating: boolean): AnnotatorState {
  return { ...initialAnnotatorState, isAnnotating };
}

type AnnotatorActionHandler<T extends AnnotatorAction["type"]> = (
  state: AnnotatorState,
  action: Extract<AnnotatorAction, { type: T }>
) => AnnotatorState;

type AnnotatorActionHandlers = {
  [Type in AnnotatorAction["type"]]: AnnotatorActionHandler<Type>;
};

const annotatorActionHandlers = {
  reset: (_state, action) => resetSession(action.isAnnotating),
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
  refreshRects: (state) => ({
    ...state,
    hoverRect: null,
    selected: refreshDraftSelectionRects(state.selected),
    annotations: refreshAnnotationRects(state.annotations),
  }),
  selectTarget: (state, action) => selectDraftTarget(state, action),
  resolveDraftTarget: (state, action) => ({
    ...state,
    selected: resolveDraftTarget(state.selected, action),
    status: action.status,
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
    selected: createEditingSelection(action.annotation),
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
    annotations: addTargetToAnnotation(
      state.annotations,
      action.annotationId,
      action.target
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

function refreshDraftSelectionRects(
  selection: DraftSelection | null
): DraftSelection | null {
  return selection
    ? {
        ...selection,
        targets: selection.targets.map((targetEntry) => ({
          ...targetEntry,
          rect: getRect(targetEntry.element, targetEntry.frameElement),
        })),
      }
    : selection;
}

function refreshAnnotationRects(
  annotations: StoredAnnotation[]
): StoredAnnotation[] {
  return annotations.map((annotation) => ({
    ...annotation,
    targets: annotation.targets.map((targetEntry) => ({
      ...targetEntry,
      rect: getRect(targetEntry.targetElement, targetEntry.frameElement),
    })),
  }));
}

function selectDraftTarget(
  state: AnnotatorState,
  action: Extract<AnnotatorAction, { type: "selectTarget" }>
): AnnotatorState {
  if (
    action.append &&
    state.selected &&
    state.selected.targets.some(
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
}

function resolveDraftTarget(
  selection: DraftSelection | null,
  action: Extract<AnnotatorAction, { type: "resolveDraftTarget" }>
): DraftSelection | null {
  return selection
    ? {
        ...selection,
        targets: selection.targets.map((targetEntry) =>
          targetEntry.element === action.element
            ? {
                ...targetEntry,
                target: action.target ?? targetEntry.target,
                loading: false,
              }
            : targetEntry
        ),
      }
    : selection;
}

function createEditingSelection(annotation: StoredAnnotation): DraftSelection {
  return {
    editingId: annotation.id,
    targets: annotation.targets.map((targetEntry) => ({
      element: targetEntry.targetElement,
      rect: getRect(targetEntry.targetElement, targetEntry.frameElement),
      frameElement: targetEntry.frameElement,
      target: targetEntry.data,
      loading: false,
    })),
  };
}

function addTargetToAnnotation(
  annotations: StoredAnnotation[],
  annotationId: string,
  target: StoredTarget
): StoredAnnotation[] {
  return annotations.map((annotation) => {
    if (
      annotation.id !== annotationId ||
      hasStoredTarget(annotation, target.targetElement)
    ) {
      return annotation;
    }

    return {
      ...annotation,
      targets: [...annotation.targets, target],
    };
  });
}

function hasStoredTarget(annotation: StoredAnnotation, targetElement: Element) {
  return annotation.targets.some(
    (targetEntry) => targetEntry.targetElement === targetElement
  );
}

export function getRect(
  element: Element,
  frameElement: HTMLIFrameElement | null
): Rect {
  const rect = element.getBoundingClientRect();
  const frameRect = frameElement?.getBoundingClientRect();

  return {
    top: rect.top + (frameRect?.top ?? 0),
    left: rect.left + (frameRect?.left ?? 0),
    width: rect.width,
    height: rect.height,
  };
}
