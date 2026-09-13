import collections   as Collections
import json          as JavaScriptObjectNotation
import pathlib       as PathLibrary
import re            as RegularExpressions
import sys           as SystemLibrary
import typing        as Typing
import yaml          as YAMLParser
import PIL.Image     as PILImage
import pymupdf       as PyMuPDF

COMPENDIUM_ROOT_DIRECTORY : PathLibrary.Path       = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"
BOOKS_SOURCE_DIRECTORY    : PathLibrary.Path       = PathLibrary.Path("Server") / "External" / "Books"
BOOKS_JSON_DIRECTORY      : PathLibrary.Path       = COMPENDIUM_ROOT_DIRECTORY / "book"
MEDIA_DIRECTORY           : PathLibrary.Path       = COMPENDIUM_ROOT_DIRECTORY / "Media"
REQUIRED_BOOK_KEYS        : Typing.Tuple[str, ...] = ("schemaVersion", "id", "source", "name", "data")
ALLOWED_ENTRY_TYPES       : Typing.Set[str]        = {
    "section",
    "entries",
    "list",
    "inset",
    "table",
    "image"
}
ALLOWED_MEDIA_CATEGORIES  : Typing.Set[str]        = {
    "Illustration",
    "Portrait",
    "Equipment",
    "Vehicle",
    "Starship",
    "Creature",
    "Robot",
    "Deckplan",
    "Map",
    "Diagram"
}
DOMAIN_DATASET_MAP        : Typing.Dict[str, str]  = {
    "bestiary.json" : "creature",
    "careers.json"  : "career",
    "items.json"    : "item",
    "psionics.json" : "psionic",
    "robots.json"   : "robot",
    "rules.json"    : "rule",
    "skills.json"   : "skill",
    "species.json"  : "species",
    "starships.json": "starship",
    "tables.json"   : "table",
    "vehicles.json" : "vehicle",
    "worlds.json"   : "world"
}
GLUED_WORD_PATTERN        : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"[a-z]{3}[A-Z][a-z]{3}")
LONG_TOKEN_PATTERN        : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"\b[A-Za-z]{22,}\b")
FLATTENED_TABLE_PATTERN   : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"(?:Weapon|Armour|Item)\s+TL\s+(?:Range|Protection|Cost|Mass)\s+|Standard Skill Packages\s+Skill\s+TL\s+Bandwidth|^[A-Z]?\s*[A-Za-z ]{4,40}\b(?:1D|2D|3D|D66)\s+(?:Result|Event|Mishap|Outcome|Effect)\s+")

def LoadSourceEntries(CompendiumRoot: PathLibrary.Path) -> Typing.List[Typing.Dict[str, Typing.Any]]:
    SourcesPath : PathLibrary.Path = CompendiumRoot / "Sources.yaml"
    Payload     : Typing.Any       = YAMLParser.safe_load(SourcesPath.read_text(encoding = "utf-8"))
    if isinstance(Payload, dict):
        return list(Payload.get("sources") or [])

    return []

def ValidateBookNode(Node: Typing.Any, BookID: str, Stats: Typing.Dict[str, int], Errors: Typing.List[str], CompendiumRoot: PathLibrary.Path) -> None:
    if isinstance(Node, str):
        Stats["GluedWords"] += len(GLUED_WORD_PATTERN.findall(Node))
        Stats["LongTokens"] += len(LONG_TOKEN_PATTERN.findall(Node))
        if (len(Node) >= 120) and FLATTENED_TABLE_PATTERN.search(Node):
            Stats["FlattenedTableHits"] += 1

        return

    if isinstance(Node, list):
        for ChildItem in Node:
            ValidateBookNode(ChildItem, BookID, Stats, Errors, CompendiumRoot)

        return

    if not isinstance(Node, dict):
        return

    NodeType: str = str(Node.get("type") or "")
    if NodeType and (NodeType not in ALLOWED_ENTRY_TYPES):
        Errors.append(f"{BookID}: invalid entry node type \"{NodeType}\"")

    if NodeType == "table":
        Stats["Tables"] += 1
        ColLabels : Typing.List[Typing.Any] = list(Node.get("colLabels") or [])
        Rows      : Typing.List[Typing.Any] = list(Node.get("rows") or [])
        if len(ColLabels) == 0:
            Stats["EmptyColTables"] += 1

        elif (len(ColLabels) == 1) and (not bool(Node.get("allowSingleColumn"))):
            Stats["SingleColTables"] += 1

        if len(Rows) == 0:
            Stats["EmptyRowTables"] += 1

        if ColLabels and any((isinstance(Row, list) and (len(Row) != len(ColLabels))) for Row in Rows):
            Stats["RaggedTables"] += 1

        if (len(ColLabels) <= 2) and (len(Rows) <= 2):
            Joined: str = " ".join(str(Col) for Col in ColLabels) + " " + " ".join(str(Cell) for Row in Rows if isinstance(Row, list) for Cell in Row)
            if RegularExpressions.fullmatch(r"[\d\s\.,\-\+A-Za-z]{0,20}", Joined.strip()) and any(Ch.isdigit() for Ch in Joined):
                Stats["TinyNumericTables"] += 1

    elif NodeType == "image":
        Stats["Images"] += 1
        RelativePath : str = str(Node.get("path") or "")
        CategoryName : str = str(Node.get("category") or "")
        if CategoryName not in ALLOWED_MEDIA_CATEGORIES:
            Errors.append(f"{BookID}: invalid image category \"{CategoryName}\"")

        if not RelativePath:
            Errors.append(f"{BookID}: image entry missing path")

        else:
            CleanRelative : str              = RelativePath.replace("MGT2E/", "", 1) if RelativePath.startswith("MGT2E/") else RelativePath
            AssetPath     : PathLibrary.Path = CompendiumRoot / CleanRelative
            if not AssetPath.is_file():
                Errors.append(f"{BookID}: missing image asset \"{RelativePath}\"")

            elif bool(Node.get("hasAlpha")):
                with PILImage.open(AssetPath) as LoadedImage:
                    if LoadedImage.mode not in ("RGBA", "LA", "PA"):
                        Errors.append(f"{BookID}: image marked hasAlpha lacks alpha channel \"{RelativePath}\"")

    for KeyName, ValueItem in Node.items():
        if KeyName in ("type", "source", "id", "path", "assetID", "category"):
            continue

        ValidateBookNode(ValueItem, BookID, Stats, Errors, CompendiumRoot)

