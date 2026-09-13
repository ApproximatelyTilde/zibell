import collections as Collections
import hashlib     as HashLibrary
import html        as HTMLLibrary
import io          as IOBuffer
import json        as JavaScriptObjectNotation
import pathlib     as PathLibrary
import sys         as SystemLibrary
import typing      as Typing
import yaml        as YAMLParser
import PIL.Image   as PILImage
import pymupdf     as PyMuPDF

COMPENDIUM_ROOT_DIRECTORY : PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"
BOOKS_SOURCE_DIRECTORY    : PathLibrary.Path = PathLibrary.Path("Server") / "External" / "Books"
MEDIA_OUTPUT_DIRECTORY    : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "Media"
REVIEW_OUTPUT_DIRECTORY   : PathLibrary.Path = PathLibrary.Path("Scratch") / "ArtworkReview"
MINIMUM_DIMENSION_PX      : int              = 150
MAXIMUM_DIMENSION_PX      : int              = 1600
MAX_ASPECT_RATIO          : float            = 6.5
REPEATED_PAGE_THRESHOLD   : int              = 5
SAFE_TRIM_MARGIN_PX       : int              = 4
ALPHA_TRIM_THRESHOLD      : int              = 8
FULL_PAGE_AREA_RATIO      : float            = 0.85

def BuildPixmapRGBA(Document: PyMuPDF.Document, Xref: int, SmaskXref: int) -> Typing.Tuple[PILImage.Image, bool]:
    BasePix = PyMuPDF.Pixmap(Document, Xref)
    if (BasePix.n - BasePix.alpha) >= 4:
        Converted = PyMuPDF.Pixmap(PyMuPDF.csRGB, BasePix)
        BasePix   = Converted

    HasAlpha: bool = False
    if SmaskXref > 0:
        try:
            MaskPix = PyMuPDF.Pixmap(Document, SmaskXref)
            if (MaskPix.width != BasePix.width) or (MaskPix.height != BasePix.height):
                MaskMode : str            = "L" if (MaskPix.n == 1) else ("RGB" if (MaskPix.n == 3) else "RGBA")
                MaskPIL  : PILImage.Image = PILImage.frombytes(MaskMode, (MaskPix.width, MaskPix.height), MaskPix.samples).convert("L")
                MaskPIL                   = MaskPIL.resize((BasePix.width, BasePix.height), resample = PILImage.Resampling.LANCZOS)
                BaseMode : str            = "RGB" if (BasePix.n >= 3) else "L"
                if BasePix.alpha:
                    BasePix = PyMuPDF.Pixmap(BasePix, 0)

                BasePIL  : PILImage.Image = PILImage.frombytes(BaseMode, (BasePix.width, BasePix.height), BasePix.samples).convert("RGB")
                BasePIL.putalpha(MaskPIL)
                return BasePIL, True

            if BasePix.alpha:
                BasePix = PyMuPDF.Pixmap(BasePix, 0)

            Combined = PyMuPDF.Pixmap(BasePix, MaskPix)
            BasePix  = Combined
            HasAlpha = True

        except Exception:
            HasAlpha = bool(BasePix.alpha)

    elif BasePix.alpha:
        HasAlpha = True

    Mode: str = "RGBA" if BasePix.alpha else "RGB"
    if (BasePix.n == 1) and (not BasePix.alpha):
        Mode = "L"

    elif (BasePix.n == 2) and BasePix.alpha:
        Mode = "LA"

    PILObj: PILImage.Image = PILImage.frombytes(Mode, (BasePix.width, BasePix.height), BasePix.samples)
    if HasAlpha and (PILObj.mode != "RGBA"):
        PILObj = PILObj.convert("RGBA")

    elif (not HasAlpha) and (PILObj.mode != "RGB"):
        PILObj = PILObj.convert("RGB")

    return PILObj, HasAlpha

def TrimTransparentMargins(ImageObj: PILImage.Image) -> PILImage.Image:
    if ImageObj.mode != "RGBA":
        return ImageObj

    AlphaChannel = ImageObj.split()[-1]
    Mask         = AlphaChannel.point(lambda Value: 255 if (Value > ALPHA_TRIM_THRESHOLD) else 0)
    BBox         = Mask.getbbox()
    if BBox is None:
        return ImageObj

    X0 : int = max(0, BBox[0] - SAFE_TRIM_MARGIN_PX)
    Y0 : int = max(0, BBox[1] - SAFE_TRIM_MARGIN_PX)
    X1 : int = min(ImageObj.width, BBox[2] + SAFE_TRIM_MARGIN_PX)
    Y1 : int = min(ImageObj.height, BBox[3] + SAFE_TRIM_MARGIN_PX)
    return ImageObj.crop((X0, Y0, X1, Y1))

