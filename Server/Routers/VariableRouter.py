import datetime                                     as DateTime
import typing                                       as Typing
import uuid                                         as UUID
import fastapi                                      as FastAPI
import fastapi.responses                            as Responses
import pydantic                                     as Pydantic
import sqlalchemy                                   as SQLAlchemy
import sqlalchemy.ext.asyncio                       as AsyncIO
import sqlalchemy.orm.attributes                    as Attributes
import Server.Authentication.RoleBasedAccessControl as RoleBasedAccessControl
import Server.Config                                as Config
import Server.Database                              as Database
import Server.Models.User                           as User
import Server.Models.Variable                       as Variable
import Server.Services.DebugService                 as Debug

INTERNAL_PREFIX: str               = Config.GLOBAL_SETTINGS.INTERNAL_ROUTE_PREFIX.rstrip("/")
Router         : FastAPI.APIRouter = FastAPI.APIRouter(prefix = f"{INTERNAL_PREFIX}/Variables", tags = ["Variables"])

class VariableMutationRequest(Pydantic.BaseModel):
    Name  : str
    Value : Typing.Optional[Typing.Any] = None

class GlobalVariableCreateRequest(Pydantic.BaseModel):
    Content : str
    Name    : Typing.Optional[str] = None
    OwnerID : Typing.Optional[str] = None
    ID      : Typing.Optional[str] = None

class GlobalVariableUpsertRequest(Pydantic.BaseModel):
    Content : str
    Name    : Typing.Optional[str] = None
    OwnerID : Typing.Optional[str] = None

def SerializeGlobalVariable(GlobalRecord: Variable.GlobalVariable) -> dict[str, Typing.Any]:
    return {
        "ID"       : str(GlobalRecord.ID),
        "Content"  : GlobalRecord.Content,
        "Name"     : GlobalRecord.Name,
        "OwnerID"  : GlobalRecord.OwnerID,
        "CreatedAt": GlobalRecord.CreatedAt.isoformat(),
        "UpdatedAt": GlobalRecord.UpdatedAt.isoformat()
    }

@Router.get("/User/{UserID}", response_class = Responses.JSONResponse)
async def GetUserVariables(UserID: str, Name: Typing.Optional[str] = FastAPI.Query(None), DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement                         = SQLAlchemy.select(Variable.UserVariable).where(Variable.UserVariable.UserID == UserID)
    QueryResult                            = await DatabaseSession.execute(QueryStatement)
    UserRecord                             = QueryResult.scalars().first()
    VariablesMap   : dict[str, Typing.Any] = dict(UserRecord.Variables) if (UserRecord is not None) else {}

    if (Name is not None):
        if Name not in VariablesMap:
            Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"User Variable Not Found: UserID={UserID}, Name=\"{Name}\"")
            raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = f"Variable '{Name}' not found for user '{UserID}'")

        return Responses.JSONResponse(content = {"UserID": UserID, "Name": Name, "Value": VariablesMap[Name]})

    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served User Variables: UserID={UserID}, Count={len(VariablesMap)}")
    return Responses.JSONResponse(content = {"UserID": UserID, "Variables": VariablesMap})

@Router.post("/User/{UserID}", response_class = Responses.JSONResponse)
async def SaveUserVariable(UserID: str, RequestPayload: VariableMutationRequest, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement                     = SQLAlchemy.select(Variable.UserVariable).where(Variable.UserVariable.UserID == UserID)
    QueryResult                        = await DatabaseSession.execute(QueryStatement)
    UserRecord                         = QueryResult.scalars().first()
    CurrentTime    : DateTime.datetime = DateTime.datetime.now(DateTime.UTC)

    if (UserRecord is None):
        UserRecord = Variable.UserVariable(UserID = UserID, Variables = {}, UpdatedAt = CurrentTime)
        DatabaseSession.add(UserRecord)

    VariablesMap: dict[str, Typing.Any] = dict(UserRecord.Variables or {})
    if (RequestPayload.Value is None):
        if RequestPayload.Name in VariablesMap:
            del VariablesMap[RequestPayload.Name]

    else:
        VariablesMap[RequestPayload.Name] = RequestPayload.Value

    UserRecord.Variables = VariablesMap
    UserRecord.UpdatedAt = CurrentTime
    Attributes.flag_modified(UserRecord, "Variables")
    await DatabaseSession.commit()
    await DatabaseSession.refresh(UserRecord)
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Saved User Variable: UserID={UserID}, Name=\"{RequestPayload.Name}\"")
    return Responses.JSONResponse(content = {"UserID": UserID, "Name": RequestPayload.Name, "Value": RequestPayload.Value})

