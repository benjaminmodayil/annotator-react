import { describe, expect, it } from "vitest";
import { annotatorReducer, initialAnnotatorState } from "../annotator-session";
import type { AnnotationTarget } from "../types";

const rect = { top: 0, left: 0, width: 10, height: 10 };

const targetData: AnnotationTarget = {
  source: null,
  sourceStack: [],
  componentPath: [],
  element: { tagName: "div", text: "", html: "", selector: "" },
};

function draftTarget(node: Element, loading = false) {
  return { element: node, rect, frameElement: null, target: null, loading };
}

function storedAnnotation(id: string, node: Element) {
  return {
    id,
    note: `note ${id}`,
    targets: [
      { targetElement: node, rect, frameElement: null, data: targetData },
    ],
  };
}

function stubRect(node: Element, top: number, left: number): void {
  const owner = node as unknown as {
    getBoundingClientRect: () => DOMRect;
  };
  owner.getBoundingClientRect = () =>
    ({ top, left, width: 40, height: 20 }) as DOMRect;
}

describe("annotator session reducer", () => {
  it("reset ends the session and discards drafts, notes, annotations, previews, and status", () => {
    const node = document.createElement("div");
    const active = {
      ...initialAnnotatorState,
      isAnnotating: true,
      hoverRect: rect,
      selected: { targets: [draftTarget(node)] },
      note: "draft note",
      annotations: [storedAnnotation("a1", node)],
      previewedAnnotation: storedAnnotation("a1", node),
      status: "Annotation saved.",
      linkingAnnotationId: "a1",
    };

    expect(
      annotatorReducer(active, { type: "reset", isAnnotating: false })
    ).toEqual({
      isAnnotating: false,
      hoverRect: null,
      selected: null,
      note: "",
      annotations: [],
      previewedAnnotation: null,
      status: null,
      linkingAnnotationId: null,
    });
  });

  it("closeWithEscape closes a preview first and keeps the session open", () => {
    const previewing = {
      ...initialAnnotatorState,
      isAnnotating: true,
      previewedAnnotation: storedAnnotation(
        "a1",
        document.createElement("div")
      ),
    };

    const closedPreview = annotatorReducer(previewing, {
      type: "closeWithEscape",
    });
    expect(closedPreview.previewedAnnotation).toBeNull();
    expect(closedPreview.isAnnotating).toBe(true);

    expect(
      annotatorReducer(closedPreview, { type: "closeWithEscape" })
    ).toMatchObject({ isAnnotating: false, previewedAnnotation: null });
  });

  it("refreshRects recomputes rects from live elements and clears the hover", () => {
    const first = document.createElement("div");
    const second = document.createElement("div");
    stubRect(first, 10, 20);
    stubRect(second, 30, 40);
    const state = annotatorReducer(
      {
        ...initialAnnotatorState,
        isAnnotating: true,
        hoverRect: rect,
        selected: { targets: [draftTarget(second)] },
        annotations: [storedAnnotation("a1", first)],
      },
      { type: "refreshRects" }
    );

    expect(state.hoverRect).toBeNull();
    expect(state.selected?.targets[0].rect).toEqual({
      top: 30,
      left: 40,
      width: 40,
      height: 20,
    });
    expect(state.annotations[0].targets[0].rect).toEqual({
      top: 10,
      left: 20,
      width: 40,
      height: 20,
    });
  });
});