def ResizeToCap(ImageObj: PILImage.Image) -> PILImage.Image:
    Longest: int = max(ImageObj.width, ImageObj.height)
    if Longest <= MAXIMUM_DIMENSION_PX:
        return ImageObj

    Ratio     : float = MAXIMUM_DIMENSION_PX / float(Longest)
    NewWidth  : int   = max(1, int(round(ImageObj.width * Ratio)))
    NewHeight : int   = max(1, int(round(ImageObj.height * Ratio)))
    return ImageObj.resize((NewWidth, NewHeight), resample = PILImage.Resampling.LANCZOS)

def IsMostlyTransparent(ImageObj: PILImage.Image) -> bool:
    if ImageObj.mode != "RGBA":
        return False

    Small   = ImageObj.resize((64, 64), resample = PILImage.Resampling.NEAREST)
    Pixels  = list(Small.get_flattened_data())
    Opaque  : int = sum(1 for Pix in Pixels if (isinstance(Pix, tuple) and (len(Pix) >= 4) and (Pix[3] > 20)))
    return (Opaque < 40)

def ClassifyImage(Width: int, Height: int, HasAlpha: bool, AreaRatio: float, PageText: str) -> str:
    LowerText: str = PageText.lower()
    if (AreaRatio >= 0.65) and (not HasAlpha):
        return "Illustration"

    if "deckplan" in LowerText or "deck 1" in LowerText or "deck 2" in LowerText:
        if (not HasAlpha) or (Width > 500 and Height > 400):
            return "Deckplan"

    if "subsector" in LowerText or "hex map" in LowerText or "sector" in LowerText and ("0101" in LowerText or "0801" in LowerText):
        if not HasAlpha:
            return "Map"

    return "Illustration"

def ComputeSha8(FileBytes: bytes) -> str:
    return HashLibrary.sha256(FileBytes).hexdigest().upper()[:8]

