import typing as Typing
import httpx2 as HTTPClient


class TestCompendiumRouter:
    def AdminHeaders(self, AdministratorToken: str) -> Typing.Dict[str, str]:
        return {"Authorization": f"Bearer {AdministratorToken}"}

    async def TestGetCompendiumBooksList(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        Response: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Books", headers = self.AdminHeaders(AdministratorToken))
        assert (Response.status_code == 200)
        BooksList : list[dict[str, Typing.Any]] = Response.json()
        BookIDs   : set[str]                    = {Book["id"] for Book in BooksList}
        assert (len(BooksList) == 18)
        assert (BookIDs == {"CRB", "CSC", "FC", "HG", "VHB", "BH", "RHB", "ACS1", "ACS2", "ACS3", "ACS4", "C", "MB1", "MB2", "MB3", "SF", "AFFW", "WBHB"})

    async def TestGetCompendiumBookDetail(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        Headers  : Typing.Dict[str, str] = self.AdminHeaders(AdministratorToken)
        Response : HTTPClient.Response   = await AsyncTestClient.get("/_Internal/Library/MGT2E/Books/CRB", headers = Headers)
        assert (Response.status_code == 200)
        BookData: dict[str, Typing.Any] = Response.json()
        assert ("data" in BookData)
        assert (len(BookData["data"]) == 14)

        CSCResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Books/CSC", headers = Headers)
        assert (CSCResponse.status_code == 200)
        CSCBookData: dict[str, Typing.Any] = CSCResponse.json()
        assert ("data" in CSCBookData)
        assert (len(CSCBookData["data"]) == 14)

        FCResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Books/FC", headers = Headers)
        assert (FCResponse.status_code == 200)
        FCBookData: dict[str, Typing.Any] = FCResponse.json()
        assert ("data" in FCBookData)
        assert (len(FCBookData["data"]) == 13)

        HGResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Books/HG", headers = Headers)
        assert (HGResponse.status_code == 200)
        HGBookData: dict[str, Typing.Any] = HGResponse.json()
        assert ("data" in HGBookData)
        assert (len(HGBookData["data"]) == 15)

        VHBResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Books/VHB", headers = Headers)
        assert (VHBResponse.status_code == 200)
        VHBBookData: dict[str, Typing.Any] = VHBResponse.json()
        assert ("data" in VHBBookData)

        BHResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Books/BH", headers = Headers)
        assert (BHResponse.status_code == 200)
        BHBookData: dict[str, Typing.Any] = BHResponse.json()
        assert ("data" in BHBookData)
        assert (len(BHBookData["data"]) == 14)

    async def TestGetCompendiumChapterPartial(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        Response: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Books/CRB/Chapter/0/Partial", headers = self.AdminHeaders(AdministratorToken))
        assert (Response.status_code == 200)
        assert ("CompendiumChapterHeader" in Response.text)
        assert ("Introduction" in Response.text)

    async def TestGetCompendiumDatasetEndpoints(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        Headers: Typing.Dict[str, str] = self.AdminHeaders(AdministratorToken)
        ExpectedNonEmpty: list[str] = [
            "Rules", "Skills", "Tables", "Psionics", "Species",
            "Careers", "Gear", "Robots", "Vehicles", "Spacecraft", "Bestiary", "Worlds"
        ]
        for Category in ExpectedNonEmpty:
            Response: HTTPClient.Response = await AsyncTestClient.get(f"/_Internal/Library/MGT2E/Dataset/{Category}", headers = Headers)
            assert (Response.status_code == 200)
            Payload: dict[str, Typing.Any] = Response.json()
            assert (Payload["Count"] > 0), f"Expected non-empty dataset for {Category}"

        RobotsResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Dataset/Robots", headers = Headers)
        assert (RobotsResponse.status_code == 200)
        assert (RobotsResponse.json()["Count"] >= 9)

    async def TestGetCompendiumHoverEndpoints(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        Headers: Typing.Dict[str, str] = self.AdminHeaders(AdministratorToken)
        Checks: list[tuple[str, str]] = [
            ("Skills", "Athletics"),
            ("Careers", "Agent"),
            ("Gear", "Dagger"),
            ("Vehicles", "Air/Raft"),
            ("Spacecraft", "Scout/Courier (Type S)"),
            ("Species", "Aslan"),
            ("Psionics", "Telekinetic Punch"),
            ("Bestiary", "Larker"),
            ("Bestiary", "Corkscrew Worm"),
            ("Bestiary", "Konstantin Lyan"),
            ("Robots", "Bounty Bot"),
            ("Robots", "Sterndroid Maintenance Robot"),
            ("Gear", "Disguise Detector"),
            ("Gear", "Quick Release Vest"),
            ("Spacecraft", "Coyote"),
            ("Vehicles", "Cryo-Truck"),
            ("Careers", "Bounty Hunter"),
            ("Tables", "Life Events"),
            ("Tables", "Horizon Benefits"),
            ("Rules", "Tech Levels"),
            ("Rules", "Horizon Bounties"),
            ("Worlds", "Reading World Profiles (UWP)"),
            ("Careers", "Truther"),
            ("Careers", "Believer"),
            ("Bestiary", "Alversen's Nightmare"),
            ("Gear", "Plasma Carronade"),
            ("Tables", "Minefield Density"),
            ("Worlds", "Spaceports & Port Features"),
        ]
        for Category, EntityName in Checks:
            EncodedName : str                 = EntityName.replace("/", "%2F").replace(" ", "%20")
            Response    : HTTPClient.Response = await AsyncTestClient.get(f"/_Internal/Library/MGT2E/Hover/{Category}/{EncodedName}", headers = Headers)
            assert (Response.status_code == 200), f"Hover failed for {Category}/{EntityName}"
            assert (Response.json()["Record"]["name"] == EntityName)

    async def TestGetCompendiumSearchJson(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        Headers  : Typing.Dict[str, str] = self.AdminHeaders(AdministratorToken)
        Response : HTTPClient.Response   = await AsyncTestClient.get("/_Internal/Library/MGT2E/Search?Query=Scout", headers = Headers)
        assert (Response.status_code == 200)
        Payload: dict[str, Typing.Any] = Response.json()
        assert (len(Payload["Careers"]) > 0 or len(Payload["Spacecraft"]) > 0)

        AgentResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Search?Query=Agent", headers = Headers)
        assert (AgentResponse.status_code == 200)
        AgentPayload: dict[str, Typing.Any] = AgentResponse.json()
        assert (any(Rec.get("name") == "Agent" for Rec in AgentPayload.get("Careers", [])))

    async def TestGetCompendiumHoverFallbackNormalization(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        Headers   : Typing.Dict[str, str] = self.AdminHeaders(AdministratorToken)
        TableResp : HTTPClient.Response   = await AsyncTestClient.get("/_Internal/Library/MGT2E/Hover/Tables/Allies%20%26%20Enemies", headers = Headers)
        assert (TableResp.status_code == 200)
        assert (TableResp.json()["Record"]["name"] == "Allies and Enemies")

        RuleResp: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Hover/Rules/Ageing%2C%20Anagathics%20and%20Injuries", headers = Headers)
        assert (RuleResp.status_code == 200)
        assert (RuleResp.json()["Record"]["name"] == "Ageing, Anagathics & Injuries")

        ItemResp: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Hover/Gear/Vacc%20Suit", headers = Headers)
        assert (ItemResp.status_code == 200)
        assert (ItemResp.json()["Record"]["name"].startswith("Vacc Suit"))

    async def TestGetDesktopCompendiumWindow(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        Headers  : Typing.Dict[str, str] = self.AdminHeaders(AdministratorToken)
        Response : HTTPClient.Response   = await AsyncTestClient.get("/_Internal/Desktop/Windows/Library", headers = Headers)
        assert (Response.status_code == 200)
        assert ("MGT2ECompendiumRoot" in Response.text)
        assert ("MGT2EFilterModalButton" in Response.text)
        assert ("MGT2EHideFiltersButton" in Response.text)
        assert ("MGT2EBookBackButton" in Response.text)
        assert ("MGT2EBookSearchInput" in Response.text)
        assert ('placeholder="Search..."' in Response.text)
        assert ("TabButton ActiveTab" in Response.text)
        assert ("0 / 0" in Response.text)
        assert ("data-category=\"Robots\"" in Response.text)
        assert ("data-category=\"Worlds\"" in Response.text)
        assert ("data-category=\"Spacecraft\"" in Response.text)
        assert ("data-category=\"Psionics\"" in Response.text)
        assert ("data-category=\"Bestiary\"" in Response.text)
        assert ("data-category=\"Tables\"" in Response.text)

        RobotPartialResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Library/MGT2E/Robots/Bounty%20Bot/Partial", headers = Headers)
        assert (RobotPartialResponse.status_code == 200)
        assert ("Bounty Bot" in RobotPartialResponse.text)

        GeneratorWindowResponse: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Desktop/Windows/ContractGenerator", headers = Headers)
        assert (GeneratorWindowResponse.status_code == 200)
        assert ("ContractGeneratorRoot" in GeneratorWindowResponse.text)