@Router.delete("/User/{UserID}/{Name}", response_class = Responses.JSONResponse)
async def DeleteUserVariable(UserID: str, Name: str, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement                         = SQLAlchemy.select(Variable.UserVariable).where(Variable.UserVariable.UserID == UserID)
    QueryResult                            = await DatabaseSession.execute(QueryStatement)
    UserRecord                             = QueryResult.scalars().first()
    VariablesMap   : dict[str, Typing.Any] = dict(UserRecord.Variables or {}) if (UserRecord is not None) else {}
    if (UserRecord is None) or (Name not in VariablesMap):
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = f"Variable '{Name}' not found for user '{UserID}'")

    del VariablesMap[Name]
    UserRecord.Variables = VariablesMap
    UserRecord.UpdatedAt = DateTime.datetime.now(DateTime.UTC)
    Attributes.flag_modified(UserRecord, "Variables")
    await DatabaseSession.commit()
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Deleted User Variable: UserID={UserID}, Name=\"{Name}\"")
    return Responses.JSONResponse(content = {"IsSuccess": True, "UserID": UserID, "DeletedName": Name})

@Router.get("/Server/{GuildID}", response_class = Responses.JSONResponse)
async def GetServerVariables(GuildID: str, Name: Typing.Optional[str] = FastAPI.Query(None), DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement                         = SQLAlchemy.select(Variable.ServerVariable).where(Variable.ServerVariable.GuildID == GuildID)
    QueryResult                            = await DatabaseSession.execute(QueryStatement)
    ServerRecord                           = QueryResult.scalars().first()
    VariablesMap   : dict[str, Typing.Any] = dict(ServerRecord.Variables) if (ServerRecord is not None) else {}

    if (Name is not None):
        if Name not in VariablesMap:
            Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Server Variable Not Found: GuildID={GuildID}, Name=\"{Name}\"")
            raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = f"Variable '{Name}' not found for server '{GuildID}'")

        return Responses.JSONResponse(content = {"GuildID": GuildID, "Name": Name, "Value": VariablesMap[Name]})

    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served Server Variables: GuildID={GuildID}, Count={len(VariablesMap)}")
    return Responses.JSONResponse(content = {"GuildID": GuildID, "Variables": VariablesMap})

@Router.post("/Server/{GuildID}", response_class = Responses.JSONResponse)
async def SaveServerVariable(GuildID: str, RequestPayload: VariableMutationRequest, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement                     = SQLAlchemy.select(Variable.ServerVariable).where(Variable.ServerVariable.GuildID == GuildID)
    QueryResult                        = await DatabaseSession.execute(QueryStatement)
    ServerRecord                       = QueryResult.scalars().first()
    CurrentTime    : DateTime.datetime = DateTime.datetime.now(DateTime.UTC)

    if (ServerRecord is None):
        ServerRecord = Variable.ServerVariable(GuildID = GuildID, Variables = {}, UpdatedAt = CurrentTime)
        DatabaseSession.add(ServerRecord)

    VariablesMap: dict[str, Typing.Any] = dict(ServerRecord.Variables or {})
    if (RequestPayload.Value is None):
        if RequestPayload.Name in VariablesMap:
            del VariablesMap[RequestPayload.Name]

    else:
        VariablesMap[RequestPayload.Name] = RequestPayload.Value

    ServerRecord.Variables = VariablesMap
    ServerRecord.UpdatedAt = CurrentTime
    Attributes.flag_modified(ServerRecord, "Variables")
    await DatabaseSession.commit()
    await DatabaseSession.refresh(ServerRecord)
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Saved Server Variable: GuildID={GuildID}, Name=\"{RequestPayload.Name}\"")
    return Responses.JSONResponse(content = {"GuildID": GuildID, "Name": RequestPayload.Name, "Value": RequestPayload.Value})