def ExtractBookArtwork(SourceEntry: Typing.Dict[str, Typing.Any], DryRun: bool = False) -> Typing.List[Typing.Dict[str, Typing.Any]]:
    BookID     : str              = str(SourceEntry.get("id") or "").upper()
    SourceKind : str              = str(SourceEntry.get("sourceKind") or "pdf")
    FileName   : str              = str(SourceEntry.get("fallbackArtworkFilename") or SourceEntry.get("filename") or "")
    if (SourceKind != "pdf") and (not SourceEntry.get("fallbackArtworkFilename")):
        return []

    PDFPath: PathLibrary.Path = BOOKS_SOURCE_DIRECTORY / FileName
    if not PDFPath.is_file():
        return []

    PageOffset : int              = int(SourceEntry.get("pageOffset") or 1)
    PageRange  : Typing.Any       = SourceEntry.get("pageRange")
    Excluded   : Typing.Set[int]  = set()
    for Ex in list(SourceEntry.get("excludedSections") or []):
        Pair = Ex.get("pdfPages") or []
        if len(Pair) == 2:
            Excluded.update(range(int(Pair[0]), int(Pair[1]) + 1))

    Document = PyMuPDF.open(str(PDFPath))
    StartIdx : int = (int(PageRange[0]) - 1) if (PageRange and (len(PageRange) == 2)) else 0
    EndIdx   : int = int(PageRange[1]) if (PageRange and (len(PageRange) == 2)) else len(Document)

    XrefPages : Typing.Dict[int, Typing.Set[int]] = Collections.defaultdict(set)
    XrefInfo  : Typing.Dict[int, Typing.Tuple[int, int, int]] = {
    }
    PageRects : Typing.Dict[int, Typing.Tuple[float, float]] = {
    }
    for PageIdx in range(StartIdx, min(EndIdx, len(Document))):
        OneBased: int = PageIdx + 1
        PageObj       = Document[PageIdx]
        PageRects[OneBased] = (float(PageObj.rect.width), float(PageObj.rect.height))
        for ImgTuple in PageObj.get_images(full = True):
            Xref      : int = int(ImgTuple[0])
            SmaskXref : int = int(ImgTuple[1])
            Width     : int = int(ImgTuple[2])
            Height    : int = int(ImgTuple[3])
            XrefPages[Xref].add(OneBased)
            if (Xref not in XrefInfo) or (SmaskXref > XrefInfo[Xref][2]):
                XrefInfo[Xref] = (Width, Height, SmaskXref)

    BookMediaDir: PathLibrary.Path = MEDIA_OUTPUT_DIRECTORY / BookID
    if not DryRun:
        BookMediaDir.mkdir(parents = True, exist_ok = True)

    ExtractedRecords : Typing.List[Typing.Dict[str, Typing.Any]] = []
    SeenHashes       : Typing.Set[str]                           = set()

    for Xref, PagesSet in sorted(XrefPages.items(), key = lambda Item: min(Item[1])):
        if len(PagesSet) >= REPEATED_PAGE_THRESHOLD:
            continue

        ValidPages: Typing.List[int] = sorted(P for P in PagesSet if (P not in Excluded))
        if not ValidPages:
            continue

        RawW, RawH, SmaskXref = XrefInfo[Xref]
        if (RawW < MINIMUM_DIMENSION_PX) or (RawH < MINIMUM_DIMENSION_PX):
            continue

        AspectRatio: float = max(RawW / float(RawH), RawH / float(RawW))
        if AspectRatio > MAX_ASPECT_RATIO:
            continue

        FirstPDFPage : int = ValidPages[0]
        PrintedPage  : int = max(1, FirstPDFPage - PageOffset)
        PageObj            = Document[FirstPDFPage - 1]
        PW, PH             = PageRects[FirstPDFPage]
        ImageRects         = PageObj.get_image_rects(Xref)
        AreaRatio    : float = 0.0
        if ImageRects and (PW * PH > 0):
            Largest = max(ImageRects, key = lambda R: R.width * R.height)
            AreaRatio = (float(Largest.width) * float(Largest.height)) / (PW * PH)

        try:
            PILObj, HasAlpha = BuildPixmapRGBA(Document, Xref, SmaskXref)

        except Exception:
            continue

        if (not HasAlpha) and (AreaRatio >= FULL_PAGE_AREA_RATIO) and (PrintedPage > 1):
            PageTextLen: int = len(PageObj.get_text("text").strip())
            if PageTextLen > 1200:
                continue

        if HasAlpha:
            if IsMostlyTransparent(PILObj):
                continue

            PILObj = TrimTransparentMargins(PILObj)

        if (PILObj.width < MINIMUM_DIMENSION_PX) or (PILObj.height < MINIMUM_DIMENSION_PX):
            continue

        PILObj = ResizeToCap(PILObj)

        OutStream: IOBuffer.BytesIO = IOBuffer.BytesIO()
        PILObj.save(OutStream, format = "WEBP", quality = 86, method = 4)
        WebPBytes: bytes = OutStream.getvalue()
        Hash8    : str   = ComputeSha8(WebPBytes)
        if Hash8 in SeenHashes:
            continue

        SeenHashes.add(Hash8)
        RelativePath: str              = f"MGT2E/Media/{BookID}/{Hash8}.webp"
        OutFilePath : PathLibrary.Path = BookMediaDir / f"{Hash8}.webp"
        if not DryRun:
            OutFilePath.write_bytes(WebPBytes)

        PageText     : str = PageObj.get_text("text")
        CategoryName : str = ClassifyImage(PILObj.width, PILObj.height, HasAlpha, AreaRatio, PageText)
        IsFullBleed  : bool = (AreaRatio >= 0.65) and (not HasAlpha)
        ExtractedRecords.append({
            "assetID"    : f"{BookID}-{PrintedPage:04d}-{Hash8}",
            "path"       : RelativePath,
            "bookID"     : BookID,
            "page"       : PrintedPage,
            "pdfPage"    : FirstPDFPage,
            "xref"       : Xref,
            "width"      : PILObj.width,
            "height"     : PILObj.height,
            "bytes"      : len(WebPBytes),
            "hasAlpha"   : HasAlpha,
            "isFullBleed": IsFullBleed,
            "category"   : CategoryName,
            "caption"    : "",
            "alt"        : f"{BookID} p.{PrintedPage} {CategoryName.lower()}",
            "placement"  : "gallery"
        })

    Document.close()
    return ExtractedRecords

