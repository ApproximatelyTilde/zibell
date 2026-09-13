import json   as JSONParser
import os     as OperatingSystem
import typing as Typing

class TestData:
    def TestGuildRolesCacheFileExists(self) -> None:
        CacheFilePath: str = OperatingSystem.path.join("Server", "Data", "GuildRolesCache.json")
        assert (OperatingSystem.path.exists(CacheFilePath) is True)

    def TestGuildRolesCacheStructureAndTypes(self) -> None:
        CacheFilePath: str = OperatingSystem.path.join("Server", "Data", "GuildRolesCache.json")
        with open(CacheFilePath, "r", encoding = "utf-8") as FileHandle:
            ParsedData: Typing.Dict[str, Typing.Any] = JSONParser.load(FileHandle)

        assert ("LastCheckedTimestamp" in ParsedData)
        assert ("LastUpdatedTimestamp" in ParsedData)
        assert ("RolesHash" in ParsedData)
        assert ("RoleMapping" in ParsedData)

        RoleMapping: Typing.Dict[str, Typing.Any] = ParsedData["RoleMapping"]
        assert (isinstance(RoleMapping, dict))
        assert (len(RoleMapping) > 0)

        for RoleID, RoleNames in RoleMapping.items():
            assert (isinstance(RoleID, str))
            assert (len(RoleID) > 0)
            assert (isinstance(RoleNames, list))
            assert (len(RoleNames) > 0)
            for RoleName in RoleNames:
                assert (isinstance(RoleName, str))
                assert (len(RoleName) > 0)

    def TestCRBBookHeadingsHaveValidPages(self) -> None:
        BookPath: str = OperatingSystem.path.join("Server", "Data", "Compendium", "MGT2E", "book", "book-crb.json")
        with open(BookPath, "r", encoding = "utf-8") as FileHandle:
            BookData: Typing.Dict[str, Typing.Any] = JSONParser.load(FileHandle)

        Chapters: Typing.List[Typing.Dict[str, Typing.Any]] = BookData["data"]
        assert (len(Chapters) == 14)

        MissingPages: Typing.List[str] = []

        def WalkNode(Node: Typing.Any) -> None:
            if isinstance(Node, list):
                for Child in Node:
                    WalkNode(Child)

            elif isinstance(Node, dict):
                NodeType: str = str(Node.get("type") or "").lower()
                NodeName: str = str(Node.get("name") or "")
                if (NodeType in ("section", "entries", "inset")) and NodeName:
                    PageValue: Typing.Any = Node.get("page")
                    if (not isinstance(PageValue, int)) or (PageValue < 1) or (PageValue > 265):
                        MissingPages.append(NodeName)

                WalkNode(Node.get("entries", []))

        WalkNode(Chapters)
        assert (len(MissingPages) == 0), f"Missing CRB pages on headings: {MissingPages[:10]}"

    def TestCRBEntityPagesResolveToChapters(self) -> None:
        BasePath: str = OperatingSystem.path.join("Server", "Data", "Compendium", "MGT2E")
        with open(OperatingSystem.path.join(BasePath, "book", "book-crb.json"), "r", encoding = "utf-8") as FileHandle:
            Chapters: Typing.List[Typing.Dict[str, Typing.Any]] = JSONParser.load(FileHandle)["data"]

        MinPage: int = min(int(Chap["page"]) for Chap in Chapters)
        EntityFiles: Typing.Dict[str, str] = {
            "bestiary.json" : "creature",
            "careers.json"  : "career",
            "items.json"    : "item",
            "psionics.json" : "psionic",
            "rules.json"    : "rule",
            "skills.json"   : "skill",
            "species.json"  : "species",
            "starships.json": "starship",
            "tables.json"   : "table",
            "vehicles.json" : "vehicle",
            "worlds.json"   : "world"
        }

        for FileName, RootKey in EntityFiles.items():
            with open(OperatingSystem.path.join(BasePath, FileName), "r", encoding = "utf-8") as FileHandle:
                Records: Typing.List[Typing.Dict[str, Typing.Any]] = JSONParser.load(FileHandle)[RootKey]

            for Record in Records:
                if Record.get("source") != "CRB":
                    continue

                PageValue: Typing.Any = Record.get("page")
                assert (isinstance(PageValue, int)), f"Missing int page on {FileName}:{Record.get('name')}"
                assert (MinPage <= PageValue <= 265), f"Out-of-range page {PageValue} on {FileName}:{Record.get('name')}"

    def TestCRBBooksHeadersAreClean(self) -> None:
        BooksPath: str = OperatingSystem.path.join("Server", "Data", "Compendium", "MGT2E", "books.json")
        with open(BooksPath, "r", encoding = "utf-8") as FileHandle:
            BooksList: Typing.List[Typing.Dict[str, Typing.Any]] = JSONParser.load(FileHandle)["book"]

        CRBBook: Typing.Optional[Typing.Dict[str, Typing.Any]] = next((Book for Book in BooksList if Book.get("id") == "CRB"), None)
        assert (CRBBook is not None)
        assert (CRBBook.get("published") == "2021-10-22")

        ForbiddenFragments: Typing.Set[str] = {"tra", "tion", "veller crea", "ask", "s", "sp", "universe crea", "skills and t", "acecraft construction"}
        for Section in CRBBook["contents"]:
            for Header in Section.get("headers", []):
                assert (Header.lower() not in ForbiddenFragments), f"Artifact header found: {Header}"
                assert ("Ship'S Boat" not in Header)

    def TestCRBItemsAndFixesParity(self) -> None:
        BasePath: str = OperatingSystem.path.join("Server", "Data", "Compendium", "MGT2E")
        with open(OperatingSystem.path.join(BasePath, "items.json"), "r", encoding = "utf-8") as FileHandle:
            CRBItems: Typing.List[Typing.Dict[str, Typing.Any]] = [Item for Item in JSONParser.load(FileHandle)["item"] if Item.get("source") == "CRB"]

        ItemNames: Typing.Set[str] = {str(Item.get("name")) for Item in CRBItems}
        assert (len(ItemNames) == len(CRBItems))

        RequiredNames: Typing.List[str] = [
            "Climate Controlled (Survival Gear Option)",
            "Self-Assembling (Survival Gear Option)",
            "Self-Sealing (Survival Gear Option)",
            "Computer Weave (TL10)",
            "Computer Weave (TL11)",
            "Computer Weave (TL13)",
            "Binoculars (TL3)",
            "Binoculars (TL8)",
            "Binoculars (TL12)",
            "Medikit (TL8)",
            "Medikit (TL14)",
            "Bug (TL5)",
            "Bug (TL15)",
            "Software: Security/0",
            "Software: Security/3",
            "Psi-Drug (Standard)",
            "Psi-Drug (Special)"
        ]
        for Name in RequiredNames:
            assert (Name in ItemNames), f"Missing CRB item: {Name}"

        assert ("Binoculars (TL3/8/12)" not in ItemNames)
        assert ("Medikit (TL8/10/12/14)" not in ItemNames)
        assert ("Bug (TL5–15)" not in ItemNames)

        with open(OperatingSystem.path.join(BasePath, "rules.json"), "r", encoding = "utf-8") as FileHandle:
            Rules: Typing.List[Typing.Dict[str, Typing.Any]] = JSONParser.load(FileHandle)["rule"]

        ConstructionRule: Typing.Optional[Typing.Dict[str, Typing.Any]] = next((Rule for Rule in Rules if (Rule.get("source") == "CRB") and (Rule.get("name") == "Spacecraft Construction")), None)
        assert (ConstructionRule is not None)
        assert (ConstructionRule.get("category") == "Spacecraft Construction")

        with open(OperatingSystem.path.join(BasePath, "bestiary.json"), "r", encoding = "utf-8") as FileHandle:
            Creatures: Typing.List[Typing.Dict[str, Typing.Any]] = JSONParser.load(FileHandle)["creature"]

        Gazaal: Typing.Optional[Typing.Dict[str, Typing.Any]] = next((Creature for Creature in Creatures if (Creature.get("source") == "CRB") and (Creature.get("name") == "Gazaal")), None)
        assert (Gazaal is not None)
        assert ("Athletics (endurance) 2" in Gazaal.get("skills", []))

        SeaSifter: Typing.Optional[Typing.Dict[str, Typing.Any]] = next((Creature for Creature in Creatures if (Creature.get("source") == "CRB") and (Creature.get("name") == "Klian Sea Sifter")), None)
        assert (SeaSifter is not None)
        assert ("Camouflaged" in SeaSifter.get("traits", []))
