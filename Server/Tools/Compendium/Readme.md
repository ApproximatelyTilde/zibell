# Compendium Tooling (`Server/Tools/Compendium`)

Reusable pipeline for validating, repairing, extracting tables and artwork, normalizing schemas, and ingesting new Mongoose Traveller (`MGT2E`) sourcebooks.

## Adding a Future Book

1. Place the source PDF (or page-image folder) inside `Server/External/Books/` (never modify existing files there).
2. Add an entry to `Server/Data/Compendium/MGT2E/Sources.yaml` with:
   - `id`, `name`, `abbreviation`, `filename`, `sourceKind` (`pdf` or `imageDirectory`)
   - `publisher`, `publishedDate` (quoted ISO date), optional `pdfRevisionDate`, `edition`
   - `pageOffset` (`pdfPage - printedPage`), optional `pageRange` (`[start, end]` for boxed sets)
   - `excludedSections` for covers, copyright pages, indices, or non-general adventures
3. Ensure the book JSON exists at `Server/Data/Compendium/MGT2E/book/book-<id>.json`, then run:
   ```powershell
   .\.venv\Scripts\python.exe -m Server.Tools.Compendium.IngestBook <SOURCE_ID>
   ```
4. Open the generated review sheet under `Scratch/ArtworkReview/` to inspect non-SMask opaque artwork, check `ValidateCompendium.py`, and run `pytest .tests/TestCompendiumParity.py`.

## Commands

- Validate everything (with PDF page parity):
  ```powershell
  .\.venv\Scripts\python.exe Server/Tools/Compendium/ValidateCompendium.py --CheckPDF
  ```
- Re-extract tables for specific books:
  ```powershell
  .\.venv\Scripts\python.exe Server/Tools/Compendium/ExtractTables.py ACS1 ACS2 ACS3 ACS4 RHB VHB
  ```
- Re-extract artwork & regenerate the non-SMask preview contact sheet:
  ```powershell
  .\.venv\Scripts\python.exe Server/Tools/Compendium/ExtractArtwork.py
  ```
- Normalize book schemas, regenerate `books.json`, sync `MB3` tables, and attach `media` arrays:
  ```powershell
  .\.venv\Scripts\python.exe Server/Tools/Compendium/NormalizeCompendium.py
  ```
- Repair `High Guard` OCR artifacts and pseudo-tables:
  ```powershell
  .\.venv\Scripts\python.exe Server/Tools/Compendium/RepairHighGuard.py
  ```
