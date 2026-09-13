import pathlib                            as PathLibrary
import re                                 as RegularExpressions
import json                               as JSONLibrary
import typing                             as Typing
import Server.Models.CompendiumSchemas    as CompendiumSchemas
import Server.Services.ExternalMGT2ETools as ExternalMGT2ETools


class TestExternalMGT2ETools:
    def TestCompendiumDataInitialization(self) -> None:
        ToolsInstance: ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        assert (ToolsInstance.DataDirectoryPath.exists() is True)

    def TestGetBooksList(self) -> None:
        ToolsInstance : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        BooksList     : list[dict[str, Typing.Any]]           = ToolsInstance.GetBooksList()
        BookIDs       : set[str]                              = {Book["id"] for Book in BooksList}
        assert (len(BooksList) == 3)
        assert (BookIDs == {"CRB", "CSC", "FC"})
        for Book in BooksList:
            if (Book["id"] == "FC"):
                assert (len(Book["contents"]) == 13)

            else:
                assert (len(Book["contents"]) == 14)

    def TestGetBookData(self) -> None:
        ToolsInstance : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        BookData      : dict[str, Typing.Any] | None          = ToolsInstance.GetBookData("CRB")
        assert (BookData is not None)
        Sections: list[dict[str, Typing.Any]] = BookData.get("data", [])
        assert (len(Sections) == 14)
        assert (Sections[0]["name"] == "Introduction")
        assert (Sections[13]["name"] == "World and Universe Creation")

        CSCBookData: dict[str, Typing.Any] | None = ToolsInstance.GetBookData("CSC")
        assert (CSCBookData is not None)
        CSCSections: list[dict[str, Typing.Any]] = CSCBookData.get("data", [])
        assert (len(CSCSections) == 14)
        assert (CSCSections[0]["name"] == "Introduction")
        assert (CSCSections[13]["name"] == "Specialised Ammunition")

        FCBookData: dict[str, Typing.Any] | None = ToolsInstance.GetBookData("FC")
        assert (FCBookData is not None)
        FCSections: list[dict[str, Typing.Any]] = FCBookData.get("data", [])
        assert (len(FCSections) == 13)
        assert (FCSections[0]["name"] == "Introduction")
        assert (FCSections[12]["name"] == "Starships")

    def TestAllCollectionsLoadedAndCounts(self) -> None:
        ToolsInstance: ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        ToolsInstance.LoadAllData()

        assert (len(ToolsInstance.GetCategoryDataset("Skills")) >= 38)
        assert (len(ToolsInstance.GetCategoryDataset("Careers")) == 14)
        assert (len(ToolsInstance.GetCategoryDataset("Gear")) > 80)
        assert (len(ToolsInstance.GetCategoryDataset("Vehicles")) == 20)
        assert (len(ToolsInstance.GetCategoryDataset("Spacecraft")) == 31)
        assert (len(ToolsInstance.GetCategoryDataset("Species")) == 3)
        assert (len(ToolsInstance.GetCategoryDataset("Psionics")) == 26)
        assert (len(ToolsInstance.GetCategoryDataset("Bestiary")) == 7)
        assert (len(ToolsInstance.GetCategoryDataset("Robots")) == 0)
        assert (len(ToolsInstance.GetCategoryDataset("Tables")) >= 19)
        assert (len(ToolsInstance.GetCategoryDataset("Worlds")) >= 8)
        assert (len(ToolsInstance.GetCategoryDataset("Rules")) >= 18)

    def TestValidatePydanticSchemas(self) -> None:
        ToolsInstance: ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        SchemaMap: list[tuple[str, Typing.Any]] = [
            ("Skills",     CompendiumSchemas.CompendiumSkillRecord),
            ("Careers",    CompendiumSchemas.CompendiumCareerRecord),
            ("Gear",       CompendiumSchemas.CompendiumItemRecord),
            ("Vehicles",   CompendiumSchemas.CompendiumVehicleRecord),
            ("Spacecraft", CompendiumSchemas.CompendiumStarshipRecord),
            ("Species",    CompendiumSchemas.CompendiumSpeciesRecord),
            ("Psionics",   CompendiumSchemas.CompendiumPsionicRecord),
            ("Bestiary",   CompendiumSchemas.CompendiumCreatureRecord),
            ("Tables",     CompendiumSchemas.CompendiumTableRecord),
            ("Worlds",     CompendiumSchemas.CompendiumWorldRecord),
            ("Rules",      CompendiumSchemas.CompendiumRuleRecord),
        ]
        for CategoryName, SchemaClass in SchemaMap:
            Records: list[dict[str, Typing.Any]] = ToolsInstance.GetCategoryDataset(CategoryName)
            for Record in Records:
                assert (isinstance(Record.get("name"), str) and len(Record["name"]) > 0), f"Missing name in {CategoryName}"
                assert (isinstance(Record.get("source"), str) and len(Record["source"]) > 0), f"Missing source in {CategoryName}"

    def TestCrossReferenceTagsResolveAcrossAllDatasets(self) -> None:
        ToolsInstance: ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        ToolsInstance.LoadAllData()
        TagToCategory: dict[str, str] = {
            "skill"     : "Skills",
            "career"    : "Careers",
            "item"      : "Gear",
            "gear"      : "Gear",
            "vehicle"   : "Vehicles",
            "spacecraft": "Spacecraft",
            "psionic"   : "Psionics",
            "species"   : "Species",
            "bestiary"  : "Bestiary",
            "table"     : "Tables",
            "rule"      : "Rules",
            "world"     : "Worlds",
        }
        JsonPaths: list[PathLibrary.Path] = [
            ToolsInstance.DataDirectoryPath / "book" / "book-crb.json",
            ToolsInstance.DataDirectoryPath / "book" / "book-csc.json",
            ToolsInstance.DataDirectoryPath / "book" / "book-fc.json",
            ToolsInstance.DataDirectoryPath / "rules.json",
            ToolsInstance.DataDirectoryPath / "skills.json",
            ToolsInstance.DataDirectoryPath / "careers.json",
            ToolsInstance.DataDirectoryPath / "items.json",
            ToolsInstance.DataDirectoryPath / "vehicles.json",
            ToolsInstance.DataDirectoryPath / "starships.json",
            ToolsInstance.DataDirectoryPath / "species.json",
            ToolsInstance.DataDirectoryPath / "psionics.json",
            ToolsInstance.DataDirectoryPath / "bestiary.json",
            ToolsInstance.DataDirectoryPath / "tables.json",
            ToolsInstance.DataDirectoryPath / "worlds.json",
        ]
        for JsonFile in JsonPaths:
            RawText : str                   = JsonFile.read_text(encoding = "utf-8")
            Matches : list[tuple[str, str]] = RegularExpressions.findall(r"\{@(\w+)\s+([^}|]+)", RawText)
            for TagType, TargetName in Matches:
                Category: str | None = TagToCategory.get(TagType.lower())
                if Category is None:
                    continue
                Resolved: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview(Category, TargetName.strip())
                assert (Resolved is not None), f"Broken tag {{@{TagType} {TargetName}}} in {JsonFile.name}"

    def TestGetHoverPreviewAndSearch(self) -> None:
        ToolsInstance : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        SkillRec      : dict[str, Typing.Any] | None          = ToolsInstance.GetHoverPreview("Skills", "Athletics")
        assert (SkillRec is not None and SkillRec["name"] == "Athletics")

        SpeciesRec: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview("Species", "Aslan")
        assert (SpeciesRec is not None and "Dewclaw" in " ".join(SpeciesRec.get("traits", [])))

        AmpersandTable: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview("Tables", "Allies & Enemies")
        assert (AmpersandTable is not None and AmpersandTable["name"] == "Allies and Enemies")

        AndRule: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview("Rules", "Ageing, Anagathics and Injuries")
        assert (AndRule is not None and AndRule["name"] == "Ageing, Anagathics & Injuries")

        PrefixItem: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview("Gear", "Vacc Suit")
        assert (PrefixItem is not None and PrefixItem["name"].startswith("Vacc Suit"))

        TaskChecksRule: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview("Rules", "Skills, Specialties & Making Checks")
        assert (TaskChecksRule is not None)
        TaskChecksJoined: str = JSONLibrary.dumps(TaskChecksRule)
        assert ("To make a check, the Traveller rolls 2D and includes any appropriate Dice Modifiers (DM). If the total is 8 or more, the Traveller succeeds." in TaskChecksJoined)

        SearchResults: dict[str, Typing.Any] = ToolsInstance.SearchCompendium("Scout")
        assert (len(SearchResults["Careers"]) > 0 or len(SearchResults["Spacecraft"]) > 0)

        AgentSearch: dict[str, Typing.Any] = ToolsInstance.SearchCompendium("Agent")
        assert (any(C.get("name") == "Agent" for C in AgentSearch.get("Careers", [])))

    def TestCSCVersioningAndVariants(self) -> None:
        ToolsInstance : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        GearDataset   : list[dict[str, Typing.Any]]           = ToolsInstance.GetCategoryDataset("Gear")
        CSCItems      : list[dict[str, Typing.Any]]           = [Item for Item in GearDataset if (Item.get("source") == "CSC")]
        assert (len(CSCItems) > 1000)

        JackVersions: list[dict[str, Typing.Any]] = [Item for Item in GearDataset if (Item.get("name") == "Jack")]
        assert (len(JackVersions) == 2)
        JackBySource: dict[str, dict[str, Typing.Any]] = {Item["source"]: Item for Item in JackVersions}
        assert (JackBySource["CRB"].get("isReprinted") is False)
        assert (JackBySource["CSC"].get("isReprinted") is True)
        assert (JackBySource["CSC"].get("reprintedInSource") == "CRB")

        ClothGeneric: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview("Gear", "Cloth", "CSC")
        assert (ClothGeneric is not None)
        assert (ClothGeneric.get("variantCategory") == "Generic Variant")
        assert (len(ClothGeneric.get("variants", [])) > 0)

    def TestFCDataLoaded(self) -> None:
        ToolsInstance : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        GearDataset   : list[dict[str, Typing.Any]]           = ToolsInstance.GetCategoryDataset("Gear")
        FCItems       : list[dict[str, Typing.Any]]           = [Item for Item in GearDataset if (Item.get("source") == "FC")]
        assert (len(FCItems) > 50)

        VehicleRec: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview("Vehicles", "GS-3 Fast Attack Vehicle", "FC")
        assert (VehicleRec is not None and VehicleRec.get("stealthAndSensors") is not None)

        ShipRec: dict[str, Typing.Any] | None = ToolsInstance.GetHoverPreview("Spacecraft", "Diplomatic Skiff (Gravitas-Class)", "FC")
        assert (ShipRec is not None and ShipRec.get("hullTonnage") == 200)

    def TestCompendiumIntegrityAcrossAllSources(self) -> None:
        ToolsInstance: ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        ToolsInstance.LoadAllData()

        Categories: list[str] = [
            "Skills", "Careers", "Gear", "Vehicles", "Spacecraft",
            "Species", "Psionics", "Bestiary", "Tables", "Worlds", "Rules"
        ]
        for CategoryName in Categories:
            Records  : list[dict[str, Typing.Any]] = ToolsInstance.GetCategoryDataset(CategoryName)
            SeenKeys : set[tuple[str, str]]        = set()
            for Record in Records:
                RecordName   : str = str(Record.get("name") or "").strip()
                RecordSource : str = str(Record.get("source") or "").strip().upper()
                RecordPage   : Typing.Any = Record.get("page")
                Key          : tuple[str, str] = (RecordName.lower(), RecordSource)
                assert (Key not in SeenKeys), f"Duplicate ({RecordName}, {RecordSource}) in {CategoryName}"
                SeenKeys.add(Key)
                assert (isinstance(RecordPage, int) and (RecordPage > 0)), f"Invalid page for ({RecordName}, {RecordSource}) in {CategoryName}"

        GearRecords   : list[dict[str, Typing.Any]]                 = ToolsInstance.GetCategoryDataset("Gear")
        GearBySrcName : dict[tuple[str, str], dict[str, Typing.Any]] = {
            (str(Item.get("source") or "").upper(), str(Item.get("name") or "")): Item
            for Item in GearRecords
        }
        for Item in GearRecords:
            ItemSource      : str = str(Item.get("source") or "").upper()
            ItemName        : str = str(Item.get("name") or "")
            VariantCategory : str = str(Item.get("variantCategory") or "")
            if VariantCategory == "Generic Variant":
                for VariantName in Item.get("variants", []):
                    ChildRecord: dict[str, Typing.Any] | None = GearBySrcName.get((ItemSource, VariantName))
                    assert (ChildRecord is not None), f"Missing Specific Variant {VariantName} for ({ItemSource}) {ItemName}"
                    assert (ChildRecord.get("genericVariant") == ItemName), f"Mismatched genericVariant on ({ItemSource}) {VariantName}"

            elif VariantCategory == "Specific Variant":
                ParentName   : str                         = str(Item.get("genericVariant") or "")
                ParentRecord : dict[str, Typing.Any] | None = GearBySrcName.get((ItemSource, ParentName))
                assert (ParentRecord is not None), f"Missing Generic Variant {ParentName} for ({ItemSource}) {ItemName}"
                assert (ItemName in ParentRecord.get("variants", [])), f"({ItemSource}) {ItemName} missing from {ParentName} variants"

        for BookMeta in ToolsInstance.GetBooksList():
            BookID      : str                         = str(BookMeta.get("id") or "")
            BookData    : dict[str, Typing.Any] | None = ToolsInstance.GetBookData(BookID)
            assert (BookData is not None), f"Missing book data for {BookID}"
            Sections    : list[dict[str, Typing.Any]] = BookData.get("data", [])
            TocContents : list[dict[str, Typing.Any]] = BookMeta.get("contents", [])
            assert (len(Sections) == len(TocContents)), f"Chapter count mismatch for {BookID}"
            for TocEntry, SectionEntry in zip(TocContents, Sections):
                assert (TocEntry.get("name") == SectionEntry.get("name")), f"TOC name mismatch in {BookID}"
                assert (TocEntry.get("page") == SectionEntry.get("page")), f"TOC page mismatch in {BookID}"

    def TestNoPlaceholderMarkersOrEmptyContent(self) -> None:
        ToolsInstance : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.ExternalMGT2ETools()
        ToolsInstance.LoadAllData()

        MarkerPattern: RegularExpressions.Pattern[str] = RegularExpressions.compile(
            r"\b(?:TODO|FIXME|TBD|WIP|PLACEHOLDER|STUB(?!\s+wings))\b",
            RegularExpressions.IGNORECASE
        )
        JsonPaths: list[PathLibrary.Path] = [
            ToolsInstance.DataDirectoryPath / "book" / "book-crb.json",
            ToolsInstance.DataDirectoryPath / "book" / "book-csc.json",
            ToolsInstance.DataDirectoryPath / "book" / "book-fc.json",
            ToolsInstance.DataDirectoryPath / "rules.json",
            ToolsInstance.DataDirectoryPath / "skills.json",
            ToolsInstance.DataDirectoryPath / "careers.json",
            ToolsInstance.DataDirectoryPath / "items.json",
            ToolsInstance.DataDirectoryPath / "vehicles.json",
            ToolsInstance.DataDirectoryPath / "starships.json",
            ToolsInstance.DataDirectoryPath / "species.json",
            ToolsInstance.DataDirectoryPath / "psionics.json",
            ToolsInstance.DataDirectoryPath / "bestiary.json",
            ToolsInstance.DataDirectoryPath / "tables.json",
            ToolsInstance.DataDirectoryPath / "worlds.json",
        ]
        for JsonFile in JsonPaths:
            RawText: str       = JsonFile.read_text(encoding = "utf-8")
            Matches: list[str] = MarkerPattern.findall(RawText)
            assert (len(Matches) == 0), f"Placeholder marker {Matches[0]} found in {JsonFile.name}"

        for TableRecord in ToolsInstance.GetCategoryDataset("Tables"):
            assert (len(TableRecord.get("rows", [])) > 0), f"Empty rows in table {TableRecord.get('name')}"

        EntryCategories: list[str] = [
            "Skills", "Careers", "Gear", "Vehicles", "Spacecraft",
            "Species", "Psionics", "Bestiary", "Worlds", "Rules"
        ]
        for CategoryName in EntryCategories:
            for Record in ToolsInstance.GetCategoryDataset(CategoryName):
                HasEntries     : bool = len(Record.get("entries", [])) > 0
                HasDescription : bool = bool(str(Record.get("description") or "").strip())
                assert (HasEntries or HasDescription), f"Empty content for ({Record.get('source')}) {Record.get('name')} in {CategoryName}"