def ValidateCompendium(CompendiumRoot: PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY, CheckPDFCoverage: bool = False) -> Typing.Dict[str, Typing.Any]:
    Errors   : Typing.List[str]                          = []
    Warnings : Typing.List[str]                          = []
    Report   : Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
    }
    Sources  : Typing.List[Typing.Dict[str, Typing.Any]] = LoadSourceEntries(CompendiumRoot)
    SourceIDs: Typing.Set[str]                           = {
        str(Entry.get("id") or "").upper() for Entry in Sources
    }

    BooksManifestPath : PathLibrary.Path                          = CompendiumRoot / "books.json"
    BooksManifest     : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.loads(BooksManifestPath.read_text(encoding = "utf-8"))
    BookEntries       : Typing.List[Typing.Dict[str, Typing.Any]] = list(BooksManifest.get("book") or [])
    ManifestIDs       : Typing.Set[str]                           = {
        str(Entry.get("id") or "").upper() for Entry in BookEntries
    }

    if ManifestIDs != SourceIDs:
        Errors.append(f"books.json mismatch: missing={sorted(SourceIDs - ManifestIDs)}, extra={sorted(ManifestIDs - SourceIDs)}")

    for SourceEntry in Sources:
        BookID   : str              = str(SourceEntry.get("id") or "").upper()
        BookPath : PathLibrary.Path = CompendiumRoot / "book" / f"book-{BookID.lower()}.json"
        if not BookPath.is_file():
            Errors.append(f"Missing book JSON for source {BookID}: {BookPath.name}")
            continue

        BookPayload : Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads(BookPath.read_text(encoding = "utf-8"))
        MissingKeys : Typing.List[str]             = [KeyName for KeyName in REQUIRED_BOOK_KEYS if (KeyName not in BookPayload)]
        if MissingKeys:
            Errors.append(f"{BookID}: missing top-level keys {MissingKeys}")

        Stats: Typing.Dict[str, int] = {
            "Tables"            : 0,
            "EmptyColTables"    : 0,
            "SingleColTables"   : 0,
            "EmptyRowTables"    : 0,
            "RaggedTables"      : 0,
            "TinyNumericTables" : 0,
            "Images"            : 0,
            "GluedWords"        : 0,
            "LongTokens"        : 0,
            "FlattenedTableHits": 0
        }
        ValidateBookNode(BookPayload.get("data") or [], BookID, Stats, Errors, CompendiumRoot)
        Report[BookID] = Stats

        if Stats["EmptyColTables"] > 0:
            Errors.append(f"{BookID}: {Stats['EmptyColTables']} table(s) with empty colLabels")

        if Stats["EmptyRowTables"] > 0:
            Errors.append(f"{BookID}: {Stats['EmptyRowTables']} table(s) with empty rows")

        if Stats["RaggedTables"] > 0:
            Errors.append(f"{BookID}: {Stats['RaggedTables']} ragged table(s)")

        if Stats["SingleColTables"] > 0:
            Warnings.append(f"{BookID}: {Stats['SingleColTables']} single-column table(s)")

        if Stats["TinyNumericTables"] > 0:
            Warnings.append(f"{BookID}: {Stats['TinyNumericTables']} tiny numeric pseudo-table(s)")

        if Stats["FlattenedTableHits"] > 0:
            Warnings.append(f"{BookID}: {Stats['FlattenedTableHits']} potential flattened table string(s)")

        if Stats["GluedWords"] > 20:
            Warnings.append(f"{BookID}: {Stats['GluedWords']} glued CamelCase token(s)")

    DomainStats: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
    }
    for FileName, RootKey in DOMAIN_DATASET_MAP.items():
        DatasetPath: PathLibrary.Path = CompendiumRoot / FileName
        if not DatasetPath.is_file():
            Errors.append(f"Missing domain dataset: {FileName}")
            continue

        Payload   : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.loads(DatasetPath.read_text(encoding = "utf-8"))
        Records   : Typing.List[Typing.Dict[str, Typing.Any]] = list(Payload.get(RootKey) or [])
        KeyShapes : Typing.Set[Typing.Tuple[str, ...]]        = {
            tuple(sorted(Record.keys())) for Record in Records if isinstance(Record, dict)
        }
        BadSources: Typing.Set[str] = {
            str(Record.get("source") or "").upper() for Record in Records if (str(Record.get("source") or "").upper() not in SourceIDs)
        }
        MissingPages: int = sum(1 for Record in Records if (not Record.get("page")))
        if BadSources:
            Errors.append(f"{FileName}: unknown sources {sorted(BadSources)}")

        if MissingPages > 0:
            Errors.append(f"{FileName}: {MissingPages} record(s) missing page")

        for Record in Records:
            for MediaItem in list(Record.get("media") or []):
                RelPath: str = str(MediaItem.get("path") or "")
                CleanRel: str = RelPath.replace("MGT2E/", "", 1) if RelPath.startswith("MGT2E/") else RelPath
                if (not RelPath) or (not (CompendiumRoot / CleanRel).is_file()):
                    Errors.append(f"{FileName}: missing media asset \"{RelPath}\" on \"{Record.get('name')}\"")

        DomainStats[FileName] = {
            "Count"       : len(Records),
            "KeyShapes"   : len(KeyShapes),
            "SourceCounts": dict(sorted(Collections.Counter(str(R.get("source") or "") for R in Records).items()))
        }

    if CheckPDFCoverage:
        TokenPattern: RegularExpressions.Pattern[str] = RegularExpressions.compile(r"[a-z0-9]{4,}")
        for SourceEntry in Sources:
            if str(SourceEntry.get("sourceKind") or "pdf") != "pdf":
                continue

            BookID   : str              = str(SourceEntry.get("id") or "").upper()
            FileName : str              = str(SourceEntry.get("filename") or "")
            PDFPath  : PathLibrary.Path = BOOKS_SOURCE_DIRECTORY / FileName
            if not PDFPath.is_file():
                Errors.append(f"{BookID}: missing source PDF {FileName}")
                continue

            BookPayload : Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads((CompendiumRoot / "book" / f"book-{BookID.lower()}.json").read_text(encoding = "utf-8"))
            JSONTokens  : Typing.Set[str]              = set(TokenPattern.findall(JavaScriptObjectNotation.dumps(BookPayload.get("data") or []).lower()))
            ExcludedSet : Typing.Set[int]              = set()
            for ExItem in list(SourceEntry.get("excludedSections") or []):
                ExRange = ExItem.get("pdfPages") or []
                if len(ExRange) == 2:
                    ExcludedSet.update(range(int(ExRange[0]), int(ExRange[1]) + 1))

            PageRange : Typing.List[int] = list(SourceEntry.get("pageRange") or [])
            Document                     = PyMuPDF.open(str(PDFPath))
            StartIdx  : int              = (int(PageRange[0]) - 1) if (len(PageRange) == 2) else 0
            EndIdx    : int              = int(PageRange[1]) if (len(PageRange) == 2) else len(Document)
            LowPages  : Typing.List[int] = []
            for PageIdx in range(StartIdx, min(EndIdx, len(Document))):
                OneBased: int = PageIdx + 1
                if OneBased in ExcludedSet:
                    continue

                PageTokens: Typing.List[str] = TokenPattern.findall(Document[PageIdx].get_text("text").lower())
                if len(PageTokens) < 40:
                    continue

                Hits     : int   = sum(1 for Token in PageTokens if (Token in JSONTokens))
                Coverage : float = Hits / len(PageTokens)
                if Coverage < 0.70:
                    LowPages.append(OneBased)

            Document.close()
            if LowPages:
                Warnings.append(f"{BookID}: {len(LowPages)} non-excluded PDF page(s) below 70% token coverage: {LowPages[:10]}")

    return {
        "Valid"   : (len(Errors) == 0),
        "Errors"  : Errors,
        "Warnings": Warnings,
        "Books"   : Report,
        "Domains" : DomainStats
    }

def Main() -> int:
    CheckPDF : bool                          = ("--CheckPDF" in SystemLibrary.argv)
    Strict   : bool                          = ("--Strict" in SystemLibrary.argv)
    Result   : Typing.Dict[str, Typing.Any]  = ValidateCompendium(CheckPDFCoverage = CheckPDF)
    print(f"Valid: {Result['Valid']} | Errors: {len(Result['Errors'])} | Warnings: {len(Result['Warnings'])}")
    for Err in Result["Errors"]:
        print(f"  [ERROR] {Err}")

    for Warn in Result["Warnings"]:
        print(f"  [WARN]  {Warn}")

    if ("--JSON" in SystemLibrary.argv):
        print(JavaScriptObjectNotation.dumps(Result, indent = 2))

    if Result["Errors"] or (Strict and Result["Warnings"]):
        return 1

    return 0

if __name__ == "__main__":
    raise SystemExit(Main())
