import fastapi                           as FastAPI
import Server.Config                     as Config
import Server.Models.AutomationModels    as AutomationModels
import Server.Services.AutomationService as Automation

INTERNAL_PREFIX: str               = Config.GLOBAL_SETTINGS.INTERNAL_ROUTE_PREFIX.rstrip("/")
Router         : FastAPI.APIRouter = FastAPI.APIRouter(prefix = f"{INTERNAL_PREFIX}/Automations", tags = ["Automations"])

@Router.post("/Validate", response_model = AutomationModels.AutomationValidationResponse)
async def ValidateAutomationDocument(RequestPayload: AutomationModels.AutomationValidationRequest) -> AutomationModels.AutomationValidationResponse:
    ValidationOutcome: AutomationModels.AutomationValidationResponse = Automation.GLOBAL_AUTOMATION_SERVICE.ValidateAutomation(RequestPayload.Automation)
    return ValidationOutcome

