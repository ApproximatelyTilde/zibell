import typing                                       as Typing
import fastapi                                      as FastAPI
import fastapi.responses                            as Responses
import pydantic                                     as Pydantic
import sqlalchemy                                   as SQLAlchemy
import sqlalchemy.ext.asyncio                       as AsyncIO
import Server.Authentication.RoleBasedAccessControl as RoleBasedAccessControl
import Server.Config                                as Config
import Server.Database                              as Database
import Server.Models.Character                      as Character
import Server.Models.Economy                        as Economy
import Server.Models.User                           as User
import Server.Services.DebugService                 as Debug
import Server.Services.TemplateRendererService      as TemplateRenderer

INTERNAL_PREFIX: str               = Config.GLOBAL_SETTINGS.INTERNAL_ROUTE_PREFIX.rstrip("/")
Router         : FastAPI.APIRouter = FastAPI.APIRouter(prefix = f"{INTERNAL_PREFIX}/Economy", tags = ["Economy"])

@Router.get("/Ledger/Partial", response_class = Responses.HTMLResponse)
async def GetCharacterLedger(CharacterID: Typing.Annotated[str | None, FastAPI.Query()] = None, CurrentUser: Typing.Annotated[User.User | None, FastAPI.Depends(RoleBasedAccessControl.GetCurrentUser)] = None, DatabaseSession: Typing.Annotated[AsyncIO.AsyncSession, FastAPI.Depends(Database.GetDatabase)] = None) -> Responses.HTMLResponse:
    if not CharacterID:
        Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = "Ledger Partial Skipped: Missing Character ID")
        return TemplateRenderer.RenderPartialResponse("Economy/LedgerRows.html", {"InfoMessage": "Select a character above to load transaction ledger."})

    CharacterQuery                              = SQLAlchemy.select(Character.Character).where(Character.Character.ID == CharacterID)
    CharacterResult                             = await DatabaseSession.execute(CharacterQuery)
    TargetCharacter: Character.Character | None = CharacterResult.scalars().first()
    if not TargetCharacter:
        Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Character Not Found for Ledger: ID=\"{str(CharacterID)[:8]}…\"")
        return TemplateRenderer.RenderPartialResponse("Economy/LedgerRows.html", {"ErrorMessage": "Character not found."})

    if not RoleBasedAccessControl.CanViewCharacter(CurrentUser, TargetCharacter):
        Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Ledger Access Forbidden for Character: ID=\"{str(CharacterID)[:8]}…\"")
        return TemplateRenderer.RenderPartialResponse("Economy/LedgerRows.html", {"ErrorMessage": "Access forbidden under current permissions."})

    QueryStatement = SQLAlchemy.select(Economy.EconomyTransaction).where(Economy.EconomyTransaction.CharacterID == CharacterID).order_by(Economy.EconomyTransaction.CreatedAt.desc())
    QueryResult    = await DatabaseSession.execute(QueryStatement)
    Transactions   = QueryResult.scalars().all()
    if not Transactions:
        Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Character Ledger Empty: ID=\"{str(CharacterID)[:8]}…\"")
        return TemplateRenderer.RenderPartialResponse("Economy/LedgerRows.html", {"InfoMessage": "No transactions recorded for this character yet."})

    FormattedTransactions: list[dict[str, Typing.Any]] = []
    for Transaction in Transactions:
        AmountClass           : str = "TextGreen" if (Transaction.AmountChange >= 0) else "TextDanger"
        ItemStr               : str = f"{Transaction.QuantityChange:+d} {Transaction.ItemName}" if Transaction.ItemName else "-"
        AmountFormattedString : str = f"{Transaction.AmountChange:+.2f} {Transaction.CurrencyType}"
        TransactionEntry: dict[str, Typing.Any] = {
            "FormattedDate"  : Transaction.CreatedAt.strftime("%Y-%m-%d"),
            "GameSystem"     : Transaction.GameSystem.value,
            "Reason"         : Transaction.TransactionReason,
            "AmountClass"    : AmountClass,
            "AmountFormatted": AmountFormattedString,
            "ItemFormatted"  : ItemStr
        }
        FormattedTransactions.append(TransactionEntry)

    Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Rendered Character Ledger: Count={len(FormattedTransactions)}, ID=\"{str(CharacterID)[:8]}…\"")
    return TemplateRenderer.RenderPartialResponse("Economy/LedgerRows.html", {"Transactions": FormattedTransactions})
