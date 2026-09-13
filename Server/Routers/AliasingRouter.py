import datetime                                     as DateTime
import typing                                       as Typing
import fastapi                                      as FastAPI
import fastapi.responses                            as Responses
import pydantic                                     as Pydantic
import sqlalchemy                                   as SQLAlchemy
import sqlalchemy.ext.asyncio                       as AsyncIO
import sqlalchemy.orm.attributes                    as Attributes
import Server.Authentication.RoleBasedAccessControl as RoleBasedAccessControl
import Server.Config                                as Config
import Server.Database                              as Database
import Server.Models.Aliasing                       as Aliasing
import Server.Models.User                           as User
import Server.Services.DebugService                 as Debug

INTERNAL_PREFIX: str               = Config.GLOBAL_SETTINGS.INTERNAL_ROUTE_PREFIX.rstrip("/")
Router         : FastAPI.APIRouter = FastAPI.APIRouter(prefix = INTERNAL_PREFIX, tags = ["Snippets"])

class SnippetCreateRequest(Pydantic.BaseModel):
    Name            : str
    Content         : str
    Scope           : str
    OwnerID         : Typing.Optional[str] = None
    ServerID        : Typing.Optional[str] = None
    CollaboratorIDs : list[str]            = Pydantic.Field(default_factory = list)

class SnippetUpdateRequest(Pydantic.BaseModel):
    Name            : Typing.Optional[str]       = None
    Content         : Typing.Optional[str]       = None
    CollaboratorIDs : Typing.Optional[list[str]] = None

def SerializeSnippet(SnippetRecord: Aliasing.Snippet) -> dict[str, Typing.Any]:
    return {
        "ID"             : str(SnippetRecord.ID),
        "Name"           : SnippetRecord.Name,
        "Content"        : SnippetRecord.Content,
        "Scope"          : SnippetRecord.Scope,
        "OwnerID"        : SnippetRecord.OwnerID,
        "ServerID"       : SnippetRecord.ServerID,
        "CollaboratorIDs": SnippetRecord.CollaboratorIDs,
        "CreatedAt"      : SnippetRecord.CreatedAt.isoformat(),
        "UpdatedAt"      : SnippetRecord.UpdatedAt.isoformat()
    }

@Router.get("/Snippets", response_class = Responses.JSONResponse)
async def GetSnippets(Scope: str = FastAPI.Query(...), OwnerID: Typing.Optional[str] = FastAPI.Query(None), ServerID: Typing.Optional[str] = FastAPI.Query(None), DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    NormalizedScope: str = Scope.capitalize()
    if (NormalizedScope == "User"):
        if (OwnerID is None):
            raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_400_BAD_REQUEST, detail = "OwnerID is required when Scope is User")

        QueryStatement = SQLAlchemy.select(Aliasing.Snippet).where(Aliasing.Snippet.Scope == "User", Aliasing.Snippet.OwnerID == OwnerID)

    elif (NormalizedScope == "Server"):
        if (ServerID is None):
            raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_400_BAD_REQUEST, detail = "ServerID is required when Scope is Server")

        QueryStatement = SQLAlchemy.select(Aliasing.Snippet).where(Aliasing.Snippet.Scope == "Server", Aliasing.Snippet.ServerID == ServerID)

    else:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_400_BAD_REQUEST, detail = f"Invalid Scope '{Scope}'. Expected 'User' or 'Server'")

    QueryResult   = await DatabaseSession.execute(QueryStatement)
    FoundSnippets = list(QueryResult.scalars().all())
    ResultsList   = [SerializeSnippet(Record) for Record in FoundSnippets]
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served Snippets: Scope={NormalizedScope}, Count={len(ResultsList)}")
    return Responses.JSONResponse(content = ResultsList)

