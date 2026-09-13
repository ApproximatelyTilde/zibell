import aioboto3                     as AioBoto3
import botocore.config              as BotoCoreConfig
import botocore.exceptions          as BotoCoreExceptions
import typing                       as Typing
import uuid                         as UUID
import Server.Config                as Config
import Server.Models.User           as User
import Server.Services.DebugService as Debug

class OracleStorageService:
    def __init__(self) -> None:
        self.EndpointURL         : str                   = Config.GLOBAL_SETTINGS.OCI_S3_ENDPOINT_URL
        self.AccessKeyID         : str                   = Config.GLOBAL_SETTINGS.OCI_S3_ACCESS_KEY_ID
        self.SecretAccessKey     : str                   = Config.GLOBAL_SETTINGS.OCI_S3_SECRET_ACCESS_KEY
        self.BucketName          : str                   = Config.GLOBAL_SETTINGS.OCI_S3_BUCKET_NAME
        self.Region              : str                   = Config.GLOBAL_SETTINGS.OCI_S3_REGION
        self.ClientConfiguration : BotoCoreConfig.Config = BotoCoreConfig.Config(s3 = {"addressing_style": "path", "payload_signing_enabled": False}, request_checksum_calculation = "when_required", response_checksum_validation = "when_required")
        self.Session             : AioBoto3.Session      = AioBoto3.Session()

    def CreateClient(self) -> Typing.Any:
        return self.Session.client("s3", endpoint_url = self.EndpointURL, aws_access_key_id = self.AccessKeyID, aws_secret_access_key = self.SecretAccessKey, region_name = self.Region, config = self.ClientConfiguration)

    def HasQuota(self, UserRecord: User.User, IncomingFileSizeBytes: int) -> bool:
        ProjectedTotalBytes : int  = UserRecord.StorageUsedBytes + IncomingFileSizeBytes
        QuotaAvailable      : bool = ProjectedTotalBytes <= Config.GLOBAL_SETTINGS.USER_STORAGE_QUOTA_BYTES
        Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Evaluated Storage Quota: UserID=\"{str(UserRecord.ID)[:8]}…\", Allowed={QuotaAvailable}")
        return QuotaAvailable

    async def UploadFile(self, UserRecord: User.User, FileName: str, ContentType: str, FileBytes: bytes) -> Typing.Optional[str]:
        FileSizeBytes: int = len(FileBytes)
        if not self.HasQuota(UserRecord, FileSizeBytes):
            Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Upload Quota Exceeded: UserID=\"{str(UserRecord.ID)[:8]}…\", File=\"{FileName}\"")
            return None

        UniqueObjectKey: str = f"users/{UserRecord.ID}/{UUID.uuid7()}_{FileName}"
        try:
            async with self.CreateClient() as S3Client:
                await S3Client.put_object(Bucket = self.BucketName, Key = UniqueObjectKey, Body = FileBytes, ContentType = ContentType)

            Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Upload Succeeded: Size={FileSizeBytes}B, Type=\"{ContentType}\"")
            return UniqueObjectKey

        except (BotoCoreExceptions.ClientError, BotoCoreExceptions.BotoCoreError) as StorageError:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = f"Upload Failed: Error={type(StorageError).__name__}")
            return None

    async def GetFileBytes(self, ObjectKey: str) -> Typing.Optional[bytes]:
        try:
            async with self.CreateClient() as S3Client:
                Response              = await S3Client.get_object(Bucket = self.BucketName, Key = ObjectKey)
                RetrievedBytes: bytes = await Response["Body"].read()

            Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Retrieved Object: Size={len(RetrievedBytes)}B")
            return RetrievedBytes

        except (BotoCoreExceptions.ClientError, BotoCoreExceptions.BotoCoreError) as StorageError:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = f"Retrieve Failed: Error={type(StorageError).__name__}")
            return None

    async def DeleteFile(self, ObjectKey: str) -> bool:
        try:
            async with self.CreateClient() as S3Client:
                await S3Client.delete_object(Bucket = self.BucketName, Key = ObjectKey)

            Debug.LogMessage(Level = Debug.LogLevel.Info, Message = "Deleted Object from Storage Provider")
            return True

        except (BotoCoreExceptions.ClientError, BotoCoreExceptions.BotoCoreError) as StorageError:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = f"Delete Failed: Error={type(StorageError).__name__}")
            return False

GLOBAL_STORAGE_SERVICE: OracleStorageService = OracleStorageService()
