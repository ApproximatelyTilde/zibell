import datetime                                     as DateTime
import html                                         as HTMLLibrary
import json                                         as JavaScriptObjectNotation
import pathlib                                      as PathLibrary
import re                                           as RegularExpressions
import typing                                       as Typing
import fastapi                                      as FastAPI
import fastapi.responses                            as Responses
import sqlalchemy                                   as SQLAlchemy
import sqlalchemy.ext.asyncio                       as AsyncIO
import Server.Authentication.RoleBasedAccessControl as RoleBasedAccessControl
import Server.Config                                as Config
import Server.Database                              as Database
import Server.Models.CompendiumSchemas              as CompendiumSchemas
import Server.Models.CompendiumSublist              as CompendiumSublist
import Server.Models.User                           as User
import Server.Services.DebugService                 as Debug
import Server.Services.ExternalMGT2ETools           as ExternalMGT2ETools
import Server.Services.TemplateRendererService      as TemplateRenderer

INTERNAL_PREFIX             : str                                   = Config.GLOBAL_SETTINGS.INTERNAL_ROUTE_PREFIX.rstrip("/")
STATIC_COMPENDIUM_ROOT_PATH : PathLibrary.Path                      = (PathLibrary.Path("Server") / "Data" / "StaticCompendium").resolve()
Router                      : FastAPI.APIRouter                     = FastAPI.APIRouter(prefix = f"{INTERNAL_PREFIX}/Library", tags = ["Library"])
CompendiumDataRouter        : FastAPI.APIRouter                     = FastAPI.APIRouter(prefix = "/CompendiumData", tags = ["CompendiumData"])
ExternalMGT2EToolsService   : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.GLOBAL_EXTERNAL_MGT2E_TOOLS

@CompendiumDataRouter.get("/{RelativePath:path}")
async def ServeCompendiumFile(RelativePath: str, Request: FastAPI.Request, CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.FileResponse:
    CleanedPath : str = RelativePath.strip().lstrip("/")
    LowerPath   : str = CleanedPath.lower()
    IsJSONFile  : bool = LowerPath.endswith(".json")
    IsMediaFile : bool = LowerPath.startswith("mgt2e/media/") and LowerPath.endswith((".webp", ".png"))
    if (not CleanedPath) or ((not IsJSONFile) and (not IsMediaFile)):
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = "Compendium resource not found")

    ResolvedPath: PathLibrary.Path = (STATIC_COMPENDIUM_ROOT_PATH / CleanedPath).resolve()
    try:
        ResolvedPath.relative_to(STATIC_COMPENDIUM_ROOT_PATH)

    except ValueError:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = "Compendium resource not found")

    if not ResolvedPath.is_file():
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = "Compendium resource not found")

    MediaTypeValue: str = "application/json"
    if LowerPath.endswith(".webp"):
        MediaTypeValue = "image/webp"

    elif LowerPath.endswith(".png"):
        MediaTypeValue = "image/png"

    IsManifest    : bool                  = (LowerPath == "manifest.json")
    HasVersionTag : bool                  = bool(Request.query_params.get("v"))
    CacheHeader   : str                   = "private, no-cache" if (IsManifest or (not HasVersionTag)) else "private, max-age=31536000, immutable"
    Headers       : dict[str, str]        = {
        "Cache-Control": CacheHeader
    }
    return Responses.FileResponse(path = str(ResolvedPath), media_type = MediaTypeValue, headers = Headers)

def FormatSourcePageBadge(SourceCode: str, PageNumber: int | str, TitleText: str = "") -> str:
    EscapedSource : str = HTMLLibrary.escape(SourceCode)
    EscapedPage   : str = HTMLLibrary.escape(str(PageNumber))
    EscapedTitle  : str = HTMLLibrary.escape(TitleText)
    if isinstance(PageNumber, int) and (PageNumber > 0):
        return f"<button type=\"button\" class=\"CompendiumCardSource MGT2EBookLink\" data-book-id=\"{EscapedSource}\" data-page=\"{EscapedPage}\" data-header=\"{EscapedTitle}\" title=\"Open {EscapedSource} p.{EscapedPage}\">{EscapedSource} p.{EscapedPage}</button>"

    return f"<div class=\"CompendiumCardSource\">{EscapedSource} p.{EscapedPage}</div>"

def RenderEntries(RawEntries: list[Typing.Any]) -> str:
    Parts: list[str] = []
    for EntryItem in RawEntries:
        if isinstance(EntryItem, str) and EntryItem.strip():
            Parts.append(f"<p class=\"CompendiumParagraph\">{HTMLLibrary.escape(EntryItem)}</p>")

        elif isinstance(EntryItem, dict):
            EntryType: str = str(EntryItem.get("type") or "").lower()
            if EntryType == "table":
                CaptionText : str             = str(EntryItem.get("caption") or "")
                ColumnList  : list[str]       = [str(Col) for Col in EntryItem.get("colLabels", [])]
                RowsList    : list[list[str]] = EntryItem.get("rows", [])

                if CaptionText:
                    Parts.append(f"<div class=\"CompendiumSectionHeader\"><div class=\"CompendiumSectionTitle\">{HTMLLibrary.escape(CaptionText)}</div></div>")

                HeaderCells : str       = "".join([f"<th>{HTMLLibrary.escape(Col)}</th>" for Col in ColumnList])
                BodyRows    : list[str] = []
                for RowData in RowsList:
                    RowCells: str = "".join([f"<td>{HTMLLibrary.escape(str(Cell))}</td>" for Cell in RowData])
                    BodyRows.append(f"<tr>{RowCells}</tr>")

                Parts.append(f"<table class=\"CompendiumTable\"><thead><tr>{HeaderCells}</tr></thead><tbody>{''.join(BodyRows)}</tbody></table>")

            elif EntryType == "entries":
                SubName    : str              = str(EntryItem.get("name") or "")
                SubEntries : list[Typing.Any] = EntryItem.get("entries", [])
                SubBody    : str              = RenderEntries(SubEntries)
                TitleHTML  : str              = f"<div class=\"CompendiumSubentryTitle\">{HTMLLibrary.escape(SubName)}</div>" if SubName else ""
                Parts.append(f"<div class=\"CompendiumSubentryBlock\">{TitleHTML}{SubBody}</div>")

            elif EntryType == "list":
                ListItems : list[Typing.Any] = EntryItem.get("items", [])
                ItemsHTML : str              = "".join([f"<li>{HTMLLibrary.escape(str(ItemVal))}</li>" for ItemVal in ListItems if str(ItemVal).strip()])
                if ItemsHTML:
                    Parts.append(f"<ul class=\"CompendiumList\">{ItemsHTML}</ul>")

            elif EntryType == "inset":
                InsetName    : str              = str(EntryItem.get("name") or "Note")
                InsetEntries : list[Typing.Any] = EntryItem.get("entries", [])
                InsetBody    : str              = RenderEntries(InsetEntries)
                Parts.append(f"<div class=\"CompendiumSubentryBlock\"><div class=\"CompendiumSubentryTitle\">{HTMLLibrary.escape(InsetName)}</div>{InsetBody}</div>")

    return "".join(Parts)

