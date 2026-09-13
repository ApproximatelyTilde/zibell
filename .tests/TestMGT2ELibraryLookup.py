import typing as Typing
import httpx2 as HTTPClient

async def TestMGT2EExactLookupHitAndVersions(AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
    Headers  : dict[str, str]      = {"Authorization": f"Bearer {RegularUserToken}"}
    Response : HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/Items/Jack", headers = Headers)
    assert Response.status_code == 200

    Payload: dict[str, Typing.Any] = Response.json()
    assert Payload["Category"] == "Items"
    assert Payload["name"] == "Jack"
    assert "Versions" in Payload

    VersionsList: list[dict[str, Typing.Any]] = Payload["Versions"]
    assert len(VersionsList) >= 2

    Sources: list[str] = [str(Entry["Source"]) for Entry in VersionsList]
    assert "CSC" in Sources
    assert "CRB" in Sources
    assert Sources[0] == "CSC"
    assert VersionsList[0]["IsPrimary"] is True
    assert all(not Entry["IsPrimary"] for Entry in VersionsList[1:])
    assert VersionsList[0]["Source"] == str(Payload["source"]).upper()
    assert isinstance(VersionsList[0]["SourceDisplayName"], str)
    assert isinstance(VersionsList[0]["PublicationYear"], int)
    assert isinstance(VersionsList[0]["Data"], dict)
    assert VersionsList[0]["Data"]["name"] == "Jack"

async def TestMGT2EExactLookupCaseNormalizationAndAliases(AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
    Headers  : dict[str, str]      = {"Authorization": f"Bearer {RegularUserToken}"}
    Response : HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/gear/  jack  ", headers = Headers)
    assert Response.status_code == 200
    assert Response.json()["Category"] == "Items"
    assert Response.json()["name"] == "Jack"

    ShipResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/starships/Scout%2FCourier", headers = Headers)
    assert ShipResponse.status_code == 200
    ShipPayload: dict[str, Typing.Any] = ShipResponse.json()
    assert ShipPayload["Category"] == "Spacecraft"
    assert ShipPayload["name"] == "Scout/Courier (Type S)"
    assert len(ShipPayload["Versions"]) >= 2

    TableResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/table/Sensors", headers = Headers)
    assert TableResponse.status_code == 200
    TablePayload: dict[str, Typing.Any] = TableResponse.json()
    assert TablePayload["Category"] == "Tables"
    TableSources: list[str] = [str(Entry["Source"]) for Entry in TablePayload["Versions"]]
    assert TableSources == ["VHB", "HG"]

async def TestMGT2EExactLookupExplicitSourceHitAndMiss(AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
    Headers     : dict[str, str]      = {"Authorization": f"Bearer {RegularUserToken}"}
    HitResponse : HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/Items/Jack", params = {"Source": "crb"}, headers = Headers)
    assert HitResponse.status_code == 200
    HitPayload: dict[str, Typing.Any] = HitResponse.json()
    assert str(HitPayload["source"]).upper() == "CRB"
    assert len(HitPayload["Versions"]) >= 2
    assert HitPayload["Versions"][0]["Source"] == "CSC"
    assert HitPayload["Versions"][0]["IsPrimary"] is True

    MissResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/Items/Jack", params = {"Source": "NONEXISTENT"}, headers = Headers)
    assert MissResponse.status_code == 404

async def TestMGT2EExactLookupNoPrefixMatchingAndUnknownCategory(AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
    Headers        : dict[str, str]      = {"Authorization": f"Bearer {RegularUserToken}"}
    PrefixResponse : HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/Items/Autop", headers = Headers)
    assert PrefixResponse.status_code == 404

    AbsentResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/Items/NoSuchTravellerEntry999", headers = Headers)
    assert AbsentResponse.status_code == 404

    CategoryResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/UnknownCategory/Jack", headers = Headers)
    assert CategoryResponse.status_code == 404

async def TestMGT2EUnifiedLookupSearchRankingAndBounds(AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
    Headers  : dict[str, str]      = {"Authorization": f"Bearer {RegularUserToken}"}
    Response : HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup", params = {"Query": "jack", "Category": "gear", "Limit": 5}, headers = Headers)
    assert Response.status_code == 200

    Payload: dict[str, Typing.Any] = Response.json()
    assert Payload["Query"] == "jack"
    assert "Results" in Payload
    assert "Items" in Payload["Results"]

    ItemsList: list[dict[str, Typing.Any]] = Payload["Results"]["Items"]
    assert 1 <= len(ItemsList) <= 5
    assert ItemsList[0]["Name"] == "Jack"
    assert ItemsList[0]["Category"] == "Items"
    assert ItemsList[0]["Source"] == "CSC"
    assert "Page" in ItemsList[0]
    assert "CSC" in ItemsList[0]["AvailableSources"]
    assert "CRB" in ItemsList[0]["AvailableSources"]

    EmptyResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup", params = {"Query": "ZzzNoSuchMatch999", "Limit": 5}, headers = Headers)
    assert EmptyResponse.status_code == 200
    assert EmptyResponse.json() == {"Query": "ZzzNoSuchMatch999", "Results": {}}

    BadCategoryResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup", params = {"Query": "jack", "Category": "InvalidCat"}, headers = Headers)
    assert BadCategoryResponse.status_code == 200
    assert BadCategoryResponse.json()["Results"] == {}

    InvalidLimitResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup", params = {"Query": "jack", "Limit": 51}, headers = Headers)
    assert InvalidLimitResponse.status_code == 422

async def TestMGT2EExistingSearchFullAndHoverPreserved(AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
    Headers        : dict[str, str]      = {"Authorization": f"Bearer {RegularUserToken}"}
    SearchResponse : HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Search", params = {"Query": "jack", "Category": "items", "Limit": 5}, headers = Headers)
    assert SearchResponse.status_code == 200
    SearchPayload: dict[str, Typing.Any] = SearchResponse.json()
    assert "Items" in SearchPayload
    assert SearchPayload["Items"][0]["name"] == "Jack"

    FullResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Search/Full", params = {"Query": "jack", "Categories": "Gear", "Limit": 5}, headers = Headers)
    assert FullResponse.status_code == 200
    FullPayload: dict[str, Typing.Any] = FullResponse.json()
    assert "TotalCount" in FullPayload
    assert "CategoryCounts" in FullPayload
    assert "Items" in FullPayload

    HoverResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Hover/Items/Jack", headers = Headers)
    assert HoverResponse.status_code == 200
    HoverPayload: dict[str, Typing.Any] = HoverResponse.json()
    assert HoverPayload["Category"] == "Items"
    assert HoverPayload["Record"]["name"] == "Jack"

    SpeciesSearchResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Search", params = {"Query": "Aslan", "Category": "species", "Limit": 10}, headers = Headers)
    assert SpeciesSearchResponse.status_code == 200
    AslanNames: list[str] = [Entry["name"] for Entry in SpeciesSearchResponse.json()["Species"] if Entry["name"] == "Aslan"]
    assert len(AslanNames) == 1

async def TestMGT2ELookupRequiresAuthentication(AsyncTestClient: HTTPClient.AsyncClient) -> None:
    Response: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Lookup/Items/Jack")
    assert Response.status_code == 401
