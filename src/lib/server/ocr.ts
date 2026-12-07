/**
 * OCR fallback for image-only / scanned bank-statement PDFs.
 *
 * Pipeline: pdfjs-dist (legacy Node build) renders each PDF page to a canvas
 * obtained from pdfjs's own canvasFactory (it internally uses its bundled
 * @napi-rs/canvas — using a different canvas package breaks Path2D clip ops).
 * The canvas is PNG-encoded and fed to a single tesseract.js worker ('eng').
 * Returns concatenated page text, or "" on any failure — NEVER throws.
 */

import { createRequire } from "module";
import path from "path";
import { createWorker } from "tesseract.js";
import type { PageViewport } from "pdfjs-dist";

// pdfjs-dist legacy build provides NodeCanvasFactory / DOMMatrix / Path2D
// polyfills automatically when imported in a Node (non-browser) environment.
const PDFJS_MODULE = "pdfjs-dist/legacy/build/pdf.mjs";

// Rendering scale target (~2x is the sweet spot for OCR accuracy vs speed).
const TARGET_SCALE = 2;
// Hard cap on rendered pixels per page (~12 MP ≈ 4000x3000) to bound memory
// and tesseract processing time on very large pages.
const MAX_PAGE_PIXELS = 12_000_000;

// Minimal structural types so we don't depend on the .mjs declaration.
interface OcrCanvasEntry {
  canvas: {
    width: number;
    height: number;
    toBuffer(mime: "image/png"): Buffer;
  };
  context: unknown;
}

interface OcrCanvasFactory {
  create(width: number, height: number): OcrCanvasEntry;
  destroy(entry: OcrCanvasEntry): void;
}

interface OcrPage {
  getViewport(opts: { scale: number }): PageViewport;
  render(params: {
    canvas: unknown;
    viewport: PageViewport;
  }): { promise: Promise<void> };
  cleanup(): void;
}

interface OcrDocument {
  numPages: number;
  canvasFactory: OcrCanvasFactory;
  getPage(n: number): Promise<OcrPage>;
  destroy(): Promise<void>;
}

/**
 * Resolve pdfjs-dist asset dirs (standard fonts, cmaps, wasm) so rendering
 * doesn't warn/fail on PDFs that need them. Node factories read these via
 * fs, so plain filesystem paths (with trailing slash) are acceptable.
 */
function pdfjsAssetParams(): Record<string, unknown> {
  try {
    const req = createRequire(import.meta.url);
    const root = path.dirname(req.resolve("pdfjs-dist/package.json"));
    const dir = (name: string) => path.join(root, name).replace(/\\/g, "/") + "/";
    return {
      standardFontDataUrl: dir("standard_fonts"),
      cMapUrl: dir("cmaps"),
      cMapPacked: true,
      iccUrl: dir("iccs"),
      wasmUrl: dir("wasm"),
    };
  } catch {
    return {};
  }
}

async function loadPdfDocument(data: Uint8Array): Promise<OcrDocument> {
  const pdfjs = await import(PDFJS_MODULE);
  const task = pdfjs.getDocument({
    data,
    useWorkerFetch: false,
    isEvalSupported: false,
    disableFontFace: true,
    ...pdfjsAssetParams(),
  });
  return (await task.promise) as unknown as OcrDocument;
}

export async function ocrPdfToText(buffer: Buffer, maxPages = 10): Promise<string> {
  let doc: OcrDocument | null = null;
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;

  try {
    doc = await loadPdfDocument(new Uint8Array(buffer));
    const pageCount = Math.min(doc.numPages, Math.max(1, maxPages));

    // One tesseract worker is reused across all pages (worker startup —
    // wasm load + 'eng' traineddata fetch — dominates per-page cost).
    worker = await createWorker("eng");

    const pageTexts: string[] = [];
    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      const page = await doc.getPage(pageNum);
      let canvasEntry: OcrCanvasEntry | null = null;
      try {
        const base = page.getViewport({ scale: 1 });
        const basePixels = base.width * base.height;
        const scale =
          basePixels * TARGET_SCALE * TARGET_SCALE > MAX_PAGE_PIXELS
            ? Math.sqrt(MAX_PAGE_PIXELS / basePixels)
            : TARGET_SCALE;
        const viewport = page.getViewport({ scale });

        canvasEntry = doc.canvasFactory.create(
          Math.max(1, Math.ceil(viewport.width)),
          Math.max(1, Math.ceil(viewport.height)),
        );

        // pdfjs v5 accepts a `canvas` object and resolves the 2d context
        // itself; must be a canvas from pdfjs's own factory so Path2D/clip
        // ops use matching native classes.
        await page.render({
          canvas: canvasEntry.canvas as unknown as HTMLCanvasElement,
          viewport,
        }).promise;

        const png = canvasEntry.canvas.toBuffer("image/png");
        const { data } = await worker.recognize(png);
        const text = (data?.text || "").trim();
        if (text) pageTexts.push(text);
      } finally {
        try {
          if (canvasEntry) doc.canvasFactory.destroy(canvasEntry);
        } catch {
          // ignore
        }
        page.cleanup();
      }
    }

    return pageTexts.join("\n");
  } catch {
    // OCR is best-effort: any failure (bad PDF, wasm load, tesseract
    // traineddata download, render error) degrades to "" so callers can
    // fall back to the original error path.
    return "";
  } finally {
    try {
      await worker?.terminate();
    } catch {
      // ignore
    }
    try {
      await doc?.destroy();
    } catch {
      // ignore
    }
  }
}