@Router.get("/MGT2E/Books", response_class = Responses.JSONResponse)
async def GetBooks(CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.JSONResponse:
    BooksList: list[dict[str, Typing.Any]] = ExternalMGT2EToolsService.GetBooksList()
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served Compendium Books List: Count={len(BooksList)}")
    return Responses.JSONResponse(content = BooksList)

@Router.get("/MGT2E/Books/{BookID}", response_class = Responses.JSONResponse)
async def GetBook(BookID: str, CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.JSONResponse:
    BookData: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetBookData(BookID)
    if BookData is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Book not found")

    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served Compendium Book Detail: ID=\"{BookID}\"")
    return Responses.JSONResponse(content = BookData)

@Router.get("/MGT2E/Books/{BookID}/Chapter/{ChapterIndex}/Partial", response_class = Responses.HTMLResponse)
async def GetChapter(BookID: str, ChapterIndex: int, CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    BookData: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetBookData(BookID)
    if BookData is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Book not found")

    BookDataArray: list[dict[str, Typing.Any]] = BookData.get("bookData", [])
    if BookDataArray:
        SectionsList: list[dict[str, Typing.Any]] = BookDataArray[0].get("data", [])
    else:
        SectionsList = BookData.get("data", [])
    if not SectionsList:
        raise FastAPI.HTTPException(status_code = 404, detail = "No book data available")
    if (ChapterIndex < 0) or (ChapterIndex >= len(SectionsList)):
        raise FastAPI.HTTPException(status_code = 404, detail = "Chapter index out of range")

    TargetSection : dict[str, Typing.Any] = SectionsList[ChapterIndex]
    SectionName   : str                   = TargetSection.get("name", "Chapter")
    StartPage     : int                   = TargetSection.get("page", 1)
    RawEntries    : list[Typing.Any]      = TargetSection.get("entries", [])

    RenderedHTMLParts: list[str] = [
        f"<div class=\"CompendiumChapterHeader\"><div class=\"CompendiumChapterTitle\">{HTMLLibrary.escape(SectionName)}</div><div class=\"CompendiumChapterMeta\">Source: {HTMLLibrary.escape(BookID.upper())} | Page {StartPage}</div></div><div class=\"CompendiumChapterBody\">",
        RenderEntries(RawEntries),
        "</div>"
    ]
    FinalHTML: str = "".join(RenderedHTMLParts)
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served Compendium Chapter Partial: Book=\"{BookID}\", Chapter={ChapterIndex}")
    return Responses.HTMLResponse(content = FinalHTML)

@Router.get("/MGT2E/Items/{ItemName:path}/Partial", response_class = Responses.HTMLResponse)
async def GetItem(ItemName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    ItemRecord: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetItemData(ItemName, Source = Source)
    if ItemRecord is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Item not found")

    ItemNameValue      : str                      = ItemRecord.get("name", "")
    SourceCode         : str                      = ItemRecord.get("source", "")
    PageNumber         : int | str                = ItemRecord.get("page", "-")
    TechLevelValue     : int | str | None         = ItemRecord.get("techLevel")
    CategoryValue      : str                      = ItemRecord.get("category", "")
    CostCreditsValue   : str | None               = f"Cr {ItemRecord.get('costCredits'):,}" if (ItemRecord.get("costCredits") is not None) else None
    MassKilogramsValue : str | None               = f"{ItemRecord.get('massKg')} kg" if (ItemRecord.get('massKg') is not None) else ItemRecord.get("massDisplay")
    DamageValue        : str | None               = ItemRecord.get("damage")
    RangeValue         : str | None               = ItemRecord.get("range") or ItemRecord.get("weaponRange")
    QuickdrawValue     : int | str | None         = ItemRecord.get("quickdraw")
    SpacesValue        : int | float | str | None = ItemRecord.get("spaces")
    ArmorValue         : str | None               = ItemRecord.get("armor")
    TraitsList         : list[str]                = ItemRecord.get("traits", [])
    RawEntries         : list[Typing.Any]         = ItemRecord.get("entries", [])

    SubheaderParts: list[str] = []
    if CategoryValue:
        SubheaderParts.append(CategoryValue)

    if TechLevelValue is not None:
        SubheaderParts.append(f"TL {TechLevelValue}")

    SubheaderText : str       = ", ".join(SubheaderParts)
    SubheaderHTML : str       = f"<div class=\"CompendiumCardSubheader\">{HTMLLibrary.escape(SubheaderText)}</div>" if SubheaderText else ""
    GridFields    : list[str] = []
    if CostCreditsValue is not None:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Cost:</span> <span class=\"CompendiumFieldValue\">{CostCreditsValue}</span></div>")

    if MassKilogramsValue is not None:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Mass:</span> <span class=\"CompendiumFieldValue\">{MassKilogramsValue}</span></div>")

    if DamageValue:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Damage:</span> <span class=\"CompendiumFieldValue TextWarm\">{HTMLLibrary.escape(str(DamageValue))}</span></div>")

    if RangeValue:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Range:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(RangeValue))}</span></div>")

    if QuickdrawValue is not None:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Quickdraw:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(QuickdrawValue))}</span></div>")

    if SpacesValue is not None:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Spaces:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(SpacesValue))}</span></div>")

    if ArmorValue:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Protection:</span> <span class=\"CompendiumFieldValue TextBlue\">{HTMLLibrary.escape(str(ArmorValue))}</span></div>")

    GridHTML    : str = f"<div class=\"CompendiumCardGrid\">{''.join(GridFields)}</div>" if GridFields else ""
    TraitsHTML  : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Traits:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(', '.join(TraitsList))}</span></div>" if TraitsList else ""
    EntriesHTML : str = RenderEntries(RawEntries)

    SourceBadgeHTML : str = FormatSourcePageBadge(SourceCode, PageNumber, ItemNameValue)
    CardHTML        : str = f"<div class=\"CompendiumStatCard\"><div class=\"CompendiumCardHeader\"><div class=\"CompendiumCardTitle\">{HTMLLibrary.escape(ItemNameValue)}</div>{SourceBadgeHTML}</div>{SubheaderHTML}{GridHTML}{TraitsHTML}{EntriesHTML}</div>"
    return Responses.HTMLResponse(content = CardHTML)

