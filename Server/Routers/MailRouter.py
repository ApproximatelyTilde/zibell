import asyncio                                      as AsyncIOBuiltin
import datetime                                     as DateTime
import typing                                       as Typing
import fastapi                                      as FastAPI
import fastapi.responses                            as Responses
import fastapi.sse                                  as ServerSentEvents
import sqlalchemy                                   as SQLAlchemy
import sqlalchemy.ext.asyncio                       as AsyncIO
import Server.Authentication.RoleBasedAccessControl as RoleBasedAccessControl
import Server.Config                                as Config
import Server.Database                              as Database
import Server.Models.Mail                           as Mail
import Server.Models.User                           as User
import Server.Services.DebugService                 as Debug
import Server.Services.MailboxService               as Mailbox
import Server.Services.RealtimeEventService         as RealtimeEvent
import Server.Services.TemplateRendererService      as TemplateRenderer

INTERNAL_PREFIX: str               = Config.GLOBAL_SETTINGS.INTERNAL_ROUTE_PREFIX.rstrip("/")
Router         : FastAPI.APIRouter = FastAPI.APIRouter(prefix = f"{INTERNAL_PREFIX}/Mail", tags = ["Mail"])

@Router.get("/Status", response_class = Responses.JSONResponse)
async def GetMailStatus(CurrentUser: Typing.Annotated[User.User | None, FastAPI.Depends(RoleBasedAccessControl.GetCurrentUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.JSONResponse:
    if (CurrentUser is None) or (CurrentUser.Role == User.UserRole.Visitor):
        return Responses.JSONResponse(content = {"HasUnread": False, "UnreadCount": 0})

    if RoleBasedAccessControl.HasUserRole(CurrentUser, "Sheet Checker (DND5E)") or RoleBasedAccessControl.HasUserRole(CurrentUser, "Sheet Checker (MGT2E)") or (CurrentUser.Role in (User.UserRole.Checker, User.UserRole.Administrator)):
        await Mailbox.CheckOverdueCharacterReviews(DatabaseSession = DatabaseSession)

    UnreadCount: int = await Mailbox.GetUnreadMailCount(DatabaseSession = DatabaseSession, RecipientUserID = CurrentUser.ID)
    StatusData: dict[str, Typing.Any] = {
        "HasUnread"  : bool(UnreadCount > 0),
        "UnreadCount": UnreadCount
    }
    return Responses.JSONResponse(content = StatusData)

@Router.get("/Stream")
async def StreamMailStatus(Request: FastAPI.Request, CurrentUser: Typing.Annotated[User.User | None, FastAPI.Depends(RoleBasedAccessControl.GetCurrentUser)] = None) -> Responses.Response:
    if (CurrentUser is None) or (CurrentUser.Role == User.UserRole.Visitor):
        return Responses.Response(status_code = FastAPI.status.HTTP_204_NO_CONTENT)

    TargetUserID : str = str(CurrentUser.ID)

    async def EventStream() -> Typing.AsyncGenerator[ServerSentEvents.ServerSentEvent, None]:
        EventQueue = RealtimeEvent.GLOBAL_REALTIME_EVENT_SERVICE.Subscribe(TargetUserID)
        try:
            async with Database.ASYNC_SESSION_FACTORY() as InitialSession:
                InitialUnreadCount: int = await Mailbox.GetUnreadMailCount(DatabaseSession = InitialSession, RecipientUserID = TargetUserID)

            yield ServerSentEvents.ServerSentEvent(event = "MailStatus", data = {"HasUnread": bool(InitialUnreadCount > 0), "UnreadCount": InitialUnreadCount})

            while True:
                if await Request.is_disconnected():
                    break

                try:
                    EventPayload = await AsyncIOBuiltin.wait_for(EventQueue.get(), timeout = 25.0)

                except TimeoutError:
                    continue

                if EventPayload is None:
                    break

                async with Database.ASYNC_SESSION_FACTORY() as UpdateSession:
                    UpdatedUnreadCount: int = await Mailbox.GetUnreadMailCount(DatabaseSession = UpdateSession, RecipientUserID = TargetUserID)

                yield ServerSentEvents.ServerSentEvent(event = "MailStatus", data = {"HasUnread": bool(UpdatedUnreadCount > 0), "UnreadCount": UpdatedUnreadCount, "Action": str(EventPayload.get("Data", {}).get("Action", "Updated"))})

        finally:
            RealtimeEvent.GLOBAL_REALTIME_EVENT_SERVICE.Unsubscribe(TargetUserID, EventQueue)

    return ServerSentEvents.EventSourceResponse(EventStream())

@Router.get("/Recipients", response_class = Responses.JSONResponse)
async def GetEligibleRecipients(CurrentUser: Typing.Annotated[User.User, FastAPI.Depends(RoleBasedAccessControl.RequireAuthenticatedUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.JSONResponse:
    Recipients: list[dict[str, str]] = await Mailbox.GetEligibleRecipients(DatabaseSession = DatabaseSession, CurrentUserID = CurrentUser.ID)
    return Responses.JSONResponse(content = Recipients)

@Router.post("/Preview/Partial", response_class = Responses.HTMLResponse)
async def GetMailPreview(Body: Typing.Annotated[str, FastAPI.Form()] = "") -> Responses.HTMLResponse:
    RenderedHTML: str = Mailbox.RenderMarkdown(Body)
    return TemplateRenderer.RenderPartialResponse("Mail/Preview.html", {"RenderedHTML": RenderedHTML})

@Router.get("/List/Partial", response_class = Responses.HTMLResponse)
async def GetMailList(Filter: Typing.Annotated[str, FastAPI.Query()] = "All", SelectedMessageID: Typing.Annotated[str | None, FastAPI.Query()] = None, CurrentUser: Typing.Annotated[User.User, FastAPI.Depends(RoleBasedAccessControl.RequireAuthenticatedUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.HTMLResponse:
    if CurrentUser.Role == User.UserRole.Visitor:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_403_FORBIDDEN, detail = "Guests are not allowed to access Mail")

    await Mailbox.UpdateUserActivity(DatabaseSession = DatabaseSession, UserID = CurrentUser.ID)
    FilterUnreadOnly : bool                   = (Filter.lower() == "unread")
    Messages         : list[Mail.MailMessage] = await Mailbox.GetInboxMessages(DatabaseSession = DatabaseSession, RecipientUserID = CurrentUser.ID, FilterUnreadOnly = FilterUnreadOnly)

    FormattedMessages: list[dict[str, Typing.Any]] = []
    for MessageItem in Messages:
        SenderName         : str               = Mailbox.SYSTEM_SENDER_NAME if MessageItem.IsAutomated else (MessageItem.Sender.DisplayName if MessageItem.Sender else "Unknown")
        SenderPortraitURL  : str               = Mailbox.ResolveSenderPortrait(SenderUser = MessageItem.Sender, IsAutomated = MessageItem.IsAutomated)
        CreatedAtUTC       : DateTime.datetime = MessageItem.CreatedAt
        FormattedTimestamp : str               = CreatedAtUTC.strftime("%I:%M %p")
        FormattedMessages.append({"ID": MessageItem.ID, "SenderName": SenderName, "SenderPortraitURL": SenderPortraitURL, "Subject": MessageItem.Subject, "Category": MessageItem.Category.value, "CategoryDisplayLabel": Mailbox.GetCategoryLabel(MessageItem.Category), "IsAutomated": MessageItem.IsAutomated, "IsRead": MessageItem.IsRead, "FormattedTimestamp": FormattedTimestamp, "CreatedAt": MessageItem.CreatedAt, "CreatedAtISO": MessageItem.CreatedAt.isoformat(), "IsSelected": (MessageItem.ID == SelectedMessageID)})

    Context: dict[str, Typing.Any] = {
        "Messages"         : FormattedMessages,
        "ActiveFilter"     : Filter,
        "SelectedMessageID": SelectedMessageID,
        "IsGameMaster"     : RoleBasedAccessControl.IsGameMaster(CurrentUser)
    }
    return TemplateRenderer.RenderPartialResponse("Mail/List.html", Context)

@Router.get("/Message/{MessageID}/Partial", response_class = Responses.HTMLResponse)
async def GetMailMessageView(MessageID: str, CurrentUser: Typing.Annotated[User.User, FastAPI.Depends(RoleBasedAccessControl.RequireAuthenticatedUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.HTMLResponse:
    if CurrentUser.Role == User.UserRole.Visitor:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_403_FORBIDDEN, detail = "Guests are not allowed to access Mail")

    await Mailbox.UpdateUserActivity(DatabaseSession = DatabaseSession, UserID = CurrentUser.ID)
    TargetMessage: Mail.MailMessage | None = await Mailbox.GetMessage(DatabaseSession = DatabaseSession, MessageID = MessageID, UserID = CurrentUser.ID)
    if TargetMessage is None:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = "Message not found")

    if (not TargetMessage.IsRead) and (TargetMessage.RecipientUserID == CurrentUser.ID):
        await Mailbox.MarkMessageRead(DatabaseSession = DatabaseSession, MessageID = TargetMessage.ID, RecipientUserID = CurrentUser.ID)
        TargetMessage.IsRead = True

    RenderedBodyHtml     : str                   = Mailbox.RenderMarkdown(TargetMessage.Body)
    CategoryDisplayLabel : str                   = Mailbox.GetCategoryLabel(TargetMessage.Category)
    ActivityState        : dict[str, Typing.Any] = Mailbox.ResolveUserActivityState(SenderUser = TargetMessage.Sender, IsAutomated = TargetMessage.IsAutomated)
    InUniverseYear       : int                   = TargetMessage.CreatedAt.year - 36
    CreatedAtFormatted   : str                   = f"{TargetMessage.CreatedAt.strftime("%d/%m")}/{InUniverseYear} {TargetMessage.CreatedAt.strftime("%I:%M %p")}"

    Context: dict[str, Typing.Any] = {
        "Message"             : TargetMessage,
        "RenderedBodyHtml"    : RenderedBodyHtml,
        "CategoryDisplayLabel": CategoryDisplayLabel,
        "ActivityState"       : ActivityState,
        "CreatedAtFormatted"  : CreatedAtFormatted,
        "CurrentUserID"       : CurrentUser.ID
    }
    Headers: dict[str, str] = {
        "HX-Trigger": "UpdateMailStatus"
    }
    return TemplateRenderer.RenderPartialResponse("Mail/MessageView.html", Context, Headers = Headers)

@Router.get("/Placeholder/Partial", response_class = Responses.HTMLResponse)
async def GetMailPlaceholder() -> Responses.HTMLResponse:
    return TemplateRenderer.RenderPartialResponse("Mail/Placeholder.html")

@Router.get("/Compose/Partial", response_class = Responses.HTMLResponse)
async def GetMailCompose(RecipientUserID: Typing.Annotated[str, FastAPI.Query()] = "", Subject: Typing.Annotated[str, FastAPI.Query()] = "", Category: Typing.Annotated[str, FastAPI.Query()] = "GeneralMessage", RelatedEntityType: Typing.Annotated[str, FastAPI.Query()] = "", RelatedEntityID: Typing.Annotated[str, FastAPI.Query()] = "", BodyTemplate: Typing.Annotated[str, FastAPI.Query()] = "", CurrentUser: Typing.Annotated[User.User, FastAPI.Depends(RoleBasedAccessControl.RequireAuthenticatedUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.HTMLResponse:
    if CurrentUser.Role == User.UserRole.Visitor:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_403_FORBIDDEN, detail = "Guests are not allowed to access Mail Compose")

    await Mailbox.UpdateUserActivity(DatabaseSession = DatabaseSession, UserID = CurrentUser.ID)
    UsersQuery                      = SQLAlchemy.select(User.User).where(User.User.ID != CurrentUser.ID, User.User.Role != User.UserRole.Visitor, ~User.User.Username.ilike("test%")).order_by(User.User.DisplayName.asc())
    UsersResult                     = await DatabaseSession.execute(UsersQuery)
    AvailableUsers: list[User.User] = list(UsersResult.scalars().all())

    Categories: list[dict[str, str]] = [{"Value": Cat.value, "Label": Mailbox.CATEGORY_DISPLAY_MAPPING.get(Cat, Cat.value)} for Cat in Mail.MailCategory if Cat != Mail.MailCategory.SystemAlert]

    Context: dict[str, Typing.Any] = {
        "AvailableUsers"   : AvailableUsers,
        "RecipientUserID"  : RecipientUserID,
        "Subject"          : Subject,
        "Category"         : Category,
        "Categories"       : Categories,
        "RelatedEntityType": RelatedEntityType,
        "RelatedEntityID"  : RelatedEntityID,
        "BodyTemplate"     : BodyTemplate
    }
    return TemplateRenderer.RenderPartialResponse("Mail/Compose.html", Context)

@Router.post("/Send", response_class = Responses.HTMLResponse)
async def DispatchMail(Request: FastAPI.Request, Subject: Typing.Annotated[str, FastAPI.Form()], Body: Typing.Annotated[str, FastAPI.Form()], RecipientUsernames: Typing.Annotated[str, FastAPI.Form()] = "", RecipientUserID: Typing.Annotated[str, FastAPI.Form()] = "", Category: Typing.Annotated[str, FastAPI.Form()] = "GeneralMessage", RelatedEntityType: Typing.Annotated[str, FastAPI.Form()] = "", RelatedEntityID: Typing.Annotated[str, FastAPI.Form()] = "", CurrentUser: Typing.Annotated[User.User, FastAPI.Depends(RoleBasedAccessControl.RequireAuthenticatedUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.HTMLResponse:
    if CurrentUser.Role == User.UserRole.Visitor:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_403_FORBIDDEN, detail = "Guests are not allowed to send Mail")

    await Mailbox.UpdateUserActivity(DatabaseSession = DatabaseSession, UserID = CurrentUser.ID)
    ResolvedRecipientIDs: list[str] = []
    if RecipientUserID and RecipientUserID.strip():
        ResolvedRecipientIDs.append(RecipientUserID.strip())

    if RecipientUsernames and RecipientUsernames.strip():
        RawUsernames: list[str] = [Token.strip().lstrip("@").strip() for Token in RecipientUsernames.replace(",", " ").split() if Token.strip()]
        if RawUsernames:
            UserQuery                   = SQLAlchemy.select(User.User).where(User.User.Username.in_(RawUsernames), User.User.Role != User.UserRole.Visitor)
            UserResult                  = await DatabaseSession.execute(UserQuery)
            FoundUsers: list[User.User] = list(UserResult.scalars().all())
            for FoundUser in FoundUsers:
                if FoundUser.ID not in ResolvedRecipientIDs:
                    ResolvedRecipientIDs.append(FoundUser.ID)

    if not ResolvedRecipientIDs:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_400_BAD_REQUEST, detail = "At least one valid recipient must be specified")

    ResolvedCategory: Mail.MailCategory = Mail.MailCategory.GeneralMessage
    try:
        ResolvedCategory = Mail.MailCategory(Category)

    except ValueError:
        ResolvedCategory = Mail.MailCategory.GeneralMessage

    CreatedMessages : list[Mail.MailMessage] = await Mailbox.SendMultiUserMail(DatabaseSession = DatabaseSession, SenderUserID = CurrentUser.ID, RecipientUserIDs = ResolvedRecipientIDs, Subject = Subject, Body = Body, Category = ResolvedCategory, RelatedEntityType = RelatedEntityType if bool(RelatedEntityType) else None, RelatedEntityID = RelatedEntityID if bool(RelatedEntityID) else None)
    PrimaryMessage  : Mail.MailMessage       = CreatedMessages[0]

    TargetContainer: str = Request.headers.get("HX-Target", "")
    if TargetContainer != "MailMessageContainer":
        SuccessContext: dict[str, Typing.Any] = {
            "SentCount": len(CreatedMessages),
            "Subject"  : Subject
        }
        Headers: dict[str, str] = {
            "HX-Trigger": "RefreshMailList"
        }
        return TemplateRenderer.RenderPartialResponse("Mail/ComposeSuccess.html", SuccessContext, Headers = Headers)

    RenderedBodyHtml     : str                   = Mailbox.RenderMarkdown(PrimaryMessage.Body)
    CategoryDisplayLabel : str                   = Mailbox.GetCategoryLabel(PrimaryMessage.Category)
    ActivityState        : dict[str, Typing.Any] = Mailbox.ResolveUserActivityState(SenderUser = CurrentUser, IsAutomated = False)
    InUniverseYear       : int                   = PrimaryMessage.CreatedAt.year - 36
    CreatedAtFormatted   : str                   = f"{PrimaryMessage.CreatedAt.strftime("%d/%m")}/{InUniverseYear} {PrimaryMessage.CreatedAt.strftime("%I:%M %p")}"

    Context: dict[str, Typing.Any] = {
        "Message"             : PrimaryMessage,
        "RenderedBodyHtml"    : RenderedBodyHtml,
        "CategoryDisplayLabel": CategoryDisplayLabel,
        "ActivityState"       : ActivityState,
        "CreatedAtFormatted"  : CreatedAtFormatted,
        "CurrentUserID"       : CurrentUser.ID,
        "NoticeMessage"       : f"Message successfully sent to {len(CreatedMessages)} recipient(s)."
    }
    Headers: dict[str, str] = {
        "HX-Trigger": "RefreshMailList"
    }
    return TemplateRenderer.RenderPartialResponse("Mail/MessageView.html", Context, Headers = Headers)

@Router.post("/Message/{MessageID}/Reply/Partial", response_class = Responses.HTMLResponse)
async def ReplyToMail(MessageID: str, ReplyBody: Typing.Annotated[str, FastAPI.Form()], CurrentUser: Typing.Annotated[User.User, FastAPI.Depends(RoleBasedAccessControl.RequireAuthenticatedUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.HTMLResponse:
    if CurrentUser.Role == User.UserRole.Visitor:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_403_FORBIDDEN, detail = "Guests are not allowed to reply to Mail")

    await Mailbox.UpdateUserActivity(DatabaseSession = DatabaseSession, UserID = CurrentUser.ID)
    ParentMessage: Mail.MailMessage | None = await Mailbox.GetMessage(DatabaseSession = DatabaseSession, MessageID = MessageID, UserID = CurrentUser.ID)
    if ParentMessage is None:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_404_NOT_FOUND, detail = "Original message not found")

    if (ParentMessage.IsAutomated) or (ParentMessage.SenderUserID is None):
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_400_BAD_REQUEST, detail = "Direct replies to automated messages are prohibited")

    ReplySubject : str              = ParentMessage.Subject if ParentMessage.Subject.startswith("Re: ") else f"Re: {ParentMessage.Subject}"
    ReplyMessage : Mail.MailMessage = await Mailbox.SendUserMail(DatabaseSession = DatabaseSession, SenderUserID = CurrentUser.ID, RecipientUserID = ParentMessage.SenderUserID, Subject = ReplySubject, Body = ReplyBody, Category = ParentMessage.Category, RelatedEntityType = ParentMessage.RelatedEntityType, RelatedEntityID = ParentMessage.RelatedEntityID, ParentMessageID = ParentMessage.ID)

    RenderedBodyHtml     : str                   = Mailbox.RenderMarkdown(ReplyMessage.Body)
    CategoryDisplayLabel : str                   = Mailbox.GetCategoryLabel(ParentMessage.Category)
    ActivityState        : dict[str, Typing.Any] = Mailbox.ResolveUserActivityState(SenderUser = ParentMessage.Sender, IsAutomated = ParentMessage.IsAutomated)
    InUniverseYear       : int                   = ParentMessage.CreatedAt.year - 36
    CreatedAtFormatted   : str                   = f"{ParentMessage.CreatedAt.strftime("%d/%m")}/{InUniverseYear} {ParentMessage.CreatedAt.strftime("%I:%M %p")}"

    Context: dict[str, Typing.Any] = {
        "Message"             : ParentMessage,
        "RenderedBodyHtml"    : RenderedBodyHtml,
        "CategoryDisplayLabel": CategoryDisplayLabel,
        "ActivityState"       : ActivityState,
        "CreatedAtFormatted"  : CreatedAtFormatted,
        "CurrentUserID"       : CurrentUser.ID,
        "NoticeMessage"       : "Reply successfully sent."
    }
    Headers: dict[str, str] = {
        "HX-Trigger": "RefreshMailList"
    }
    return TemplateRenderer.RenderPartialResponse("Mail/MessageView.html", Context, Headers = Headers)

@Router.post("/Message/{MessageID}/MarkRead", response_class = Responses.Response)
async def MarkMailRead(MessageID: str, CurrentUser: Typing.Annotated[User.User, FastAPI.Depends(RoleBasedAccessControl.RequireAuthenticatedUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.Response:
    await Mailbox.UpdateUserActivity(DatabaseSession = DatabaseSession, UserID = CurrentUser.ID)
    await Mailbox.MarkMessageRead(DatabaseSession = DatabaseSession, MessageID = MessageID, RecipientUserID = CurrentUser.ID)
    Headers: dict[str, str] = {
        "HX-Trigger": "UpdateMailStatus"
    }
    return Responses.Response(status_code = 200, headers = Headers)

@Router.post("/Message/{MessageID}/Delete", response_class = Responses.HTMLResponse)
async def DeleteMailMessage(MessageID: str, CurrentUser: Typing.Annotated[User.User, FastAPI.Depends(RoleBasedAccessControl.RequireAuthenticatedUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.HTMLResponse:
    if CurrentUser.Role == User.UserRole.Visitor:
        raise FastAPI.HTTPException(status_code = FastAPI.status.HTTP_403_FORBIDDEN, detail = "Guests are not allowed to delete Mail")

    await Mailbox.UpdateUserActivity(DatabaseSession = DatabaseSession, UserID = CurrentUser.ID)
    await Mailbox.DeleteMailMessage(DatabaseSession = DatabaseSession, MessageID = MessageID, UserID = CurrentUser.ID)
    Headers: dict[str, str] = {
        "HX-Trigger": "RefreshMailList, UpdateMailStatus"
    }
    return TemplateRenderer.RenderPartialResponse("Mail/Placeholder.html", {}, Headers = Headers)
