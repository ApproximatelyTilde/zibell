import collections as Collections
import json        as JavaScriptObjectNotation
import pathlib     as PathLibrary
import re          as RegularExpressions
import sys         as SystemLibrary
import typing      as Typing
import yaml        as YAMLParser
import pymupdf     as PyMuPDF

COMPENDIUM_ROOT_DIRECTORY : PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"
BOOKS_SOURCE_DIRECTORY    : PathLibrary.Path = PathLibrary.Path("Server") / "External" / "Books"
REVIEW_OUTPUT_DIRECTORY   : PathLibrary.Path = PathLibrary.Path("Scratch") / "TableReview"
TOKEN_PATTERN             : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"[a-z0-9]{2,}")
DICE_HEADER_PATTERN       : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"^(?:D2|D3|D6|D10|D66|D106|\d+D\d*(?:\s*[+-]\s*\d+)?)$", RegularExpressions.IGNORECASE)
WHITESPACE_PATTERN        : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"\s+")
STOP_CAPTION_WORDS        : Typing.Set[str] = {
    "traveller",
    "t r a v e l l e r"
}

def CleanCellText(RawValue: Typing.Any) -> str:
    if RawValue is None:
        return ""

    Normalized: str = WHITESPACE_PATTERN.sub(" ", str(RawValue).replace("\u00ad", "").replace("\x08", " ")).strip()
    return Normalized