@Router.get("/MGT2E/Careers/{CareerName:path}/Partial", response_class = Responses.HTMLResponse)
async def GetCareer(CareerName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    CareerRecord: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetCareerData(CareerName, Source = Source)
    if CareerRecord is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Career not found")

    NameValue        : str                         = CareerRecord.get("name", "")
    SourceCode       : str                         = CareerRecord.get("source", "")
    PageNumber       : int | str                   = CareerRecord.get("page", "-")
    QualificationVal : str | None                  = CareerRecord.get("qualification")
    DescriptionVal   : str                         = CareerRecord.get("description", "")
    AssignmentsList  : list[dict[str, Typing.Any]] = CareerRecord.get("assignments", [])
    RawEntries       : list[Typing.Any]            = CareerRecord.get("entries", [])

    QualificationHTML : str = f"<div class=\"CompendiumCardField CompendiumCareerField\"><span class=\"CompendiumFieldLabel\">Qualification:</span> <span class=\"CompendiumFieldValue TextWarm\">{HTMLLibrary.escape(str(QualificationVal))}</span></div>" if QualificationVal else ""
    DescriptionHTML   : str = f"<p class=\"CompendiumParagraph\">{HTMLLibrary.escape(DescriptionVal)}</p>" if DescriptionVal else ""

    AssignmentsHTMLParts: list[str] = []
    for Asg in AssignmentsList:
        AsgName        : str        = Asg.get("name", "")
        AsgDesc        : str        = Asg.get("description", "")
        SurvivalVal    : str | None = Asg.get("survival")
        AdvancementVal : str | None = Asg.get("advancement")
        SpecialSkills  : str        = ", ".join(Asg.get("specialistSkills", []))
        AsgDescHTML    : str        = f"<p class=\"CompendiumParagraph\">{HTMLLibrary.escape(AsgDesc)}</p>" if AsgDesc else ""
        MetaParts      : list[str]  = []
        if SurvivalVal:
            MetaParts.append(f"Survival: <span class=\"TextGreen\">{HTMLLibrary.escape(str(SurvivalVal))}</span>")

        if AdvancementVal:
            MetaParts.append(f"Advancement: <span class=\"TextBlue\">{HTMLLibrary.escape(str(AdvancementVal))}</span>")

        MetaHTML   : str = f"<div class=\"CompendiumAssignmentMeta\">{' | '.join(MetaParts)}</div>" if MetaParts else ""
        SkillsHTML : str = f"<div class=\"CompendiumAssignmentSkills\">Specialist Skills: {HTMLLibrary.escape(SpecialSkills)}</div>" if SpecialSkills else ""
        AssignmentsHTMLParts.append(f"<div class=\"CompendiumAssignmentBlock\"><div class=\"CompendiumAssignmentTitle\">{HTMLLibrary.escape(AsgName)}</div>{AsgDescHTML}{MetaHTML}{SkillsHTML}</div>")

    AssignmentsSectionHTML : str = f"<div class=\"CompendiumSectionHeader\"><div class=\"CompendiumSectionTitle\">Assignments</div></div>{''.join(AssignmentsHTMLParts)}" if AssignmentsHTMLParts else ""
    EntriesHTML            : str = RenderEntries(RawEntries)

    SourceBadgeHTML : str = FormatSourcePageBadge(SourceCode, PageNumber, NameValue)
    CardHTML        : str = f"<div class=\"CompendiumStatCard\"><div class=\"CompendiumCardHeader\"><div class=\"CompendiumCardTitle\">{HTMLLibrary.escape(NameValue)}</div>{SourceBadgeHTML}</div><div class=\"CompendiumCardSubheader\">Career</div>{DescriptionHTML}{QualificationHTML}{AssignmentsSectionHTML}{EntriesHTML}</div>"
    return Responses.HTMLResponse(content = CardHTML)

@Router.get("/MGT2E/Starships/{ShipName:path}/Partial", response_class = Responses.HTMLResponse)
async def GetStarship(ShipName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    ShipRecord: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetStarshipData(ShipName, Source = Source)
    if ShipRecord is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Starship not found")

    NameValue        : str              = ShipRecord.get("name", "")
    SourceCode       : str              = ShipRecord.get("source", "")
    HullTonnageValue : int | None       = ShipRecord.get("hullTonnage")
    ConfigValue      : str | None       = ShipRecord.get("configuration")
    PageNumber       : int | str        = ShipRecord.get("page", "-")
    TechLevelVal     : int | str | None = ShipRecord.get("techLevel")
    ManeuverVal      : str | None       = ShipRecord.get("maneuverDrive")
    JumpVal          : str | None       = ShipRecord.get("jumpDrive")
    PowerVal         : str | None       = ShipRecord.get("powerPlant")
    CrewVal          : str | None       = ShipRecord.get("crew")
    CostVal          : str | None       = f"MCr {ShipRecord.get('costMegaCredits'):,.2f}" if (ShipRecord.get("costMegaCredits") is not None) else None
    EntriesHTML      : str              = RenderEntries(ShipRecord.get("entries", []))

    SubheaderParts: list[str] = []
    if HullTonnageValue is not None:
        HullLabel: str = f"{HullTonnageValue:,}-ton {ConfigValue} Spacecraft" if ConfigValue else f"{HullTonnageValue:,}-ton Spacecraft"
        SubheaderParts.append(HullLabel)

    if TechLevelVal is not None:
        SubheaderParts.append(f"TL {TechLevelVal}")

    SubheaderText : str       = ", ".join(SubheaderParts)
    SubheaderHTML : str       = f"<div class=\"CompendiumCardSubheader\">{HTMLLibrary.escape(SubheaderText)}</div>" if SubheaderText else ""
    GridFields    : list[str] = []
    if CostVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Cost:</span> <span class=\"CompendiumFieldValue\">{CostVal}</span></div>")

    if CrewVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Crew:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(CrewVal))}</span></div>")

    if ManeuverVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">M-Drive:</span> <span class=\"CompendiumFieldValue TextWarm\">{HTMLLibrary.escape(str(ManeuverVal))}</span></div>")

    if JumpVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">J-Drive:</span> <span class=\"CompendiumFieldValue TextBlue\">{HTMLLibrary.escape(str(JumpVal))}</span></div>")

    if PowerVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Power:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(PowerVal))}</span></div>")

    GridHTML        : str = f"<div class=\"CompendiumCardGrid\">{''.join(GridFields)}</div>" if GridFields else ""
    SourceBadgeHTML : str = FormatSourcePageBadge(SourceCode, PageNumber, NameValue)
    CardHTML        : str = f"<div class=\"CompendiumStatCard\"><div class=\"CompendiumCardHeader\"><div class=\"CompendiumCardTitle\">{HTMLLibrary.escape(NameValue)}</div>{SourceBadgeHTML}</div>{SubheaderHTML}{GridHTML}{EntriesHTML}</div>"
    return Responses.HTMLResponse(content = CardHTML)

