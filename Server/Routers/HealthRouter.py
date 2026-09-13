import typing                                       as Typing
import fastapi                                      as FastAPI
import fastapi.responses                            as Responses
import sqlalchemy                                   as SQLAlchemy
import sqlalchemy.ext.asyncio                       as AsyncIO
import Server.Authentication.RoleBasedAccessControl as RoleBasedAccessControl
import Server.Config                                as Config
import Server.Database                              as Database
import Server.Models.User                           as User
import Server.Services.DebugService                 as Debug

INTERNAL_PREFIX: str               = Config.GLOBAL_SETTINGS.INTERNAL_ROUTE_PREFIX.rstrip("/")
Router         : FastAPI.APIRouter = FastAPI.APIRouter(prefix = INTERNAL_PREFIX, tags = ["Health"])

@Router.get("/Health", response_class = Responses.JSONResponse)
async def CheckHealth(DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    try:
        await DatabaseSession.execute(SQLAlchemy.text("SELECT 1"))
        Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = "Service Health Check Passed")
        return Responses.JSONResponse(status_code = FastAPI.status.HTTP_200_OK, content = {"Status": "ok", "Service": "zibell", "Database": "ok"})

    except Exception as HealthError:
        Debug.LogMessage(Level = Debug.LogLevel.Error, Message = f"Service Health Check Failed: {type(HealthError).__name__}")
        return Responses.JSONResponse(status_code = FastAPI.status.HTTP_503_SERVICE_UNAVAILABLE, content = {"Status": "error", "Service": "zibell", "Database": "unavailable"})
