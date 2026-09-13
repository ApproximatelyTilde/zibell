import contextlib                              as ContextLibrary
import ExportStaticCompendium                  as StaticCompendiumExporter
import fastapi                                 as FastAPI
import fastapi.middleware.cors                 as CORSMiddleware
import fastapi.middleware.gzip                 as GZipMiddleware
import fastapi.responses                       as Responses
import fastapi.staticfiles                     as StaticFiles
import os                                      as OperatingSystem
import typing                                  as Typing
import uvicorn                                 as Uvicorn
import Server.Config                           as Config
import Server.Database                         as Database
import Server.Routers                          as Routers
import Server.Services.DebugService            as Debug
import Server.Services.RealtimeEventService    as RealtimeEvent
import Server.Services.SourceBadgeService      as SourceBadge
import Server.Services.TemplateRendererService as TemplateRenderer

DEFAULT_MAX_BODY_SIZE_BYTES: int = 25 * 1024 * 1024

@ContextLibrary.asynccontextmanager
async def ApplicationLifespan(AppInstance: FastAPI.FastAPI) -> Typing.AsyncGenerator[None, None]:
    Debug.ConfigureAccessLogging()
    SourceBadge.SynchronizeSourceBadgeStylesheet()
    StaticCompendiumExporter.EnsureExported()
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Synchronizing Database Tables: Environment={Config.GLOBAL_SETTINGS.ENVIRONMENT}")
    async with Database.ASYNC_ENGINE.begin() as DatabaseConnection:
        await DatabaseConnection.run_sync(Database.Base.metadata.create_all)

    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = "Database Schema Initialized and Ready")

    yield
    RealtimeEvent.GLOBAL_REALTIME_EVENT_SERVICE.CloseAll()
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = "Database Engine Disposed on Shutdown")
    await Database.ASYNC_ENGINE.dispose()

APPLICATION_SERVICE  : FastAPI.FastAPI   = FastAPI.FastAPI(title = "zibell Application Service", version = "1.0.0", lifespan = ApplicationLifespan, max_body_size = DEFAULT_MAX_BODY_SIZE_BYTES)
ALLOWED_CORS_ORIGINS : Typing.List[str]  = Config.GLOBAL_SETTINGS.GetCORSAllowedOrigins()
if ALLOWED_CORS_ORIGINS:
    APPLICATION_SERVICE.add_middleware(CORSMiddleware.CORSMiddleware, allow_origins = ALLOWED_CORS_ORIGINS, allow_credentials = True, allow_methods = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], allow_headers = ["*"], expose_headers = ["HX-Trigger", "HX-Trigger-After-Settle", "HX-Trigger-After-Swap", "HX-Redirect", "HX-Refresh", "HX-Reswap", "HX-Retarget", "HX-Reselect"])

APPLICATION_SERVICE.add_middleware(GZipMiddleware.GZipMiddleware, minimum_size = 500)

@APPLICATION_SERVICE.middleware("http")
async def ApplyAssetCacheHeaders(Request: FastAPI.Request, CallNext: Typing.Callable[[FastAPI.Request], Typing.Awaitable[Responses.Response]]) -> Responses.Response:
    Response    : Responses.Response = await CallNext(Request)
    RequestPath : str                = Request.url.path
    if RequestPath.startswith(("/Style/", "/Script/", "/Graphic/", "/Image/", "/Font/", "/Resources/", "/External/")):
        if Request.query_params.get("v"):
            Response.headers["Cache-Control"] = "public, max-age=31536000, immutable"

        elif RequestPath.startswith("/Script/"):
            Response.headers["Cache-Control"] = "no-cache"

        elif "Cache-Control" not in Response.headers:
            Response.headers["Cache-Control"] = "public, max-age=86400"

    return Response
APPLICATION_SERVICE.include_router(Routers.AuthenticationAPIRouter)
APPLICATION_SERVICE.include_router(Routers.AuthenticationCallbackAPIRouter)
APPLICATION_SERVICE.include_router(Routers.AutomationAPIRouter)
APPLICATION_SERVICE.include_router(Routers.CharacterAPIRouter)
APPLICATION_SERVICE.include_router(Routers.StoryAPIRouter)
APPLICATION_SERVICE.include_router(Routers.EconomyAPIRouter)
APPLICATION_SERVICE.include_router(Routers.StorageAPIRouter)
APPLICATION_SERVICE.include_router(Routers.MailAPIRouter)
APPLICATION_SERVICE.include_router(Routers.PublicObjectAPIRouter)
APPLICATION_SERVICE.include_router(Routers.ToolsAPIRouter)
APPLICATION_SERVICE.include_router(Routers.DesktopWindowAPIRouter)
APPLICATION_SERVICE.include_router(Routers.CompendiumAPIRouter)
APPLICATION_SERVICE.include_router(Routers.CompendiumDataAPIRouter)
APPLICATION_SERVICE.include_router(Routers.CombatAPIRouter)
APPLICATION_SERVICE.include_router(Routers.AliasingAPIRouter)
APPLICATION_SERVICE.include_router(Routers.VariableAPIRouter)
APPLICATION_SERVICE.include_router(Routers.ServerSettingsAPIRouter)
APPLICATION_SERVICE.include_router(Routers.HealthAPIRouter)
@APPLICATION_SERVICE.get("/Style/{StylesheetName:path}", include_in_schema = False)
async def ServeVersionedStylesheet(StylesheetName: str) -> Responses.Response:
    StylesheetContent: str | None = TemplateRenderer.RenderStylesheet(StylesheetName)
    if StylesheetContent is None:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = "Stylesheet Not Found")

    return Responses.Response(content = StylesheetContent, media_type = "text/css")

