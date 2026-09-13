import enum     as Enumeration
import pydantic as Pydantic
import typing   as Typing

class CompendiumCategoryType(str, Enumeration.Enum):
    Book       = "Book"
    Career     = "Career"
    Skill      = "Skill"
    Item       = "Item"
    Weapon     = "Weapon"
    Armor      = "Armor"
    Starship   = "Starship"
    Spacecraft = "Spacecraft"
    Vehicle    = "Vehicle"
    Robot      = "Robot"
    Species    = "Species"
    Psionic    = "Psionic"
    Bestiary   = "Bestiary"
    Table      = "Table"
    Rule       = "Rule"
    World      = "World"

class CompendiumSourceMetadata(Pydantic.BaseModel):
    ID        : str
    Name      : str
    Group     : str
    Published : str
    Author    : str
    Contents  : Typing.List[Typing.Dict[str, Typing.Any]] = Pydantic.Field(default_factory = list)

class CompendiumBookSection(Pydantic.BaseModel):
    Type    : str                                             = "section"
    Name    : str
    ID      : Typing.Optional[str]                            = None
    Page    : Typing.Optional[int]                            = None
    Entries : Typing.List[Typing.Dict[str, Typing.Any] | str] = Pydantic.Field(default_factory = list)

class CompendiumBookContent(Pydantic.BaseModel):
    ID     : str
    Source : str
    Data   : Typing.List[Typing.Dict[str, Typing.Any]] = Pydantic.Field(default_factory = list)

class CompendiumExcludedSection(Pydantic.BaseModel):
    Name     : str
    PDFPages : Typing.List[int] = Pydantic.Field(default_factory = list)
    Reason   : str              = "Non-general or non-rules content"

class CompendiumSourceManifestEntry(Pydantic.BaseModel):
    ID               : str                                    = Pydantic.Field(alias = "id")
    Name             : str                                    = Pydantic.Field(alias = "name")
    Abbreviation     : str                                    = Pydantic.Field(alias = "abbreviation")
    FileName         : str                                    = Pydantic.Field(alias = "filename")
    SourceKind       : str                                    = Pydantic.Field(default = "pdf", alias = "sourceKind")
    Publisher        : str                                    = Pydantic.Field(alias = "publisher")
    PublishedDate    : str                                    = Pydantic.Field(alias = "publishedDate")
    PDFRevisionDate  : Typing.Optional[str]                   = Pydantic.Field(default = None, alias = "pdfRevisionDate")
    Edition          : str                                    = Pydantic.Field(default = "MGT2E", alias = "edition")
    PageOffset       : int                                    = Pydantic.Field(default = 1, alias = "pageOffset")
    PageRange        : Typing.Optional[Typing.List[int]]      = Pydantic.Field(default = None, alias = "pageRange")
    ExcludedSections : Typing.List[CompendiumExcludedSection] = Pydantic.Field(default_factory = list, alias = "excludedSections")
    Status           : str                                    = Pydantic.Field(default = "Active", alias = "status")

class CompendiumMediaReference(Pydantic.BaseModel):
    AssetID   : str                   = Pydantic.Field(alias = "assetID")
    Path      : str                   = Pydantic.Field(alias = "path")
    Category  : str                   = Pydantic.Field(alias = "category")
    Page      : int                   = Pydantic.Field(alias = "page")
    Width     : int                   = Pydantic.Field(alias = "width")
    Height    : int                   = Pydantic.Field(alias = "height")
    HasAlpha  : bool                  = Pydantic.Field(alias = "hasAlpha")
    Caption   : str                   = Pydantic.Field(default = "", alias = "caption")
    Alt       : str                   = Pydantic.Field(default = "", alias = "alt")
    Placement : str                   = Pydantic.Field(default = "gallery", alias = "placement")

class CompendiumBookDocumentV2(Pydantic.BaseModel):
    SchemaVersion : int                                         = Pydantic.Field(default = 2, alias = "schemaVersion")
    ID            : str                                         = Pydantic.Field(alias = "id")
    Source        : str                                         = Pydantic.Field(alias = "source")
    Name          : str                                         = Pydantic.Field(alias = "name")
    Media         : Typing.List[CompendiumMediaReference]       = Pydantic.Field(default_factory = list, alias = "media")
    Data          : Typing.List[Typing.Dict[str, Typing.Any]]   = Pydantic.Field(default_factory = list, alias = "data")