@Router.delete("/Server/{GuildID}/{Name}", response_class = Responses.JSONResponse)
async def DeleteServerVariable(GuildID: str, Name: str, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement                         = SQLAlchemy.select(Variable.ServerVariable).where(Variable.ServerVariable.GuildID == GuildID)
    QueryResult                            = await DatabaseSession.execute(QueryStatement)
    ServerRecord                           = QueryResult.scalars().first()
    VariablesMap   : dict[str, Typing.Any] = dict(ServerRecord.Variables or {}) if (ServerRecord is not None) else {}
    if (ServerRecord is None) or (Name not in VariablesMap):
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = f"Variable '{Name}' not found for server '{GuildID}'")

    del VariablesMap[Name]
    ServerRecord.Variables = VariablesMap
    ServerRecord.UpdatedAt = DateTime.datetime.now(DateTime.UTC)
    Attributes.flag_modified(ServerRecord, "Variables")
    await DatabaseSession.commit()
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Deleted Server Variable: GuildID={GuildID}, Name=\"{Name}\"")
    return Responses.JSONResponse(content = {"IsSuccess": True, "GuildID": GuildID, "DeletedName": Name})

@Router.get("/Global", response_class = Responses.JSONResponse)
async def ListGlobalVariables(OwnerID: Typing.Optional[str] = FastAPI.Query(None), DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement = SQLAlchemy.select(Variable.GlobalVariable)
    if (OwnerID is not None) and OwnerID.strip():
        QueryStatement = QueryStatement.where(Variable.GlobalVariable.OwnerID == OwnerID.strip())

    QueryStatement = QueryStatement.order_by(Variable.GlobalVariable.UpdatedAt.desc())
    QueryResult    = await DatabaseSession.execute(QueryStatement)
    RecordsList    = list(QueryResult.scalars().all())
    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Listed Global Variables: Count={len(RecordsList)}")
    return Responses.JSONResponse(content = [SerializeGlobalVariable(Record) for Record in RecordsList])

@Router.get("/Global/{GvarID}", response_class = Responses.JSONResponse)
async def GetGlobalVariable(GvarID: str, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    QueryStatement = SQLAlchemy.select(Variable.GlobalVariable).where(Variable.GlobalVariable.ID == GvarID)
    QueryResult    = await DatabaseSession.execute(QueryStatement)
    GlobalRecord   = QueryResult.scalars().first()
    if (GlobalRecord is None):
        Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Global Variable Not Found: ID={GvarID}")
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = f"Global variable '{GvarID}' not found")

    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Served Global Variable: ID={GvarID}")
    return Responses.JSONResponse(content = SerializeGlobalVariable(GlobalRecord))

@Router.post("/Global", response_class = Responses.JSONResponse, status_code = FastAPI.status.HTTP_201_CREATED)
async def CreateGlobalVariable(RequestPayload: GlobalVariableCreateRequest, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    TargetID    : str               = RequestPayload.ID.strip() if ((RequestPayload.ID is not None) and RequestPayload.ID.strip()) else str(UUID.uuid4())
    CurrentTime : DateTime.datetime = DateTime.datetime.now(DateTime.UTC)

    ExistingStatement = SQLAlchemy.select(Variable.GlobalVariable).where(Variable.GlobalVariable.ID == TargetID)
    ExistingResult    = await DatabaseSession.execute(ExistingStatement)
    if (ExistingResult.scalars().first() is not None):
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_409_CONFLICT, detail = f"Global variable '{TargetID}' already exists")

    NewGlobalVariable = Variable.GlobalVariable(ID = TargetID, Content = RequestPayload.Content, Name = RequestPayload.Name, OwnerID = RequestPayload.OwnerID, CreatedAt = CurrentTime, UpdatedAt = CurrentTime)
    DatabaseSession.add(NewGlobalVariable)
    await DatabaseSession.commit()
    await DatabaseSession.refresh(NewGlobalVariable)
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Created Global Variable: ID={TargetID}")
    return Responses.JSONResponse(status_code = FastAPI.status.HTTP_201_CREATED, content = SerializeGlobalVariable(NewGlobalVariable))

@Router.put("/Global/{GvarID}", response_class = Responses.JSONResponse)
async def UpsertGlobalVariable(GvarID: str, RequestPayload: GlobalVariableUpsertRequest, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    IsService   : bool                       = RoleBasedAccessControl.IsServiceContext(CallerContext)
    CurrentUser : Typing.Optional[User.User] = CallerContext if isinstance(CallerContext, User.User) else None
    CurrentTime : DateTime.datetime          = DateTime.datetime.now(DateTime.UTC)

    QueryStatement = SQLAlchemy.select(Variable.GlobalVariable).where(Variable.GlobalVariable.ID == GvarID)
    QueryResult    = await DatabaseSession.execute(QueryStatement)
    GlobalRecord   = QueryResult.scalars().first()
    if (GlobalRecord is not None):
        if (not IsService) and (CurrentUser is not None) and (GlobalRecord.OwnerID is not None) and (GlobalRecord.OwnerID not in (str(CurrentUser.ID), CurrentUser.DiscordID)) and (CurrentUser.Role != User.UserRole.Administrator):
            raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_403_FORBIDDEN, detail = "You do not have permission to modify this global variable")

        GlobalRecord.Content = RequestPayload.Content
        if (RequestPayload.Name is not None):
            GlobalRecord.Name = RequestPayload.Name

        GlobalRecord.UpdatedAt = CurrentTime
        await DatabaseSession.commit()
        await DatabaseSession.refresh(GlobalRecord)
        Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Updated Global Variable: ID={GvarID}")
        return Responses.JSONResponse(status_code = FastAPI.status.HTTP_200_OK, content = SerializeGlobalVariable(GlobalRecord))

    OwnerValue: Typing.Optional[str] = RequestPayload.OwnerID if (RequestPayload.OwnerID is not None) else (str(CurrentUser.ID) if (CurrentUser is not None) else None)
    GlobalRecord                     = Variable.GlobalVariable(ID = GvarID, Content = RequestPayload.Content, Name = RequestPayload.Name, OwnerID = OwnerValue, CreatedAt = CurrentTime, UpdatedAt = CurrentTime)
    DatabaseSession.add(GlobalRecord)
    await DatabaseSession.commit()
    await DatabaseSession.refresh(GlobalRecord)
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Created Global Variable via Upsert: ID={GvarID}")
    return Responses.JSONResponse(status_code = FastAPI.status.HTTP_201_CREATED, content = SerializeGlobalVariable(GlobalRecord))

@Router.delete("/Global/{GvarID}", response_class = Responses.JSONResponse)
async def DeleteGlobalVariable(GvarID: str, DatabaseSession: AsyncIO.AsyncSession = FastAPI.Depends(Database.GetDatabase), CallerContext: Typing.Union[User.User, dict[str, Typing.Any]] = FastAPI.Depends(RoleBasedAccessControl.RequirePrincipal)) -> Responses.JSONResponse:
    IsService      : bool                       = RoleBasedAccessControl.IsServiceContext(CallerContext)
    CurrentUser    : Typing.Optional[User.User] = CallerContext if isinstance(CallerContext, User.User) else None
    QueryStatement                              = SQLAlchemy.select(Variable.GlobalVariable).where(Variable.GlobalVariable.ID == GvarID)
    QueryResult                                 = await DatabaseSession.execute(QueryStatement)
    GlobalRecord                                = QueryResult.scalars().first()
    if (GlobalRecord is None):
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = f"Global variable '{GvarID}' not found")

    if (not IsService) and (CurrentUser is not None) and (GlobalRecord.OwnerID is not None) and (GlobalRecord.OwnerID not in (str(CurrentUser.ID), CurrentUser.DiscordID)) and (CurrentUser.Role != User.UserRole.Administrator):
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_403_FORBIDDEN, detail = "You do not have permission to delete this global variable")

    await DatabaseSession.delete(GlobalRecord)
    await DatabaseSession.commit()
    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Deleted Global Variable: ID={GvarID}")
    return Responses.JSONResponse(content = {"IsSuccess": True, "DeletedID": GvarID})