@Router.post("/Snippets", response_class = Responses.JSONResponse, status_code = FastAPI.status.HTTP_201_CREATED)
async def UpsertSnippet(RequestPayload: SnippetCreateRequest, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    NormalizedScope : str               = RequestPayload.Scope.capitalize()
    CleanName       : str               = RequestPayload.Name.strip().lower()
    CurrentTime     : DateTime.datetime = DateTime.datetime.now(DateTime.UTC)

    if (NormalizedScope == "User"):
        if (RequestPayload.OwnerID is None) or (not RequestPayload.OwnerID.strip()):
            raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_400_BAD_REQUEST, detail = "OwnerID is required when Scope is User")

        OwnerValue     : Typing.Optional[str] = RequestPayload.OwnerID.strip()
        ServerValue    : Typing.Optional[str] = None
        QueryStatement                        = SQLAlchemy.select(Aliasing.Snippet).where(Aliasing.Snippet.Scope == "User", Aliasing.Snippet.OwnerID == OwnerValue, Aliasing.Snippet.Name == CleanName)

    elif (NormalizedScope == "Server"):
        if (RequestPayload.ServerID is None) or (not RequestPayload.ServerID.strip()):
            raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_400_BAD_REQUEST, detail = "ServerID is required when Scope is Server")

        OwnerValue     = RequestPayload.OwnerID.strip() if ((RequestPayload.OwnerID is not None) and RequestPayload.OwnerID.strip()) else None
        ServerValue    = RequestPayload.ServerID.strip()
        QueryStatement = SQLAlchemy.select(Aliasing.Snippet).where(Aliasing.Snippet.Scope == "Server", Aliasing.Snippet.ServerID == ServerValue, Aliasing.Snippet.Name == CleanName)

    else:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_400_BAD_REQUEST, detail = f"Invalid Scope '{RequestPayload.Scope}'. Expected 'User' or 'Server'")

    QueryResult     = await DatabaseSession.execute(QueryStatement)
    ExistingSnippet = QueryResult.scalars().first()
    if (ExistingSnippet is not None):
        ExistingSnippet.Content         = RequestPayload.Content
        ExistingSnippet.CollaboratorIDs = RequestPayload.CollaboratorIDs
        if (OwnerValue is not None):
            ExistingSnippet.OwnerID = OwnerValue

        ExistingSnippet.UpdatedAt = CurrentTime
        Attributes.flag_modified(ExistingSnippet, "CollaboratorIDs")
        await DatabaseSession.commit()
        await DatabaseSession.refresh(ExistingSnippet)
        Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Upserted Snippet: ID={ExistingSnippet.ID}, Name=\"{CleanName}\", Scope={NormalizedScope}")
        return Responses.JSONResponse(status_code = FastAPI.status.HTTP_200_OK, content = SerializeSnippet(ExistingSnippet))

    NewSnippet = Aliasing.Snippet(Name = CleanName, Content = RequestPayload.Content, Scope = NormalizedScope, OwnerID = OwnerValue, ServerID = ServerValue, CollaboratorIDs = RequestPayload.CollaboratorIDs, CreatedAt = CurrentTime, UpdatedAt = CurrentTime)
    DatabaseSession.add(NewSnippet)
    await DatabaseSession.commit()
    await DatabaseSession.refresh(NewSnippet)
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Created Snippet: ID={NewSnippet.ID}, Name=\"{CleanName}\", Scope={NormalizedScope}")
    return Responses.JSONResponse(status_code = FastAPI.status.HTTP_201_CREATED, content = SerializeSnippet(NewSnippet))

@Router.patch("/Snippets/{SnippetID}", response_class = Responses.JSONResponse)
async def UpdateSnippet(SnippetID: str, RequestPayload: SnippetUpdateRequest, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement = SQLAlchemy.select(Aliasing.Snippet).where(Aliasing.Snippet.ID == SnippetID)
    QueryResult    = await DatabaseSession.execute(QueryStatement)
    TargetSnippet  = QueryResult.scalars().first()
    if (TargetSnippet is None):
        Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Update Snippet Failed: ID={SnippetID} Not Found")
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = f"Snippet '{SnippetID}' not found")

    if (RequestPayload.Name is not None):
        TargetSnippet.Name = RequestPayload.Name.strip().lower()

    if (RequestPayload.Content is not None):
        TargetSnippet.Content = RequestPayload.Content

    if (RequestPayload.CollaboratorIDs is not None):
        TargetSnippet.CollaboratorIDs = RequestPayload.CollaboratorIDs
        Attributes.flag_modified(TargetSnippet, "CollaboratorIDs")

    TargetSnippet.UpdatedAt = DateTime.datetime.now(DateTime.UTC)
    await DatabaseSession.commit()
    await DatabaseSession.refresh(TargetSnippet)
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Updated Snippet: ID={SnippetID}, Name=\"{TargetSnippet.Name}\"")
    return Responses.JSONResponse(content = SerializeSnippet(TargetSnippet))

@Router.delete("/Snippets/{SnippetID}", response_class = Responses.JSONResponse)
async def DeleteSnippet(SnippetID: str, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement = SQLAlchemy.select(Aliasing.Snippet).where(Aliasing.Snippet.ID == SnippetID)
    QueryResult    = await DatabaseSession.execute(QueryStatement)
    TargetSnippet  = QueryResult.scalars().first()
    if (TargetSnippet is None):
        Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Delete Snippet Failed: ID={SnippetID} Not Found")
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = f"Snippet '{SnippetID}' not found")

    await DatabaseSession.delete(TargetSnippet)
    await DatabaseSession.commit()
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Deleted Snippet: ID={SnippetID}")
    return Responses.JSONResponse(content = {"IsSuccess": True, "DeletedSnippetID": SnippetID})
