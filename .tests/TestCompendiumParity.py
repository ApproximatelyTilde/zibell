import json                                      as JavaScriptObjectNotation
import pathlib                                   as PathLibrary
import typing                                    as Typing
import httpx2                                    as HTTPClient
import Server.Tools.Compendium.ValidateCompendium as ValidateCompendium

COMPENDIUM_ROOT_DIRECTORY: PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"

def TestCompendiumValidationPasses() -> None:
    Result: Typing.Dict[str, Typing.Any] = ValidateCompendium.ValidateCompendium(CheckPDFCoverage = False)
    assert Result["Valid"] is True, f"Validation errors: {Result['Errors']}"
    assert len(Result["Errors"]) == 0

def TestAllBooksShareCanonicalTopLevelSchema() -> None:
    for BookPath in sorted((COMPENDIUM_ROOT_DIRECTORY / "book").glob("book-*.json")):
        Payload: Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads(BookPath.read_text(encoding = "utf-8"))
        for RequiredKey in ("schemaVersion", "id", "source", "name", "media", "data"):
            assert RequiredKey in Payload, f"{BookPath.name} missing {RequiredKey}"

        assert Payload["schemaVersion"] == 2
        assert Payload["id"] == Payload["source"]

def TestHighGuardHasZeroTinyOrBogusTables() -> None:
    Result: Typing.Dict[str, Typing.Any] = ValidateCompendium.ValidateCompendium(CheckPDFCoverage = False)
    HGStats: Typing.Dict[str, int] = Result["Books"]["HG"]
    assert HGStats["EmptyColTables"] == 0
    assert HGStats["EmptyRowTables"] == 0
    assert HGStats["RaggedTables"] == 0
    assert HGStats["TinyNumericTables"] == 0
    assert HGStats["SingleColTables"] == 0

def TestMercenaryBookThreeTablesPopulated() -> None:
    TablesData: Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads((COMPENDIUM_ROOT_DIRECTORY / "tables.json").read_text(encoding = "utf-8"))
    MB3Count: int = sum(1 for Item in TablesData.get("table", []) if (str(Item.get("source") or "").upper() == "MB3"))
    assert MB3Count > 0

def TestArtworkFilesExistOnDisk() -> None:
    MediaIndexPath: PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "Media" / "MediaIndex.json"
    assert MediaIndexPath.is_file()
    MediaIndex: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = JavaScriptObjectNotation.loads(MediaIndexPath.read_text(encoding = "utf-8"))
    TotalAssets: int = 0
    for BookAssets in MediaIndex.values():
        for Asset in BookAssets:
            RelPath: str = str(Asset["path"]).replace("MGT2E/", "", 1)
            AssetPath: PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / RelPath
            assert AssetPath.is_file(), f"Missing artwork asset {AssetPath}"
            TotalAssets += 1

    assert TotalAssets > 0

async def TestCompendiumMediaRouteGuardsAndServes(AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
    Headers: dict[str, str] = {"Authorization": f"Bearer {RegularUserToken}"}
    TraversalResponse = await AsyncTestClient.get("/CompendiumData/MGT2E/Media/../../Sources.yaml", headers = Headers)
    assert TraversalResponse.status_code == 404

    BadExtResponse = await AsyncTestClient.get("/CompendiumData/MGT2E/Sources.yaml", headers = Headers)
    assert BadExtResponse.status_code == 404

    UnauthResponse = await AsyncTestClient.get("/CompendiumData/MGT2E/Media/MediaIndex.json")
    assert UnauthResponse.status_code == 401