class CompendiumItemRecord(Pydantic.BaseModel):
    Name                : str
    Source              : str
    Page                : Typing.Optional[int]                           = None
    TechLevel           : Typing.Optional[Typing.Union[int, str]]        = None
    Category            : str                                            = "Equipment"
    Subcategory         : Typing.Optional[str]                           = None
    VariantCategory     : str                                            = "Basic"
    GenericVariant      : Typing.Optional[str]                           = None
    Variants            : Typing.List[str]                               = Pydantic.Field(default_factory = list)
    IsReprinted         : bool                                           = False
    ReprintedInSource   : Typing.Optional[str]                           = None
    CostCredits         : Typing.Optional[float]                         = None
    CostDisplay         : Typing.Optional[str]                           = None
    MassKilograms       : Typing.Optional[float]                         = None
    MassDisplay         : Typing.Optional[str]                           = None
    SkillRequired       : Typing.Optional[str]                           = None
    Damage              : Typing.Optional[str]                           = None
    DamageType          : Typing.Optional[str]                           = None
    WeaponRange         : Typing.Optional[str]                           = None
    MagazineCapacity    : Typing.Optional[Typing.Union[int, str]]        = None
    AmmoCostCredits     : Typing.Optional[int]                           = None
    ArmorRating         : Typing.Optional[Typing.Union[int, str]]        = None
    Protection          : Typing.Optional[str]                           = None
    Rad                 : Typing.Optional[Typing.Union[int, str]]        = None
    StrengthBonus       : Typing.Optional[Typing.Union[int, str]]        = None
    DexterityBonus      : Typing.Optional[Typing.Union[int, str]]        = None
    Slots               : Typing.Optional[Typing.Union[int, str]]        = None
    Bandwidth           : Typing.Optional[Typing.Union[int, str]]        = None
    IntrusionDifficulty : Typing.Optional[str]                           = None
    RangeModifier       : Typing.Optional[str]                           = None
    DamageModifier      : Typing.Optional[str]                           = None
    CostMultiplier      : Typing.Optional[str]                           = None
    CompatibleWeapons   : Typing.List[str]                               = Pydantic.Field(default_factory = list)
    Quickdraw           : Typing.Optional[Typing.Union[int, str]]        = None
    Spaces              : Typing.Optional[Typing.Union[int, float, str]] = None
    Traits              : Typing.List[str]                               = Pydantic.Field(default_factory = list)
    Entries             : Typing.List[Typing.Any]                        = Pydantic.Field(default_factory = list)

class CompendiumCareerAssignment(Pydantic.BaseModel):
    Name             : str
    Description      : str                                       = ""
    SurvivalScore    : Typing.Optional[str]                      = None
    AdvancementScore : Typing.Optional[str]                      = None
    SpecialistSkills : Typing.List[str]                          = Pydantic.Field(default_factory = list)
    RanksAndTitles   : Typing.List[Typing.Dict[str, Typing.Any]] = Pydantic.Field(default_factory = list)

class CompendiumCareerRecord(Pydantic.BaseModel):
    Name                 : str
    Source               : str
    Page                 : Typing.Optional[int]                      = None
    Description          : str                                       = ""
    IsPreCareer          : bool                                      = False
    QualificationScore   : Typing.Optional[str]                      = None
    CommissionScore      : Typing.Optional[str]                      = None
    BasicTraining        : Typing.Optional[str]                      = None
    Assignments          : Typing.List[CompendiumCareerAssignment]   = Pydantic.Field(default_factory = list)
    PersonalDevelopment  : Typing.List[str]                          = Pydantic.Field(default_factory = list)
    ServiceSkills        : Typing.List[str]                          = Pydantic.Field(default_factory = list)
    AdvancedEducation    : Typing.List[str]                          = Pydantic.Field(default_factory = list)
    OfficerSkills        : Typing.List[str]                          = Pydantic.Field(default_factory = list)
    Mishaps              : Typing.List[Typing.Dict[str, Typing.Any]] = Pydantic.Field(default_factory = list)
    Events               : Typing.List[Typing.Dict[str, Typing.Any]] = Pydantic.Field(default_factory = list)
    MusteringOutCash     : Typing.List[int]                          = Pydantic.Field(default_factory = list)
    MusteringOutBenefits : Typing.List[str]                          = Pydantic.Field(default_factory = list)
    Entries              : Typing.List[Typing.Any]                   = Pydantic.Field(default_factory = list)

class CompendiumSkillRecord(Pydantic.BaseModel):
    Name                 : str
    Source               : str
    Page                 : Typing.Optional[int]    = None
    SkillType            : str                     = "Standard"
    Characteristic       : Typing.Optional[str]    = None
    Description          : str                     = ""
    Specialties          : Typing.List[str]        = Pydantic.Field(default_factory = list)
    DifficultyBenchmarks : Typing.Dict[str, str]   = Pydantic.Field(default_factory = dict)
    Entries              : Typing.List[Typing.Any] = Pydantic.Field(default_factory = list)

