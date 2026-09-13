import datetime                                     as DateTime
import typing                                       as Typing
import fastapi                                      as FastAPI
import fastapi.responses                            as Responses
import pydantic                                     as Pydantic
import sqlalchemy                                   as SQLAlchemy
import sqlalchemy.ext.asyncio                       as AsyncIO
import Server.Authentication.RoleBasedAccessControl as RoleBasedAccessControl
import Server.Config                                as Config
import Server.Database                              as Database
import Server.Models.ServerSettings                 as ServerSettings
import Server.Models.User                           as User
import Server.Services.DebugService                 as Debug

INTERNAL_PREFIX              : str               = Config.GLOBAL_SETTINGS.INTERNAL_ROUTE_PREFIX.rstrip("/")
Router                       : FastAPI.APIRouter = FastAPI.APIRouter(prefix = f"{INTERNAL_PREFIX}/Servers", tags = ["Server Settings"])
DEFAULT_MACRO_MASTER_ROLENAME: str               = "Macro Master"

class ServerSettingsSaveRequest(Pydantic.BaseModel):
    MacroMasterRoleID   : Typing.Optional[str] = None
    MacroMasterRoleName : str                  = DEFAULT_MACRO_MASTER_ROLENAME

def NormalizeMasterRoleName(RawRoleName: Typing.Optional[str]) -> str:
    if (RawRoleName is None) or (not RawRoleName.strip()):
        return DEFAULT_MACRO_MASTER_ROLENAME

    return RawRoleName.strip()

def SerializeServerSettings(SettingsRecord: ServerSettings.ServerSettings) -> dict[str, Typing.Any]:
    return {
        "GuildID"            : SettingsRecord.GuildID,
        "MacroMasterRoleID"  : SettingsRecord.MacroMasterRoleID,
        "MacroMasterRoleName": SettingsRecord.MacroMasterRoleName
    }

@Router.get("/{GuildID}/Settings", response_class = Responses.JSONResponse)
async def GetServerSettings(GuildID: str, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement                     = SQLAlchemy.select(ServerSettings.ServerSettings).where(ServerSettings.ServerSettings.GuildID == GuildID)
    QueryResult                        = await DatabaseSession.execute(QueryStatement)
    TargetSettings                     = QueryResult.scalars().first()
    CurrentTime    : DateTime.datetime = DateTime.datetime.now(DateTime.UTC)

    if (TargetSettings is None):
        TargetSettings = ServerSettings.ServerSettings(GuildID = GuildID, MacroMasterRoleID = None, MacroMasterRoleName = DEFAULT_MACRO_MASTER_ROLENAME, CreatedAt = CurrentTime, UpdatedAt = CurrentTime)
        DatabaseSession.add(TargetSettings)
        await DatabaseSession.commit()
        await DatabaseSession.refresh(TargetSettings)
        Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Initialized Default Server Settings: GuildID={GuildID}")

    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served Server Settings: GuildID={GuildID}")
    return Responses.JSONResponse(content = SerializeServerSettings(TargetSettings))

@Router.put("/{GuildID}/Settings", response_class = Responses.JSONResponse)
async def SaveServerSettings(GuildID: str, RequestPayload: ServerSettingsSaveRequest, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement                     = SQLAlchemy.select(ServerSettings.ServerSettings).where(ServerSettings.ServerSettings.GuildID == GuildID)
    QueryResult                        = await DatabaseSession.execute(QueryStatement)
    TargetSettings                     = QueryResult.scalars().first()
    CurrentTime    : DateTime.datetime = DateTime.datetime.now(DateTime.UTC)
    RoleNameValue  : str               = NormalizeMasterRoleName(RequestPayload.MacroMasterRoleName)

    if (TargetSettings is not None):
        TargetSettings.MacroMasterRoleID   = RequestPayload.MacroMasterRoleID
        TargetSettings.MacroMasterRoleName = RoleNameValue
        TargetSettings.UpdatedAt           = CurrentTime
        Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Updated Server Settings: GuildID={GuildID}")

    else:
        TargetSettings = ServerSettings.ServerSettings(GuildID = GuildID, MacroMasterRoleID = RequestPayload.MacroMasterRoleID, MacroMasterRoleName = RoleNameValue, CreatedAt = CurrentTime, UpdatedAt = CurrentTime)
        DatabaseSession.add(TargetSettings)
        Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Created Server Settings: GuildID={GuildID}")

    await DatabaseSession.commit()
    await DatabaseSession.refresh(TargetSettings)
    return Responses.JSONResponse(content = SerializeServerSettings(TargetSettings))
