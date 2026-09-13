import hashlib                      as HashLibrary
import json                         as JavaScriptObjectNotation
import os                           as OperatingSystem
import re                           as RegularExpression
import typing                       as Typing
import fastapi.responses            as Responses
import jinja2                       as Jinja2
import Server.Config                as Config
import Server.Services.DebugService as Debug

PROJECT_ROOT_PATH         : str = OperatingSystem.path.dirname(OperatingSystem.path.dirname(OperatingSystem.path.dirname(OperatingSystem.path.abspath(__file__))))
CLIENT_DIRECTORY_PATH     : str = OperatingSystem.path.join(PROJECT_ROOT_PATH, "Client")
PARTIALS_DIRECTORY_PATH   : str = OperatingSystem.path.join(CLIENT_DIRECTORY_PATH, "Partials")
STYLESHEET_DIRECTORY_PATH : str = OperatingSystem.path.join(CLIENT_DIRECTORY_PATH, "Resources", "CSS")

ASSET_MOUNT_DIRECTORIES: dict[str, str] = {
    "/Style/"    : STYLESHEET_DIRECTORY_PATH,
    "/Script/"   : OperatingSystem.path.join(CLIENT_DIRECTORY_PATH, "Resources", "JS"),
    "/Graphic/"  : OperatingSystem.path.join(CLIENT_DIRECTORY_PATH, "Resources", "SVG"),
    "/Image/"    : OperatingSystem.path.join(CLIENT_DIRECTORY_PATH, "Resources", "PNG"),
    "/Font/"     : OperatingSystem.path.join(CLIENT_DIRECTORY_PATH, "Resources", "WOFF2"),
    "/Resources/": OperatingSystem.path.join(CLIENT_DIRECTORY_PATH, "Resources"),
    "/External/" : OperatingSystem.path.join(CLIENT_DIRECTORY_PATH, "External")
}

CRITICAL_PRELOAD_IMAGE_PATHS: list[str] = [
    "/Image/Computer.png",
    "/Graphic/Zibell.svg"
]

DEFERRED_PRELOAD_IMAGE_PATHS: list[str] = [
    "/Graphic/WindowButton/Iconify.svg",
    "/Graphic/WindowButton/Pin.svg",
    "/Graphic/WindowButton/Resize.svg",
    "/Graphic/LoginManagerButton/NetworkLogin.svg",
    "/Graphic/LoginManagerButton/LocalLogin.svg",
    "/Graphic/Check.svg",
    "/Graphic/Cross.svg",
    "/Graphic/Delete.svg",
    "/Graphic/DocumentR.svg",
    "/Graphic/Download.svg",
    "/Graphic/Filter.svg",
    "/Graphic/HideItem.svg",
    "/Graphic/Options.svg",
    "/Graphic/Override.svg",
    "/Graphic/PlayPause.svg",
    "/Graphic/Plus.svg",
    "/Graphic/Protect.svg",
    "/Graphic/Save.svg",
    "/Graphic/Search.svg",
    "/Graphic/Share.svg",
    "/Graphic/ShowItem.svg",
    "/Graphic/SmallCross.svg",
    "/Graphic/Sort.svg",
    "/Graphic/Star.svg",
    "/Graphic/Attunement/Background.svg",
    "/Graphic/Attunement/Foreground.svg",
    "/Graphic/Clock/Background.svg",
    "/Graphic/Clock/HandHour.svg",
    "/Graphic/Clock/HandMinute.svg",
    "/Graphic/Mail/Frame0.svg",
    "/Graphic/Mail/Frame1.svg",
    "/Graphic/Mail/Frame2.svg",
    "/Graphic/Proficiency/Background.svg",
    "/Graphic/Proficiency/ForegroundFull.svg",
    "/Graphic/Proficiency/ForegroundHalf.svg",
    "/Graphic/SpellSlot/NormalBackground.svg",
    "/Graphic/SpellSlot/NormalForeground.svg",
    "/Graphic/SpellSlot/PactBackground.svg",
    "/Graphic/SpellSlot/PactForeground.svg",
    "/Graphic/StatusIndicator/Online.svg",
    "/Graphic/StatusIndicator/Idle.svg",
    "/Graphic/StatusIndicator/DoNotDisturb.svg",
    "/Graphic/Admonition/Attention.svg",
    "/Graphic/Admonition/Caution.svg",
    "/Graphic/Admonition/Danger.svg",
    "/Graphic/Admonition/Error.svg",
    "/Graphic/Admonition/Hint.svg",
    "/Graphic/Admonition/Important.svg",
    "/Graphic/Admonition/Note.svg",
    "/Graphic/Admonition/Tip.svg",
    "/Graphic/Admonition/Warning.svg"
]

CSS_LOCAL_URL_PATTERN      : RegularExpression.Pattern[str] = RegularExpression.compile(r"url\(\s*([\"']?)(/(?:Image|Graphic|Font)/[^\"')]+)\1\s*\)")
ASSET_HASH_CACHE           : dict[str, str]                 = {}
VERSIONED_STYLESHEET_CACHE : dict[str, str]                 = {}

def ResolveAssetPath(PublicURL: str) -> str | None:
    CleanURL: str = PublicURL.split("?", 1)[0]
    for Prefix, DirectoryPath in ASSET_MOUNT_DIRECTORIES.items():
        if CleanURL.startswith(Prefix):
            RelativePath: str = CleanURL[len(Prefix):]
            return OperatingSystem.path.join(DirectoryPath, RelativePath)

    return None