class CompendiumStarshipRecord(Pydantic.BaseModel):
    Name               : str
    Source             : str
    Page               : Typing.Optional[int]    = None
    ShipClass          : str                     = "Starship"
    ShipTypeCode       : Typing.Optional[str]    = None
    TechLevel          : Typing.Optional[int]    = None
    HullTonnage        : float
    HullPoints         : Typing.Optional[int]    = None
    Configuration      : str                     = "Standard"
    Thrust             : Typing.Optional[int]    = None
    Jump               : Typing.Optional[int]    = None
    ManeuverDrive      : Typing.Optional[str]    = None
    JumpDrive          : Typing.Optional[str]    = None
    PowerPlant         : Typing.Optional[str]    = None
    PowerBasic         : Typing.Optional[int]    = None
    PowerTotal         : Typing.Optional[int]    = None
    FuelTonnage        : Typing.Optional[float]  = None
    Electronics        : Typing.Optional[str]    = None
    Sensors            : Typing.Optional[str]    = None
    Armor              : Typing.Optional[str]    = None
    CargoTonnage       : Typing.Optional[float]  = None
    Passengers         : Typing.Optional[str]    = None
    LowBerths          : Typing.Optional[int]    = None
    CrewRequirement    : Typing.Optional[str]    = None
    CostMegaCredits    : Typing.Optional[float]  = None
    RunningCostCredits : Typing.Optional[int]    = None
    Armament           : Typing.List[str]        = Pydantic.Field(default_factory = list)
    Systems            : Typing.List[str]        = Pydantic.Field(default_factory = list)
    Entries            : Typing.List[Typing.Any] = Pydantic.Field(default_factory = list)

class CompendiumVehicleRecord(Pydantic.BaseModel):
    Name              : str
    Source            : str
    Page              : Typing.Optional[int]    = None
    TechLevel         : Typing.Optional[int]    = None
    Skill             : Typing.Optional[str]    = None
    Agility           : Typing.Optional[int]    = None
    SpeedCruising     : Typing.Optional[str]    = None
    SpeedMaximum      : Typing.Optional[str]    = None
    RangeKilometers   : Typing.Optional[int]    = None
    Crew              : Typing.Optional[int]    = None
    Passengers        : Typing.Optional[int]    = None
    CargoCapacityKg   : Typing.Optional[float]  = None
    Armor             : Typing.Optional[str]    = None
    HullPoints        : Typing.Optional[int]    = None
    ShippingTonnage   : Typing.Optional[float]  = None
    CostCredits       : Typing.Optional[int]    = None
    Traits            : Typing.List[str]        = Pydantic.Field(default_factory = list)
    StealthAndSensors : Typing.Dict[str, str]   = Pydantic.Field(default_factory = dict)
    Equipment         : Typing.List[str]        = Pydantic.Field(default_factory = list)
    Weapons           : Typing.List[Typing.Any] = Pydantic.Field(default_factory = list)
    Entries           : Typing.List[Typing.Any] = Pydantic.Field(default_factory = list)

class CompendiumRobotRecord(Pydantic.BaseModel):
    Name         : str
    Source       : str
    Page         : Typing.Optional[int]                    = None
    TechLevel    : Typing.Optional[int]                    = None
    Chassis      : str                                     = "Biped"
    Brain        : Typing.Optional[str]                    = None
    Programming  : Typing.Optional[str]                    = None
    Hits         : Typing.Optional[Typing.Union[int, str]] = None
    Locomotion   : Typing.Optional[str]                    = None
    Speed        : Typing.Optional[str]                    = None
    Manipulators : Typing.Optional[str]                    = None
    Endurance    : Typing.Optional[str]                    = None
    CostCredits  : Typing.Optional[int]                    = None
    CostDisplay  : Typing.Optional[str]                    = None
    Skills       : Typing.List[str]                        = Pydantic.Field(default_factory = list)
    Attacks      : Typing.List[Typing.Any]                 = Pydantic.Field(default_factory = list)
    Traits       : Typing.List[str]                        = Pydantic.Field(default_factory = list)
    Software     : Typing.List[str]                        = Pydantic.Field(default_factory = list)
    Options      : Typing.List[str]                        = Pydantic.Field(default_factory = list)
    Entries      : Typing.List[Typing.Any]                 = Pydantic.Field(default_factory = list)

