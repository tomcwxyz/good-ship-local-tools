// Editorial content used by both the static hosted pages and the actual tool UI.
// These describe shipped functionality, not keyword-stuffed or hidden SEO copy.
export const TOOL_GUIDES = {
  "preflight": {
    "name": "Check files before sharing",
    "title": "File privacy checker before publication",
    "description": "Check PDFs, Office documents, photos and text files for things you may want to remove before sharing them. No file uploads.",
    "intro": "A useful final check before publishing a report, releasing meeting papers or sending files outside your organisation. Inspect several kinds of file together rather than opening each in a different service.",
    "steps": [
      "Choose a batch of PDFs, Word, Excel, PowerPoint, JPEG/PNG or text files.",
      "Review the findings for each file, including metadata, document features and possible personal data.",
      "Use the relevant Sets tool to make changes, then inspect the new copy again."
    ],
    "limits": "This is a checklist, not a guarantee that a file is safe to share. It does not understand the meaning of documents, find every identifier or decide what should be disclosed.",
    "related": [
      "office",
      "pdf-inspect",
      "metadata",
      "privacy-find"
    ]
  },
  "privacy-find": {
    "name": "Find possible personal data",
    "title": "Personal data checker for text and CSV",
    "description": "Check text and CSV files for possible personal data such as email addresses, phone numbers and UK postcodes, without uploading anything.",
    "intro": "Use this when preparing survey responses, notes or spreadsheet exports for somebody else. It highlights common patterns so you can check them yourself, before deciding what should be withheld.",
    "steps": [
      "Paste text or choose a text, CSV or TSV file.",
      "Select which types of pattern to look for, then review the matches in context.",
      "Inspect the proposed replacements before copying or downloading a redacted text version."
    ],
    "limits": "A pattern match is not proof something is personal data. Names, unusual identifiers, contextual information and some international formats will be missed; some matches may be harmless.",
    "related": [
      "pseudonymise",
      "csv",
      "preflight"
    ]
  },
  "pseudonymise": {
    "name": "Pseudonymise CSV data",
    "title": "CSV pseudonymisation and masking",
    "description": "Replace identifiers in CSV and TSV files with stable IDs, masks or salted hashes, or remove columns. Work locally in your browser.",
    "intro": "Prepare a dataset for analysis without exposing every identifying field. Repeated source values can be replaced consistently so you can still group rows belonging to the same person.",
    "steps": [
      "Open a CSV or TSV and select the columns you want to change.",
      "Choose stable pseudonyms, masking, salted fingerprints or column removal for each field.",
      "Review the preview, download the transformed data and only export a mapping file if you genuinely need one."
    ],
    "limits": "Pseudonymised information can still be personal data. Keep any reversible mapping separate and protected; other fields can still identify people, particularly in small datasets.",
    "related": [
      "privacy-find",
      "csv",
      "convert"
    ]
  },
  "office": {
    "name": "Inspect and remove Office metadata",
    "title": "Remove Word, Excel & PowerPoint metadata",
    "description": "Inspect Word, Excel and PowerPoint metadata and remove selected document properties or thumbnails before sharing a clean copy.",
    "intro": "Office files can contain author details, comments, revision information and other material that is not obvious on the page. Check an OOXML file before publishing it or attaching it to an email.",
    "steps": [
      "Choose a supported DOCX, XLSX or PPTX file (macro-enabled variants are also supported).",
      "Review the document properties and separate warnings about embedded or review features.",
      "Choose the properties to clean, download a copy or export a summary inspection report."
    ],
    "limits": "Cleaning properties does not accept tracked changes, delete comments, remove speaker notes or macros, or erase embedded files. Review those in the original application separately.",
    "related": [
      "preflight",
      "pdf-inspect",
      "diff"
    ]
  },
  "metadata": {
    "name": "Remove photo metadata",
    "title": "Remove image metadata and EXIF",
    "description": "Remove EXIF, GPS location and other metadata from JPEG and PNG photos without re-encoding the image. Clean one photo or a batch locally.",
    "intro": "A photo may contain its location, camera details, timestamps and other information in addition to the pixels you see. This is particularly useful before posting photographs of people, homes or sensitive places.",
    "steps": [
      "Choose one or more JPEG or PNG images.",
      "Review the metadata findings, then choose the cleaned copy.",
      "Download individual files or a ZIP for a batch."
    ],
    "limits": "This removes supported metadata without re-encoding pixels, preserving JPEG colour profiles. It cannot remove identifying content visible in the picture itself, or recognise every possible proprietary format.",
    "related": [
      "image",
      "redact",
      "preflight"
    ]
  },
  "pdf-inspect": {
    "name": "Inspect and remove PDF metadata",
    "title": "Remove PDF metadata and inspect files",
    "description": "Inspect PDF author details, metadata, attachments and forms. Remove Info and XMP metadata locally, or download an inspection report.",
    "intro": "PDF files can carry more than the visible pages. Check document properties and signs of active or embedded features before deciding how to prepare a file for publication.",
    "steps": [
      "Choose a PDF and review the metadata and feature summary.",
      "If document properties are the problem, choose metadata cleaning and download a new copy.",
      "Export a summary inspection report if you need a record of what was checked."
    ],
    "limits": "Removing Info and XMP does not remove attachments, scripts, forms, hidden page text or visible information. Use structural rebuilding or redaction for those different tasks.",
    "related": [
      "pdf-sanitise",
      "redact",
      "preflight",
      "pdf-compare"
    ]
  },
  "pdf-sanitise": {
    "name": "Clean PDF structure",
    "title": "Remove PDF attachments, forms and metadata",
    "description": "Rebuild a PDF without its original document metadata, attachments, forms, annotations, links, document scripts or signatures.",
    "intro": "When metadata cleaning alone is not enough, create a new PDF from the original page content rather than carrying over the whole document structure. It is suitable for removing original document-level interactive features.",
    "steps": [
      "Choose a PDF and review the local inspection summary.",
      "Acknowledge that the original interactive features and signatures will not be retained.",
      "Rebuild the document and download the new structural copy, then inspect it again if needed."
    ],
    "limits": "Invisible text, OCR layers and other material inside page content can remain. This is not a redaction tool; use the raster redactor when the underlying page content must not be retained.",
    "related": [
      "pdf-inspect",
      "redact",
      "pdf"
    ]
  },
  "redact": {
    "name": "Redact PDFs and images",
    "title": "Redact PDFs and images privately",
    "description": "Black out selected areas of PDFs or images and export a flattened copy without the original pixels under the redaction boxes.",
    "intro": "Cover names, addresses, account details or confidential passages before sharing a screenshot or document. Unlike placing a black annotation over existing text, the export rebuilds the visible pixels.",
    "steps": [
      "Choose an image or PDF, then navigate to the page you need to edit.",
      "Draw the redaction rectangles, adjusting the zoom or coordinates as necessary.",
      "Review every page and download the flattened copy. Open that copy to check what is actually visible."
    ],
    "limits": "PDF export is rasterised, so searchable text, original links, forms and signatures are not retained. You still need to identify every sensitive region; this tool does not automatically recognise personal data.",
    "related": [
      "pdf-inspect",
      "pdf-sanitise",
      "privacy-find"
    ]
  },
  "image": {
    "name": "Convert and resize images",
    "title": "Convert, resize and compress images",
    "description": "Convert SVG, PNG, JPEG and WebP images, change dimensions or reduce file size. Process single images or a batch on your device.",
    "intro": "Convert WebP to JPG, PNG to JPEG, or prepare images in a consistent format for a website or document. Batch mode lets you apply the same resize and quality settings to a whole selection.",
    "steps": [
      "Choose the output format you want (JPG, PNG or WebP), then choose an image or a batch.",
      "Set a maximum size and, where supported, adjust quality. Preview the result for a single image.",
      "Download the converted image or the ZIP of batch results."
    ],
    "limits": "Conversion re-encodes the pixels and may alter quality or transparency depending on the format. If you only need to remove JPEG or PNG metadata without re-encoding, use the photo metadata remover.",
    "related": [
      "metadata",
      "pdf",
      "redact",
      "images-to-pdf",
      "image-compress"
    ]
  },
  "pdf": {
    "name": "Merge, split and edit PDF pages",
    "title": "Merge, split and reorder PDFs",
    "description": "Combine PDFs, extract pages, reorder, rotate, add images or blank pages, crop and number a document. Keep the files on your device.",
    "intro": "Make a single pack from several reports, split off selected pages, or add JPEG/PNG images to a PDF. The page workbench also supports simple stamps, numbering, form flattening and explicit output metadata choices.",
    "steps": [
      "Add PDFs or images to the workbench.",
      "Select, drag, rotate, duplicate or remove pages; add blank pages, page numbers or a watermark as needed.",
      "Review the page order and metadata/form options before downloading your new PDF."
    ],
    "limits": "This edits page structure and overlays, not the existing words in a document. Cropping does not erase concealed content. Editing a signed PDF invalidates its signature.",
    "related": [
      "pdf-inspect",
      "pdf-sanitise",
      "redact",
      "pdf-text",
      "images-to-pdf",
      "pdf-compare"
    ]
  },
  "document-markdown": {
    "name": "Convert documents to Markdown",
    "title": "PDF, Word and documents to Markdown",
    "description": "Convert Word, PDF, PowerPoint, spreadsheets and other documents to Markdown locally. Copy, download or edit the converted text.",
    "intro": "Turn a report, manuscript or spreadsheet into portable Markdown for note-taking, publishing or analysis. Conversion runs on your device using a WebAssembly document converter.",
    "steps": [
      "Choose a supported document, such as DOCX, text-based PDF, XLSX, PPTX or EPUB.",
      "Wait for conversion and review the resulting Markdown, particularly tables and headings.",
      "Copy it, download the Markdown file or send the result to the local Markdown editor."
    ],
    "limits": "Scanned or image-only PDFs need optical character recognition, which is not provided here. Complex layout, graphics and formatting do not always translate faithfully to Markdown.",
    "related": [
      "markdown-editor",
      "diff",
      "pdf-text"
    ]
  },
  "hash": {
    "name": "SHA-256 file checksum",
    "title": "SHA-256 file checksum calculator",
    "description": "Calculate a SHA-256 checksum for any file, or compare it against an expected fingerprint. Files are read only in your browser.",
    "intro": "A checksum is a fingerprint of the exact bytes in a file. Use it to check whether a download matches a published checksum or whether two copies are byte-for-byte identical.",
    "steps": [
      "Choose one or more files of any type.",
      "Copy the calculated SHA-256 value, or paste an expected checksum to compare.",
      "If values differ, check the source and download again before trusting the file."
    ],
    "limits": "A matching checksum proves the bytes match the expected value, not that the file is safe or the publisher is trustworthy. Obtain the expected value through a trusted channel.",
    "related": [
      "secret",
      "preflight"
    ]
  },
  "secret": {
    "name": "Generate secure random secrets",
    "title": "Secure random key and secret generator",
    "description": "Generate random app keys, JWT or session secrets, webhook tokens and UUIDs in Hex, Base64 or Base64URL, without sending them anywhere.",
    "intro": "Create new values for environment variables or application configuration without using a remote generator. Sets uses the browser’s cryptographic random number generator and provides equivalent terminal commands.",
    "steps": [
      "Choose the purpose and output format, or set the strength manually.",
      "Generate a value and copy the secret, a ready-to-use environment variable line or the terminal command.",
      "Store the value securely in your application's secret manager rather than a public repository."
    ],
    "limits": "Generation alone does not make an application secure. Choose the format and length required by your library or service, never reuse secrets between environments, and do not share the generated value.",
    "related": [
      "hash"
    ]
  },
  "csv": {
    "name": "Clean and deduplicate CSV files",
    "title": "Clean CSV and remove duplicate rows",
    "description": "Clean CSV or TSV files: trim whitespace, remove empty or duplicate rows, replace values and export CSV or JSON. No account or uploads.",
    "intro": "Tidy a spreadsheet export before importing it into another system, analysing survey responses or sharing a dataset. The tool keeps values as text instead of automatically losing leading zeros in codes.",
    "steps": [
      "Choose a CSV or TSV and check the detected delimiter and encoding.",
      "Select the cleaning operations; choose the key columns for deduplication and target fields for find and replace.",
      "Review the row counts and preview, then download the cleaned CSV/TSV or JSON."
    ],
    "limits": "A duplicate means the selected key values match, not necessarily that records are about the same person. Keep the source file and review changes before replacing important data.",
    "related": [
      "convert",
      "pseudonymise",
      "privacy-find",
      "csv-validate"
    ]
  },
  "convert": {
    "name": "Convert JSON, CSV and YAML",
    "title": "JSON to CSV, CSV to JSON and YAML converter",
    "description": "Convert JSON, CSV and YAML, format or validate JSON and preserve text identifiers by default. Paste data or open a local file.",
    "intro": "Move data between a spreadsheet-friendly CSV, structured JSON and YAML configuration. You can also select the same source and target format to check syntax and tidy the representation.",
    "steps": [
      "Choose the source and target formats, then paste text or open a file.",
      "Check the output and any conversion warnings. CSV values stay as strings unless type inference is enabled.",
      "Copy or download the result. If opening a CSV in a spreadsheet, consider the formula-protection option."
    ],
    "limits": "CSV is a flat table: nested objects are serialised into JSON cells and null values become empty cells. Round trips between formats may not preserve types, comments or formatting.",
    "related": [
      "csv",
      "pseudonymise",
      "markdown-editor",
      "csv-validate"
    ]
  },
  "diff": {
    "name": "Compare text and documents",
    "title": "Compare text, Word and PDF documents",
    "description": "Compare two texts or extract text from Word and PDF files to see additions and deletions, privately in your browser.",
    "intro": "Find changes between draft policies, agreement versions, copy edits or exported notes without sending confidential documents to a comparison service. Choose a line, word or character view.",
    "steps": [
      "Paste the original and revised text, or select TXT, Markdown, DOCX or PDF files.",
      "Choose the level of comparison that helps you review the changes.",
      "Inspect highlighted additions and removals. Check the original documents when appearance or review features matter."
    ],
    "limits": "This compares extracted text; it does not compare visual layout, images, comments, tracked changes or PDF annotations. Scanned PDFs may have no extractable text.",
    "related": [
      "pdf-text",
      "office",
      "markdown-editor",
      "pdf-compare"
    ]
  },
  "markdown-editor": {
    "name": "Markdown editor with preview",
    "title": "Markdown editor with live preview",
    "description": "Write Markdown or open a local Markdown file, see a live preview and copy or download your edited document. No account required.",
    "intro": "Draft a note, read a Markdown document or tidy the output of a document conversion. The side-by-side editor shows the source and rendered preview together so you can see the formatting as you work.",
    "steps": [
      "Open an existing Markdown or text file, or start with a blank document.",
      "Edit the text and check the live preview of headings, lists, links, tables and code blocks.",
      "Choose a filename and download the Markdown or copy the source."
    ],
    "limits": "The editor is not a collaborative document store or a full website preview. Save your work before closing the tab; formatting may differ in other Markdown applications.",
    "related": [
      "document-markdown",
      "diff"
    ]
  },
  "contrast": {
    "name": "Colour contrast checker",
    "title": "WCAG colour contrast checker",
    "description": "Check text, interface and palette contrast against WCAG ratios, test focus colours and preview colour-vision differences. Free and local.",
    "intro": "Check the colour pairs in a website, presentation or design system. Normal text needs more contrast than large text; choose the actual text size and weight rather than checking a palette in isolation.",
    "steps": [
      "Choose foreground and background colours and set the relevant text size and weight.",
      "Review WCAG AA/AAA contrast ratios, or audit a group of colours together.",
      "Check focus indicators and preview common colour-vision differences; use suggestions to adjust failing pairs."
    ],
    "limits": "Contrast ratios are only one part of accessibility. Simulations are design aids, not evidence of compliance; test controls, keyboard access and actual content with people, too.",
    "related": [
      "image"
    ]
  },
  "pdf-text": {
    "name": "Extract text from PDF",
    "title": "Extract text from PDF to plain text",
    "description": "Extract selectable text from PDF pages, copy it or save a TXT file locally. Choose pages and see which have no extractable text.",
    "intro": "Copy text from a report, extract a particular page range for analysis or get a plain-text version of a PDF without sending the document to a server.",
    "steps": [
      "Choose a PDF file and wait for the page count.",
      "Set the first and last pages, then extract their available text.",
      "Review the result, including any pages with no text, and copy it or download a TXT file."
    ],
    "limits": "This reads embedded text, not the visible appearance of every page. Scanned PDFs may need OCR, reading order may be imperfect, and invisible or previously hidden text can be included. Do not treat extraction as redaction.",
    "related": [
      "document-markdown",
      "diff",
      "pdf-inspect",
      "images-to-pdf",
      "pdf-compare"
    ]
  },
  "images-to-pdf": {
    "name": "Images to PDF",
    "title": "Convert images to PDF – JPG, PNG and WebP",
    "description": "Combine JPG, PNG and WebP images into one PDF. Set page order, paper size, margins and image quality, then download locally.",
    "intro": "Make a single PDF from photographs, screenshots or scans, ready to share or print. Choose the page order and whether the priority is a smaller file or preserving more visual detail.",
    "steps": [
      "Choose or drop JPEG, PNG or WebP images.",
      "Drag the files into page order, or use the up and down buttons. Select page size, orientation, margins and quality.",
      "Create the PDF, check the number of pages and file size, then download it. Open the PDF to review the page order and quality."
    ],
    "limits": "Images are re-encoded as still images on white pages. All quality presets may reduce resolution, and images are not OCRed or made searchable. The tool limits input and output sizes, and never silently skips a failed image.",
    "related": [
      "image",
      "pdf",
      "pdf-text",
      "redact",
      "image-compress"
    ]
  },
  "csv-validate": {
    "name": "CSV validator",
    "title": "CSV validator and data quality checker",
    "description": "Check CSV or TSV files for malformed records, duplicate headings, missing fields, exact duplicates and possible spreadsheet formulas. No upload.",
    "intro": "Check a dataset before importing it into a system, sharing it with a colleague or running analysis. Validation reports issues without changing the file, so you can decide what is genuinely a problem.",
    "steps": [
      "Open a CSV or TSV. Choose the encoding and delimiter if automatic detection is wrong.",
      "Review incorrect field counts, blank or duplicate headings, duplicate records, missing fields and possible formulas. Select required columns if needed.",
      "Download an issue report with record and column positions, or return to the source file to make corrections."
    ],
    "limits": "The checker cannot tell whether values are factually correct or suit a particular database. Blank optional fields and duplicate records can be legitimate. It checks up to 50,000 data records, 250 columns and 8 MB.",
    "related": [
      "csv",
      "convert",
      "pseudonymise",
      "privacy-find"
    ]
  },
  "image-compress": {
    "name": "Image compressor",
    "title": "Compress images – JPG, PNG and WebP",
    "description": "Reduce image file sizes locally, choose a target in KB, compare the before and after, and download compressed JPG, PNG or WebP files.",
    "intro": "Make photographs and screenshots smaller for a website, form, email or file upload. Choose a target such as 100 KB or 500 KB if you have a size limit, or set quality and dimensions yourself.",
    "steps": [
      "Choose one or more JPEG, PNG or WebP images.",
      "Select output format and starting quality. Enter a target size if you have a limit, and allow further resizing only if you are happy to reduce resolution.",
      "Check the actual sizes and previews. Download individual copies or a ZIP containing only the files that became smaller."
    ],
    "limits": "Size targets are best effort, not guaranteed. PNG may not shrink without resizing; JPEG and WebP can lose detail. Images are re-encoded as still images and may lose metadata or change colour rendering. JPEG transparency is filled with white.",
    "related": [
      "image",
      "images-to-pdf",
      "metadata",
      "contrast"
    ]
  },
  "pdf-compare": {
    "name": "Visual PDF comparison",
    "title": "Compare PDF files visually – highlight changes",
    "description": "Compare two PDF pages side by side, highlight visible pixel differences, and scan corresponding page pairs privately in your browser.",
    "intro": "Check whether two versions of a report, proof, form or design look different. Unlike a text comparison, this renders both pages so that changes to images, layout and visible formatting can also be noticed.",
    "steps": [
      "Choose an original PDF and a revised PDF.",
      "Select matching pages and compare them, or scan up to 25 consecutive page pairs. Adjust the threshold to ignore or reveal smaller pixel differences.",
      "Review highlighted changes and page sizes. Select a different page pair after insertions or deletions; export a scan report if useful."
    ],
    "limits": "This compares rendered pixels at a bounded resolution, not document identity or hidden content. Rendering of fonts may vary; metadata, signatures, attachments and invisible text are not compared. Page pairing is by position, not semantic matching.",
    "related": [
      "diff",
      "pdf",
      "pdf-text",
      "pdf-inspect",
      "redact"
    ]
  }
};