APPLICATION_SERVICE.mount("/Style", StaticFiles.StaticFiles(directory = "Client/Resources/CSS"), name = "Style")
APPLICATION_SERVICE.mount("/Script", StaticFiles.StaticFiles(directory = "Client/Resources/JS"), name = "Script")
APPLICATION_SERVICE.mount("/Graphic", StaticFiles.StaticFiles(directory = "Client/Resources/SVG"), name = "Graphic")
APPLICATION_SERVICE.mount("/Image", StaticFiles.StaticFiles(directory = "Client/Resources/PNG"), name = "Image")
APPLICATION_SERVICE.mount("/Font", StaticFiles.StaticFiles(directory = "Client/Resources/WOFF2"), name = "Font")
APPLICATION_SERVICE.mount("/Resources", StaticFiles.StaticFiles(directory = "Client/Resources"), name = "Resources")
APPLICATION_SERVICE.mount("/External", StaticFiles.StaticFiles(directory = "Client/External"), name = "External")

@APPLICATION_SERVICE.get("/", response_class = Responses.HTMLResponse)
async def ServeDesktop(Request: FastAPI.Request) -> Responses.HTMLResponse:
    IndexPath = OperatingSystem.path.join("Client", "Index.html")
    if OperatingSystem.path.exists(IndexPath):
        Environment     : str  = Config.GLOBAL_SETTINGS.ENVIRONMENT
        InternalBaseURL : str  = Config.GLOBAL_SETTINGS.INTERNAL_BASE_URL.rstrip("/")
        CacheControl    : str  = Request.headers.get("cache-control", "").lower()
        Pragma          : str  = Request.headers.get("pragma", "").lower()
        IsHardReload    : bool = ("no-cache" in CacheControl) or ("no-cache" in Pragma)
        HTMLContent     : str  = TemplateRenderer.RenderTemplate("Index.html", {"Environment": Environment, "InternalBaseURL": InternalBaseURL, "IsHardReload": IsHardReload})
        Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Client Desktop Served: HardReload={IsHardReload}, Environment={Environment}")
        return Responses.HTMLResponse(content = HTMLContent, headers = {"Cache-Control": "no-cache"})

    Debug.LogMessage(Level = Debug.LogLevel.Error, Message = f"Client Desktop Missing: Path=\"{IndexPath}\"")
    raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = "Client Index File Not Found")

@APPLICATION_SERVICE.get("/characters/{CharacterID}", include_in_schema = False)
async def RedirectCharacterLink(CharacterID: str) -> Responses.RedirectResponse:
    CleanedID: str = CharacterID.strip()
    return Responses.RedirectResponse(url = f"/?CharacterID={CleanedID}", status_code = FastAPI.status.HTTP_303_SEE_OTHER)

@APPLICATION_SERVICE.get("/favicon.ico", include_in_schema = False)
async def ServeFavicon() -> Responses.FileResponse:
    FaviconPath: str = OperatingSystem.path.join("Client", "Resources", "favicon.ico")
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = "Favicon Asset Served to Client")
    return Responses.FileResponse(FaviconPath)

@APPLICATION_SERVICE.get("/apple-touch-icon.png", include_in_schema = False)
async def ServeAppleTouchIcon() -> Responses.FileResponse:
    AppleTouchIconPath: str = OperatingSystem.path.join("Client", "Resources", "apple-touch-icon.png")
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = "Apple Touch Icon Asset Served to Client")
    return Responses.FileResponse(AppleTouchIconPath)

@APPLICATION_SERVICE.get("/site.webmanifest", include_in_schema = False)
async def ServeWebManifest() -> Responses.FileResponse:
    ManifestPath: str = OperatingSystem.path.join("Client", "Resources", "site.webmanifest")
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = "Web Manifest Asset Served to Client")
    return Responses.FileResponse(ManifestPath, media_type = "application/manifest+json")

if (__name__ == "__main__"):
    Uvicorn.run("Main:APPLICATION_SERVICE", host = Config.GLOBAL_SETTINGS.HOST, port = Config.GLOBAL_SETTINGS.PORT, reload = False) # reload = (Config.GLOBAL_SETTINGS.ENVIRONMENT.lower() == "development")

