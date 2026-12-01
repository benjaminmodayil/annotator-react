import { describe, expect, it } from "vitest";
import {
  annotatorReducer,
  initialAnnotatorState,
  type AnnotatorAction,
  type AnnotatorState,
  type DraftSelection,
  type Rect,
  type StoredAnnotation,
} from "../annotatorSession";
import type { AnnotationTarget } from "../types";

const rect: Rect = { top: 1, left: 2, width: 3, height: 4 };
const data: AnnotationTarget = {
  source: null,
  sourceStack: [],
  componentPath: [],
  element: { tagName: "div", text: "", html: "", selector: "#x" },
};

const el = (): Element => ({}) as Element;
const draft = (target: Element) => ({
  element: target,
  rect,
  frameElement: null,
  target: null,
  loading: true,
});
const stored = (
  id: string,
  targets: Element[],
  note = "note"
): StoredAnnotation => ({
  id,
  note,
  targets: targets.map((targetElement) => ({
    targetElement,
    rect,
    frameElement: null,
    data,
  })),
});
const editing = (annotation: StoredAnnotation): DraftSelection => ({
  editingId: annotation.id,
  targets: annotation.targets.map((entry) => ({
    element: entry.targetElement,
    rect,
    frameElement: null,
    target: entry.data,
    loading: false,
  })),
});
const select = (target: Element, append: boolean) =>
  ({ type: "selectTarget", target: draft(target), append }) as AnnotatorAction;
const reduce = (
  action: AnnotatorAction,
  state: AnnotatorState = initialAnnotatorState
) => annotatorReducer(state, action);

describe("annotatorReducer", () => {
  it("reset toggles the session and wipes draft and stored state", () => {
    const withWork = reduce(
      { type: "saveAnnotation", annotation: stored("ann-1", [el()]) },
      reduce({ type: "reset", isAnnotating: true })
    );
    expect(reduce({ type: "reset", isAnnotating: false }, withWork)).toEqual({
      ...initialAnnotatorState,
      isAnnotating: false,
    });
  });

  it("select resets the note; append keeps it and dedupes elements", () => {
    const [a, b] = [el(), el()];
    let state = reduce(select(a, false));
    expect(state.selected?.targets[0].element).toBe(a);
    expect(state.note).toBe("");
    expect(state.status).toBe("Resolving source…");

    state = reduce({ type: "setNote", note: "keep me" }, state);
    state = reduce(select(b, true), state);
    expect(state.selected?.targets.map((t) => t.element)).toEqual([a, b]);
    expect(state.note).toBe("keep me");

    const deduped = reduce(select(a, true), state);
    expect(deduped.selected?.targets).toHaveLength(2);
    expect(deduped.status).toBe("Resolving source…");
  });

  it("resolveDraftTarget matches by element identity and clears loading", () => {
    const [resolved, other] = [el(), el()];
    let state = reduce(select(resolved, false));
    state = reduce(select(other, true), state);
    state = reduce(
      {
        type: "resolveDraftTarget",
        element: resolved,
        target: data,
        status: "Source captured.",
      },
      state
    );
    expect(state.selected?.targets[0]).toMatchObject({
      target: data,
      loading: false,
    });
  });

  it("refreshRects recomputes rects via the injected readRect", () => {
    const moved = () => ({ top: 9, left: 8, width: 7, height: 6 });
    const annotation = stored("ann-1", [el()]);
    let state = reduce(
      { type: "saveAnnotation", annotation },
      reduce({ type: "reset", isAnnotating: true })
    );
    state = reduce({ type: "setHoverRect", rect }, state);

    const refreshed = reduce({ type: "refreshRects", readRect: moved }, state);
    expect(refreshed.hoverRect).toBeNull();
    expect(refreshed.annotations[0].targets[0].rect).toEqual(moved());
  });

  it("saveAnnotation appends a new annotation or replaces an edit in place", () => {
    let state = reduce({
      type: "saveAnnotation",
      annotation: stored("ann-1", [el()]),
    });
    expect(state).toMatchObject({
      selected: null,
      note: "",
      status: "Annotation saved.",
    });

    state = reduce(
      { type: "saveAnnotation", annotation: stored("ann-2", [el()]) },
      state
    );
    state = reduce(
      {
        type: "saveAnnotation",
        annotation: stored("ann-1", [el()], "edited"),
        editingId: "ann-1",
      },
      state
    );
    expect(state.annotations.map((item) => item.note)).toEqual([
      "edited",
      "note",
    ]);
    expect(state.status).toBe("Annotation updated.");
  });

  it("editAnnotation enters editing with the supplied selection", () => {
    const annotation = stored("ann-1", [el()]);
    const selection = editing(annotation);

    let state = reduce({ type: "previewAnnotation", annotation });
    state = reduce({ type: "startLinking", annotationId: "ann-1" }, state);
    state = reduce({ type: "editAnnotation", annotation, selection }, state);
    expect(state).toMatchObject({
      selected: selection,
      note: "note",
      linkingAnnotationId: null,
      previewedAnnotation: null,
      status: "Editing annotation.",
    });
  });

  it("deleteAnnotation clears the preview, link, and its editing draft", () => {
    const annotation = stored("ann-1", [el()]);
    const survivor = stored("ann-2", [el()]);
    let state = reduce({ type: "saveAnnotation", annotation });
    state = reduce({ type: "saveAnnotation", annotation: survivor }, state);
    state = reduce({ type: "previewAnnotation", annotation: survivor }, state);
    state = reduce({ type: "startLinking", annotationId: "ann-2" }, state);
    state = reduce({ type: "deleteAnnotation", annotationId: "ann-2" }, state);
    expect(state.annotations.map((item) => item.id)).toEqual(["ann-1"]);
    expect(state.previewedAnnotation).toBeNull();
    expect(state.linkingAnnotationId).toBeNull();

    // The editing draft survives deleting another annotation, not its own.
    const withOther = reduce(
      { type: "saveAnnotation", annotation: survivor },
      state
    );
    const editingDraft = reduce(
      { type: "editAnnotation", annotation, selection: editing(annotation) },
      withOther
    );
    expect(editingDraft.selected?.editingId).toBe("ann-1");
    const keepsDraft = reduce(
      { type: "deleteAnnotation", annotationId: "ann-2" },
      editingDraft
    );
    expect(keepsDraft.selected?.editingId).toBe("ann-1");
    expect(keepsDraft.annotations.map((item) => item.id)).toEqual(["ann-1"]);

    // Preview and link state survive deleting another annotation too.
    const keepsPreview = reduce(
      { type: "deleteAnnotation", annotationId: "ann-2" },
      reduce({ type: "previewAnnotation", annotation }, withOther)
    );
    expect(keepsPreview.previewedAnnotation).toBe(annotation);
    const keepsLink = reduce(
      { type: "deleteAnnotation", annotationId: "ann-2" },
      reduce({ type: "startLinking", annotationId: "ann-1" }, withOther)
    );
    expect(keepsLink.linkingAnnotationId).toBe("ann-1");

    const deleted = reduce(
      { type: "deleteAnnotation", annotationId: "ann-1" },
      keepsDraft
    );
    expect(deleted.selected).toBeNull();
    expect(deleted.previewedAnnotation).toBeNull();
  });
});
