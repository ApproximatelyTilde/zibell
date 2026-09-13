import io                           as IO
import typing                       as Typing
import PIL.Image                    as PILImage
import fastapi                      as FastAPI
import Server.Services.DebugService as Debug

MAXIMUM_IMAGE_SIZE_BYTES : int = 4194304
MAXIMUM_IMAGE_DIMENSION  : int = 1600
MAXIMUM_IMAGE_PIXELS     : int = 16000000
ALLOWED_IMAGE_FORMATS   : Typing.Set[str] = {
    "JPEG",
    "PNG",
    "WEBP"
}
PILImage.MAX_IMAGE_PIXELS = MAXIMUM_IMAGE_PIXELS

class ImageProcessingService:
    def ProcessImage(self, RawFileBytes: bytes, OriginalFileName: str) -> Typing.Tuple[bytes, str]:
        FileSizeBytes: int = len(RawFileBytes)
        if FileSizeBytes > MAXIMUM_IMAGE_SIZE_BYTES:
            Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Image Size Limit Exceeded: Size={FileSizeBytes}B, File=\"{OriginalFileName}\"")
            raise FastAPI.HTTPException(status_code = 400, detail = "Image size exceeds maximum limit of 4MB")

        ParsedImage    : Typing.Optional[PILImage.Image] = None
        ConvertedImage : Typing.Optional[PILImage.Image] = None
        CleanImage     : Typing.Optional[PILImage.Image] = None
        try:
            InputStream : IO.BytesIO           = IO.BytesIO(RawFileBytes)
            ParsedImage                        = PILImage.open(InputStream)
            ImageFormat : Typing.Optional[str] = ParsedImage.format
            if not ImageFormat or ImageFormat.upper() not in ALLOWED_IMAGE_FORMATS:
                Debug.LogMessage(Level = Debug.LogLevel.Warning, Message = f"Image Format Unsupported: Format=\"{ImageFormat}\", File=\"{OriginalFileName}\"")
                raise FastAPI.HTTPException(status_code = 400, detail = "Unsupported image format. Permitted formats are JPEG, PNG, and WEBP")

            NormalizedFormat : str = ImageFormat.upper()
            if NormalizedFormat == "JPEG":
                ParsedImage.draft("RGB", (MAXIMUM_IMAGE_DIMENSION, MAXIMUM_IMAGE_DIMENSION))

            TargetMode     : str = "RGBA" if (NormalizedFormat in ["PNG", "WEBP"] and ParsedImage.mode in ["RGBA", "LA", "P"]) else "RGB"
            ConvertedImage       = ParsedImage.convert(TargetMode)

            Width  : int = ConvertedImage.width
            Height : int = ConvertedImage.height
            if Width > MAXIMUM_IMAGE_DIMENSION or Height > MAXIMUM_IMAGE_DIMENSION:
                ScaleRatio : float = min(MAXIMUM_IMAGE_DIMENSION / Width, MAXIMUM_IMAGE_DIMENSION / Height)
                NewWidth   : int   = max(1, int(Width * ScaleRatio))
                NewHeight  : int   = max(1, int(Height * ScaleRatio))
                ResizedImage       = ConvertedImage.resize((NewWidth, NewHeight), resample = PILImage.Resampling.LANCZOS)
                ConvertedImage.close()
                ConvertedImage = ResizedImage
                Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Image Resized: {Width}x{Height} to {NewWidth}x{NewHeight}")

            CleanImage = ConvertedImage.copy()

            OutputStream: IO.BytesIO = IO.BytesIO()
            if NormalizedFormat == "JPEG":
                CleanImage.save(OutputStream, format = "JPEG", quality = 85, optimize = True)
                ContentType: str = "image/jpeg"

            elif NormalizedFormat == "PNG":
                CleanImage.save(OutputStream, format = "PNG", optimize = True)
                ContentType: str = "image/png"

            else:
                CleanImage.save(OutputStream, format = "WEBP", quality = 85, method = 6)
                ContentType: str = "image/webp"

            OutputBytes: bytes = OutputStream.getvalue()
            Debug.LogMessage(Level = Debug.LogLevel.Debug, Message = f"Image Optimized: {FileSizeBytes}B to {len(OutputBytes)}B, Type=\"{ContentType}\"")
            return OutputBytes, ContentType

        except FastAPI.HTTPException:
            raise

        except Exception as ProcessingError:
            Debug.LogMessage(Level = Debug.LogLevel.Error, Message = f"Image Processing Error: {type(ProcessingError).__name__}")
            raise FastAPI.HTTPException(status_code = 400, detail = "Failed to process and sanitize image")

        finally:
            for ImageHandle in (CleanImage, ConvertedImage, ParsedImage):
                if ImageHandle is not None:
                    try:
                        ImageHandle.close()

                    except Exception:
                        pass

GLOBAL_IMAGE_PROCESSING_SERVICE: ImageProcessingService = ImageProcessingService()
