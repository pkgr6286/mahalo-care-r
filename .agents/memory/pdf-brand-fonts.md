---
name: PDF brand-font verification
description: Brand-font embedding and complete-page checks for customer-facing PDFs.
---
Browser-compatible WOFF2 is not sufficient evidence that the same font can be embedded into generated PDFs.

**Why:** PDFKit/fontkit accepted the brand font in a small ASCII-only PDF test but failed during font subsetting with realistic chart text and composite glyphs. Browser rendering continued to work, so frontend checks could not reveal the problem.

**How to apply:** Keep a PDF-safe static font instance in the same official typeface, and test patient identifiers, mixed-case text, ligatures and accented characters. Do not replace the brand with an unrelated fallback or remove those regression cases.

Customer documents also need whole-document print-layout checks with the actual embedded fonts, not just a successful PDF export.

**Why:** Dense code tables and source lists can extend into footers despite a correct page count and valid embedded fonts. Repeated inline copies of the official logo can also unnecessarily multiply an offline guide's size.

**How to apply:** Check each page's content bounds against its footer in print media, then inspect representative rendered PDF pages and the narrow-screen HTML. Table row headers can determine row height even after cell padding is reduced. Reuse unchanged brand artwork once in shared embedded CSS where practical.

Passing text, font and margin checks does not establish good pagination.

**Why:** Large unbreakable phone figures can push a short tail of instructions
onto a nearly empty page while every automated content check still passes.

**How to apply:** Inspect whole-document contact sheets for sparse orphan pages
as well as clipping. Keep phone figures with their instructions using an
appropriate print layout; do not solve pagination simply by making all screens
too small to read.