@Router.get("/MGT2E/Vehicles/{VehicleName:path}/Partial", response_class = Responses.HTMLResponse)
async def GetVehicle(VehicleName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    VehicleRecord: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetVehicleData(VehicleName, Source = Source)
    if VehicleRecord is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Vehicle not found")

    NameValue         : str              = VehicleRecord.get("name", "")
    SourceCode        : str              = VehicleRecord.get("source", "")
    PageNumber        : int | str        = VehicleRecord.get("page", "-")
    TechLevelVal      : int | str | None = VehicleRecord.get("techLevel")
    SkillValue        : str | None       = VehicleRecord.get("skill")
    SpeedVal          : str | None       = VehicleRecord.get("speedCruising")
    ArmorVal          : str | None       = VehicleRecord.get("armor")
    HullPointsVal     : int | str | None = VehicleRecord.get("hullPoints")
    CostVal           : str | None       = f"Cr {VehicleRecord.get('costCredits'):,}" if (VehicleRecord.get("costCredits") is not None) else None
    TraitsList        : list[str]        = VehicleRecord.get("traits", [])
    StealthSensorsMap : dict[str, str]   = VehicleRecord.get("stealthAndSensors", {})
    EntriesHTML       : str              = RenderEntries(VehicleRecord.get("entries", []))
    SubheaderSuffix   : str              = f", TL {TechLevelVal}" if (TechLevelVal is not None) else ""

    GridFields: list[str] = []
    if CostVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Cost:</span> <span class=\"CompendiumFieldValue\">{CostVal}</span></div>")

    if SkillValue:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Skill:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(SkillValue))}</span></div>")

    if SpeedVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Speed:</span> <span class=\"CompendiumFieldValue TextWarm\">{HTMLLibrary.escape(str(SpeedVal))}</span></div>")

    if ArmorVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Armor:</span> <span class=\"CompendiumFieldValue TextBlue\">{HTMLLibrary.escape(str(ArmorVal))}</span></div>")

    if HullPointsVal is not None:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Hull Points:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(HullPointsVal))}</span></div>")

    GridHTML   : str = f"<div class=\"CompendiumCardGrid\">{''.join(GridFields)}</div>" if GridFields else ""
    TraitsHTML : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Traits:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(', '.join(TraitsList))}</span></div>" if TraitsList else ""
    SensorHTML : str = ""
    if StealthSensorsMap:
        SensorParts: list[str] = [f"{HTMLLibrary.escape(str(Key))}: {HTMLLibrary.escape(str(Val))}" for Key, Val in StealthSensorsMap.items()]
        SensorHTML             = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Systems &amp; Signatures:</span> <span class=\"CompendiumFieldValue\">{' | '.join(SensorParts)}</span></div>"

    SourceBadgeHTML : str = FormatSourcePageBadge(SourceCode, PageNumber, NameValue)
    CardHTML        : str = f"<div class=\"CompendiumStatCard\"><div class=\"CompendiumCardHeader\"><div class=\"CompendiumCardTitle\">{HTMLLibrary.escape(NameValue)}</div>{SourceBadgeHTML}</div><div class=\"CompendiumCardSubheader\">Vehicle{HTMLLibrary.escape(SubheaderSuffix)}</div>{GridHTML}{TraitsHTML}{SensorHTML}{EntriesHTML}</div>"
    return Responses.HTMLResponse(content = CardHTML)

@Router.get("/MGT2E/Species/{SpeciesName:path}/Partial", response_class = Responses.HTMLResponse)
async def GetSpecies(SpeciesName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    SpeciesRecord: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetSpeciesData(SpeciesName, Source = Source)
    if SpeciesRecord is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Species not found")

    NameValue       : str            = SpeciesRecord.get("name", "")
    SourceCode      : str            = SpeciesRecord.get("source", "")
    PageNumber      : int | str      = SpeciesRecord.get("page", "-")
    HomeworldVal    : str | None     = SpeciesRecord.get("homeworld")
    TraitsList      : list[str]      = SpeciesRecord.get("traits", [])
    Characteristics : dict[str, str] = SpeciesRecord.get("characteristics", {})
    EntriesHTML     : str            = RenderEntries(SpeciesRecord.get("entries", []))

    CharParts  : list[str] = [f"{Key} {Val}" for Key, Val in Characteristics.items() if (Val not in ("0", "+0", ""))]
    CharString : str       = ", ".join(CharParts)
    GridFields : list[str] = []
    if HomeworldVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Homeworld:</span> <span class=\"CompendiumFieldValue TextWarm\">{HTMLLibrary.escape(HomeworldVal)}</span></div>")

    if CharString:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Modifiers:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(CharString)}</span></div>")

    GridHTML   : str = f"<div class=\"CompendiumCardGrid\">{''.join(GridFields)}</div>" if GridFields else ""
    TraitsHTML : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Traits:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(', '.join(TraitsList))}</span></div>" if TraitsList else ""

    SourceBadgeHTML : str = FormatSourcePageBadge(SourceCode, PageNumber, NameValue)
    CardHTML        : str = f"<div class=\"CompendiumStatCard\"><div class=\"CompendiumCardHeader\"><div class=\"CompendiumCardTitle\">{HTMLLibrary.escape(NameValue)}</div>{SourceBadgeHTML}</div><div class=\"CompendiumCardSubheader\">Species</div>{GridHTML}{TraitsHTML}{EntriesHTML}</div>"
    return Responses.HTMLResponse(content = CardHTML)

