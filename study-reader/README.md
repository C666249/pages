# Study Reader 学阅

- `/pages/study-reader/` is the subject bookshelf. The original criminal reader URL and V0.1–V0.11 stay unchanged.
- The original `criminal-reader-v1` IndexedDB is reused for the criminal-procedure book. Each other book has its own database and stable identifier; no migration or copying of the original 260 pages is needed on the same browser origin.
- The PR preset maps the source PDF's 23 numbered sections to the 19 actual PDF pages. Import checks the exact source SHA-256. The PDF itself is local by default, not committed.
- User-imported titles, PDF outlines/optional manually marked chapters, page state and text index are local. Files are not uploaded by this feature. Search indexes the actual PDF text layer, not the knowledge graph, and lists exact page numbers. Image-only pages are not represented as full-text searchable; OCR is not implemented.
- The V0.11 page curl, pinch zoom, immersive mode and criminal knowledge map remain the original mechanism. The new book reader does not modify historical entrypoints.
