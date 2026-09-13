import pydantic          as Pydantic
import pydantic_settings as PydanticSettings
import typing            as Typing

class Settings(PydanticSettings.BaseSettings):
    ENVIRONMENT                 : str                  = Pydantic.Field(..., min_length = 1)
    HOST                        : str                  = Pydantic.Field(..., min_length = 1)
    PORT                        : int                  = Pydantic.Field(...)
    SECRET_KEY                  : str                  = Pydantic.Field(..., min_length = 32)
    ALGORITHM                   : str                  = Pydantic.Field(..., min_length = 1)
    ACCESS_TOKEN_EXPIRE_MINUTES : int                  = Pydantic.Field(...)
    PRIMARY_DATABASE_URL        : str                  = Pydantic.Field(..., min_length = 1)
    TESTING_DATABASE_URL        : Typing.Optional[str] = Pydantic.Field(..., min_length = 1)
    DISCORD_CLIENT_ID           : str                  = Pydantic.Field(..., min_length = 1)
    DISCORD_CLIENT_SECRET       : str                  = Pydantic.Field(..., min_length = 1)
    DISCORD_ROLE_SYNC_BOT_TOKEN : Typing.Optional[str] = Pydantic.Field(..., min_length = 1)
    DISCORD_REDIRECT_URI        : str                  = Pydantic.Field(..., min_length = 1)
    DISCORD_GUILD_ID            : str                  = Pydantic.Field(..., min_length = 1)
    DISCORD_INVITE_URL          : Typing.Optional[str] = Pydantic.Field(..., min_length = 1)
    OCI_S3_ENDPOINT_URL         : str                  = Pydantic.Field(..., min_length = 1)
    OCI_S3_ACCESS_KEY_ID        : str                  = Pydantic.Field(..., min_length = 1)
    OCI_S3_SECRET_ACCESS_KEY    : str                  = Pydantic.Field(..., min_length = 1)
    OCI_S3_BUCKET_NAME          : str                  = Pydantic.Field(..., min_length = 1)
    OCI_S3_REGION               : str                  = Pydantic.Field(..., min_length = 1)
    USER_STORAGE_QUOTA_BYTES    : int                  = Pydantic.Field(...)
    DICECLOUD_API_KEY           : str                  = Pydantic.Field(..., min_length = 1)
    DICECLOUD_USERNAME          : str                  = Pydantic.Field(..., min_length = 1)
    DICECLOUD_PASSWORD          : str                  = Pydantic.Field(..., min_length = 1)
    FRONTEND_BASE_URL           : str                  = Pydantic.Field(...)
    INTERNAL_BASE_URL           : str                  = Pydantic.Field(...)
    INTERNAL_ROUTE_PREFIX       : str                  = Pydantic.Field(...)
    ALLOWED_SERVICE_SUBJECTS    : str                  = Pydantic.Field(...)
    CORS_ALLOWED_ORIGINS        : str                  = Pydantic.Field(...)
    COOKIE_DOMAIN               : Typing.Optional[str] = Pydantic.Field(...)
    COOKIE_SECURE               : bool                 = Pydantic.Field(...)
    model_config                                       = PydanticSettings.SettingsConfigDict(env_file = ".env", env_file_encoding = "utf-8", extra = "forbid")

    def GetCORSAllowedOrigins(self) -> Typing.List[str]:
        ConfiguredOrigins: Typing.List[str] = [OriginItem.strip().rstrip("/") for OriginItem in self.CORS_ALLOWED_ORIGINS.split(",") if OriginItem.strip()]
        if self.FRONTEND_BASE_URL.strip():
            NormalizedFrontend: str = self.FRONTEND_BASE_URL.strip().rstrip("/")
            if NormalizedFrontend not in ConfiguredOrigins:
                ConfiguredOrigins.append(NormalizedFrontend)

        return ConfiguredOrigins

    def GetAllowedServiceSubjects(self) -> frozenset[str]:
        return frozenset({SubjectItem.strip() for SubjectItem in self.ALLOWED_SERVICE_SUBJECTS.split(",") if SubjectItem.strip()})

GLOBAL_SETTINGS: Settings = Settings()
