import collections as Collections
import json        as JavaScriptObjectNotation
import pathlib     as PathLibrary
import re          as RegularExpressions
import typing      as Typing
import yaml        as YAMLParser

COMPENDIUM_ROOT_DIRECTORY : PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"
BOOKS_JSON_DIRECTORY      : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "book"
MEDIA_INDEX_PATH          : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "Media" / "MediaIndex.json"
DICE_HEADER_PATTERN       : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"^(?:D2|D3|D6|D10|D66|D106|\d+D\d*(?:\s*[+-]\s*\d+)?)$", RegularExpressions.IGNORECASE)
NORMALIZE_NAME_PATTERN    : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"[^a-z0-9]+")

def NormalizeName(RawName: str) -> str:
    return NORMALIZE_NAME_PATTERN.sub("", RawName.lower())

def NormalizeAllBooks() -> Typing.Dict[str, Typing.Any]:
    SourcesPayload : Typing.Dict[str, Typing.Any]              = YAMLParser.safe_load((COMPENDIUM_ROOT_DIRECTORY / "Sources.yaml").read_text(encoding = "utf-8"))
    SourcesList    : Typing.List[Typing.Dict[str, Typing.Any]] = list(SourcesPayload.get("sources") or [])
    MediaIndex     : Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
    }
    if MEDIA_INDEX_PATH.is_file():
        MediaIndex = JavaScriptObjectNotation.loads(MEDIA_INDEX_PATH.read_text(encoding = "utf-8"))

    BooksManifestEntries: Typing.List[Typing.Dict[str, Typing.Any]] = []
    UpdatedBooks        : int                                       = 0
    for SourceEntry in SourcesList:
        BookID   : str              = str(SourceEntry.get("id") or "").upper()
        BookName : str              = str(SourceEntry.get("name") or BookID)
        BookPath : PathLibrary.Path = BOOKS_JSON_DIRECTORY / f"book-{BookID.lower()}.json"
        if not BookPath.is_file():
            continue

        RawBook      : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.loads(BookPath.read_text(encoding = "utf-8"))
        Sections     : Typing.List[Typing.Dict[str, Typing.Any]] = list(RawBook.get("data") or [])
        BookMediaRaw : Typing.List[Typing.Dict[str, Typing.Any]] = list(MediaIndex.get(BookID) or [])

        SectionPages: Typing.List[Typing.Tuple[int, Typing.Dict[str, Typing.Any]]] = []
        for Sec in Sections:
            Sec["media"] = []
            SecPage: int = int(Sec.get("page") or 1)
            SectionPages.append((SecPage, Sec))

        SectionPages.sort(key = lambda Item: Item[0])
        PublicMediaList: Typing.List[Typing.Dict[str, Typing.Any]] = []
        for Asset in BookMediaRaw:
            MediaRef: Typing.Dict[str, Typing.Any] = {
                "assetID"  : Asset["assetID"],
                "path"     : Asset["path"],
                "category" : Asset["category"],
                "page"     : int(Asset["page"]),
                "width"    : int(Asset["width"]),
                "height"   : int(Asset["height"]),
                "hasAlpha" : bool(Asset["hasAlpha"]),
                "caption"  : str(Asset.get("caption") or ""),
                "alt"      : str(Asset.get("alt") or ""),
                "placement": "gallery"
            }
            PublicMediaList.append(MediaRef)
            AssetPage: int = int(Asset["page"])
            TargetSec: Typing.Optional[Typing.Dict[str, Typing.Any]] = None
            for SP, SecObj in SectionPages:
                if SP <= AssetPage:
                    TargetSec = SecObj

                else:
                    break

            if (TargetSec is None) and SectionPages:
                TargetSec = SectionPages[0][1]

            if TargetSec is not None:
                TargetSec["media"].append(MediaRef)

        NormalizedBook: Typing.Dict[str, Typing.Any] = {
            "schemaVersion": 2,
            "id"           : BookID,
            "source"       : BookID,
            "name"         : BookName,
            "media"        : PublicMediaList,
            "data"         : Sections
        }
        BookPath.write_text(JavaScriptObjectNotation.dumps(NormalizedBook, ensure_ascii = False, indent = 2), encoding = "utf-8")
        UpdatedBooks += 1

        ContentsList: Typing.List[Typing.Dict[str, Typing.Any]] = []
        for Sec in Sections:
            ContentsList.append({
                "name": str(Sec.get("name") or "Chapter"),
                "page": int(Sec.get("page") or 1)
            })

        BooksManifestEntries.append({
            "id"          : BookID,
            "source"      : BookID,
            "name"        : BookName,
            "abbreviation": str(SourceEntry.get("abbreviation") or BookID),
            "published"   : str(SourceEntry.get("publishedDate") or ""),
            "author"      : str(SourceEntry.get("publisher") or "Mongoose Publishing"),
            "group"       : "sourcebook",
            "contents"    : ContentsList
        })

    ManifestPath: PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "books.json"
    ManifestPath.write_text(JavaScriptObjectNotation.dumps({"book": BooksManifestEntries}, ensure_ascii = False, indent = 2), encoding = "utf-8")
    return {
        "UpdatedBooks": UpdatedBooks,
        "ManifestCount": len(BooksManifestEntries)
    }

