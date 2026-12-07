declare module "pdfjs-dist/legacy/build/pdf.worker.mjs" {
  const worker: any;
  export default worker;
  export const WorkerMessageHandler: any;
}

declare module "pdfjs-dist/legacy/build/pdf.mjs" {
  export * from "pdfjs-dist";
}
