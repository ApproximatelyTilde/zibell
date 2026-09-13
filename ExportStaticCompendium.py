import gc                                   as GarbageCollector
import hashlib                              as HashLibrary
import json                                 as JavaScriptObjectNotation
import pathlib                              as PathLibrary
import shutil                               as ShellUtilities
import time                                 as TimeLibrary
import typing                               as Typing
import Server.Services.DebugService         as Debug
import Server.Services.External5ETools      as External5ETools
import Server.Services.ExternalMGT2ETools   as ExternalMGT2ETools

STATIC_COMPENDIUM_DIRECTORY : PathLibrary.Path       = PathLibrary.Path("Server") / "Data" / "StaticCompendium"
MANIFEST_FILE_PATH          : PathLibrary.Path       = STATIC_COMPENDIUM_DIRECTORY / "Manifest.json"
MGT2E_EXPORT_CATEGORIES     : Typing.Tuple[str, ...] = ("Items", "Careers", "Skills", "Starships", "Vehicles", "Robots", "Species", "Rules", "Psionics", "Bestiary", "Tables", "Worlds")

def WriteJSONAndHash(OutputPath: PathLibrary.Path, Payload: Typing.Any) -> str:
    OutputPath.parent.mkdir(parents = True, exist_ok = True)
    SerializedBytes : bytes = JavaScriptObjectNotation.dumps(Payload, ensure_ascii = False, separators = (",", ":")).encode("utf-8")
    OutputPath.write_bytes(SerializedBytes)
    return HashLibrary.sha256(SerializedBytes).hexdigest()[:8]

def ExportStaticCompendium(ForceExport: bool = False) -> Typing.Dict[str, Typing.Any]:
    if (not ForceExport) and MANIFEST_FILE_PATH.exists():
        Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Static Compendium Manifest Present: Path=\"{MANIFEST_FILE_PATH}\"")
        return JavaScriptObjectNotation.loads(MANIFEST_FILE_PATH.read_text(encoding = "utf-8"))

    StartTime        : float                        = TimeLibrary.time()
    FilesManifest    : Typing.Dict[str, str]        = {
    }
    External5E       : External5ETools.External5ETools       = External5ETools.External5ETools()
    ExternalMGT2E    : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()

    RulesDataStore   : Typing.Dict[str, Typing.Any] = External5E.GetRulesDataStore()
    ClassRules       : Typing.Dict[str, Typing.Any] = External5E.GetClassRulesSummary()
    CantripsList     : Typing.List[str]             = External5E.GetCantripsList()
    EquipmentData    : Typing.Dict[str, Typing.Any] = External5E.GetEquipmentRulesData()

    FilesManifest["DND5E/RulesDataStore.json"] = WriteJSONAndHash(STATIC_COMPENDIUM_DIRECTORY / "DND5E" / "RulesDataStore.json", RulesDataStore)
    FilesManifest["DND5E/Classes.json"]        = WriteJSONAndHash(STATIC_COMPENDIUM_DIRECTORY / "DND5E" / "Classes.json", ClassRules)
    FilesManifest["DND5E/Cantrips.json"]       = WriteJSONAndHash(STATIC_COMPENDIUM_DIRECTORY / "DND5E" / "Cantrips.json", CantripsList)
    FilesManifest["DND5E/EquipmentData.json"]  = WriteJSONAndHash(STATIC_COMPENDIUM_DIRECTORY / "DND5E" / "EquipmentData.json", EquipmentData)

    del RulesDataStore, ClassRules, CantripsList, EquipmentData, External5E
    GarbageCollector.collect()

    ExternalMGT2E.LoadSourceMetadata()
    BooksList: Typing.List[Typing.Dict[str, Typing.Any]] = ExternalMGT2E.GetBooksList()
    FilesManifest["MGT2E/Books.json"]                    = WriteJSONAndHash(STATIC_COMPENDIUM_DIRECTORY / "MGT2E" / "Books.json", BooksList)

    for BookEntry in BooksList:
        BookID: str = str(BookEntry.get("id") or BookEntry.get("source") or "").strip().upper()
        if not BookID:
            continue

        BookData: Typing.Optional[Typing.Dict[str, Typing.Any]] = ExternalMGT2E.GetBookData(BookID)
        if BookData is not None:
            RelativeBookPath                : str = f"MGT2E/Books/{BookID}.json"
            FilesManifest[RelativeBookPath]       = WriteJSONAndHash(STATIC_COMPENDIUM_DIRECTORY / "MGT2E" / "Books" / f"{BookID}.json", BookData)
            ExternalMGT2E.BooksCache.pop(BookID, None)

    for CategoryName in MGT2E_EXPORT_CATEGORIES:
        Records            : Typing.List[Typing.Dict[str, Typing.Any]] = ExternalMGT2E.GetCategoryDataset(CategoryName)
        DatasetPayload     : Typing.Dict[str, Typing.Any]              = {
            "Category": CategoryName,
            "Count"   : len(Records),
            "Records" : Records
        }
        RelativeDatasetPath                : str = f"MGT2E/Datasets/{CategoryName}.json"
        FilesManifest[RelativeDatasetPath]       = WriteJSONAndHash(STATIC_COMPENDIUM_DIRECTORY / "MGT2E" / "Datasets" / f"{CategoryName}.json", DatasetPayload)

    del BooksList, ExternalMGT2E
    GarbageCollector.collect()

    SourceMediaDirectory: PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E" / "Media"
    TargetMediaDirectory: PathLibrary.Path = STATIC_COMPENDIUM_DIRECTORY / "MGT2E" / "Media"
    if SourceMediaDirectory.is_dir():
        for AssetFilePath in sorted(SourceMediaDirectory.rglob("*")):
            if (not AssetFilePath.is_file()) or (AssetFilePath.suffix.lower() not in (".webp", ".png", ".json")):
                continue

            RelativeFromMedia : PathLibrary.Path = AssetFilePath.relative_to(SourceMediaDirectory)
            DestinationPath   : PathLibrary.Path = TargetMediaDirectory / RelativeFromMedia
            DestinationPath.parent.mkdir(parents = True, exist_ok = True)
            ShellUtilities.copy2(AssetFilePath, DestinationPath)
            AssetHash         : str              = HashLibrary.sha256(AssetFilePath.read_bytes()).hexdigest()[:8]
            ManifestRelPath   : str              = f"MGT2E/Media/{RelativeFromMedia.as_posix()}"
            FilesManifest[ManifestRelPath]       = AssetHash

    ManifestPayload: Typing.Dict[str, Typing.Any] = {
        "SchemaVersion": 2,
        "GeneratedAt"  : int(TimeLibrary.time()),
        "Files"        : FilesManifest
    }
    STATIC_COMPENDIUM_DIRECTORY.mkdir(parents = True, exist_ok = True)
    MANIFEST_FILE_PATH.write_text(JavaScriptObjectNotation.dumps(ManifestPayload, ensure_ascii = False, indent = 2), encoding = "utf-8")
    ElapsedSeconds: float = round(TimeLibrary.time() - StartTime, 2)
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Static Compendium Exported: Files={len(FilesManifest)}, Elapsed={ElapsedSeconds}s")
    return ManifestPayload

def EnsureExported() -> None:
    if not MANIFEST_FILE_PATH.exists():
        ExportStaticCompendium(ForceExport = True)

if __name__ == "__main__":
    ExportStaticCompendium(ForceExport = True)