def SyncDomainTables() -> int:
    TablesPath : PathLibrary.Path                          = COMPENDIUM_ROOT_DIRECTORY / "tables.json"
    Payload    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.loads(TablesPath.read_text(encoding = "utf-8"))
    Existing   : Typing.List[Typing.Dict[str, Typing.Any]] = list(Payload.get("table") or [])
    ExistingKeys: Typing.Set[Typing.Tuple[str, str]]       = {
        (str(Item.get("source") or "").upper(), NormalizeName(str(Item.get("name") or ""))) for Item in Existing
    }
    AddedCount: int = 0

    def CollectBookTables(Node: Typing.Any, BookID: str, CurPage: int, CurHeading: str) -> None:
        nonlocal AddedCount
        if isinstance(Node, list):
            for Child in Node:
                CollectBookTables(Child, BookID, CurPage, CurHeading)

            return

        if not isinstance(Node, dict):
            return

        NextPage    : int = int(Node.get("page") or CurPage)
        NextHeading : str = str(Node.get("name") or CurHeading)
        if str(Node.get("type") or "") == "table":
            ColLabels : Typing.List[str]             = [str(C) for C in list(Node.get("colLabels") or [])]
            Rows      : Typing.List[Typing.List[str]] = list(Node.get("rows") or [])
            Caption   : str                          = str(Node.get("caption") or "").strip()
            TableName : str                          = Caption if Caption else NextHeading
            if (len(ColLabels) >= 2) and (len(Rows) >= 2) and TableName:
                KeyPair: Typing.Tuple[str, str] = (BookID, NormalizeName(TableName))
                if (BookID == "MB3") and (KeyPair not in ExistingKeys):
                    RollExpr: Typing.Optional[str] = str(Node.get("rollExpression")) if Node.get("rollExpression") else (ColLabels[0].strip().upper() if DICE_HEADER_PATTERN.match(ColLabels[0].strip()) else None)
                    Existing.append({
                        "name"          : TableName,
                        "source"        : BookID,
                        "page"          : NextPage,
                        "category"      : "Mercenary Operations",
                        "rollExpression": RollExpr,
                        "columns"       : ColLabels,
                        "rows"          : Rows
                    })
                    ExistingKeys.add(KeyPair)
                    AddedCount += 1

            return

        if isinstance(Node.get("entries"), list):
            CollectBookTables(Node["entries"], BookID, NextPage, NextHeading)

    for BookID in ("MB3",):
        BookPath: PathLibrary.Path = BOOKS_JSON_DIRECTORY / f"book-{BookID.lower()}.json"
        if BookPath.is_file():
            BookData = JavaScriptObjectNotation.loads(BookPath.read_text(encoding = "utf-8"))
            CollectBookTables(BookData.get("data") or [], BookID, 1, BookID)

    Payload["table"] = Existing
    TablesPath.write_text(JavaScriptObjectNotation.dumps(Payload, ensure_ascii = False, indent = 2), encoding = "utf-8")
    return AddedCount

def LinkMediaToDomainDatasets() -> Typing.Dict[str, int]:
    if not MEDIA_INDEX_PATH.is_file():
        return {
        }

    MediaIndex: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = JavaScriptObjectNotation.loads(MEDIA_INDEX_PATH.read_text(encoding = "utf-8"))
    MediaByBookPage: Typing.Dict[Typing.Tuple[str, int], Typing.List[Typing.Dict[str, Typing.Any]]] = Collections.defaultdict(list)
    for BookID, Assets in MediaIndex.items():
        for Asset in Assets:
            MediaByBookPage[(BookID.upper(), int(Asset["page"]))].append({
                "assetID"  : Asset["assetID"],
                "path"     : Asset["path"],
                "category" : Asset["category"],
                "page"     : int(Asset["page"]),
                "width"    : int(Asset["width"]),
                "height"   : int(Asset["height"]),
                "hasAlpha" : bool(Asset["hasAlpha"]),
                "caption"  : str(Asset.get("caption") or ""),
                "alt"      : str(Asset.get("alt") or ""),
                "placement": "gallery"
            })

    DomainTargets: Typing.Dict[str, str] = {
        "bestiary.json" : "creature",
        "items.json"    : "item",
        "robots.json"   : "robot",
        "species.json"  : "species",
        "starships.json": "starship",
        "vehicles.json" : "vehicle"
    }
    LinkedCounts: Typing.Dict[str, int] = {
    }
    for FileName, RootKey in DomainTargets.items():
        DatasetPath: PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / FileName
        if not DatasetPath.is_file():
            continue

        Payload : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.loads(DatasetPath.read_text(encoding = "utf-8"))
        Records : Typing.List[Typing.Dict[str, Typing.Any]] = list(Payload.get(RootKey) or [])
        Linked  : int                                       = 0
        for Rec in Records:
            SrcCode : str = str(Rec.get("source") or "").upper()
            PgVal   : int = int(Rec.get("page") or 0)
            Matched : Typing.List[Typing.Dict[str, Typing.Any]] = MediaByBookPage.get((SrcCode, PgVal), [])
            if Matched:
                Rec["media"] = Matched
                Linked += 1

            elif "media" in Rec:
                Rec.pop("media", None)

        DatasetPath.write_text(JavaScriptObjectNotation.dumps(Payload, ensure_ascii = False, indent = 2), encoding = "utf-8")
        LinkedCounts[FileName] = Linked

    return LinkedCounts

def NormalizeAll() -> Typing.Dict[str, Typing.Any]:
    BookResult   = NormalizeAllBooks()
    AddedTables  = SyncDomainTables()
    LinkedCounts = LinkMediaToDomainDatasets()
    return {
        "Books"       : BookResult,
        "AddedTables" : AddedTables,
        "MediaLinked" : LinkedCounts
    }

if __name__ == "__main__":
    print(JavaScriptObjectNotation.dumps(NormalizeAll(), indent = 2))