class CompendiumSpeciesRecord(Pydantic.BaseModel):
    Name            : str
    Source          : str
    Page            : Typing.Optional[int]    = None
    Homeworld       : Typing.Optional[str]    = None
    Characteristics : Typing.Dict[str, str]   = Pydantic.Field(default_factory = dict)
    Traits          : Typing.List[str]        = Pydantic.Field(default_factory = list)
    Entries         : Typing.List[Typing.Any] = Pydantic.Field(default_factory = list)

class CompendiumPsionicRecord(Pydantic.BaseModel):
    Name           : str
    Source         : str
    Page           : Typing.Optional[int]    = None
    Talent         : str
    PsiCost        : str                     = "0"
    Reach          : str                     = "Self"
    Difficulty     : str                     = "Average (8+)"
    Characteristic : Typing.Optional[str]    = "PSI"
    Entries        : Typing.List[Typing.Any] = Pydantic.Field(default_factory = list)

class CompendiumCreatureRecord(Pydantic.BaseModel):
    Name            : str
    Source          : str
    Page            : Typing.Optional[int]                                         = None
    Category        : str                                                          = "Animal"
    Species         : Typing.Optional[str]                                         = None
    Gender          : Typing.Optional[str]                                         = None
    Age             : Typing.Optional[Typing.Union[int, str]]                      = None
    Size            : Typing.Optional[str]                                         = None
    Hits            : Typing.Optional[str]                                         = None
    Speed           : Typing.Optional[str]                                         = None
    Armor           : Typing.Optional[str]                                         = None
    Characteristics : Typing.Dict[str, Typing.Union[int, str]]                     = Pydantic.Field(default_factory = dict)
    Skills          : Typing.List[str]                                             = Pydantic.Field(default_factory = list)
    Attacks         : Typing.List[Typing.Dict[str, Typing.Any]]                    = Pydantic.Field(default_factory = list)
    Traits          : Typing.List[str]                                             = Pydantic.Field(default_factory = list)
    Behaviours      : Typing.List[str]                                             = Pydantic.Field(default_factory = list)
    Equipment       : Typing.Union[Typing.Dict[str, Typing.Any], Typing.List[str]] = Pydantic.Field(default_factory = dict)
    Entries         : Typing.List[Typing.Any]                                      = Pydantic.Field(default_factory = list)

class CompendiumTableRecord(Pydantic.BaseModel):
    Name           : str
    Source         : str
    Page           : Typing.Optional[int]                 = None
    Category       : str                                  = "General"
    RollExpression : Typing.Optional[str]                 = None
    Columns        : Typing.List[str]                     = Pydantic.Field(default_factory = list)
    Rows           : Typing.List[Typing.List[Typing.Any]] = Pydantic.Field(default_factory = list)
    Entries        : Typing.List[Typing.Any]              = Pydantic.Field(default_factory = list)

class CompendiumWorldRecord(Pydantic.BaseModel):
    Name     : str
    Source   : str
    Page     : Typing.Optional[int]    = None
    Category : str                     = "World Creation"
    Code     : Typing.Optional[str]    = None
    Entries  : Typing.List[Typing.Any] = Pydantic.Field(default_factory = list)

class CompendiumRuleRecord(Pydantic.BaseModel):
    Name     : str
    Source   : str
    Page     : Typing.Optional[int]    = None
    Category : str                     = "General"
    Entries  : Typing.List[Typing.Any] = Pydantic.Field(default_factory = list)

class CompendiumSublistItem(Pydantic.BaseModel):
    Category        : str
    Name            : str
    Source          : str                     = "CRB"
    Quantity        : int                     = Pydantic.Field(default = 1, ge = 1)
    CostCredits     : Typing.Optional[float]  = None
    PurchaseCostMCr : Typing.Optional[float]  = None
    MassKilograms   : Typing.Optional[float]  = None
    Tonnage         : Typing.Optional[float]  = None

class CompendiumSublistActiveRequest(Pydantic.BaseModel):
    Name  : str                                = "Active Sublist"
    Items : Typing.List[CompendiumSublistItem] = Pydantic.Field(default_factory = list)

class CompendiumSublistSaveRequest(Pydantic.BaseModel):
    Name  : str                                = Pydantic.Field(min_length = 1, max_length = 120)
    Items : Typing.List[CompendiumSublistItem] = Pydantic.Field(default_factory = list)

class CompendiumSublistResponse(Pydantic.BaseModel):
    ID        : str
    Name      : str
    IsActive  : bool
    Items     : Typing.List[CompendiumSublistItem] = Pydantic.Field(default_factory = list)
    UpdatedAt : str
