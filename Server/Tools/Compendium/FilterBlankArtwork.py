import collections as Collections
import html        as HTMLLibrary
import json        as JavaScriptObjectNotation
import pathlib     as PathLibrary
import sys         as SystemLibrary
import typing      as Typing
import PIL.Image   as PILImage
import PIL.ImageFilter as PILFilter

COMPENDIUM_ROOT_DIRECTORY : PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"
MEDIA_DIRECTORY           : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "Media"
MEDIA_INDEX_PATH          : PathLibrary.Path = MEDIA_DIRECTORY / "MediaIndex.json"
REVIEW_OUTPUT_DIRECTORY   : PathLibrary.Path = PathLibrary.Path("Scratch") / "ArtworkReview"

def ChannelStdDev(Values: Typing.List[int]) -> float:
    Mean: float = sum(Values) / float(len(Values))
    return (sum((Val - Mean) ** 2 for Val in Values) / float(len(Values))) ** 0.5

def AnalyzeAssetBlankness(AssetPath: PathLibrary.Path, HasAlpha: bool) -> Typing.Tuple[Typing.Optional[str], Typing.Dict[str, Typing.Any]]:
    with PILImage.open(AssetPath) as LoadedImage:
        SmallRGBA : PILImage.Image = LoadedImage.convert("RGBA").resize((96, 96), resample = PILImage.Resampling.BILINEAR)
        AlphaData : Typing.List[int] = [int(Val) if isinstance(Val, (int, float)) else int(Val[0]) for Val in SmallRGBA.getchannel("A").get_flattened_data()]
        SmallRGB  : PILImage.Image = SmallRGBA.convert("RGB")
        RGBPixels : Typing.List[Typing.Any] = list(SmallRGB.get_flattened_data())
        Visible   : Typing.List[Typing.Tuple[int, int, int]] = []
        for Pixel, AlphaVal in zip(RGBPixels, AlphaData):
            if (AlphaVal > 20) and isinstance(Pixel, tuple) and (len(Pixel) >= 3):
                Visible.append((int(Pixel[0]), int(Pixel[1]), int(Pixel[2])))

        if len(Visible) < 50:
            return "empty_alpha", {
                "Std" : 0.0,
                "Dom" : 1.0,
                "Uniq": 0,
                "Edge": 0.0,
                "Bpp" : 0.0
            }

        StdValue : float = (
            ChannelStdDev([Pix[0] for Pix in Visible]) +
            ChannelStdDev([Pix[1] for Pix in Visible]) +
            ChannelStdDev([Pix[2] for Pix in Visible])
        ) / 3.0
        Buckets      : Collections.Counter[Typing.Tuple[int, int, int]] = Collections.Counter(((Pix[0] // 16), (Pix[1] // 16), (Pix[2] // 16)) for Pix in Visible)
        DominantFrac : float = Buckets.most_common(1)[0][1] / float(len(Visible))
        UniqueCount  : int   = len(Buckets)
        EdgesImage   : PILImage.Image = SmallRGB.convert("L").filter(PILFilter.FIND_EDGES)
        EdgeSamples  : Typing.List[int] = [int(E) if isinstance(E, (int, float)) else int(E[0]) for E, AlphaVal in zip(EdgesImage.get_flattened_data(), AlphaData) if (AlphaVal > 20)]
        EdgeRate     : float = sum(1 for E in EdgeSamples if (E > 30)) / float(max(1, len(EdgeSamples)))
        BytesPerPix  : float = AssetPath.stat().st_size / float(max(1, (LoadedImage.width * LoadedImage.height)))

        Metrics: Typing.Dict[str, Typing.Any] = {
            "Std" : round(StdValue, 2),
            "Dom" : round(DominantFrac, 3),
            "Uniq": UniqueCount,
            "Edge": round(EdgeRate, 4),
            "Bpp" : round(BytesPerPix, 4)
        }

        Reason: Typing.Optional[str] = None
        if (not HasAlpha) and (EdgeRate < 0.08):
            if (StdValue < 8.0) or ((DominantFrac >= 0.80) and (StdValue < 22.0)) or ((UniqueCount <= 12) and (EdgeRate < 0.05)) or ((BytesPerPix < 0.012) and (EdgeRate < 0.06)):
                Reason = "flat_backdrop"

        elif HasAlpha and (StdValue < 5.0) and (DominantFrac >= 0.90) and (EdgeRate < 0.05):
            Reason = "solid_alpha_shape"

        return Reason, Metrics

def WriteRemovedPreview(RemovedItems: Typing.List[Typing.Tuple[Typing.Dict[str, Typing.Any], str, Typing.Dict[str, Typing.Any]]]) -> PathLibrary.Path:
    REVIEW_OUTPUT_DIRECTORY.mkdir(parents = True, exist_ok = True)
    Cards: Typing.List[str] = []
    for Asset, Reason, Metrics in RemovedItems:
        RelPath: str = "../../" + str(PathLibrary.Path("Server") / "Data" / "Compendium" / Asset["path"]).replace("\\", "/")
        Cards.append(
            f"<div class=\"Card\"><div class=\"ImgBox\"><img src=\"{HTMLLibrary.escape(RelPath)}\" loading=\"lazy\" /></div>"
            f"<div class=\"Meta\"><b>{Asset['assetID']}</b> | {Reason} | std={Metrics['Std']} dom={Metrics['Dom']} uniq={Metrics['Uniq']} edge={Metrics['Edge']}</div></div>"
        )

    HTMLText: str = (
        "<!doctype html><html><head><meta charset=\"utf-8\"><title>Removed Blank/Backdrop Artwork</title>"
        "<style>body{font-family:sans-serif;background:#e9e4d8;color:#111;margin:20px;}"
        ".Grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;}"
        ".Card{background:#f7f3ea;border:1px solid #888;padding:6px;}"
        ".ImgBox{height:150px;display:flex;align-items:center;justify-content:center;background:repeating-conic-gradient(#d8d3c8 0% 25%,#f4efe4 0% 50%) 50%/16px 16px;}"
        ".ImgBox img{max-width:100%;max-height:100%;object-fit:contain;}"
        ".Meta{font-size:11px;margin-top:4px;word-break:break-all;}</style></head><body>"
        f"<h1>Flagged Blank/Backdrop Artwork ({len(RemovedItems)})</h1>"
        f"<div class=\"Grid\">{''.join(Cards)}</div></body></html>"
    )
    SheetPath: PathLibrary.Path = REVIEW_OUTPUT_DIRECTORY / "RemovedBackdropsPreview.html"
    SheetPath.write_text(HTMLText, encoding = "utf-8")
    return SheetPath

def FilterBlankArtwork(DryRun: bool = False) -> Typing.Dict[str, Typing.Any]:
    MediaIndex: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = JavaScriptObjectNotation.loads(MEDIA_INDEX_PATH.read_text(encoding = "utf-8"))
    Removed   : Typing.List[Typing.Tuple[Typing.Dict[str, Typing.Any], str, Typing.Dict[str, Typing.Any]]] = []
    NewIndex  : Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
    }
    RemovedBytes: int = 0
    for BookID, Assets in MediaIndex.items():
        Kept: Typing.List[Typing.Dict[str, Typing.Any]] = []
        for Asset in Assets:
            RelPath   : str              = str(Asset["path"]).replace("MGT2E/", "", 1)
            AssetPath : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / RelPath
            if not AssetPath.is_file():
                continue

            Reason, Metrics = AnalyzeAssetBlankness(AssetPath, bool(Asset.get("hasAlpha")))
            if Reason is not None:
                Removed.append((Asset, Reason, Metrics))
                RemovedBytes += int(Asset.get("bytes") or AssetPath.stat().st_size)
                if not DryRun:
                    AssetPath.unlink(missing_ok = True)

            else:
                Kept.append(Asset)

        NewIndex[BookID] = Kept

    PreviewPath: PathLibrary.Path = WriteRemovedPreview(Removed) if DryRun else (REVIEW_OUTPUT_DIRECTORY / "RemovedBackdropsPreview.html")
    if not DryRun:
        MEDIA_INDEX_PATH.write_text(JavaScriptObjectNotation.dumps(NewIndex, ensure_ascii = False, indent = 2), encoding = "utf-8")

    return {
        "TotalRemoved" : len(Removed),
        "RemovedMB"    : round(RemovedBytes / (1024 * 1024), 2),
        "ByReason"     : dict(Collections.Counter(Item[1] for Item in Removed)),
        "ByBook"       : dict(sorted(Collections.Counter(Item[0]["bookID"] for Item in Removed).items())),
        "PreviewSheet" : str(PreviewPath),
        "Samples"      : [(Item[0]["assetID"], Item[1], Item[2]) for Item in Removed[:25]]
    }

def Main() -> int:
    DryRun: bool = ("--DryRun" in SystemLibrary.argv)
    Result = FilterBlankArtwork(DryRun = DryRun)
    print(JavaScriptObjectNotation.dumps(Result, indent = 2))
    return 0

if __name__ == "__main__":
    raise SystemExit(Main())
