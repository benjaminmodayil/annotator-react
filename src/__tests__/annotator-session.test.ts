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

  it("linkTarget skips an element the annotation already links and appends new ones", () => {
    const first = document.createElement("div");
    const second = document.createElement("div");
    const linking = {
      ...initialAnnotatorState,
      annotations: [storedAnnotation("a1", first)],
      linkingAnnotationId: "a1",
    };

    const duplicate = annotatorReducer(linking, {
      type: "linkTarget",
      annotationId: "a1",
      target: {
        targetElement: first,
        rect,
        frameElement: null,
        data: targetData,
      },
      status: "Element linked to annotation.",
    });

    expect(duplicate.annotations[0].targets).toHaveLength(1);
    expect(duplicate.linkingAnnotationId).toBeNull();

    const appended = annotatorReducer(duplicate, {
      type: "linkTarget",
      annotationId: "a1",
      target: {
        targetElement: second,
        rect,
        frameElement: null,
        data: targetData,
      },
      status: "Element linked to annotation.",
    });

    expect(appended.annotations[0].targets).toHaveLength(2);
    expect(appended.annotations[0].targets[1].targetElement).toBe(second);
  });

  it("selectTarget ignores a repeated extend-click on an already selected element", () => {
    const node = document.createElement("div");
    const selecting = {
      ...initialAnnotatorState,
      isAnnotating: true,
      selected: { targets: [draftTarget(node)] },
    };

    const state = annotatorReducer(selecting, {
      type: "selectTarget",
      append: true,
      target: draftTarget(node, true),
    });

    expect(state.selected?.targets).toHaveLength(1);
    expect(state.selected?.targets[0].element).toBe(node);
  });
});
