import json                                       as JavaScriptObjectNotation
import pathlib                                    as PathLibrary
import sys                                        as SystemLibrary
import typing                                     as Typing
import yaml                                       as YAMLParser
import Server.Tools.Compendium.ExtractArtwork     as ExtractArtwork
import Server.Tools.Compendium.ExtractTables      as ExtractTables
import Server.Tools.Compendium.FilterBlankArtwork as FilterBlankArtwork
import Server.Tools.Compendium.NormalizeCompendium as NormalizeCompendium
import Server.Tools.Compendium.ValidateCompendium  as ValidateCompendium
import ExportStaticCompendium                     as StaticExporter

COMPENDIUM_ROOT_DIRECTORY : PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"
BOOKS_SOURCE_DIRECTORY    : PathLibrary.Path = PathLibrary.Path("Server") / "External" / "Books"

def FindSourceEntry(BookID: str) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
    Payload: Typing.Dict[str, Typing.Any] = YAMLParser.safe_load((COMPENDIUM_ROOT_DIRECTORY / "Sources.yaml").read_text(encoding = "utf-8"))
    for Entry in list(Payload.get("sources") or []):
        if str(Entry.get("id") or "").upper() == BookID.upper():
            return Entry

    return None

def IngestBook(BookID: str, DryRun: bool = False, SkipExport: bool = False) -> int:
    NormalizedID: str                                          = BookID.strip().upper()
    SourceEntry : Typing.Optional[Typing.Dict[str, Typing.Any]] = FindSourceEntry(NormalizedID)
    if SourceEntry is None:
        print(f"[ERROR] Source ID \"{NormalizedID}\" not found in Sources.yaml")
        return 1

    SourceKind : str              = str(SourceEntry.get("sourceKind") or "pdf")
    FileName   : str              = str(SourceEntry.get("filename") or "")
    SourcePath : PathLibrary.Path = BOOKS_SOURCE_DIRECTORY / FileName
    if not SourcePath.exists():
        print(f"[ERROR] Source path missing: {SourcePath}")
        return 1

    BookPath: PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "book" / f"book-{NormalizedID.lower()}.json"
    Excluded: Typing.Set[int]  = set()
    for Ex in list(SourceEntry.get("excludedSections") or []):
        Pair = Ex.get("pdfPages") or []
        if len(Pair) == 2:
            Excluded.update(range(int(Pair[0]), int(Pair[1]) + 1))

    if (SourceKind == "pdf") and BookPath.is_file():
        Tables = ExtractTables.ExtractTablesFromPDF(
            SourcePath,
            PageOffset    = int(SourceEntry.get("pageOffset") or 1),
            PageRange     = SourceEntry.get("pageRange"),
            ExcludedPages = Excluded
        )
        print(f"[TABLES] {NormalizedID}: extracted={len(Tables)}")
        if not DryRun:
            BookPayload = JavaScriptObjectNotation.loads(BookPath.read_text(encoding = "utf-8"))
            Replaced, Unmatched = ExtractTables.InjectTablesIntoBook(BookPayload, Tables)
            print(f"[TABLES] {NormalizedID}: replaced={Replaced}, unmatched={Unmatched}")
            BookPath.write_text(JavaScriptObjectNotation.dumps(BookPayload, ensure_ascii = False, indent = 2), encoding = "utf-8")

    ArtworkRecords = ExtractArtwork.ExtractBookArtwork(SourceEntry, DryRun = DryRun)
    print(f"[ARTWORK] {NormalizedID}: extracted={len(ArtworkRecords)}")
    if not DryRun:
        FilteredRecords: Typing.List[Typing.Dict[str, Typing.Any]] = []
        for Asset in ArtworkRecords:
            RelPath   : str              = str(Asset["path"]).replace("MGT2E/", "", 1)
            AssetPath : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / RelPath
            if not AssetPath.is_file():
                continue

            Reason, _ = FilterBlankArtwork.AnalyzeAssetBlankness(AssetPath, bool(Asset.get("hasAlpha")))
            if Reason is not None:
                AssetPath.unlink(missing_ok = True)
                continue

            FilteredRecords.append(Asset)

        ArtworkRecords = FilteredRecords
        IndexPath : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "Media" / "MediaIndex.json"
        IndexData : Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads(IndexPath.read_text(encoding = "utf-8")) if IndexPath.is_file() else {
        }
        IndexData[NormalizedID] = ArtworkRecords
        IndexPath.parent.mkdir(parents = True, exist_ok = True)
        IndexPath.write_text(JavaScriptObjectNotation.dumps(IndexData, ensure_ascii = False, indent = 2), encoding = "utf-8")
        SheetPath = ExtractArtwork.GenerateReviewSheet(ArtworkRecords, NormalizedID, f"ArtworkReview_{NormalizedID}.html")
        print(f"[ARTWORK] Review sheet: {SheetPath}")

        NormResult = NormalizeCompendium.NormalizeAll()
        print(f"[NORMALIZE] {JavaScriptObjectNotation.dumps(NormResult)}")

    Validation = ValidateCompendium.ValidateCompendium(CheckPDFCoverage = (SourceKind == "pdf"))
    print(f"[VALIDATE] Valid={Validation['Valid']} Errors={len(Validation['Errors'])} Warnings={len(Validation['Warnings'])}")
    for Err in Validation["Errors"]:
        print(f"  [ERROR] {Err}")

    if (not DryRun) and (not SkipExport) and Validation["Valid"]:
        StaticExporter.ExportStaticCompendium(ForceExport = True)
        print("[EXPORT] StaticCompendium refreshed.")

    return 0 if Validation["Valid"] else 1

def Main() -> int:
    Args: Typing.List[str] = [A for A in SystemLibrary.argv[1:] if (not A.startswith("--"))]
    if not Args:
        print("Usage: python -m Server.Tools.Compendium.IngestBook <SOURCE_ID> [--DryRun] [--SkipExport]")
        return 1

    DryRun     : bool = ("--DryRun" in SystemLibrary.argv)
    SkipExport : bool = ("--SkipExport" in SystemLibrary.argv)
    return IngestBook(Args[0], DryRun = DryRun, SkipExport = SkipExport)

if __name__ == "__main__":
    raise SystemExit(Main())