@Router.get("/MGT2E/Skills/{SkillName:path}/Partial", response_class = Responses.HTMLResponse)
async def GetSkill(SkillName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    SkillRecord: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetSkillData(SkillName, Source = Source)
    if SkillRecord is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Skill not found")

    NameValue       : str       = SkillRecord.get("name", "")
    SourceCode      : str       = SkillRecord.get("source", "")
    PageNumber      : int | str = SkillRecord.get("page", "-")
    DescriptionText : str       = SkillRecord.get("description", "")
    SpecialtiesList : list[str] = SkillRecord.get("specialties", [])
    EntriesHTML     : str       = RenderEntries(SkillRecord.get("entries", []))

    DescriptionHTML : str = f"<p class=\"CompendiumParagraph\">{HTMLLibrary.escape(DescriptionText)}</p>" if DescriptionText else ""
    SpecialtiesHTML : str = ""
    if SpecialtiesList:
        SpecialtiesJoined: str = ", ".join(SpecialtiesList)
        SpecialtiesHTML        = f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Specialties:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(SpecialtiesJoined)}</span></div>"

    SourceBadgeHTML : str = FormatSourcePageBadge(SourceCode, PageNumber, NameValue)
    CardHTML        : str = f"<div class=\"CompendiumStatCard\"><div class=\"CompendiumCardHeader\"><div class=\"CompendiumCardTitle\">{HTMLLibrary.escape(NameValue)}</div>{SourceBadgeHTML}</div><div class=\"CompendiumCardSubheader\">Skill</div>{DescriptionHTML}{SpecialtiesHTML}{EntriesHTML}</div>"
    return Responses.HTMLResponse(content = CardHTML)

@Router.get("/MGT2E/Robots/{RobotName:path}/Partial", response_class = Responses.HTMLResponse)
async def GetRobot(RobotName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    RobotRecord: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetRobotData(RobotName, Source = Source)
    if RobotRecord is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Robot not found")

    NameValue       : str              = RobotRecord.get("name", "")
    SourceCode      : str              = RobotRecord.get("source", "")
    PageNumber      : int | str        = RobotRecord.get("page", "-")
    TechLevelVal    : int | str | None = RobotRecord.get("techLevel")
    ChassisVal      : str | None       = RobotRecord.get("chassis")
    BrainVal        : str | None       = RobotRecord.get("programming") or RobotRecord.get("brain")
    HitsVal         : int | str | None = RobotRecord.get("hits")
    LocomotionVal   : str | None       = RobotRecord.get("locomotion")
    SpeedVal        : str | None       = RobotRecord.get("speed")
    EnduranceVal    : str | None       = RobotRecord.get("endurance")
    ManipulatorsVal : str | None       = RobotRecord.get("manipulators")
    CostVal         : str | None       = RobotRecord.get("costDisplay") or (f"Cr {RobotRecord.get('costCredits'):,}" if (RobotRecord.get("costCredits") is not None) else None)
    SkillsList      : list[str]        = RobotRecord.get("skills", [])
    AttacksList     : list[Typing.Any] = RobotRecord.get("attacks", [])
    TraitsList      : list[str]        = RobotRecord.get("traits", [])
    SoftwareList    : list[str]        = RobotRecord.get("software", [])
    OptionsList     : list[str]        = RobotRecord.get("options", [])
    EntriesHTML     : str              = RenderEntries(RobotRecord.get("entries", []))
    SubheaderSuffix : str              = f", TL {TechLevelVal}" if (TechLevelVal is not None) else ""

    GridFields: list[str] = []
    if HitsVal is not None:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Hits:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(HitsVal))}</span></div>")

    if LocomotionVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Locomotion:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(LocomotionVal))}</span></div>")

    if SpeedVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Speed:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(SpeedVal))}</span></div>")

    if EnduranceVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Endurance:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(EnduranceVal))}</span></div>")

    if CostVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Cost:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(CostVal)}</span></div>")

    if ChassisVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Chassis:</span> <span class=\"CompendiumFieldValue TextWarm\">{HTMLLibrary.escape(str(ChassisVal))}</span></div>")

    if BrainVal:
        GridFields.append(f"<div class=\"CompendiumCardField\"><span class=\"CompendiumFieldLabel\">Programming:</span> <span class=\"CompendiumFieldValue TextBlue\">{HTMLLibrary.escape(str(BrainVal))}</span></div>")

    GridHTML         : str = f"<div class=\"CompendiumCardGrid\">{''.join(GridFields)}</div>" if GridFields else ""
    SkillsHTML       : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Skills:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(', '.join(SkillsList))}</span></div>" if SkillsList else ""
    AttacksJoined    : str = ", ".join([str(A) if isinstance(A, str) else f"{A.get('name', '')} ({A.get('damage', '')})".strip() for A in AttacksList])
    AttacksHTML      : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Attacks:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(AttacksJoined)}</span></div>" if AttacksJoined else ""
    ManipulatorsHTML : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Manipulators:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(str(ManipulatorsVal))}</span></div>" if ManipulatorsVal else ""
    TraitsHTML       : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Traits:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(', '.join(TraitsList))}</span></div>" if TraitsList else ""
    SoftwareHTML     : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Software:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(', '.join(SoftwareList))}</span></div>" if SoftwareList else ""
    OptionsHTML      : str = f"<div class=\"CompendiumCardTraits\"><span class=\"CompendiumFieldLabel\">Options:</span> <span class=\"CompendiumFieldValue\">{HTMLLibrary.escape(', '.join(OptionsList))}</span></div>" if OptionsList else ""

    SourceBadgeHTML : str = FormatSourcePageBadge(SourceCode, PageNumber, NameValue)
    CardHTML        : str = f"<div class=\"CompendiumStatCard\"><div class=\"CompendiumCardHeader\"><div class=\"CompendiumCardTitle\">{HTMLLibrary.escape(NameValue)}</div>{SourceBadgeHTML}</div><div class=\"CompendiumCardSubheader\">Robot{HTMLLibrary.escape(SubheaderSuffix)}</div>{GridHTML}{SkillsHTML}{AttacksHTML}{ManipulatorsHTML}{TraitsHTML}{SoftwareHTML}{OptionsHTML}{EntriesHTML}</div>"
    return Responses.HTMLResponse(content = CardHTML)