def ComputeAssetHash(PublicURL: str) -> str:
    IsDevelopment: bool = (Config.GLOBAL_SETTINGS.ENVIRONMENT.lower() == "development")
    if (not IsDevelopment) and (PublicURL in ASSET_HASH_CACHE):
        return ASSET_HASH_CACHE[PublicURL]

    FilePath: str | None = ResolveAssetPath(PublicURL)
    if (FilePath is None) or (not OperatingSystem.path.isfile(FilePath)):
        return ""

    Hasher = HashLibrary.sha256()
    with open(FilePath, "rb") as FileHandle:
        while True:
            Chunk: bytes = FileHandle.read(65536)
            if not Chunk:
                break

            Hasher.update(Chunk)

    Digest: str                 = Hasher.hexdigest()[:8]
    ASSET_HASH_CACHE[PublicURL] = Digest
    return Digest

def AssetURL(PublicURL: str) -> str:
    CleanURL : str = PublicURL.split("?", 1)[0]
    Digest   : str = ComputeAssetHash(CleanURL)
    if Digest:
        return f"{CleanURL}?v={Digest}"

    return CleanURL

def BuildPreloadManifest() -> str:
    ManifestPayload: dict[str, list[str]] = {
        "Critical": [AssetURL(Path) for Path in CRITICAL_PRELOAD_IMAGE_PATHS],
        "Deferred": [AssetURL(Path) for Path in DEFERRED_PRELOAD_IMAGE_PATHS]
    }
    return JavaScriptObjectNotation.dumps(ManifestPayload)

def ReplaceStylesheetURL(MatchObject: RegularExpression.Match[str]) -> str:
    QuoteCharacter : str = MatchObject.group(1)
    RawURL         : str = MatchObject.group(2)
    VersionedURL   : str = AssetURL(RawURL)
    return f"url({QuoteCharacter}{VersionedURL}{QuoteCharacter})"

def RenderStylesheet(StylesheetName: str) -> str | None:
    IsDevelopment : bool = (Config.GLOBAL_SETTINGS.ENVIRONMENT.lower() == "development")
    if (not IsDevelopment) and (StylesheetName in VERSIONED_STYLESHEET_CACHE):
        return VERSIONED_STYLESHEET_CACHE[StylesheetName]

    BaseDirectory : str = OperatingSystem.path.realpath(STYLESHEET_DIRECTORY_PATH)
    CandidatePath : str = OperatingSystem.path.realpath(OperatingSystem.path.join(BaseDirectory, StylesheetName))
    if (not CandidatePath.startswith(BaseDirectory + OperatingSystem.sep)) or (not OperatingSystem.path.isfile(CandidatePath)):
        return None

    with open(CandidatePath, "r", encoding = "utf-8") as FileHandle:
        RawContent: str = FileHandle.read()

    RewrittenContent: str = CSS_LOCAL_URL_PATTERN.sub(ReplaceStylesheetURL, RawContent)
    if not IsDevelopment:
        VERSIONED_STYLESHEET_CACHE[StylesheetName] = RewrittenContent

    return RewrittenContent

JINJA_ENVIRONMENT        : Jinja2.Environment = Jinja2.Environment(loader = Jinja2.FileSystemLoader(PARTIALS_DIRECTORY_PATH), autoescape = Jinja2.select_autoescape(["html", "xml"]), trim_blocks = True, lstrip_blocks = True)
CLIENT_JINJA_ENVIRONMENT : Jinja2.Environment = Jinja2.Environment(loader = Jinja2.FileSystemLoader(CLIENT_DIRECTORY_PATH), autoescape = Jinja2.select_autoescape(["html", "xml"]), trim_blocks = True, lstrip_blocks = True)

JINJA_ENVIRONMENT.globals["InternalBaseURL"]              = Config.GLOBAL_SETTINGS.INTERNAL_BASE_URL.rstrip("/")
JINJA_ENVIRONMENT.globals["AssetURL"]                     = AssetURL
CLIENT_JINJA_ENVIRONMENT.globals["InternalBaseURL"]       = Config.GLOBAL_SETTINGS.INTERNAL_BASE_URL.rstrip("/")
CLIENT_JINJA_ENVIRONMENT.globals["AssetURL"]              = AssetURL
CLIENT_JINJA_ENVIRONMENT.globals["PreloadAssetManifest"]  = BuildPreloadManifest

def RenderTemplate(TemplateName: str, Context: Typing.Optional[Typing.Dict[str, Typing.Any]] = None) -> str:
    TemplateContext : Typing.Dict[str, Typing.Any] = Context if (Context is not None) else ({})
    ClientTemplate  : Jinja2.Template              = CLIENT_JINJA_ENVIRONMENT.get_template(TemplateName)
    RenderedContent : str                          = ClientTemplate.render(TemplateContext)
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Rendered Client Template: \"{TemplateName}\" ({len(RenderedContent)} Characters)")
    return RenderedContent

def RenderPartial(PartialName: str, Context: Typing.Optional[Typing.Dict[str, Typing.Any]] = None) -> str:
    TemplateContext : Typing.Dict[str, Typing.Any] = Context if (Context is not None) else ({})
    PartialTemplate : Jinja2.Template              = JINJA_ENVIRONMENT.get_template(PartialName)
    RenderedContent : str                          = PartialTemplate.render(TemplateContext)
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Rendered Template Partial: \"{PartialName}\" ({len(RenderedContent)} Characters)")
    return RenderedContent

def RenderPartialResponse(PartialName: str, Context: Typing.Optional[Typing.Dict[str, Typing.Any]] = None, StatusCode: int = 200, Headers: Typing.Optional[Typing.Dict[str, str]] = None) -> Responses.HTMLResponse:
    RenderedContent: str = RenderPartial(PartialName, Context)
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served Partial Response: \"{PartialName}\" (Status={StatusCode})")
    return Responses.HTMLResponse(content = RenderedContent, status_code = StatusCode, headers = Headers)
