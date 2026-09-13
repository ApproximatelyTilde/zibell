import copy                         as CopyLibrary
import json                         as JavaScriptObjectNotation
import pathlib                      as PathLibrary
import re                           as RegularExpressions
import time                         as TimeLibrary
import typing                       as Typing
import Server.Services.DebugService as Debug

CACHE_EXPIRATION_SECONDS: int = 1209600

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
        self.PsionicsNormalizedMap: Typing.Dict[str, str] = {
        }
        self.PsionicsSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }

        self.BestiaryDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.BestiaryNormalizedMap: Typing.Dict[str, str] = {
        }
        self.BestiarySourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }

        self.TablesDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }
        self.TablesNormalizedMap: Typing.Dict[str, str] = {
        }
        self.TablesSourceKeyedData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
        }

        self.WorldsDetailData: Typing.Dict[str, Typing.Dict[str, Typing.Any]] = {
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
            "PsionicsDetailData", "PsionicsNormalizedMap", "PsionicsSourceKeyedData",
            "BestiaryDetailData", "BestiaryNormalizedMap", "BestiarySourceKeyedData",
            "TablesDetailData", "TablesNormalizedMap", "TablesSourceKeyedData",
            "WorldsDetailData", "WorldsNormalizedMap", "WorldsSourceKeyedData",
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
                    VersionsList.sort(key = lambda Item: self.GetSourcePublicationDate(str(Item.get("source") or "")), reverse = True)
                    self.ItemsDetailData[CanonicalItemName] = VersionsList[0]

                    NormalizedKey : str                    = self._NormalizeLookupKey(CanonicalItemName)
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
                    VersionsList.sort(key = lambda C: self.GetSourcePublicationDate(str(C.get("source") or "")), reverse = True)
                    self.CareersDetailData[CanonicalCareerName] = VersionsList[0]

                    NormalizedKey: str                       = self._NormalizeLookupKey(CanonicalCareerName)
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
                    VersionsList.sort(key = lambda S: self.GetSourcePublicationDate(str(S.get("source") or "")), reverse = True)
                    self.SkillsDetailData[CanonicalSkillName] = VersionsList[0]

                    NormalizedKey: str                      = self._NormalizeLookupKey(CanonicalSkillName)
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
                    VersionsList.sort(key = lambda S: self.GetSourcePublicationDate(str(S.get("source") or "")), reverse = True)
                    self.StarshipsDetailData[CanonicalShipName] = VersionsList[0]

                    NormalizedKey: str                         = self._NormalizeLookupKey(CanonicalShipName)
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
                    VersionsList.sort(key = lambda V: self.GetSourcePublicationDate(str(V.get("source") or "")), reverse = True)
                    self.VehiclesDetailData[CanonicalVehicleName] = VersionsList[0]
                    NormalizedKey: str                            = self._NormalizeLookupKey(CanonicalVehicleName)
                    self.VehiclesNormalizedMap[NormalizedKey]     = CanonicalVehicleName

                    for VersionRecord in VersionsList:
                        SourceCode : str                  = str(VersionRecord.get("source") or "VH").upper()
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
                    VersionsList.sort(key = lambda R: self.GetSourcePublicationDate(str(R.get("source") or "")), reverse = True)
                    self.RobotsDetailData[CanonicalRobotName] = VersionsList[0]

                    NormalizedKey: str                      = self._NormalizeLookupKey(CanonicalRobotName)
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
                    VersionsList.sort(key = lambda S: (100 if str(S.get("source") or "").upper().startswith("AOCS") else 10, self.GetSourcePublicationDate(str(S.get("source") or ""))), reverse = True)
                    self.SpeciesDetailData[CanonicalSpeciesName] = VersionsList[0]

                    NormalizedKey: str                       = self._NormalizeLookupKey(CanonicalSpeciesName)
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
                    VersionsList.sort(key = lambda Rule: self.GetSourcePublicationDate(str(Rule.get("source") or "")), reverse = True)
                    self.RulesDetailData[CanonicalRuleName] = VersionsList[0]

                    NormalizedKey : str                    = self._NormalizeLookupKey(CanonicalRuleName)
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
    def _NormalizeLookupKey(RawText: str) -> str:
        ReplacedText: str = RegularExpressions.sub(r"\s*&\s*", "and", str(RawText or ""))
        return RegularExpressions.sub(r"[^a-zA-Z0-9]", "", ReplacedText).lower()

    def _ResolveCanonicalName(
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

        NormalizedQuery: str = self._NormalizeLookupKey(StrippedQuery)
        if NormalizedQuery in NormalizedMap:
            return NormalizedMap[NormalizedQuery]

        StrippedCandidates : list[str] = []
        PrefixCandidates   : list[str] = []
        for CandidateKey in DetailDict.keys():
            WithoutParens: str = RegularExpressions.sub(r"\s*\([^)]*\)\s*$", "", CandidateKey).strip()
            if self._NormalizeLookupKey(WithoutParens) == NormalizedQuery:
                StrippedCandidates.append(CandidateKey)
                continue

            CandidateNormalized: str = self._NormalizeLookupKey(CandidateKey)
            if len(NormalizedQuery) >= 4 and CandidateNormalized.startswith(NormalizedQuery):
                PrefixCandidates.append(CandidateKey)

        if StrippedCandidates:
            StrippedCandidates.sort(key = len)
            return StrippedCandidates[0]

        if PrefixCandidates:
            PrefixCandidates.sort(key = len)
            return PrefixCandidates[0]

        return None

    def _ResolveNormalizedRecord(
        self,
        CleanQuery: str,
        Source: Typing.Optional[str],
        DetailDict: Typing.Dict[str, Typing.Any],
        NormalizedMap: Typing.Dict[str, str],
        SourceKeyedDict: Typing.Optional[Typing.Dict[str, Typing.Any]] = None,
    ) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        CanonicalName: Typing.Optional[str] = self._ResolveCanonicalName(CleanQuery, DetailDict, NormalizedMap)
        if not CanonicalName:
            return None

        if Source and SourceKeyedDict is not None:
            NormalizedKey : str = self._NormalizeLookupKey(CanonicalName)
            Key           : str = f"{NormalizedKey}::{Source.upper().strip()}"
            if Key in SourceKeyedDict:
                return SourceKeyedDict[Key]

        return DetailDict.get(CanonicalName)

    def FindCanonicalItemName(self, ItemNameQuery: str) -> Typing.Optional[str]:
        self.EnsureItemsLoaded()
        return self._ResolveCanonicalName(ItemNameQuery, self.ItemsDetailData, self.ItemsNormalizedMap)

    def GetItemData(self, ItemName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureItemsLoaded()
        return self._ResolveNormalizedRecord(ItemName, Source, self.ItemsDetailData, self.ItemsNormalizedMap, self.ItemsSourceKeyedData)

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
        return self._ResolveNormalizedRecord(CareerName, Source, self.CareersDetailData, self.CareersNormalizedMap, self.CareersSourceKeyedData)

    def GetSkillData(self, SkillName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureSkillsLoaded()
        return self._ResolveNormalizedRecord(SkillName, Source, self.SkillsDetailData, self.SkillsNormalizedMap, self.SkillsSourceKeyedData)

    def GetStarshipData(self, ShipName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureStarshipsLoaded()
        return self._ResolveNormalizedRecord(ShipName, Source, self.StarshipsDetailData, self.StarshipsNormalizedMap, self.StarshipsSourceKeyedData)

    def GetVehicleData(self, VehicleName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureVehiclesLoaded()
        return self._ResolveNormalizedRecord(VehicleName, Source, self.VehiclesDetailData, self.VehiclesNormalizedMap, self.VehiclesSourceKeyedData)

    def GetRobotData(self, RobotName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureRobotsLoaded()
        return self._ResolveNormalizedRecord(RobotName, Source, self.RobotsDetailData, self.RobotsNormalizedMap, self.RobotsSourceKeyedData)

    def GetSpeciesData(self, SpeciesName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureSpeciesLoaded()
        return self._ResolveNormalizedRecord(SpeciesName, Source, self.SpeciesDetailData, self.SpeciesNormalizedMap, self.SpeciesSourceKeyedData)

    def GetRuleData(self, RuleName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureRulesLoaded()
        return self._ResolveNormalizedRecord(RuleName, Source, self.RulesDetailData, self.RulesNormalizedMap, self.RulesSourceKeyedData)

    def _EnsureSimpleCollectionLoaded(
        self,
        FileName: str,
        RootKey: str,
        DetailDict: Typing.Dict[str, Typing.Dict[str, Typing.Any]],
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
                        CleanName     : str                               = RecordName.strip()
                        DetailDict[CleanName]                             = Record
                        NormalizedKey : str                               = self._NormalizeLookupKey(CleanName)
                        NormalizedMap[NormalizedKey]                      = CleanName
                        SourceCode    : str                               = str(Record.get("source") or "CRB").upper()
                        SourceKeyedDict[f"{NormalizedKey}::{SourceCode}"] = Record
        except Exception:
            Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Failed to Parse {FileName} for Traveller 2E")

    def _LookupSimpleCollection(
        self,
        QueryName: str,
        Source: Typing.Optional[str],
        DetailDict: Typing.Dict[str, Typing.Dict[str, Typing.Any]],
        NormalizedMap: Typing.Dict[str, str],
        SourceKeyedDict: Typing.Dict[str, Typing.Dict[str, Typing.Any]],
    ) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        return self._ResolveNormalizedRecord(QueryName, Source, DetailDict, NormalizedMap, SourceKeyedDict)

    def EnsurePsionicsLoaded(self) -> None:
        self._EnsureSimpleCollectionLoaded("psionics.json", "psionic", self.PsionicsDetailData, self.PsionicsNormalizedMap, self.PsionicsSourceKeyedData)

    def EnsureBestiaryLoaded(self) -> None:
        self._EnsureSimpleCollectionLoaded("bestiary.json", "creature", self.BestiaryDetailData, self.BestiaryNormalizedMap, self.BestiarySourceKeyedData)

    def EnsureTablesLoaded(self) -> None:
        self._EnsureSimpleCollectionLoaded("tables.json", "table", self.TablesDetailData, self.TablesNormalizedMap, self.TablesSourceKeyedData)

    def EnsureWorldsLoaded(self) -> None:
        self._EnsureSimpleCollectionLoaded("worlds.json", "world", self.WorldsDetailData, self.WorldsNormalizedMap, self.WorldsSourceKeyedData)

    def GetPsionicData(self, PowerName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsurePsionicsLoaded()
        return self._LookupSimpleCollection(PowerName, Source, self.PsionicsDetailData, self.PsionicsNormalizedMap, self.PsionicsSourceKeyedData)

    def GetCreatureData(self, CreatureName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureBestiaryLoaded()
        return self._LookupSimpleCollection(CreatureName, Source, self.BestiaryDetailData, self.BestiaryNormalizedMap, self.BestiarySourceKeyedData)

    def GetTableData(self, TableName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureTablesLoaded()
        return self._LookupSimpleCollection(TableName, Source, self.TablesDetailData, self.TablesNormalizedMap, self.TablesSourceKeyedData)

    def GetWorldData(self, WorldEntryName: str, Source: Typing.Optional[str] = None) -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
        self.EnsureWorldsLoaded()
        return self._LookupSimpleCollection(WorldEntryName, Source, self.WorldsDetailData, self.WorldsNormalizedMap, self.WorldsSourceKeyedData)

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
            MatchedItems.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Items"] = MatchedItems[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("careers", "career", "jobs")):
            self.EnsureCareersLoaded()
            MatchedCareers: Typing.List[Typing.Dict[str, Typing.Any]] = [
                CareerRecord for CareerName, CareerRecord in self.CareersDetailData.items()
                if CleanQuery in CareerName.lower()
            ]
            MatchedCareers.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Careers"] = MatchedCareers[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("skills", "skill")):
            self.EnsureSkillsLoaded()
            MatchedSkills: Typing.List[Typing.Dict[str, Typing.Any]] = [
                SkillRecord for SkillName, SkillRecord in self.SkillsDetailData.items()
                if (CleanQuery in SkillName.lower()) or any(CleanQuery in str(Specialty).lower() for Specialty in SkillRecord.get("specialties", []))
            ]
            MatchedSkills.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Skills"] = MatchedSkills[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("starships", "ships", "starship", "spacecraft")):
            self.EnsureStarshipsLoaded()
            MatchedShips: Typing.List[Typing.Dict[str, Typing.Any]] = [
                ShipRecord for ShipName, ShipRecord in self.StarshipsDetailData.items()
                if CleanQuery in ShipName.lower()
            ]
            MatchedShips.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Starships"]  = MatchedShips[:ResultLimit]
            ResultsMap["Spacecraft"] = MatchedShips[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("vehicles", "vehicle", "ground", "airraft")):
            self.EnsureVehiclesLoaded()
            MatchedVehicles: Typing.List[Typing.Dict[str, Typing.Any]] = [
                VehicleRecord for VehicleName, VehicleRecord in self.VehiclesDetailData.items()
                if CleanQuery in VehicleName.lower()
            ]
            MatchedVehicles.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Vehicles"] = MatchedVehicles[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("robots", "robot", "drones")):
            self.EnsureRobotsLoaded()
            MatchedRobots: Typing.List[Typing.Dict[str, Typing.Any]] = [
                RobotRecord for RobotName, RobotRecord in self.RobotsDetailData.items()
                if CleanQuery in RobotName.lower()
            ]
            MatchedRobots.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Robots"] = MatchedRobots[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("species", "alien", "aliens", "races")):
            self.EnsureSpeciesLoaded()
            MatchedSpecies: Typing.List[Typing.Dict[str, Typing.Any]] = [
                SpeciesRecord
                for VersionsList in self.SpeciesVersionsData.values()
                for SpeciesRecord in VersionsList
                if (CleanQuery in SpeciesRecord.get("name", "").lower()) or (CleanQuery in str(SpeciesRecord.get("homeworld", "")).lower()) or (CleanQuery in str(SpeciesRecord.get("source", "")).lower())
            ]
            MatchedSpecies.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Species"] = MatchedSpecies[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("rules", "rule", "mechanics")):
            self.EnsureRulesLoaded()
            MatchedRules: Typing.List[Typing.Dict[str, Typing.Any]] = [
                RuleRecord for RuleName, RuleRecord in self.RulesDetailData.items()
                if (CleanQuery in RuleName.lower()) or (CleanQuery in str(RuleRecord.get("category", "")).lower())
            ]
            MatchedRules.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Rules"] = MatchedRules[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("psionics", "psionic", "psi", "powers")):
            self.EnsurePsionicsLoaded()
            MatchedPsionics: Typing.List[Typing.Dict[str, Typing.Any]] = [
                Record for Name, Record in self.PsionicsDetailData.items()
                if (CleanQuery in Name.lower()) or (CleanQuery in str(Record.get("talent", "")).lower())
            ]
            MatchedPsionics.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Psionics"] = MatchedPsionics[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("bestiary", "animals", "creatures", "creature", "animal")):
            self.EnsureBestiaryLoaded()
            MatchedBestiary: Typing.List[Typing.Dict[str, Typing.Any]] = [
                Record for Name, Record in self.BestiaryDetailData.items()
                if CleanQuery in Name.lower()
            ]
            MatchedBestiary.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Bestiary"] = MatchedBestiary[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("tables", "table")):
            self.EnsureTablesLoaded()
            MatchedTables: Typing.List[Typing.Dict[str, Typing.Any]] = [
                Record for Name, Record in self.TablesDetailData.items()
                if (CleanQuery in Name.lower()) or (CleanQuery in str(Record.get("category", "")).lower())
            ]
            MatchedTables.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Tables"] = MatchedTables[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("worlds", "world", "uwp")):
            self.EnsureWorldsLoaded()
            MatchedWorlds: Typing.List[Typing.Dict[str, Typing.Any]] = [
                Record for Name, Record in self.WorldsDetailData.items()
                if (CleanQuery in Name.lower()) or (CleanQuery in str(Record.get("category", "")).lower())
            ]
            MatchedWorlds.sort(key = lambda R: (str(R.get("name") or "").lower(), str(R.get("source") or "").lower()))
            ResultsMap["Worlds"] = MatchedWorlds[:ResultLimit]

        if (not CleanFilter) or (CleanFilter in ("books", "book")):
            MatchedBooks: Typing.List[Typing.Dict[str, Typing.Any]] = [
                BookMeta for BookMeta in self.BooksList
                if (CleanQuery in str(BookMeta.get("name", "")).lower()) or (CleanQuery in str(BookMeta.get("id", "")).lower())
            ]
            MatchedBooks.sort(key = lambda B: str(B.get("name") or "").lower())
            ResultsMap["Books"] = MatchedBooks[:ResultLimit]

        return ResultsMap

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