@Router.get("/MGT2E/Rules/{RuleName:path}/Partial", response_class = Responses.HTMLResponse)
async def GetRule(RuleName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    RuleRecord: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetRuleData(RuleName, Source = Source)
    if RuleRecord is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Rule not found")

    NameValue     : str              = RuleRecord.get("name", "")
    SourceCode    : str              = RuleRecord.get("source", "")
    PageNumber    : int | str        = RuleRecord.get("page", "-")
    CategoryValue : str              = RuleRecord.get("category", "")
    RawEntries    : list[Typing.Any] = RuleRecord.get("entries", [])
    SubheaderHTML : str              = f"<div class=\"CompendiumCardSubheader\">{HTMLLibrary.escape(CategoryValue)}</div>" if CategoryValue else ""
    BodyHTML      : str              = RenderEntries(RawEntries)

    SourceBadgeHTML : str = FormatSourcePageBadge(SourceCode, PageNumber, NameValue)
    CardHTML        : str = f"<div class=\"CompendiumStatCard\"><div class=\"CompendiumCardHeader\"><div class=\"CompendiumCardTitle\">{HTMLLibrary.escape(NameValue)}</div>{SourceBadgeHTML}</div>{SubheaderHTML}{BodyHTML}</div>"
    return Responses.HTMLResponse(content = CardHTML)

@Router.get("/MGT2E/Search/Partial", response_class = Responses.HTMLResponse)
async def SearchCompendium(Query: str = FastAPI.Query(default = ""), Category: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.HTMLResponse:
    TrimmedQuery    : str = Query.strip()
    TrimmedCategory : str = Category.strip() if Category else ""
    if (not TrimmedQuery) and (not TrimmedCategory):
        return Responses.HTMLResponse(content = "<div class=\"CompendiumEmptyState\">Enter search terms to find Traveller 2E rules, items, careers, or ships.</div>")

    CategoryTitlesMap: dict[str, str] = {
        "items"     : "Gear",
        "gear"      : "Gear",
        "careers"   : "Careers",
        "starships" : "Spacecraft",
        "spacecraft": "Spacecraft",
        "ships"     : "Spacecraft",
        "vehicles"  : "Vehicles",
        "robots"    : "Robots",
        "species"   : "Species",
        "skills"    : "Skills",
        "psionics"  : "Psionics",
        "bestiary"  : "Bestiary",
        "tables"    : "Tables",
        "worlds"    : "Worlds",
        "rules"     : "Rules"
    }

    HeaderTitle   : str                                    = f"Search Results for \"{HTMLLibrary.escape(TrimmedQuery)}\"" if TrimmedQuery else CategoryTitlesMap.get(TrimmedCategory.lower(), TrimmedCategory.capitalize())
    LimitVal      : int                                    = 2500 if TrimmedCategory else 30
    SearchResults : dict[str, list[dict[str, Typing.Any]]] = ExternalMGT2EToolsService.SearchCompendium(QueryText = TrimmedQuery, CategoryFilter = TrimmedCategory if TrimmedCategory else None, ResultLimit = LimitVal)

    HTMLParts: list[str] = [
        f"<div class=\"CompendiumSearchResultsHeader\">{HeaderTitle}</div><div class=\"CompendiumSearchResultsList\">"
    ]
    TotalFound: int = 0

    for ItemRecord in SearchResults.get("Items", []):
        TotalFound += 1
        ItemName : str = ItemRecord.get("name", "")
        Source   : str = ItemRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Item\" data-entity-name=\"{HTMLLibrary.escape(ItemName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(ItemName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for CareerRecord in SearchResults.get("Careers", []):
        TotalFound += 1
        CareerName : str = CareerRecord.get("name", "")
        Source     : str = CareerRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Career\" data-entity-name=\"{HTMLLibrary.escape(CareerName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(CareerName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for SkillRecord in SearchResults.get("Skills", []):
        TotalFound += 1
        SkillName : str = SkillRecord.get("name", "")
        Source    : str = SkillRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Skill\" data-entity-name=\"{HTMLLibrary.escape(SkillName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(SkillName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for ShipRecord in SearchResults.get("Starships", []):
        TotalFound += 1
        ShipName : str = ShipRecord.get("name", "")
        Source   : str = ShipRecord.get("source", "HG")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Starship\" data-entity-name=\"{HTMLLibrary.escape(ShipName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(ShipName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for VehRecord in SearchResults.get("Vehicles", []):
        TotalFound += 1
        VehName : str = VehRecord.get("name", "")
        Source  : str = VehRecord.get("source", "VHB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Vehicle\" data-entity-name=\"{HTMLLibrary.escape(VehName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(VehName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for RobotRecord in SearchResults.get("Robots", []):
        TotalFound += 1
        RobotName : str = RobotRecord.get("name", "")
        Source    : str = RobotRecord.get("source", "RHB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Robot\" data-entity-name=\"{HTMLLibrary.escape(RobotName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(RobotName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for SpecRecord in SearchResults.get("Species", []):
        TotalFound += 1
        SpecName : str = SpecRecord.get("name", "")
        Source   : str = SpecRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Species\" data-entity-name=\"{HTMLLibrary.escape(SpecName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(SpecName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for RuleRecord in SearchResults.get("Rules", []):
        TotalFound += 1
        RuleName : str = RuleRecord.get("name", "")
        Source   : str = RuleRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Rule\" data-entity-name=\"{HTMLLibrary.escape(RuleName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(RuleName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for PsiRecord in SearchResults.get("Psionics", []):
        TotalFound += 1
        PsiName : str = PsiRecord.get("name", "")
        Source  : str = PsiRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Psionic\" data-entity-name=\"{HTMLLibrary.escape(PsiName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(PsiName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for CreatureRecord in SearchResults.get("Bestiary", []):
        TotalFound += 1
        CreatureName : str = CreatureRecord.get("name", "")
        Source       : str = CreatureRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Bestiary\" data-entity-name=\"{HTMLLibrary.escape(CreatureName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(CreatureName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for TableRecord in SearchResults.get("Tables", []):
        TotalFound += 1
        TableName : str = TableRecord.get("name", "")
        Source    : str = TableRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"Table\" data-entity-name=\"{HTMLLibrary.escape(TableName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(TableName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    for WorldRecord in SearchResults.get("Worlds", []):
        TotalFound += 1
        WorldName : str = WorldRecord.get("name", "")
        Source    : str = WorldRecord.get("source", "CRB")
        HTMLParts.append(f"<button type=\"button\" class=\"CompendiumSearchResultItem\" data-entity-type=\"World\" data-entity-name=\"{HTMLLibrary.escape(WorldName)}\" data-entity-source=\"{HTMLLibrary.escape(Source)}\"><span class=\"CompendiumResultTitle\">{HTMLLibrary.escape(WorldName)}</span><span class=\"CompendiumResultBadge\">{HTMLLibrary.escape(Source)}</span></button>")

    if TotalFound == 0:
        HTMLParts.append("<div class=\"CompendiumEmptyState\">No compendium records found matching query.</div>")

    HTMLParts.append("</div>")
    FinalHTML: str = "".join(HTMLParts)
    return Responses.HTMLResponse(content = FinalHTML)

@Router.get("/MGT2E/Dataset/{Category}", response_class = Responses.JSONResponse)
async def GetDatasetJSON(Category: str, CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.JSONResponse:
    Records: list[dict[str, Typing.Any]] = ExternalMGT2EToolsService.GetCategoryDataset(Category)
    return Responses.JSONResponse(content = {"Category": Category, "Count": len(Records), "Records": Records})

@Router.get("/MGT2E/Lookup", response_class = Responses.JSONResponse)
async def SearchLookupJSON(Query: str = FastAPI.Query(...), Category: Typing.Optional[str] = FastAPI.Query(default = None), Limit: int = FastAPI.Query(default = 5, ge = 1, le = 50), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.JSONResponse:
    SearchResults: dict[str, Typing.Any] = ExternalMGT2EToolsService.SearchLookup(QueryText = Query, CategoryFilter = Category, ResultLimit = Limit)
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served MGT2E Lookup Search: Query=\"{Query}\", Category=\"{Category}\"")
    return Responses.JSONResponse(content = SearchResults)

@Router.get("/MGT2E/Lookup/{Category}/{EntityName:path}", response_class = Responses.JSONResponse)
async def GetLookupJSON(Category: str, EntityName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.JSONResponse:
    CanonicalCategory: Typing.Optional[str] = ExternalMGT2EToolsService.ResolveCanonicalCategory(Category)
    if CanonicalCategory is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Unknown MGT2E Library category")

    Record: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetExactEntityLookup(CanonicalCategory, EntityName, Source = Source)
    if Record is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Compendium entry not found")

    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served MGT2E Exact Lookup: Category=\"{CanonicalCategory}\", Name=\"{EntityName}\", Source=\"{Source}\"")
    return Responses.JSONResponse(content = Record)

@Router.get("/MGT2E/Hover/{Category}/{EntityName:path}", response_class = Responses.JSONResponse)
async def GetHoverJSON(Category: str, EntityName: str, Source: Typing.Optional[str] = FastAPI.Query(default = None), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.JSONResponse:
    Record: dict[str, Typing.Any] | None = ExternalMGT2EToolsService.GetHoverPreview(Category, EntityName, Source = Source)
    if Record is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Compendium entry not found")
    return Responses.JSONResponse(content = {"Category": Category, "Record": Record})

@Router.get("/MGT2E/Search", response_class = Responses.JSONResponse)
async def SearchJSON(Query: str = FastAPI.Query(default = ""), Category: Typing.Optional[str] = FastAPI.Query(default = None), Limit: int = FastAPI.Query(default = 50, ge = 1, le = 500), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.JSONResponse:
    Results: dict[str, list[dict[str, Typing.Any]]] = ExternalMGT2EToolsService.SearchCompendium(QueryText = Query, CategoryFilter = Category, ResultLimit = Limit)
    return Responses.JSONResponse(content = Results)

@Router.get("/MGT2E/Search/Full", response_class = Responses.JSONResponse)
async def SearchFullJSON(Query: str = FastAPI.Query(default = ""), Categories: Typing.Optional[str] = FastAPI.Query(default = None), Sources: Typing.Optional[str] = FastAPI.Query(default = None), IncludeBody: bool = FastAPI.Query(default = False), Offset: int = FastAPI.Query(default = 0, ge = 0), Limit: int = FastAPI.Query(default = 100, ge = 1, le = 500), CurrentUser: User.User = FastAPI.Depends(RoleBasedAccessControl.RequireGuildMember)) -> Responses.JSONResponse:
    CategoryList : list[str] | None      = [C.strip() for C in Categories.split(",") if C.strip()] if Categories else None
    SourceList   : list[str] | None      = [S.strip() for S in Sources.split(",") if S.strip()] if Sources else None
    Payload      : dict[str, Typing.Any] = ExternalMGT2EToolsService.SearchCompendiumFull(QueryText = Query, Categories = CategoryList, Sources = SourceList, IncludeBody = IncludeBody, Offset = Offset, Limit = Limit)
    return Responses.JSONResponse(content = Payload)

def SerializeSublist(SublistRow: CompendiumSublist.CompendiumSublist) -> dict[str, Typing.Any]:
    ParsedItems: list[dict[str, Typing.Any]] = list(SublistRow.ItemsJSON) if isinstance(SublistRow.ItemsJSON, list) else []
    return {
        "ID"       : str(SublistRow.ID),
        "Name"     : SublistRow.Name,
        "IsActive" : SublistRow.IsActive,
        "Items"    : ParsedItems,
        "UpdatedAt": SublistRow.UpdatedAt.isoformat() if SublistRow.UpdatedAt else ""
    }

@Router.get("/MGT2E/Sublists", response_class = Responses.JSONResponse)
async def GetSublists(CurrentUser: Typing.Optional[User.User] = FastAPI.Depends(RoleBasedAccessControl.GetCurrentUser), DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase)) -> Responses.JSONResponse:
    if CurrentUser is None:
        return Responses.JSONResponse(content = {"Authenticated": False, "Active": None, "Saved": []})

    Statement : SQLAlchemy.Select[tuple[CompendiumSublist.CompendiumSublist]] = SQLAlchemy.select(CompendiumSublist.CompendiumSublist).where(CompendiumSublist.CompendiumSublist.OwnerID == CurrentUser.ID).order_by(CompendiumSublist.CompendiumSublist.UpdatedAt.desc())
    Result                                                                    = await DatabaseSession.execute(Statement)
    Rows      : list[CompendiumSublist.CompendiumSublist]                     = list(Result.scalars().all())
    ActiveRow : dict[str, Typing.Any] | None                                  = None
    SavedRows : list[dict[str, Typing.Any]]                                   = []

    for Row in Rows:
        Serialized: dict[str, Typing.Any] = SerializeSublist(Row)
        if Row.IsActive and (ActiveRow is None):
            ActiveRow = Serialized

        elif not Row.IsActive:
            SavedRows.append(Serialized)

    return Responses.JSONResponse(content = {"Authenticated": True, "Active": ActiveRow, "Saved": SavedRows})

@Router.put("/MGT2E/Sublists/Active", response_class = Responses.JSONResponse)
async def SaveActiveSublist(Payload: CompendiumSchemas.CompendiumSublistActiveRequest, CurrentUser: Typing.Optional[User.User] = FastAPI.Depends(RoleBasedAccessControl.GetCurrentUser), DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase)) -> Responses.JSONResponse:
    if CurrentUser is None:
        raise FastAPI.HTTPException(status_code = 401, detail = "Authentication required")

    Statement  = SQLAlchemy.select(CompendiumSublist.CompendiumSublist).where((CompendiumSublist.CompendiumSublist.OwnerID == CurrentUser.ID) & (CompendiumSublist.CompendiumSublist.IsActive == True))
    Result     = await DatabaseSession.execute(Statement)
    Existing   = Result.scalar_one_or_none()
    ItemsValue = [Item.model_dump() for Item in Payload.Items]
    CleanName  = Payload.Name.strip() or "Active Sublist"

    if Existing is not None:
        Existing.Name      = CleanName
        Existing.ItemsJSON = ItemsValue
        Existing.UpdatedAt = DateTime.datetime.now(DateTime.UTC)
        TargetRow          = Existing

    else:
        TargetRow = CompendiumSublist.CompendiumSublist(OwnerID = CurrentUser.ID, Name = CleanName, IsActive = True, ItemsJSON = ItemsValue)
        DatabaseSession.add(TargetRow)

    await DatabaseSession.commit()
    await DatabaseSession.refresh(TargetRow)
    return Responses.JSONResponse(content = SerializeSublist(TargetRow))

@Router.post("/MGT2E/Sublists", response_class = Responses.JSONResponse)
async def SaveNamedSublist(Payload: CompendiumSchemas.CompendiumSublistSaveRequest, CurrentUser: Typing.Optional[User.User] = FastAPI.Depends(RoleBasedAccessControl.GetCurrentUser), DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase)) -> Responses.JSONResponse:
    if CurrentUser is None:
        raise FastAPI.HTTPException(status_code = 401, detail = "Authentication required")

    CleanName : str = Payload.Name.strip()
    if not CleanName:
        raise FastAPI.HTTPException(status_code = 400, detail = "Sublist name cannot be empty")

    Statement  = SQLAlchemy.select(CompendiumSublist.CompendiumSublist).where((CompendiumSublist.CompendiumSublist.OwnerID == CurrentUser.ID) & (CompendiumSublist.CompendiumSublist.IsActive == False) & (CompendiumSublist.CompendiumSublist.Name == CleanName))
    Result     = await DatabaseSession.execute(Statement)
    Existing   = Result.scalar_one_or_none()
    ItemsValue = [Item.model_dump() for Item in Payload.Items]

    if Existing is not None:
        Existing.ItemsJSON = ItemsValue
        Existing.UpdatedAt = DateTime.datetime.now(DateTime.UTC)
        TargetRow          = Existing

    else:
        TargetRow = CompendiumSublist.CompendiumSublist(OwnerID = CurrentUser.ID, Name = CleanName, IsActive = False, ItemsJSON = ItemsValue)
        DatabaseSession.add(TargetRow)

    await DatabaseSession.commit()
    await DatabaseSession.refresh(TargetRow)
    return Responses.JSONResponse(content = SerializeSublist(TargetRow))

@Router.delete("/MGT2E/Sublists/{SublistID}", response_class = Responses.JSONResponse)
async def DeleteNamedSublist(SublistID: str, CurrentUser: Typing.Optional[User.User] = FastAPI.Depends(RoleBasedAccessControl.GetCurrentUser), DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase)) -> Responses.JSONResponse:
    if CurrentUser is None:
        raise FastAPI.HTTPException(status_code = 401, detail = "Authentication required")

    Statement = SQLAlchemy.select(CompendiumSublist.CompendiumSublist).where((CompendiumSublist.CompendiumSublist.ID == SublistID) & (CompendiumSublist.CompendiumSublist.OwnerID == CurrentUser.ID) & (CompendiumSublist.CompendiumSublist.IsActive == False))
    Result    = await DatabaseSession.execute(Statement)
    Existing  = Result.scalar_one_or_none()
    if Existing is None:
        raise FastAPI.HTTPException(status_code = 404, detail = "Saved sublist not found")

    await DatabaseSession.delete(Existing)
    await DatabaseSession.commit()
    return Responses.JSONResponse(content = {"Deleted": True, "ID": SublistID})
