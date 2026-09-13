import copy                         as CopyLibrary
import json                         as JavaScriptObjectNotation
import pathlib                      as PathLibrary
import re                           as RegularExpressions
import time                         as TimeLibrary
import typing                       as Typing
import Server.Services.DebugService as Debug

CACHE_EXPIRATION_SECONDS: int = 900

class ExternalMGT2ETools:
    def __init__(self, DataDirectoryPath: Typing.Optional[PathLibrary.Path] = None) -> None:
        if DataDirectoryPath is None:
            self.DataDirectoryPath: PathLibrary.Path = PathLibrary.Path(__file__).resolve().parent.parent / "Data" / "Compendium" / "MGT2E"

        else:
            self.DataDirectoryPath = DataDirectoryPath

        self.BooksDataDirectory: PathLibrary.Path = self.DataDirectoryPath / "book"
        self.SourcePublicationDates: Typing.Dict[str, str] = {
        }
        self.SourceDisplayNames: Typing.Dict[str, str] = {
        }
        self.BooksList: Typing.List[Typing.Dict[str, Typing.Any]] = []
        self.BooksCache: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }

        self.ItemsDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.ItemsVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.ItemsSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.ItemsNormalizedMap: Typing.Dict[str, str] = {
        }

        self.CareersDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.CareersVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.CareersSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.CareersNormalizedMap: Typing.Dict[str, str] = {
        }

        self.SkillsDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.SkillsVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.SkillsSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.SkillsNormalizedMap: Typing.Dict[str, str] = {
        }

        self.StarshipsDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.StarshipsVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.StarshipsSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.StarshipsNormalizedMap: Typing.Dict[str, str] = {
        }

        self.VehiclesDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.VehiclesVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.VehiclesSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.VehiclesNormalizedMap: Typing.Dict[str, str] = {
        }

        self.RobotsDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.RobotsVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.RobotsSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.RobotsNormalizedMap: Typing.Dict[str, str] = {
        }

        self.SpeciesDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.SpeciesVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.SpeciesSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.SpeciesNormalizedMap: Typing.Dict[str, str] = {
        }

        self.RulesDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.RulesVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.RulesSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.RulesNormalizedMap: Typing.Dict[str, str] = {
        }

        self.PsionicsDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.PsionicsVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.PsionicsNormalizedMap: Typing.Dict[str, str] = {
        }
        self.PsionicsSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }

        self.BestiaryDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.BestiaryVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.BestiaryNormalizedMap: Typing.Dict[str, str] = {
        }
        self.BestiarySourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }

        self.TablesDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.TablesVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.TablesNormalizedMap: Typing.Dict[str, str] = {
        }
        self.TablesSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }

        self.WorldsDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.WorldsVersionsData: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
        }
        self.WorldsNormalizedMap: Typing.Dict[str, str] = {
        }
        self.WorldsSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }

        self.RulesDataStoreCache     : Typing.Optional[Typing.Dict[str, Typing.Any]] = None
        self.RulesDataStoreTimestamp : float                                         = 0.0

        self.LoadAllData()

    def LoadAllData(self) -> None:
        self.LoadSourceMetadata()
        self.EnsureItemsLoaded()
        self.EnsureCareersLoaded()
        self.EnsureSkillsLoaded()
        self.EnsureStarshipsLoaded()
        self.EnsureVehiclesLoaded()
        self.EnsureRobotsLoaded()
        self.EnsureSpeciesLoaded()
        self.EnsureRulesLoaded()
        self.EnsurePsionicsLoaded()
        self.EnsureBestiaryLoaded()
        self.EnsureTablesLoaded()
        self.EnsureWorldsLoaded()

    def ReloadData(self) -> None:
        for AttrName in (
            "ItemsDetailData", "ItemsVersionsData", "ItemsSourceKeyedData", "ItemsNormalizedMap",
            "CareersDetailData", "CareersVersionsData", "CareersSourceKeyedData", "CareersNormalizedMap",
            "SkillsDetailData", "SkillsVersionsData", "SkillsSourceKeyedData", "SkillsNormalizedMap",
            "StarshipsDetailData", "StarshipsVersionsData", "StarshipsSourceKeyedData", "StarshipsNormalizedMap",
            "VehiclesDetailData", "VehiclesVersionsData", "VehiclesSourceKeyedData", "VehiclesNormalizedMap",
            "RobotsDetailData", "RobotsVersionsData", "RobotsSourceKeyedData", "RobotsNormalizedMap",
            "SpeciesDetailData", "SpeciesVersionsData", "SpeciesSourceKeyedData", "SpeciesNormalizedMap",
            "RulesDetailData", "RulesVersionsData", "RulesSourceKeyedData", "RulesNormalizedMap",
            "PsionicsDetailData", "PsionicsVersionsData", "PsionicsNormalizedMap", "PsionicsSourceKeyedData",
            "BestiaryDetailData", "BestiaryVersionsData", "BestiaryNormalizedMap", "BestiarySourceKeyedData",
            "TablesDetailData", "TablesVersionsData", "TablesNormalizedMap", "TablesSourceKeyedData",
            "WorldsDetailData", "WorldsVersionsData", "WorldsNormalizedMap", "WorldsSourceKeyedData",
            "BooksCache", "SourcePublicationDates", "SourceDisplayNames"
        ):
            Target = getattr(self, AttrName)
            Target.clear()
        self.BooksList           = []
        self.RulesDataStoreCache = None
        self.LoadAllData()

    def LoadSourceMetadata(self) -> None:
        BooksManifestPath: PathLibrary.Path = self.DataDirectoryPath / "books.json"
        if BooksManifestPath.exists():
            try:
                with open(BooksManifestPath, mode = "r", encoding = "utf-8") as BooksManifestFile:
                    ManifestData: Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.load(BooksManifestFile)
                    self.BooksList                             = sorted(ManifestData.get("book", []), key = lambda B: str(B.get("name") or "").lower())
                    for BookEntry in self.BooksList:
                        BookID        : str = str(BookEntry.get("id") or BookEntry.get("source") or "").upper().strip()
                        PublishedDate : str = str(BookEntry.get("published") or "").strip()
                        BookName      : str = str(BookEntry.get("name") or "").strip()
                        if BookID and PublishedDate:
                            self.SourcePublicationDates[BookID] = PublishedDate

                        if BookID and BookName:
                            self.SourceDisplayNames[BookID] = BookName

            except Exception as ParsingException:
                Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = "Failed to Parse Books Manifest for Traveller 2E")

    def GetSourcePublicationDate(self, SourceCode: str) -> str:
        CleanSource: str = SourceCode.upper().strip()
        return self.SourcePublicationDates.get(CleanSource, "2020-01-01")

    def GetSourceDisplayName(self, SourceCode: str) -> str:
        CleanSource: str = SourceCode.upper().strip()
        return self.SourceDisplayNames.get(CleanSource, CleanSource)

    def GetSourcePublicationYear(self, SourceCode: str) -> int:
        PublishedDate : str                                            = self.GetSourcePublicationDate(SourceCode)
        YearMatch     : Typing.Optional[RegularExpressions.Match[str]] = RegularExpressions.match(r"^(\d{4})", PublishedDate)
        if YearMatch:
            return int(YearMatch.group(1))

        return 0

    def SortVersions(self, VersionsList: Typing.List[Typing.Dict[str, Typing.Any]]) -> None:
        VersionsList.sort(key = lambda Entry: str(Entry.get("source") or "").upper().strip())
        VersionsList.sort(key = lambda Entry: self.GetSourcePublicationDate(str(Entry.get("source") or "")), reverse = True)

    def BuildVersionMetadataList(self, VersionsList: Typing.List[Typing.Dict[str, Typing.Any]], PrimarySource: str) -> Typing.List[Typing.Dict[str, Typing.Any]]:
        MetadataList      : Typing.List[Typing.Dict[str, Typing.Any]] = []
        NormalizedPrimary : str                                       = PrimarySource.upper().strip()
        for VersionRecord in VersionsList:
            SourceCode: str = str(VersionRecord.get("source") or "CRB").upper().strip()
            MetadataList.append({
                "Source"           : SourceCode,
                "SourceDisplayName": self.GetSourceDisplayName(SourceCode),
                "PublicationYear"  : self.GetSourcePublicationYear(SourceCode),
                "Page"             : VersionRecord.get("page"),
                "IsPrimary"        : (SourceCode == NormalizedPrimary),
                "Data"             : VersionRecord
            })

        return MetadataList

    def EnsureItemsLoaded(self) -> None:
        if self.ItemsDetailData:
            return

        ItemsFilePath: PathLibrary.Path = self.DataDirectoryPath / "items.json"
        if not ItemsFilePath.exists():
            return

        try:
            with open(ItemsFilePath, mode = "r", encoding = "utf-8") as ItemsFile:
                ItemsJSON    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(ItemsFile)
                RawItemsList : Typing.List[Typing.Dict[str, Typing.Any]] = ItemsJSON.get("item", [])

                for ItemEntry in RawItemsList:
                    ItemName: Typing.Optional[str] = ItemEntry.get("name")
                    if ItemName and (not ItemName.startswith("_")):
                        CleanName: str = ItemName.strip()
                        self.ItemsVersionsData.setdefault(CleanName, []).append(ItemEntry)

                for CanonicalItemName, VersionsList in self.ItemsVersionsData.items():
                    self.SortVersions(VersionsList)
                    self.ItemsDetailData[CanonicalItemName] = VersionsList[0]

                    NormalizedKey : str                    = self.NormalizeLookupKey(CanonicalItemName)
                    self.ItemsNormalizedMap[NormalizedKey] = CanonicalItemName
                    NewestSource  : str                    = str(VersionsList[0].get("source") or "CRB")

                    for VersionIndex, VersionRecord in enumerate(VersionsList):
                        if VersionIndex > 0:
                            VersionRecord["isReprinted"] = True
                            VersionRecord.setdefault("reprintedInSource", NewestSource)

                        else:
                            VersionRecord["isReprinted"] = bool(VersionRecord.get("isReprinted", False))

                        SourceCode : str               = str(VersionRecord.get("source") or "CRB").upper()
                        Key        : str               = f"{NormalizedKey}::{SourceCode}"
                        self.ItemsSourceKeyedData[Key] = VersionRecord

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = "Failed to Load Traveller Items Dataset")

    def EnsureCareersLoaded(self) -> None:
        if self.CareersDetailData:
            return

        CareersFilePath: PathLibrary.Path = self.DataDirectoryPath / "careers.json"
        if not CareersFilePath.exists():
            return

        try:
            with open(CareersFilePath, mode = "r", encoding = "utf-8") as CareersFile:
                CareersJSON    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(CareersFile)
                RawCareersList : Typing.List[Typing.Dict[str, Typing.Any]] = CareersJSON.get("career", [])

                for CareerEntry in RawCareersList:
                    CareerName: Typing.Optional[str] = CareerEntry.get("name")
                    if CareerName:
                        CleanName: str = CareerName.strip()
                        self.CareersVersionsData.setdefault(CleanName, []).append(CareerEntry)

                for CanonicalCareerName, VersionsList in self.CareersVersionsData.items():
                    self.SortVersions(VersionsList)
                    self.CareersDetailData[CanonicalCareerName] = VersionsList[0]

                    NormalizedKey: str                       = self.NormalizeLookupKey(CanonicalCareerName)
                    self.CareersNormalizedMap[NormalizedKey] = CanonicalCareerName

                    for VersionRecord in VersionsList:
                        SourceCode : str                 = str(VersionRecord.get("source") or "CRB").upper()
                        Key        : str                 = f"{NormalizedKey}::{SourceCode}"
                        self.CareersSourceKeyedData[Key] = VersionRecord

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = "Failed to Load Traveller Careers Dataset")

    def EnsureSkillsLoaded(self) -> None:
        if self.SkillsDetailData:
            return

        SkillsFilePath: PathLibrary.Path = self.DataDirectoryPath / "skills.json"
        if not SkillsFilePath.exists():
            return

        try:
            with open(SkillsFilePath, mode = "r", encoding = "utf-8") as SkillsFile:
                SkillsJSON    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(SkillsFile)
                RawSkillsList : Typing.List[Typing.Dict[str, Typing.Any]] = SkillsJSON.get("skill", [])

                for SkillEntry in RawSkillsList:
                    SkillName: Typing.Optional[str] = SkillEntry.get("name")
                    if SkillName:
                        CleanName: str = SkillName.strip()
                        self.SkillsVersionsData.setdefault(CleanName, []).append(SkillEntry)

                for CanonicalSkillName, VersionsList in self.SkillsVersionsData.items():
                    self.SortVersions(VersionsList)
                    self.SkillsDetailData[CanonicalSkillName] = VersionsList[0]

                    NormalizedKey: str                      = self.NormalizeLookupKey(CanonicalSkillName)
                    self.SkillsNormalizedMap[NormalizedKey] = CanonicalSkillName

                    for VersionRecord in VersionsList:
                        SourceCode : str                = str(VersionRecord.get("source") or "CRB").upper()
                        Key        : str                = f"{NormalizedKey}::{SourceCode}"
                        self.SkillsSourceKeyedData[Key] = VersionRecord

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = "Failed to Load Traveller Skills Dataset")

    def EnsureStarshipsLoaded(self) -> None:
        if self.StarshipsDetailData:
            return

        StarshipsFilePath: PathLibrary.Path = self.DataDirectoryPath / "starships.json"
        if not StarshipsFilePath.exists():
            return

        try:
            with open(StarshipsFilePath, mode = "r", encoding = "utf-8") as StarshipsFile:
                StarshipsJSON    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(StarshipsFile)
                RawStarshipsList : Typing.List[Typing.Dict[str, Typing.Any]] = StarshipsJSON.get("starship", [])

                for ShipEntry in RawStarshipsList:
                    ShipName: Typing.Optional[str] = ShipEntry.get("name")
                    if ShipName:
                        CleanName: str = ShipName.strip()
                        self.StarshipsVersionsData.setdefault(CleanName, []).append(ShipEntry)

                for CanonicalShipName, VersionsList in self.StarshipsVersionsData.items():
                    self.SortVersions(VersionsList)
                    self.StarshipsDetailData[CanonicalShipName] = VersionsList[0]

                    NormalizedKey: str                         = self.NormalizeLookupKey(CanonicalShipName)
                    self.StarshipsNormalizedMap[NormalizedKey] = CanonicalShipName

                    for VersionRecord in VersionsList:
                        SourceCode : str                   = str(VersionRecord.get("source") or "HG").upper()
                        Key        : str                   = f"{NormalizedKey}::{SourceCode}"
                        self.StarshipsSourceKeyedData[Key] = VersionRecord

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = "Failed to Load Traveller Starships Dataset")

    def EnsureVehiclesLoaded(self) -> None:
        if self.VehiclesDetailData:
            return

        VehiclesFilePath: PathLibrary.Path = self.DataDirectoryPath / "vehicles.json"
        if not VehiclesFilePath.exists():
            return

        try:
            with open(VehiclesFilePath, mode = "r", encoding = "utf-8") as VehiclesFile:
                VehiclesJSON    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(VehiclesFile)
                RawVehiclesList : Typing.List[Typing.Dict[str, Typing.Any]] = VehiclesJSON.get("vehicle", [])

                for VehicleEntry in RawVehiclesList:
                    VehicleName: Typing.Optional[str] = VehicleEntry.get("name")
                    if VehicleName:
                        CleanName: str = VehicleName.strip()
                        self.VehiclesVersionsData.setdefault(CleanName, []).append(VehicleEntry)

                for CanonicalVehicleName, VersionsList in self.VehiclesVersionsData.items():
                    self.SortVersions(VersionsList)
                    self.VehiclesDetailData[CanonicalVehicleName] = VersionsList[0]
                    NormalizedKey: str                            = self.NormalizeLookupKey(CanonicalVehicleName)
                    self.VehiclesNormalizedMap[NormalizedKey]     = CanonicalVehicleName

                    for VersionRecord in VersionsList:
                        SourceCode : str                  = str(VersionRecord.get("source") or "VHB").upper()
                        Key        : str                  = f"{NormalizedKey}::{SourceCode}"
                        self.VehiclesSourceKeyedData[Key] = VersionRecord

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = "Failed to Load Traveller Vehicles Dataset")

    def EnsureRobotsLoaded(self) -> None:
        if self.RobotsDetailData:
            return

        RobotsFilePath: PathLibrary.Path = self.DataDirectoryPath / "robots.json"
        if not RobotsFilePath.exists():
            return

        try:
            with open(RobotsFilePath, mode = "r", encoding = "utf-8") as RobotsFile:
                RobotsJSON    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(RobotsFile)
                RawRobotsList : Typing.List[Typing.Dict[str, Typing.Any]] = RobotsJSON.get("robot", [])

                for RobotEntry in RawRobotsList:
                    RobotName: Typing.Optional[str] = RobotEntry.get("name")
                    if RobotName:
                        CleanName: str = RobotName.strip()
                        self.RobotsVersionsData.setdefault(CleanName, []).append(RobotEntry)

                for CanonicalRobotName, VersionsList in self.RobotsVersionsData.items():
                    self.SortVersions(VersionsList)
                    self.RobotsDetailData[CanonicalRobotName] = VersionsList[0]

                    NormalizedKey: str                      = self.NormalizeLookupKey(CanonicalRobotName)
                    self.RobotsNormalizedMap[NormalizedKey] = CanonicalRobotName

                    for VersionRecord in VersionsList:
                        SourceCode : str                = str(VersionRecord.get("source") or "RHB").upper()
                        Key        : str                = f"{NormalizedKey}::{SourceCode}"
                        self.RobotsSourceKeyedData[Key] = VersionRecord

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = "Failed to Load Traveller Robots Dataset")

    def EnsureSpeciesLoaded(self) -> None:
        if self.SpeciesDetailData:
            return

        SpeciesFilePath: PathLibrary.Path = self.DataDirectoryPath / "species.json"
        if not SpeciesFilePath.exists():
            return

        try:
            with open(SpeciesFilePath, mode = "r", encoding = "utf-8") as SpeciesFile:
                SpeciesJSON    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(SpeciesFile)
                RawSpeciesList : Typing.List[Typing.Dict[str, Typing.Any]] = SpeciesJSON.get("species", [])

                for SpeciesEntry in RawSpeciesList:
                    SpeciesName: Typing.Optional[str] = SpeciesEntry.get("name")
                    if SpeciesName:
                        CleanName: str = SpeciesName.strip()
                        self.SpeciesVersionsData.setdefault(CleanName, []).append(SpeciesEntry)

                for CanonicalSpeciesName, VersionsList in self.SpeciesVersionsData.items():
                    self.SortVersions(VersionsList)
                    self.SpeciesDetailData[CanonicalSpeciesName] = VersionsList[0]

                    NormalizedKey: str                       = self.NormalizeLookupKey(CanonicalSpeciesName)
                    self.SpeciesNormalizedMap[NormalizedKey] = CanonicalSpeciesName

                    for VersionRecord in VersionsList:
                        SourceCode : str                 = str(VersionRecord.get("source") or "CRB").upper()
                        Key        : str                 = f"{NormalizedKey}::{SourceCode}"
                        self.SpeciesSourceKeyedData[Key] = VersionRecord

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = "Failed to Load Traveller Species Dataset")

    def EnsureRulesLoaded(self) -> None:
        if self.RulesDetailData:
            return

        RulesFilePath: PathLibrary.Path = self.DataDirectoryPath / "rules.json"
        if not RulesFilePath.exists():
            return

        try:
            with open(RulesFilePath, mode = "r", encoding = "utf-8") as RulesFile:
                RulesJSON    : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(RulesFile)
                RawRulesList : Typing.List[Typing.Dict[str, Typing.Any]] = RulesJSON.get("rule", [])

                for RuleEntry in RawRulesList:
                    RuleName: Typing.Optional[str] = RuleEntry.get("name")
                    if RuleName:
                        CleanName: str = RuleName.strip()
                        self.RulesVersionsData.setdefault(CleanName, []).append(RuleEntry)

                for CanonicalRuleName, VersionsList in self.RulesVersionsData.items():
                    self.SortVersions(VersionsList)
                    self.RulesDetailData[CanonicalRuleName] = VersionsList[0]

                    NormalizedKey : str                    = self.NormalizeLookupKey(CanonicalRuleName)
                    self.RulesNormalizedMap[NormalizedKey] = CanonicalRuleName
                    NewestSource  : str                    = str(VersionsList[0].get("source") or "CRB")

                    for VersionIndex, VersionRecord in enumerate(VersionsList):
                        if VersionIndex > 0:
                            VersionRecord["isReprinted"] = True
                            VersionRecord.setdefault("reprintedInSource", NewestSource)

                        else:
                            VersionRecord["isReprinted"] = bool(VersionRecord.get("isReprinted", False))

                        SourceCode : str               = str(VersionRecord.get("source") or "CRB").upper()
                        Key        : str               = f"{NormalizedKey}::{SourceCode}"
                        self.RulesSourceKeyedData[Key] = VersionRecord

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = "Failed to Load Traveller Rules Dataset")

    @staticmethod
    def NormalizeLookupKey(RawText: str) -> str:
        ReplacedText: str = RegularExpressions.sub(r"\s*&\s*", "and", str(RawText or ""))
        return RegularExpressions.sub(r"[^a-zA-Z0-9]", "", ReplacedText).lower()

    def ResolveCanonicalName(
        self,
        CleanQuery: str,
        DetailDict: Typing.Dict[str, Typing.Any],
        NormalizedMap: Typing.Dict[str, str],
    ) -> Typing.Optional[str]:
        StrippedQuery: str = str(CleanQuery or "").strip()
        if not StrippedQuery:
            return None

        if StrippedQuery in DetailDict:
            return StrippedQuery

        NormalizedQuery: str = self.NormalizeLookupKey(StrippedQuery)
        if NormalizedQuery in NormalizedMap:
            return NormalizedMap[NormalizedQuery]

        StrippedCandidates : list[str] = []
        PrefixCandidates   : list[str] = []
        for CandidateKey in DetailDict.keys():
            WithoutParens: str = RegularExpressions.sub(r"\s*\([^)]*\)\s*$", "", CandidateKey).strip()
            if self.NormalizeLookupKey(WithoutParens) == NormalizedQuery:
                StrippedCandidates.append(CandidateKey)
                continue

            CandidateNormalized: str = self.NormalizeLookupKey(CandidateKey)
            if len(NormalizedQuery) >= 4 and CandidateNormalized.startswith(NormalizedQuery):
                PrefixCandidates.append(CandidateKey)

        if StrippedCandidates:
            StrippedCandidates.sort(key = len)
            return StrippedCandidates[0]

        if PrefixCandidates:
            PrefixCandidates.sort(key = len)
            return PrefixCandidates[0]

        return None

    def ResolveNormalizedRecord(
        self,
        CleanQuery: str,
        Source: Typing.Optional[str],
        DetailDict: Typing.Dict[str, Typing.Any],
        NormalizedMap: Typing.Dict[str, str],
        SourceKeyedDict: Typing.Optional[Typing.Dict[str, Typing.Any]] = None,
    ) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        CanonicalName: Typing.Optional[str] = self.ResolveCanonicalName(CleanQuery, DetailDict, NormalizedMap)
        if not CanonicalName:
            return None

        if Source and SourceKeyedDict is not None:
            NormalizedKey : str = self.NormalizeLookupKey(CanonicalName)
            Key           : str = f"{NormalizedKey}::{Source.upper().strip()}"
            if Key in SourceKeyedDict:
                return SourceKeyedDict[Key]

        return DetailDict.get(CanonicalName)

    def FindItemName(self, ItemNameQuery: str) -> Typing.Optional[str]:
        self.EnsureItemsLoaded()
        return self.ResolveCanonicalName(ItemNameQuery, self.ItemsDetailData, self.ItemsNormalizedMap)

    def GetItemData(self, ItemName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureItemsLoaded()
        return self.ResolveNormalizedRecord(ItemName, Source, self.ItemsDetailData, self.ItemsNormalizedMap, self.ItemsSourceKeyedData)

    def GetWeaponData(self, WeaponName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        ItemRecord: Typing.Optional[Typing.Dict[str, Typing.Any]] = self.GetItemData(WeaponName, Source = Source)
        if ItemRecord and (ItemRecord.get("category") == "Weapon" or ItemRecord.get("damage")):
            return ItemRecord

        return None

    def GetArmorData(self, ArmorName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        ItemRecord: Typing.Optional[Typing.Dict[str, Typing.Any]] = self.GetItemData(ArmorName, Source = Source)
        if ItemRecord and (ItemRecord.get("category") == "Armor" or ItemRecord.get("armor")):
            return ItemRecord

        return None

    def GetCareerData(self, CareerName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureCareersLoaded()
        return self.ResolveNormalizedRecord(CareerName, Source, self.CareersDetailData, self.CareersNormalizedMap, self.CareersSourceKeyedData)

    def GetSkillData(self, SkillName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureSkillsLoaded()
        return self.ResolveNormalizedRecord(SkillName, Source, self.SkillsDetailData, self.SkillsNormalizedMap, self.SkillsSourceKeyedData)

    def GetStarshipData(self, ShipName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureStarshipsLoaded()
        return self.ResolveNormalizedRecord(ShipName, Source, self.StarshipsDetailData, self.StarshipsNormalizedMap, self.StarshipsSourceKeyedData)

    def GetVehicleData(self, VehicleName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureVehiclesLoaded()
        return self.ResolveNormalizedRecord(VehicleName, Source, self.VehiclesDetailData, self.VehiclesNormalizedMap, self.VehiclesSourceKeyedData)

    def GetRobotData(self, RobotName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureRobotsLoaded()
        return self.ResolveNormalizedRecord(RobotName, Source, self.RobotsDetailData, self.RobotsNormalizedMap, self.RobotsSourceKeyedData)

    def GetSpeciesData(self, SpeciesName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureSpeciesLoaded()
        return self.ResolveNormalizedRecord(SpeciesName, Source, self.SpeciesDetailData, self.SpeciesNormalizedMap, self.SpeciesSourceKeyedData)

    def GetRuleData(self, RuleName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureRulesLoaded()
        return self.ResolveNormalizedRecord(RuleName, Source, self.RulesDetailData, self.RulesNormalizedMap, self.RulesSourceKeyedData)

    def EnsureSimpleCollectionLoaded(
        self,
        FileName: str,
        RootKey: str,
        DetailDict: Typing.Dict[str, Typing.Dict[str, Typing.Any]],
        VersionsDict: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]],
        NormalizedMap: Typing.Dict[str, str],
        SourceKeyedDict: Typing.Dict[str, Typing.Dict[str, Typing.Any]],
    ) -> None:
        if DetailDict:
            return

        FilePath: PathLibrary.Path = self.DataDirectoryPath / FileName
        if not FilePath.exists():
            return

        try:
            with open(FilePath, mode = "r", encoding = "utf-8") as DataFile:
                ParsedJSON  : Typing.Dict[str, Typing.Any]              = JavaScriptObjectNotation.load(DataFile)
                RecordsList : Typing.List[Typing.Dict[str, Typing.Any]] = ParsedJSON.get(RootKey, [])
                for Record in RecordsList:
                    RecordName: Typing.Optional[str] = Record.get("name")
                    if RecordName and (not RecordName.startswith("_")):
                        CleanName: str = RecordName.strip()
                        VersionsDict.setdefault(CleanName, []).append(Record)

                for CanonicalName, VersionsList in VersionsDict.items():
                    self.SortVersions(VersionsList)
                    DetailDict[CanonicalName] = VersionsList[0]

                    NormalizedKey: str           = self.NormalizeLookupKey(CanonicalName)
                    NormalizedMap[NormalizedKey] = CanonicalName

                    for VersionRecord in VersionsList:
                        SourceCode                                        : str = str(VersionRecord.get("source") or "CRB").upper().strip()
                        SourceKeyedDict[f"{NormalizedKey}::{SourceCode}"]       = VersionRecord

        except Exception:
            Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Failed to Parse {FileName} for Traveller 2E")

    def LookupSimpleCollection(
        self,
        QueryName: str,
        Source: Typing.Optional[str],
        DetailDict: Typing.Dict[str, Typing.Dict[str, Typing.Any]],
        NormalizedMap: Typing.Dict[str, str],
        SourceKeyedDict: Typing.Dict[str, Typing.Dict[str, Typing.Any]],
    ) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        return self.ResolveNormalizedRecord(QueryName, Source, DetailDict, NormalizedMap, SourceKeyedDict)

    def EnsurePsionicsLoaded(self) -> None:
        self.EnsureSimpleCollectionLoaded("psionics.json", "psionic", self.PsionicsDetailData, self.PsionicsVersionsData, self.PsionicsNormalizedMap, self.PsionicsSourceKeyedData)

    def EnsureBestiaryLoaded(self) -> None:
        self.EnsureSimpleCollectionLoaded("bestiary.json", "creature", self.BestiaryDetailData, self.BestiaryVersionsData, self.BestiaryNormalizedMap, self.BestiarySourceKeyedData)

    def EnsureTablesLoaded(self) -> None:
        self.EnsureSimpleCollectionLoaded("tables.json", "table", self.TablesDetailData, self.TablesVersionsData, self.TablesNormalizedMap, self.TablesSourceKeyedData)

    def EnsureWorldsLoaded(self) -> None:
        self.EnsureSimpleCollectionLoaded("worlds.json", "world", self.WorldsDetailData, self.WorldsVersionsData, self.WorldsNormalizedMap, self.WorldsSourceKeyedData)

    def GetPsionicData(self, PowerName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsurePsionicsLoaded()
        return self.LookupSimpleCollection(PowerName, Source, self.PsionicsDetailData, self.PsionicsNormalizedMap, self.PsionicsSourceKeyedData)

    def GetCreatureData(self, CreatureName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureBestiaryLoaded()
        return self.LookupSimpleCollection(CreatureName, Source, self.BestiaryDetailData, self.BestiaryNormalizedMap, self.BestiarySourceKeyedData)

    def GetTableData(self, TableName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureTablesLoaded()
        return self.LookupSimpleCollection(TableName, Source, self.TablesDetailData, self.TablesNormalizedMap, self.TablesSourceKeyedData)

    def GetWorldData(self, WorldEntryName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureWorldsLoaded()
        return self.LookupSimpleCollection(WorldEntryName, Source, self.WorldsDetailData, self.WorldsNormalizedMap, self.WorldsSourceKeyedData)

    def GetSpacecraftData(self, ShipName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        return self.GetStarshipData(ShipName, Source = Source)

    def GetCategoryDataset(self, Category: str) -> Typing.List[Typing.Dict[str, Typing.Any]]:
        CleanCat: str = Category.strip().lower()
        DatasetMap: Typing.Dict[str, Typing.Tuple[Typing.Callable[[], None], Typing.Dict[str, Typing.Dict[str, Typing.Any]]]] = {
            "gear"      : (self.EnsureItemsLoaded,     self.ItemsDetailData),
            "items"     : (self.EnsureItemsLoaded,     self.ItemsDetailData),
            "careers"   : (self.EnsureCareersLoaded,   self.CareersDetailData),
            "skills"    : (self.EnsureSkillsLoaded,    self.SkillsDetailData),
            "spacecraft": (self.EnsureStarshipsLoaded, self.StarshipsDetailData),
            "starships" : (self.EnsureStarshipsLoaded, self.StarshipsDetailData),
            "ships"     : (self.EnsureStarshipsLoaded, self.StarshipsDetailData),
            "vehicles"  : (self.EnsureVehiclesLoaded,  self.VehiclesDetailData),
            "robots"    : (self.EnsureRobotsLoaded,    self.RobotsDetailData),
            "species"   : (self.EnsureSpeciesLoaded,   self.SpeciesDetailData),
            "rules"     : (self.EnsureRulesLoaded,     self.RulesDetailData),
            "psionics"  : (self.EnsurePsionicsLoaded,  self.PsionicsDetailData),
            "bestiary"  : (self.EnsureBestiaryLoaded,  self.BestiaryDetailData),
            "tables"    : (self.EnsureTablesLoaded,    self.TablesDetailData),
            "worlds"    : (self.EnsureWorldsLoaded,    self.WorldsDetailData),
        }
        if CleanCat in ("books", "book"):
            return list(self.BooksList)

        if CleanCat in ("gear", "items"):
            self.EnsureItemsLoaded()
            AllItemVersions: Typing.List[Typing.Dict[str, Typing.Any]] = [
                VersionRecord
                for VersionsList in self.ItemsVersionsData.values()
                for VersionRecord in VersionsList
            ]
            return sorted(AllItemVersions, key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))

        if CleanCat == "rules":
            self.EnsureRulesLoaded()
            AllRuleVersions: Typing.List[Typing.Dict[str, Typing.Any]] = [
                VersionRecord
                for VersionsList in self.RulesVersionsData.values()
                for VersionRecord in VersionsList
            ]
            return sorted(AllRuleVersions, key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
        Entry = DatasetMap.get(CleanCat)
        if not Entry:
            return []
        LoaderFn, DetailMap = Entry
        LoaderFn()
        return sorted(DetailMap.values(), key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))

    def ResolveExactName(
        self,
        CleanQuery: str,
        DetailDict: Typing.Dict[str, Typing.Any],
        NormalizedMap: Typing.Dict[str, str],
    ) -> Typing.Optional[str]:
        StrippedQuery: str = str(CleanQuery or "").strip()
        if not StrippedQuery:
            return None

        if StrippedQuery in DetailDict:
            return StrippedQuery

        NormalizedQuery: str = self.NormalizeLookupKey(StrippedQuery)
        if NormalizedQuery in NormalizedMap:
            return NormalizedMap[NormalizedQuery]

        StrippedCandidates: Typing.List[str] = []
        for CandidateKey in DetailDict.keys():
            WithoutParens: str = RegularExpressions.sub(r"\s*\([^)]*\)\s*$", "", CandidateKey).strip()
            if self.NormalizeLookupKey(WithoutParens) == NormalizedQuery:
                StrippedCandidates.append(CandidateKey)

        if StrippedCandidates:
            StrippedCandidates.sort(key = lambda Name: (len(Name), Name.lower()))
            return StrippedCandidates[0]

        return None

    def ResolveCanonicalCategory(self, Category: str) -> Typing.Optional[str]:
        CleanCat: str = str(Category or "").strip().lower()
        Aliases : Typing.Dict[str, str] = {
            "item"      : "Items",
            "items"     : "Items",
            "gear"      : "Items",
            "weapon"    : "Items",
            "weapons"   : "Items",
            "armor"     : "Items",
            "equipment" : "Items",
            "career"    : "Careers",
            "careers"   : "Careers",
            "job"       : "Careers",
            "jobs"      : "Careers",
            "skill"     : "Skills",
            "skills"    : "Skills",
            "starship"  : "Spacecraft",
            "starships" : "Spacecraft",
            "ship"      : "Spacecraft",
            "ships"     : "Spacecraft",
            "spacecraft": "Spacecraft",
            "vehicle"   : "Vehicles",
            "vehicles"  : "Vehicles",
            "robot"     : "Robots",
            "robots"    : "Robots",
            "drone"     : "Robots",
            "drones"    : "Robots",
            "species"   : "Species",
            "alien"     : "Species",
            "aliens"    : "Species",
            "race"      : "Species",
            "races"     : "Species",
            "psionic"   : "Psionics",
            "psionics"  : "Psionics",
            "psi"       : "Psionics",
            "power"     : "Psionics",
            "powers"    : "Psionics",
            "bestiary"  : "Bestiary",
            "creature"  : "Bestiary",
            "creatures" : "Bestiary",
            "animal"    : "Bestiary",
            "animals"   : "Bestiary",
            "table"     : "Tables",
            "tables"    : "Tables",
            "world"     : "Worlds",
            "worlds"    : "Worlds",
            "uwp"       : "Worlds",
            "rule"      : "Rules",
            "rules"     : "Rules",
            "mechanic"  : "Rules",
            "mechanics" : "Rules"
        }
        return Aliases.get(CleanCat)

    def GetCategoryStores(self, CanonicalCategory: str) -> Typing.Optional[Typing.Tuple[Typing.Callable[[], None], Typing.Dict[str, Typing.Dict[str, Typing.Any]], Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]], Typing.Dict[str, str], Typing.Dict[str, Typing.Dict[str, Typing.Any]], str]]:
        StoresMap: Typing.Dict[str, Typing.Tuple[Typing.Callable[[], None], Typing.Dict[str, Typing.Dict[str, Typing.Any]], Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]], Typing.Dict[str, str], Typing.Dict[str, Typing.Dict[str, Typing.Any]], str]] = {
            "Items"     : (self.EnsureItemsLoaded,     self.ItemsDetailData,     self.ItemsVersionsData,     self.ItemsNormalizedMap,     self.ItemsSourceKeyedData,     "CRB"),
            "Careers"   : (self.EnsureCareersLoaded,   self.CareersDetailData,   self.CareersVersionsData,   self.CareersNormalizedMap,   self.CareersSourceKeyedData,   "CRB"),
            "Skills"    : (self.EnsureSkillsLoaded,    self.SkillsDetailData,    self.SkillsVersionsData,    self.SkillsNormalizedMap,    self.SkillsSourceKeyedData,    "CRB"),
            "Spacecraft": (self.EnsureStarshipsLoaded, self.StarshipsDetailData, self.StarshipsVersionsData, self.StarshipsNormalizedMap, self.StarshipsSourceKeyedData, "HG"),
            "Vehicles"  : (self.EnsureVehiclesLoaded,  self.VehiclesDetailData,  self.VehiclesVersionsData,  self.VehiclesNormalizedMap,  self.VehiclesSourceKeyedData,  "VHB"),
            "Robots"    : (self.EnsureRobotsLoaded,    self.RobotsDetailData,    self.RobotsVersionsData,    self.RobotsNormalizedMap,    self.RobotsSourceKeyedData,    "RHB"),
            "Species"   : (self.EnsureSpeciesLoaded,   self.SpeciesDetailData,   self.SpeciesVersionsData,   self.SpeciesNormalizedMap,   self.SpeciesSourceKeyedData,   "CRB"),
            "Psionics"  : (self.EnsurePsionicsLoaded,  self.PsionicsDetailData,  self.PsionicsVersionsData,  self.PsionicsNormalizedMap,  self.PsionicsSourceKeyedData,  "CRB"),
            "Bestiary"  : (self.EnsureBestiaryLoaded,  self.BestiaryDetailData,  self.BestiaryVersionsData,  self.BestiaryNormalizedMap,  self.BestiarySourceKeyedData,  "CRB"),
            "Tables"    : (self.EnsureTablesLoaded,    self.TablesDetailData,    self.TablesVersionsData,    self.TablesNormalizedMap,    self.TablesSourceKeyedData,    "CRB"),
            "Worlds"    : (self.EnsureWorldsLoaded,    self.WorldsDetailData,    self.WorldsVersionsData,    self.WorldsNormalizedMap,    self.WorldsSourceKeyedData,    "CRB"),
            "Rules"     : (self.EnsureRulesLoaded,     self.RulesDetailData,     self.RulesVersionsData,     self.RulesNormalizedMap,     self.RulesSourceKeyedData,     "CRB")
        }
        return StoresMap.get(CanonicalCategory)

    def GetExactEntityLookup(self, Category: str, EntityName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        CanonicalCategory: Typing.Optional[str] = self.ResolveCanonicalCategory(Category)
        if CanonicalCategory is None:
            return None

        Stores = self.GetCategoryStores(CanonicalCategory)
        if Stores is None:
            return None

        LoaderFn, DetailDict, VersionsDict, NormalizedMap, SourceKeyedDict, DefaultSource = Stores
        LoaderFn()

        CanonicalName: Typing.Optional[str] = self.ResolveExactName(EntityName, DetailDict, NormalizedMap)
        if CanonicalName is None:
            return None

        VersionsList: Typing.List[Typing.Dict[str, Typing.Any]] = VersionsDict.get(CanonicalName, [])
        if not VersionsList:
            return None

        PrimaryRecord : Typing.Dict[str, Typing.Any]                  = DetailDict.get(CanonicalName, VersionsList[0])
        PrimarySource : str                                           = str(PrimaryRecord.get("source") or DefaultSource).upper().strip()
        TargetRecord  : Typing.Optional[Typing.Dict[str, Typing.Any]] = PrimaryRecord

        CleanSource: str = str(Source or "").strip().upper()
        if CleanSource:
            NormalizedKey : str = self.NormalizeLookupKey(CanonicalName)
            SourceKey     : str = f"{NormalizedKey}::{CleanSource}"
            TargetRecord        = SourceKeyedDict.get(SourceKey)
            if TargetRecord is None:
                for VersionEntry in VersionsList:
                    if str(VersionEntry.get("source") or "").upper().strip() == CleanSource:
                        TargetRecord = VersionEntry
                        break

            if TargetRecord is None:
                return None

        ResultRecord             : Typing.Dict[str, Typing.Any] = CopyLibrary.copy(TargetRecord)
        ResultRecord["Category"]                                = CanonicalCategory
        ResultRecord["Versions"]                                = self.BuildVersionMetadataList(VersionsList, PrimarySource)
        return ResultRecord

    @staticmethod
    def ComputeSearchRank(CandidateName: str, QueryLower: str) -> Typing.Optional[int]:
        if not QueryLower:
            return 0

        LowerName: str = CandidateName.lower()
        if LowerName == QueryLower:
            return 0

        if LowerName.startswith(QueryLower):
            return 1

        if f" {QueryLower}" in LowerName:
            return 2

        if QueryLower in LowerName:
            return 3

        return None

    def SearchLookup(self, QueryText: str, CategoryFilter: Typing.Optional[str] = None, ResultLimit: int = 5) -> Typing.Dict[str, Typing.Any]:
        CleanQuery       : str                  = str(QueryText or "").strip().lower()
        CanonicalFilter  : Typing.Optional[str] = self.ResolveCanonicalCategory(CategoryFilter) if (CategoryFilter and CategoryFilter.strip()) else None
        if CategoryFilter and CategoryFilter.strip() and (CanonicalFilter is None):
            return {
                "Query"  : str(QueryText or "").strip(),
                "Results": {}
            }

        CategoryOrder: Typing.List[str] = [
            "Items",
            "Careers",
            "Skills",
            "Spacecraft",
            "Vehicles",
            "Robots",
            "Species",
            "Psionics",
            "Bestiary",
            "Tables",
            "Worlds",
            "Rules"
        ]
        ResultsMap: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {}

        for CanonicalCategory in CategoryOrder:
            if CanonicalFilter and (CanonicalCategory != CanonicalFilter):
                continue

            Stores = self.GetCategoryStores(CanonicalCategory)
            if Stores is None:
                continue

            LoaderFn, DetailDict, VersionsDict, NormalizedMap, SourceKeyedDict, DefaultSource = Stores
            LoaderFn()
            Candidates: Typing.List[Typing.Tuple[int, str, int, str, Typing.Dict[str, Typing.Any]]] = []

            for CanonicalName, PrimaryRecord in DetailDict.items():
                Rank: Typing.Optional[int] = self.ComputeSearchRank(CanonicalName, CleanQuery)
                if Rank is None:
                    continue

                PrimarySource: str = str(PrimaryRecord.get("source") or DefaultSource).upper().strip()
                Candidates.append((Rank, PrimarySource, len(CanonicalName), CanonicalName, PrimaryRecord))

            Candidates.sort(key = lambda Item: (
                Item[0],
                -int(self.GetSourcePublicationDate(Item[1]).replace("-", "")[:8] or "0"),
                Item[1],
                Item[2],
                Item[3].lower()
            ))

            CategoryEntries: Typing.List[Typing.Dict[str, Typing.Any]] = []
            for _, PrimarySource, _, CanonicalName, PrimaryRecord in Candidates[:ResultLimit]:
                VersionsList     : Typing.List[Typing.Dict[str, Typing.Any]] = VersionsDict.get(CanonicalName, [])
                AvailableSources : Typing.List[str]                          = [str(V.get("source") or DefaultSource).upper().strip() for V in VersionsList]
                CategoryEntries.append({
                    "Name"            : CanonicalName,
                    "Category"        : CanonicalCategory,
                    "Source"          : PrimarySource,
                    "Page"            : PrimaryRecord.get("page"),
                    "AvailableSources": AvailableSources
                })

            if CategoryEntries:
                ResultsMap[CanonicalCategory] = CategoryEntries

        return {
            "Query"  : str(QueryText or "").strip(),
            "Results": ResultsMap
        }

    def GetHoverPreview(self, Category: str, EntityName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        CleanCat: str = Category.strip().lower()
        LookupMap: Typing.Dict[str, Typing.Callable[[str, Typing.Optional[str]], Typing.Optional[Typing.Dict[str, Typing.Any]]]] = {
            "item"      : self.GetItemData,
            "items"     : self.GetItemData,
            "gear"      : self.GetItemData,
            "career"    : self.GetCareerData,
            "careers"   : self.GetCareerData,
            "skill"     : self.GetSkillData,
            "skills"    : self.GetSkillData,
            "starship"  : self.GetStarshipData,
            "starships" : self.GetStarshipData,
            "spacecraft": self.GetStarshipData,
            "vehicle"   : self.GetVehicleData,
            "vehicles"  : self.GetVehicleData,
            "robot"     : self.GetRobotData,
            "robots"    : self.GetRobotData,
            "species"   : self.GetSpeciesData,
            "rule"      : self.GetRuleData,
            "rules"     : self.GetRuleData,
            "psionic"   : self.GetPsionicData,
            "psionics"  : self.GetPsionicData,
            "creature"  : self.GetCreatureData,
            "animal"    : self.GetCreatureData,
            "bestiary"  : self.GetCreatureData,
            "table"     : self.GetTableData,
            "tables"    : self.GetTableData,
            "world"     : self.GetWorldData,
            "worlds"    : self.GetWorldData,
        }
        LookupFn = LookupMap.get(CleanCat)
        if not LookupFn:
            return None
        return LookupFn(EntityName, Source)

    def GetBooksList(self) -> Typing.List[Typing.Dict[str, Typing.Any]]:
        return self.BooksList

    def GetBookData(self, BookID: str) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        CleanID: str = BookID.lower().strip()
        if CleanID in self.BooksCache:
            return self.BooksCache[CleanID]

        BookFilePath: PathLibrary.Path = self.BooksDataDirectory / f"book-{CleanID}.json"
        if not BookFilePath.exists():
            return None

        try:
            with open(BookFilePath, mode = "r", encoding = "utf-8") as BookFile:
                BookContent: Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.load(BookFile)
                self.BooksCache[CleanID]                  = BookContent
                return BookContent

        except Exception as ParsingException:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = f"Failed to Load Traveller Book: {BookID}")
            return None

    def RankSearchRecord(self, Record: Typing.Dict[str, Typing.Any], QueryLower: str) -> Typing.Tuple[int, str, str]:
        NameText  : str                  = str(Record.get("name") or "")
        SourceKey : str                  = str(Record.get("source") or "").upper().strip()
        NameRank  : Typing.Optional[int] = self.ComputeSearchRank(NameText, QueryLower)
        if NameRank is not None:
            return (NameRank, NameText.lower(), SourceKey)

        return (4, NameText.lower(), SourceKey)

    def SearchCompendium(self, QueryText: str, CategoryFilter: Typing.Optional[str] = None, ResultLimit: int = 10) -> Typing.Dict[str, Typing.Any]:
        CleanQuery  : str                  = QueryText.strip().lower()
        CleanFilter : Typing.Optional[str] = CategoryFilter.strip().lower() if CategoryFilter else None

        ResultsMap: Typing.Dict[str, Typing.List[Typing.Dict[str, Typing.Any]]] = {
            "Items"     : [],
            "Careers"   : [],
            "Skills"    : [],
            "Spacecraft": [],
            "Starships" : [],
            "Vehicles"  : [],
            "Robots"    : [],
            "Species"   : [],
            "Psionics"  : [],
            "Bestiary"  : [],
            "Tables"    : [],
            "Worlds"    : [],
            "Rules"     : [],
            "Books"     : []
        }

        if (not CleanFilter) or (CleanFilter in ("items", "item", "gear", "weapons", "armor", "equipment")):
            self.EnsureItemsLoaded()
            MatchedItems: Typing.List[Typing.Dict[str, Typing.Any]] = [
                ItemRecord for ItemName, ItemRecord in self.ItemsDetailData.items()
                if (CleanQuery in ItemName.lower()) or (CleanQuery in str(ItemRecord.get("category", "")).lower())
            ]
            MatchedItems.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Items"] = MatchedItems[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("careers", "career", "jobs")):
            self.EnsureCareersLoaded()
            MatchedCareers: Typing.List[Typing.Dict[str, Typing.Any]] = [
                CareerRecord for CareerName, CareerRecord in self.CareersDetailData.items()
                if CleanQuery in CareerName.lower()
            ]
            MatchedCareers.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Careers"] = MatchedCareers[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("skills", "skill")):
            self.EnsureSkillsLoaded()
            MatchedSkills: Typing.List[Typing.Dict[str, Typing.Any]] = [
                SkillRecord for SkillName, SkillRecord in self.SkillsDetailData.items()
                if (CleanQuery in SkillName.lower()) or any(CleanQuery in str(Specialty).lower() for Specialty in SkillRecord.get("specialties", []))
            ]
            MatchedSkills.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Skills"] = MatchedSkills[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("starships", "ships", "starship", "spacecraft")):
            self.EnsureStarshipsLoaded()
            MatchedShips: Typing.List[Typing.Dict[str, Typing.Any]] = [
                ShipRecord for ShipName, ShipRecord in self.StarshipsDetailData.items()
                if CleanQuery in ShipName.lower()
            ]
            MatchedShips.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Starships"]  = MatchedShips[:ResultLimit]
            ResultsMap["Spacecraft"] = MatchedShips[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("vehicles", "vehicle", "ground", "airraft")):
            self.EnsureVehiclesLoaded()
            MatchedVehicles: Typing.List[Typing.Dict[str, Typing.Any]] = [
                VehicleRecord for VehicleName, VehicleRecord in self.VehiclesDetailData.items()
                if CleanQuery in VehicleName.lower()
            ]
            MatchedVehicles.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Vehicles"] = MatchedVehicles[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("robots", "robot", "drones")):
            self.EnsureRobotsLoaded()
            MatchedRobots: Typing.List[Typing.Dict[str, Typing.Any]] = [
                RobotRecord for RobotName, RobotRecord in self.RobotsDetailData.items()
                if CleanQuery in RobotName.lower()
            ]
            MatchedRobots.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Robots"] = MatchedRobots[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("species", "alien", "aliens", "races")):
            self.EnsureSpeciesLoaded()
            MatchedSpecies: Typing.List[Typing.Dict[str, Typing.Any]] = [
                SpeciesRecord for SpeciesName, SpeciesRecord in self.SpeciesDetailData.items()
                if (CleanQuery in SpeciesName.lower()) or (CleanQuery in str(SpeciesRecord.get("homeworld", "")).lower()) or (CleanQuery in str(SpeciesRecord.get("source", "")).lower())
            ]
            MatchedSpecies.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Species"] = MatchedSpecies[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("rules", "rule", "mechanics")):
            self.EnsureRulesLoaded()
            MatchedRules: Typing.List[Typing.Dict[str, Typing.Any]] = [
                RuleRecord for RuleName, RuleRecord in self.RulesDetailData.items()
                if (CleanQuery in RuleName.lower()) or (CleanQuery in str(RuleRecord.get("category", "")).lower())
            ]
            MatchedRules.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Rules"] = MatchedRules[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("psionics", "psionic", "psi", "powers")):
            self.EnsurePsionicsLoaded()
            MatchedPsionics: Typing.List[Typing.Dict[str, Typing.Any]] = [
                Record for Name, Record in self.PsionicsDetailData.items()
                if (CleanQuery in Name.lower()) or (CleanQuery in str(Record.get("talent", "")).lower())
            ]
            MatchedPsionics.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Psionics"] = MatchedPsionics[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("bestiary", "animals", "creatures", "creature", "animal")):
            self.EnsureBestiaryLoaded()
            MatchedBestiary: Typing.List[Typing.Dict[str, Typing.Any]] = [
                Record for Name, Record in self.BestiaryDetailData.items()
                if CleanQuery in Name.lower()
            ]
            MatchedBestiary.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Bestiary"] = MatchedBestiary[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("tables", "table")):
            self.EnsureTablesLoaded()
            MatchedTables: Typing.List[Typing.Dict[str, Typing.Any]] = [
                Record for Name, Record in self.TablesDetailData.items()
                if (CleanQuery in Name.lower()) or (CleanQuery in str(Record.get("category", "")).lower())
            ]
            MatchedTables.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Tables"] = MatchedTables[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("worlds", "world", "uwp")):
            self.EnsureWorldsLoaded()
            MatchedWorlds: Typing.List[Typing.Dict[str, Typing.Any]] = [
                Record for Name, Record in self.WorldsDetailData.items()
                if (CleanQuery in Name.lower()) or (CleanQuery in str(Record.get("category", "")).lower())
            ]
            MatchedWorlds.sort(key = lambda R: self.RankSearchRecord(R, CleanQuery))
            ResultsMap["Worlds"] = MatchedWorlds[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("books", "book")):
            MatchedBooks: Typing.List[Typing.Dict[str, Typing.Any]] = [
                BookMeta for BookMeta in self.BooksList
                if (CleanQuery in str(BookMeta.get("name", "")).lower()) or (CleanQuery in str(BookMeta.get("id", "")).lower())
            ]
            MatchedBooks.sort(key = lambda B: self.RankSearchRecord(B, CleanQuery))
            ResultsMap["Books"] = MatchedBooks[:ResultLimit]

        return ResultsMap

    def ExtractEntryText(self, RawValue: Typing.Any) -> str:
        Parts: Typing.List[str] = []
        if isinstance(RawValue, str):
            Parts.append(RawValue)

        elif isinstance(RawValue, (int, float)):
            Parts.append(str(RawValue))

        elif isinstance(RawValue, list):
            for Item in RawValue:
                Extracted: str = self.ExtractEntryText(Item)
                if Extracted:
                    Parts.append(Extracted)

        elif isinstance(RawValue, dict):
            for Key in ("name", "title", "description", "caption", "category", "talent", "chassis", "homeworld", "qualification", "entries", "items", "rows", "colLabels", "traits", "specialties", "assignments"):
                if Key in RawValue:
                    ExtractedVal: str = self.ExtractEntryText(RawValue.get(Key))
                    if ExtractedVal:
                        Parts.append(ExtractedVal)

        return " ".join(Parts)

    def BuildMatchSnippet(self, TextValue: str, QueryLower: str, MaxLength: int = 160) -> str:
        CleanText: str = " ".join(str(TextValue or "").split())
        if not CleanText:
            return ""

        LowerText  : str = CleanText.lower()
        MatchIndex : int = LowerText.find(QueryLower) if QueryLower else 0
        if MatchIndex < 0:
            return (CleanText[:MaxLength] + "…") if (len(CleanText) > MaxLength) else CleanText

        StartIndex : int = max(0, MatchIndex - 48)
        EndIndex   : int = min(len(CleanText), MatchIndex + len(QueryLower) + 96)
        Snippet    : str = CleanText[StartIndex:EndIndex]
        if StartIndex > 0:
            Snippet = "…" + Snippet

        if EndIndex < len(CleanText):
            Snippet = Snippet + "…"

        return Snippet

    def SearchCompendiumFull(self, QueryText: str, Categories: Typing.Optional[Typing.List[str]] = None, Sources: Typing.Optional[Typing.List[str]] = None, IncludeBody: bool = False, Offset: int = 0, Limit: int = 100) -> Typing.Dict[str, Typing.Any]:
        CleanQuery       : str              = QueryText.strip().lower()
        AllowedCats      : Typing.Set[str]  = {C.strip().lower() for C in (Categories or []) if C.strip()}
        AllowedSources   : Typing.Set[str]  = {S.strip().upper() for S in (Sources or []) if S.strip()}
        CategoryDatasets : Typing.List[Typing.Tuple[str, str]] = [
            ("Gear",       "gear"),
            ("Careers",    "careers"),
            ("Skills",     "skills"),
            ("Spacecraft", "spacecraft"),
            ("Vehicles",   "vehicles"),
            ("Robots",     "robots"),
            ("Species",    "species"),
            ("Psionics",   "psionics"),
            ("Bestiary",   "bestiary"),
            ("Tables",     "tables"),
            ("Worlds",     "worlds"),
            ("Rules",      "rules")
        ]

        AllMatches     : Typing.List[Typing.Dict[str, Typing.Any]] = []
        CategoryCounts : Typing.Dict[str, int]                     = {}

        for DisplayCat, DatasetKey in CategoryDatasets:
            if AllowedCats and (DisplayCat.lower() not in AllowedCats) and (DatasetKey not in AllowedCats):
                continue

            Records  : Typing.List[Typing.Dict[str, Typing.Any]] = self.GetCategoryDataset(DatasetKey)
            CatCount : int                                       = 0
            for Record in Records:
                SourceCode: str = str(Record.get("source") or "CRB").upper()
                if AllowedSources and (SourceCode not in AllowedSources):
                    continue

                RecordName : str = str(Record.get("name") or "")
                SubLabel   : str = str(Record.get("category") or Record.get("talent") or Record.get("chassis") or Record.get("homeworld") or "")
                MatchField : str = ""
                Snippet    : str = ""

                if (not CleanQuery) or (CleanQuery in RecordName.lower()):
                    MatchField = "Name"
                    Snippet    = SubLabel or self.BuildMatchSnippet(self.ExtractEntryText(Record.get("description") or Record.get("entries") or ""), CleanQuery, 120)

                elif CleanQuery in SubLabel.lower():
                    MatchField = "Category"
                    Snippet    = SubLabel

                elif IncludeBody:
                    BodyText: str = self.ExtractEntryText(Record)
                    if CleanQuery in BodyText.lower():
                        MatchField = "Body"
                        Snippet    = self.BuildMatchSnippet(BodyText, CleanQuery)

                if MatchField:
                    CatCount += 1
                    AllMatches.append({
                        "Category"  : DisplayCat,
                        "Name"      : RecordName,
                        "Source"    : SourceCode,
                        "Page"      : Record.get("page"),
                        "MatchField": MatchField,
                        "Snippet"   : Snippet
                    })

            if CatCount > 0:
                CategoryCounts[DisplayCat] = CatCount

        if (not AllowedCats) or ("books" in AllowedCats) or ("book" in AllowedCats):
            BookCount: int = 0
            for BookMeta in self.BooksList:
                BookID     : str = str(BookMeta.get("id") or "").upper()
                BookName   : str = str(BookMeta.get("name") or BookID)
                if AllowedSources and (BookID not in AllowedSources):
                    continue

                if (not CleanQuery) or (CleanQuery in BookName.lower()) or (CleanQuery in BookID.lower()):
                    BookCount += 1
                    AllMatches.append({
                        "Category"    : "Books",
                        "Name"        : BookName,
                        "Source"      : BookID,
                        "BookID"      : BookID,
                        "ChapterIndex": 0,
                        "Page"        : 1,
                        "MatchField"  : "Title",
                        "Snippet"     : str(BookMeta.get("group") or "Sourcebook")
                    })

                elif IncludeBody:
                    BookPayload: Typing.Optional[Typing.Dict[str, Typing.Any]] = self.GetBookData(BookID)
                    Sections   : Typing.List[Typing.Dict[str, Typing.Any]]     = (BookPayload.get("data") or []) if isinstance(BookPayload, dict) else []
                    for ChapIdx, Section in enumerate(Sections):
                        ChapName : str = str(Section.get("name") or "Chapter")
                        ChapBody : str = self.ExtractEntryText(Section.get("entries") or [])
                        if (CleanQuery in ChapName.lower()) or (CleanQuery in ChapBody.lower()):
                            BookCount += 1
                            AllMatches.append({
                                "Category"    : "Books",
                                "Name"        : f"{BookName} — {ChapName}",
                                "Source"      : BookID,
                                "BookID"      : BookID,
                                "ChapterIndex": ChapIdx,
                                "Page"        : Section.get("page"),
                                "MatchField"  : "Chapter" if (CleanQuery in ChapName.lower()) else "Body",
                                "Snippet"     : self.BuildMatchSnippet(ChapBody or ChapName, CleanQuery)
                            })

            if BookCount > 0:
                CategoryCounts["Books"] = BookCount

        AllMatches.sort(key = lambda Item: (0 if Item["MatchField"] == "Name" else 1, str(Item["Name"]).lower(), str(Item["Source"]).lower()))
        TotalCount : int                                       = len(AllMatches)
        PagedItems : Typing.List[Typing.Dict[str, Typing.Any]] = AllMatches[Offset:(Offset + Limit)]
        return {
            "Query"         : QueryText.strip(),
            "TotalCount"    : TotalCount,
            "CategoryCounts": CategoryCounts,
            "Items"         : PagedItems
        }

    def GetRulesDataStore(self) -> Typing.Dict[str, Typing.Any]:
        CurrentTime: float = TimeLibrary.time()
        if (self.RulesDataStoreCache is not None) and ((CurrentTime - self.RulesDataStoreTimestamp) < CACHE_EXPIRATION_SECONDS):
            return self.RulesDataStoreCache

        self.EnsureItemsLoaded()
        self.EnsureCareersLoaded()
        self.EnsureSkillsLoaded()
        self.EnsureStarshipsLoaded()
        self.EnsureVehiclesLoaded()
        self.EnsureRobotsLoaded()
        self.EnsureSpeciesLoaded()
        self.EnsureRulesLoaded()
        self.EnsurePsionicsLoaded()
        self.EnsureBestiaryLoaded()
        self.EnsureTablesLoaded()
        self.EnsureWorldsLoaded()

        CompiledStore: Typing.Dict[str, Typing.Any] = {
            "GameSystem": "MGT2E",
            "Items"     : [
                {"Name": Name, "Source": Data.get("source"), "Category": Data.get("category"), "CostCredits": Data.get("costCredits"), "Damage": Data.get("damage"), "Armor": Data.get("armor"), "Quickdraw": Data.get("quickdraw"), "Spaces": Data.get("spaces")}
                for Name, Data in self.ItemsDetailData.items()
            ],
            "Careers"   : [
                {"Name": Name, "Source": Data.get("source"), "Qualification": Data.get("qualification")}
                for Name, Data in self.CareersDetailData.items()
            ],
            "Skills"    : [
                {"Name": Name, "Source": Data.get("source"), "Specialties": Data.get("specialties", [])}
                for Name, Data in self.SkillsDetailData.items()
            ],
            "Spacecraft": [
                {"Name": Name, "Source": Data.get("source"), "ShipClass": Data.get("shipClass", "Starship"), "HullTonnage": Data.get("hullTonnage"), "CostMegaCredits": Data.get("costMegaCredits")}
                for Name, Data in self.StarshipsDetailData.items()
            ],
            "Starships" : [
                {"Name": Name, "Source": Data.get("source"), "HullTonnage": Data.get("hullTonnage"), "CostMegaCredits": Data.get("costMegaCredits")}
                for Name, Data in self.StarshipsDetailData.items()
            ],
            "Vehicles"  : [
                {"Name": Name, "Source": Data.get("source"), "Skill": Data.get("skill"), "CostCredits": Data.get("costCredits")}
                for Name, Data in self.VehiclesDetailData.items()
            ],
            "Robots"    : [
                {"Name": Name, "Source": Data.get("source"), "TechLevel": Data.get("techLevel"), "CostCredits": Data.get("costCredits")}
                for Name, Data in self.RobotsDetailData.items()
            ],
            "Species"   : [
                {"Name": Name, "Source": Data.get("source"), "Homeworld": Data.get("homeworld")}
                for Name, Data in self.SpeciesDetailData.items()
            ],
            "Psionics"  : [
                {"Name": Name, "Source": Data.get("source"), "Talent": Data.get("talent"), "PsiCost": Data.get("psiCost")}
                for Name, Data in self.PsionicsDetailData.items()
            ],
            "Bestiary"  : [
                {"Name": Name, "Source": Data.get("source"), "Size": Data.get("size"), "Hits": Data.get("hits")}
                for Name, Data in self.BestiaryDetailData.items()
            ],
            "Tables"    : [
                {"Name": Name, "Source": Data.get("source"), "Category": Data.get("category"), "RollExpression": Data.get("rollExpression")}
                for Name, Data in self.TablesDetailData.items()
            ],
            "Worlds"    : [
                {"Name": Name, "Source": Data.get("source"), "Category": Data.get("category"), "Code": Data.get("code")}
                for Name, Data in self.WorldsDetailData.items()
            ],
            "Rules"     : [
                {"Name": Name, "Source": Data.get("source"), "Category": Data.get("category")}
                for Name, Data in self.RulesDetailData.items()
            ],
            "Books"     : self.BooksList
        }

        self.RulesDataStoreCache     = CompiledStore
        self.RulesDataStoreTimestamp = CurrentTime
        return CompiledStore

GLOBAL_EXTERNAL_MGT2E_TOOLS: ExternalMGT2ETools = ExternalMGT2ETools()