def GenerateReviewSheet(AllRecords: Typing.List[Typing.Dict[str, Typing.Any]], BookID: str, OutputName: str) -> PathLibrary.Path:
    REVIEW_OUTPUT_DIRECTORY.mkdir(parents = True, exist_ok = True)
    OpaqueRecords : Typing.List[Typing.Dict[str, Typing.Any]] = [R for R in AllRecords if (not R["hasAlpha"])]
    AlphaRecords  : Typing.List[Typing.Dict[str, Typing.Any]] = [R for R in AllRecords if R["hasAlpha"]]

    def BuildCards(Items: Typing.List[Typing.Dict[str, Typing.Any]]) -> str:
        Parts: Typing.List[str] = []
        for Rec in Items[:120]:
            RelFromScratch: str = "../../" + str(PathLibrary.Path("Server") / "Data" / "Compendium" / Rec["path"]).replace("\\", "/")
            Badge: str = "ALPHA" if Rec["hasAlpha"] else ("FULL-BLEED" if Rec["isFullBleed"] else "OPAQUE")
            Parts.append(
                f"<div class=\"Card\"><div class=\"ImgBox\"><img src=\"{HTMLLibrary.escape(RelFromScratch)}\" loading=\"lazy\" /></div>"
                f"<div class=\"Meta\"><b>{Rec['assetID']}</b> | p.{Rec['page']} | {Rec['width']}x{Rec['height']} | {Badge} | {Rec['category']}</div></div>"
            )

        return "\n".join(Parts)

    HTMLDoc: str = (
        "<!doctype html><html><head><meta charset=\"utf-8\"><title>Artwork Review - " + BookID + "</title>"
        "<style>body{font-family:sans-serif;background:#e9e4d8;color:#111;margin:20px;}"
        ".Grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;}"
        ".Card{background:#f7f3ea;border:1px solid #888;padding:8px;}"
        ".ImgBox{height:180px;display:flex;align-items:center;justify-content:center;background:repeating-conic-gradient(#d8d3c8 0% 25%,#f4efe4 0% 50%) 50%/16px 16px;}"
        ".ImgBox img{max-width:100%;max-height:100%;object-fit:contain;}"
        ".Meta{font-size:11px;margin-top:6px;word-break:break-all;}</style></head><body>"
        f"<h1>Artwork Review: {HTMLLibrary.escape(BookID)}</h1>"
        f"<p>Total: {len(AllRecords)} | Native SMask Alpha: {len(AlphaRecords)} | Non-SMask Opaque: {len(OpaqueRecords)}</p>"
        f"<h2>Non-SMask (Opaque Backgrounds) — Preview ({min(len(OpaqueRecords), 120)} of {len(OpaqueRecords)})</h2>"
        f"<div class=\"Grid\">{BuildCards(OpaqueRecords)}</div>"
        f"<h2>Native SMask Transparent Cutouts — Sample ({min(len(AlphaRecords), 120)} of {len(AlphaRecords)})</h2>"
        f"<div class=\"Grid\">{BuildCards(AlphaRecords)}</div></body></html>"
    )
    SheetPath: PathLibrary.Path = REVIEW_OUTPUT_DIRECTORY / OutputName
    SheetPath.write_text(HTMLDoc, encoding = "utf-8")
    return SheetPath

def Main() -> int:
    SourcesPayload : Typing.Dict[str, Typing.Any]              = YAMLParser.safe_load((COMPENDIUM_ROOT_DIRECTORY / "Sources.yaml").read_text(encoding = "utf-8"))
    SourcesList    : Typing.List[Typing.Dict[str, Typing.Any]] = list(SourcesPayload.get("sources") or [])
    TargetIDs      : Typing.Set[str]                           = {Arg.upper() for Arg in SystemLibrary.argv[1:] if (not Arg.startswith("--"))}
    DryRun         : bool                                      = ("--DryRun" in SystemLibrary.argv)
    MEDIA_OUTPUT_DIRECTORY.mkdir(parents = True, exist_ok = True)

    MediaIndex: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
    }
    IndexPath : PathLibrary.Path = MEDIA_OUTPUT_DIRECTORY / "MediaIndex.json"
    if IndexPath.is_file():
        MediaIndex = JavaScriptObjectNotation.loads(IndexPath.read_text(encoding = "utf-8"))

    AllOpaque: Typing.List[Typing.Dict[str, Typing.Any]] = []
    AllAlpha : Typing.List[Typing.Dict[str, Typing.Any]] = []
    TotalBytes: int = 0
    for SourceEntry in SourcesList:
        BookID: str = str(SourceEntry.get("id") or "").upper()
        if TargetIDs and (BookID not in TargetIDs):
            continue

        Records: Typing.List[Typing.Dict[str, Typing.Any]] = ExtractBookArtwork(SourceEntry, DryRun = DryRun)
        AlphaCount  : int = sum(1 for R in Records if R["hasAlpha"])
        OpaqueCount : int = len(Records) - AlphaCount
        BookBytes   : int = sum(int(R["bytes"]) for R in Records)
        TotalBytes += BookBytes
        print(f"{BookID:5s}: total={len(Records):>4} alpha={AlphaCount:>4} opaque={OpaqueCount:>3} size={BookBytes / (1024 * 1024):>6.2f} MB")
        if not DryRun:
            MediaIndex[BookID] = Records
            AllOpaque.extend([R for R in Records if (not R["hasAlpha"])])
            AllAlpha.extend([R for R in Records if R["hasAlpha"]])

    if not DryRun:
        IndexPath.write_text(JavaScriptObjectNotation.dumps(MediaIndex, ensure_ascii = False, indent = 2), encoding = "utf-8")
        SheetPath = GenerateReviewSheet(AllOpaque + AllAlpha, "ALL" if (not TargetIDs) else "_".join(sorted(TargetIDs)), "OpaqueArtworkReview.html")
        print(f"TOTAL MEDIA SIZE: {TotalBytes / (1024 * 1024):.2f} MB | Review sheet: {SheetPath}")

    return 0

if __name__ == "__main__":
    raise SystemExit(Main())
