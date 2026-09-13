import httpx2 as HTTPClient

class TestSystemRouters:
    async def TestDesktopServeIndex(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/")
        assert (ResponseInstance.status_code == 200)
        assert ("text/html" in ResponseInstance.headers.get("content-type", ""))
        assert ("<meta name=\"InternalBaseURL\" content=\"/_Internal\">" in ResponseInstance.text)

    async def TestDesktopApplicationLauncherWindow(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Desktop/Windows/ApplicationLauncher")
        assert (ResponseInstance.status_code == 200)
        assert ("text/html" in ResponseInstance.headers.get("content-type", ""))

    async def TestDesktopAccountCentreWindow(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Desktop/Windows/AccountCentre")
        assert (ResponseInstance.status_code == 200)
        assert ("text/html" in ResponseInstance.headers.get("content-type", ""))

    async def TestDesktopDiceRollerWindow(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Desktop/Windows/DiceRoller")
        assert (ResponseInstance.status_code == 200)
        assert ("text/html" in ResponseInstance.headers.get("content-type", ""))

    async def TestToolsDiceRollPost(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.post("/_Internal/Tools/Dice/Roll", data = {"GameSystem": "DND5E", "Expression": "1d20+4", "Format": "HTML"})
        assert (ResponseInstance.status_code == 200)

    async def TestToolsHarptosCalendarPartial(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Tools/Calendar/Harptos/Partial")
        assert (ResponseInstance.status_code == 200)
        assert ("text/html" in ResponseInstance.headers.get("content-type", ""))

    async def TestDesktopServeIndexCacheBustingAndHeaders(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/", headers = {"Cache-Control": "no-cache"})
        assert (ResponseInstance.status_code == 200)
        assert (ResponseInstance.headers.get("cache-control") == "no-cache")
        assert ("<meta name=\"ClientHardReload\" content=\"true\">" in ResponseInstance.text)
        assert ("/Style/Components.css?v=" in ResponseInstance.text)
        assert ("/External/HTMax.js?v=" in ResponseInstance.text)

    async def TestVersionedStaticAssetImmutableHeader(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/Style/Theme.css?v=test1234")
        assert (ResponseInstance.status_code == 200)
        assert ("immutable" in ResponseInstance.headers.get("cache-control", ""))

    async def TestOversizedRequestBodyRejected(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        OversizedPayload : bytes               = b"x" * (26 * 1024 * 1024)
        ResponseInstance : HTTPClient.Response = await AsyncTestClient.post("/_Internal/Tools/Dice/Roll", content = OversizedPayload, headers = {"Content-Type": "application/octet-stream"})
        assert (ResponseInstance.status_code == 413)