def DetectTableBounds(PageObj: PyMuPDF.Page, RawTable: Typing.Any, PageWords: Typing.List[Typing.Tuple[Typing.Any, ...]]) -> Typing.Tuple[Typing.List[str], Typing.List[Typing.List[str]], str]:
    BBox       : Typing.Tuple[float, float, float, float] = tuple(RawTable.bbox)
    X0, Y0, X1, Y1 = BBox
    TableWidth : float = X1 - X0
    PageWidth  : float = float(PageObj.rect.width)
    IsFullWidth: bool  = (TableWidth > (PageWidth * 0.42))
    ExpandLeft : float = 28.0 if IsFullWidth else 28.0
    ExpandRight: float = 28.0 if IsFullWidth else 28.0
    RowBands   : Typing.List[Typing.Tuple[float, float]] = []
    for RowObj in RawTable.rows:
        RB = RowObj.bbox
        if RB is not None:
            RowBands.append((float(RB[1]), float(RB[3])))

    if not RowBands:
        return [], [], ""

    BandTop    : float = RowBands[0][0]
    BandBottom : float = RowBands[-1][1]

    SpanWordsLeft  : Typing.List[Typing.Tuple[Typing.Any, ...]] = [W for W in PageWords if (W[2] <= (X0 + 4.0)) and (W[0] >= ExpandLeft) and (W[3] >= (BandTop - 2.0)) and (W[1] <= (BandBottom + 2.0))]
    SpanWordsRight : Typing.List[Typing.Tuple[Typing.Any, ...]] = [W for W in PageWords if (W[0] >= (X1 - 4.0)) and (W[2] <= (PageWidth - ExpandRight)) and (W[3] >= (BandTop - 2.0)) and (W[1] <= (BandBottom + 2.0))]

    RowAlignedLeft  : int = 0
    RowAlignedRight : int = 0
    for RTop, RBot in RowBands:
        RCenter: float = (RTop + RBot) / 2.0
        if any(abs(((W[1] + W[3]) / 2.0) - RCenter) <= 6.0 for W in SpanWordsLeft):
            RowAlignedLeft += 1

        if any(abs(((W[1] + W[3]) / 2.0) - RCenter) <= 6.0 for W in SpanWordsRight):
            RowAlignedRight += 1

    CheckLeft  : bool = (len(RowBands) >= 2) and (RowAlignedLeft >= max(2, int(len(RowBands) * 0.5)))
    CheckRight : bool = (len(RowBands) >= 2) and (RowAlignedRight >= max(2, int(len(RowBands) * 0.5)))

    UseX0 : float = min([W[0] for W in SpanWordsLeft] + [X0]) if (CheckLeft and SpanWordsLeft) else X0
    UseX1 : float = max([W[2] for W in SpanWordsRight] + [X1]) if (CheckRight and SpanWordsRight) else X1

    if CheckLeft and ((X0 - UseX0) > 220.0):
        UseX0 = X0

    if CheckRight and ((UseX1 - X1) > 180.0):
        UseX1 = X1

    ExtractedRaw: Typing.List[Typing.List[Typing.Any]] = RawTable.extract() or []
    if (not ExtractedRaw) or (len(ExtractedRaw[0]) < 2):
        return [], [], ""

    HeaderCandidate: Typing.List[str] = [CleanCellText(C) for C in ExtractedRaw[0]]
    DataRows       : Typing.List[Typing.List[str]] = [[CleanCellText(C) for C in R] for R in ExtractedRaw[1:]]

    if CheckLeft or CheckRight:
        NewHeader: Typing.List[str] = list(HeaderCandidate)
        ColWords : Typing.List[Typing.List[str]] = []
        RawStarts: Typing.List[str] = []
        if CheckLeft:
            LeftTopBand = [W[4] for W in SpanWordsLeft if (W[1] >= (RowBands[0][0] - 2.0)) and (W[3] <= (RowBands[0][1] + 2.0))]
            RawStarts.append(CleanCellText(" ".join(LeftTopBand)))
            NewHeader = [""] + NewHeader

        if CheckRight:
            NewHeader = NewHeader + [""]

        RebuiltRows: Typing.List[Typing.List[str]] = []
        for RowIdx, (RTop, RBot) in enumerate(RowBands):
            BaseCells: Typing.List[str] = [CleanCellText(C) for C in ExtractedRaw[RowIdx]] if (RowIdx < len(ExtractedRaw)) else []
            if CheckLeft:
                LWords = sorted([W for W in SpanWordsLeft if (W[3] >= (RTop - 1.5)) and (W[1] <= (RBot + 1.5)) and (abs(((W[1] + W[3]) / 2.0) - ((RTop + RBot) / 2.0)) <= max(6.0, ((RBot - RTop) * 0.55)))], key = lambda Item: Item[0])
                BaseCells = [CleanCellText(" ".join(W[4] for W in LWords))] + BaseCells

            if CheckRight:
                RWords = sorted([W for W in SpanWordsRight if (W[3] >= (RTop - 1.5)) and (W[1] <= (RBot + 1.5)) and (abs(((W[1] + W[3]) / 2.0) - ((RTop + RBot) / 2.0)) <= max(6.0, ((RBot - RTop) * 0.55)))], key = lambda Item: Item[0])
                BaseCells = BaseCells + [CleanCellText(" ".join(W[4] for W in RWords))]

            RebuiltRows.append(BaseCells)

        ColBoundaries: Typing.List[float] = []
        if CheckLeft:
            ColBoundaries.append(UseX0)

        for ColX in (RawTable.header.cells if hasattr(RawTable.header, "cells") else []):
            if ColX is not None:
                ColBoundaries.append(float(ColX[0]))

        AboveWords: Typing.List[Typing.Tuple[Typing.Any, ...]] = sorted([W for W in PageWords if (W[0] >= (UseX0 - 4.0)) and (W[2] <= (UseX1 + 4.0)) and (W[3] <= (BandTop + 2.0)) and (W[1] >= (BandTop - 26.0))], key = lambda Item: (round(Item[1], 1), Item[0]))
        LineGroups: Typing.Dict[int, Typing.List[Typing.Tuple[Typing.Any, ...]]] = Collections.defaultdict(list)
        for W in AboveWords:
            LineGroups[int(round(W[1] / 5.0))].append(W)

        SortedLines: Typing.List[Typing.Tuple[int, Typing.List[Typing.Tuple[Typing.Any, ...]]]] = sorted(LineGroups.items(), key = lambda Item: Item[0], reverse = True)
        HeaderLineWords: Typing.List[Typing.Tuple[Typing.Any, ...]] = []
        CaptionText    : str = ""
        if SortedLines:
            HeaderLineWords = sorted(SortedLines[0][1], key = lambda Item: Item[0])
            if len(SortedLines) >= 2:
                CapRaw: str = CleanCellText(" ".join(W[4] for W in sorted(SortedLines[1][1], key = lambda Item: Item[0])))
                if CapRaw.lower() not in STOP_CAPTION_WORDS:
                    CaptionText = CapRaw

        NumCols: int = len(RebuiltRows[0]) if RebuiltRows else len(NewHeader)
        AlignedHeader: Typing.List[str] = [""] * NumCols
        ColCenters: Typing.List[Typing.Tuple[float, float]] = []
        if CheckLeft:
            ColCenters.append((UseX0, X0))

        InnerCells = [C for C in (RawTable.header.cells if hasattr(RawTable.header, "cells") else []) if C is not None]
        if len(InnerCells) == len(ExtractedRaw[0]):
            for CellRect in InnerCells:
                ColCenters.append((float(CellRect[0]), float(CellRect[2])))

        else:
            Step: float = (X1 - X0) / max(1, len(ExtractedRaw[0]))
            for Idx in range(len(ExtractedRaw[0])):
                ColCenters.append((X0 + (Idx * Step), X0 + ((Idx + 1) * Step)))

        if CheckRight:
            ColCenters.append((X1, UseX1))

        if (len(ColCenters) == NumCols) and HeaderLineWords:
            for W in HeaderLineWords:
                WCenter: float = (float(W[0]) + float(W[2])) / 2.0
                BestIdx: int   = min(range(NumCols), key = lambda Idx: 0.0 if (ColCenters[Idx][0] <= WCenter <= ColCenters[Idx][1]) else min(abs(WCenter - ColCenters[Idx][0]), abs(WCenter - ColCenters[Idx][1])))
                AlignedHeader[BestIdx] = CleanCellText((AlignedHeader[BestIdx] + " " + W[4]).strip())

        if any(H for H in AlignedHeader):
            HeaderCandidate = AlignedHeader
            DataRows        = RebuiltRows

        else:
            HeaderCandidate = RebuiltRows[0] if RebuiltRows else NewHeader
            DataRows        = RebuiltRows[1:] if (len(RebuiltRows) > 1) else []

    else:
        CaptionText = ""
        AboveWords  = sorted([W for W in PageWords if (W[0] >= (UseX0 - 4.0)) and (W[2] <= (UseX1 + 4.0)) and (W[3] <= (BandTop - 1.0)) and (W[1] >= (BandTop - 24.0))], key = lambda Item: (round(Item[1], 1), Item[0]))
        if AboveWords:
            CapCandidate: str = CleanCellText(" ".join(W[4] for W in AboveWords))
            if (len(CapCandidate) <= 80) and (CapCandidate.lower() not in STOP_CAPTION_WORDS):
                CaptionText = CapCandidate

    CleanRows: Typing.List[Typing.List[str]] = [R for R in DataRows if any(Cell for Cell in R)]
    ColCount : int                           = len(HeaderCandidate)
    if (ColCount < 2) or (not CleanRows):
        return [], [], ""

    NonEmptyCols: Typing.List[int] = [Idx for Idx in range(ColCount) if (HeaderCandidate[Idx] or any(((Idx < len(R)) and R[Idx]) for R in CleanRows))]
    if len(NonEmptyCols) < 2:
        return [], [], ""

    FinalHeaders: Typing.List[str] = [(HeaderCandidate[Idx] or f"Column {Pos + 1}") for Pos, Idx in enumerate(NonEmptyCols)]
    FinalRows   : Typing.List[Typing.List[str]] = [[(R[Idx] if (Idx < len(R)) else "") for Idx in NonEmptyCols] for R in CleanRows]

    AvgLen: float = sum(len(Cell) for R in FinalRows for Cell in R) / max(1, (len(FinalRows) * len(FinalHeaders)))
    MaxHdr: int   = max(len(H) for H in FinalHeaders)
    SpacerCols: int = sum(1 for H in FinalHeaders if H.startswith("Column "))
    if (AvgLen > 160.0) or (MaxHdr > 60) or (len(FinalHeaders) > 12) or (SpacerCols > (len(FinalHeaders) // 3)):
        return [], [], ""

    return FinalHeaders, FinalRows, CaptionText

def ExtractTablesFromPDF(PDFPath: PathLibrary.Path, PageOffset: int = 1, PageRange: Typing.Optional[Typing.List[int]] = None, ExcludedPages: Typing.Optional[Typing.Set[int]] = None) -> Typing.List[Typing.Dict[str, Typing.Any]]:
    Document = PyMuPDF.open(str(PDFPath))
    StartIdx : int                                        = (int(PageRange[0]) - 1) if (PageRange and (len(PageRange) == 2)) else 0
    EndIdx   : int                                        = int(PageRange[1]) if (PageRange and (len(PageRange) == 2)) else len(Document)
    ExclSet  : Typing.Set[int]                            = ExcludedPages or set()
    Results  : Typing.List[Typing.Dict[str, Typing.Any]]  = []

    for PageIdx in range(StartIdx, min(EndIdx, len(Document))):
        OneBasedPDFPage: int = PageIdx + 1
        if OneBasedPDFPage in ExclSet:
            continue

        PageObj     = Document[PageIdx]
        DrawCount   : int = len(PageObj.get_drawings())
        if (DrawCount < 3) or (DrawCount > 2500):
            continue

        PrintedPage : int = max(1, OneBasedPDFPage - PageOffset)
        PageWords   = PageObj.get_text("words")
        if len(PageWords) < 12:
            continue

        Found       = PageObj.find_tables(strategy = "lines")
        CandidateTables = list(Found.tables)
        if not CandidateTables:
            continue

        for RawTable in CandidateTables:
            Headers, Rows, Caption = DetectTableBounds(PageObj, RawTable, PageWords)
            if (len(Headers) < 2) or (len(Rows) < 2):
                continue

            TableObject: Typing.Dict[str, Typing.Any] = {
                "type"     : "table",
                "page"     : PrintedPage,
                "caption"  : Caption,
                "colLabels": Headers,
                "rows"     : Rows
            }
            if DICE_HEADER_PATTERN.match(Headers[0].strip()):
                TableObject["rollExpression"] = Headers[0].strip().upper()

            Results.append(TableObject)

    Document.close()
    return Results

def NormalizeTextForMatch(TextValue: str) -> Typing.List[str]:
    return TOKEN_PATTERN.findall(TextValue.lower())

def InjectTablesIntoBook(BookPayload: Typing.Dict[str, Typing.Any], ExtractedTables: Typing.List[Typing.Dict[str, Typing.Any]]) -> Typing.Tuple[int, int]:
    TablesByPage : Typing.Dict[int, Typing.List[Typing.Dict[str, Typing.Any]]] = Collections.defaultdict(list)
    for TableObj in ExtractedTables:
        TablesByPage[int(TableObj["page"])].append(TableObj)

    UsedTableIDs : Typing.Set[int] = set()
    ReplacedCount: int             = 0

    def ScoreMatch(ProseStr: str, TableObj: Typing.Dict[str, Typing.Any]) -> float:
        ProseTokens : Typing.Set[str] = set(NormalizeTextForMatch(ProseStr))
        if not ProseTokens:
            return 0.0

        TableText   : str             = " ".join(TableObj["colLabels"]) + " " + " ".join(Cell for R in TableObj["rows"] for Cell in R)
        TableTokens : Typing.List[str] = NormalizeTextForMatch(TableText)
        if len(TableTokens) < 4:
            return 0.0

        Hits: int = sum(1 for Tok in TableTokens if (Tok in ProseTokens))
        return Hits / len(TableTokens)

    def ProcessEntries(EntriesList: Typing.List[Typing.Any], CurrentPage: int, MinPage: int, MaxPage: int) -> Typing.List[Typing.Any]:
        nonlocal ReplacedCount
        NewEntries: Typing.List[Typing.Any] = []
        for Item in EntriesList:
            if isinstance(Item, dict):
                ItemPage: int = int(Item.get("page") or CurrentPage)
                if isinstance(Item.get("entries"), list):
                    Item["entries"] = ProcessEntries(Item["entries"], ItemPage, MinPage, MaxPage)

                NewEntries.append(Item)
                continue

            if isinstance(Item, str) and (len(Item) >= 40):
                BestTable : Typing.Optional[Typing.Dict[str, Typing.Any]] = None
                BestScore : float                                         = 0.0
                for CandidatePage in range(MinPage, MaxPage + 1):
                    for TableObj in TablesByPage.get(CandidatePage, []):
                        if id(TableObj) in UsedTableIDs:
                            continue

                        Score: float = ScoreMatch(Item, TableObj)
                        if (Score >= 0.72) and (Score > BestScore):
                            BestScore = Score
                            BestTable = TableObj

                if BestTable is not None:
                    UsedTableIDs.add(id(BestTable))
                    ReplacedCount += 1
                    CapPrefix: str = str(BestTable.get("caption") or "").strip()
                    if CapPrefix and (CapPrefix.lower() in Item.lower()):
                        Pos: int = Item.lower().find(CapPrefix.lower())
                        Before: str = Item[:Pos].strip()
                        if len(Before) >= 25:
                            NewEntries.append(Before)

                    NewEntries.append(BestTable)
                    continue

            NewEntries.append(Item)

        return NewEntries

    Sections: Typing.List[Typing.Dict[str, Typing.Any]] = list(BookPayload.get("data") or [])
    for SecIdx, Sec in enumerate(Sections):
        SecPage : int = int(Sec.get("page") or 1)
        NextPage: int = int(Sections[SecIdx + 1].get("page") or (SecPage + 40)) if ((SecIdx + 1) < len(Sections)) else (SecPage + 40)
        if isinstance(Sec.get("entries"), list):
            Sec["entries"] = ProcessEntries(Sec["entries"], SecPage, max(1, SecPage - 1), max(SecPage + 1, NextPage + 1))

    UnmatchedCount: int = len(ExtractedTables) - len(UsedTableIDs)
    return ReplacedCount, UnmatchedCount

def Main() -> int:
    SourcesPayload : Typing.Dict[str, Typing.Any]              = YAMLParser.safe_load((COMPENDIUM_ROOT_DIRECTORY / "Sources.yaml").read_text(encoding = "utf-8"))
    SourcesList    : Typing.List[Typing.Dict[str, Typing.Any]] = list(SourcesPayload.get("sources") or [])
    TargetIDs      : Typing.Set[str]                           = {Arg.upper() for Arg in SystemLibrary.argv[1:] if (not Arg.startswith("--"))}
    DryRun         : bool                                      = ("--DryRun" in SystemLibrary.argv)
    FromCache      : bool                                      = ("--FromCache" in SystemLibrary.argv)
    REVIEW_OUTPUT_DIRECTORY.mkdir(parents = True, exist_ok = True)

    for SourceEntry in SourcesList:
        BookID: str = str(SourceEntry.get("id") or "").upper()
        if TargetIDs and (BookID not in TargetIDs):
            continue

        if str(SourceEntry.get("sourceKind") or "pdf") != "pdf":
            continue

        PDFPath    : PathLibrary.Path = BOOKS_SOURCE_DIRECTORY / str(SourceEntry.get("filename") or "")
        BookPath   : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "book" / f"book-{BookID.lower()}.json"
        ReviewPath : PathLibrary.Path = REVIEW_OUTPUT_DIRECTORY / f"{BookID}_ExtractedTables.json"
        if FromCache and ReviewPath.is_file():
            RawCached = JavaScriptObjectNotation.loads(ReviewPath.read_text(encoding = "utf-8"))
            Tables    = [T for T in RawCached if (len(T.get("colLabels") or []) <= 12) and (max((len(str(H)) for H in (T.get("colLabels") or [""])), default = 0) <= 60) and (sum(1 for H in (T.get("colLabels") or []) if str(H).startswith("Column ")) <= (len(T.get("colLabels") or []) // 3))]

        else:
            Excluded : Typing.Set[int]  = set()
            for Ex in list(SourceEntry.get("excludedSections") or []):
                RangePair = Ex.get("pdfPages") or []
                if len(RangePair) == 2:
                    Excluded.update(range(int(RangePair[0]), int(RangePair[1]) + 1))

            Tables = ExtractTablesFromPDF(
                PDFPath,
                PageOffset    = int(SourceEntry.get("pageOffset") or 1),
                PageRange     = SourceEntry.get("pageRange"),
                ExcludedPages = Excluded
            )
            ReviewPath.write_text(JavaScriptObjectNotation.dumps(Tables, ensure_ascii = False, indent = 2), encoding = "utf-8")

        BookPayload              = JavaScriptObjectNotation.loads(BookPath.read_text(encoding = "utf-8"))
        Replaced, Unmatched      = InjectTablesIntoBook(BookPayload, Tables) if (not DryRun) else (0, len(Tables))
        print(f"{BookID:5s}: extracted={len(Tables):>3} replaced={Replaced:>3} unmatched={Unmatched:>3} review={ReviewPath.name}", flush = True)
        if (not DryRun) and (Replaced > 0):
            BookPath.write_text(JavaScriptObjectNotation.dumps(BookPayload, ensure_ascii = False, indent = 2), encoding = "utf-8")

    return 0

if __name__ == "__main__":
    raise SystemExit(Main())
