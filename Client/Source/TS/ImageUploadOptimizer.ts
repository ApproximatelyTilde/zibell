interface ImageOptimizationOptions {
    MaxDimension?: number;
    Quality?: number;
    MaxInputBytes?: number;
}

const DEFAULT_MAX_DIMENSION: number = 1600;
const DEFAULT_WEBP_QUALITY: number = 0.85;
const DEFAULT_MAX_INPUT_BYTES: number = 10485760;
const ALLOWED_MIME_TYPES: Set<string> = new Set([
    "image/jpeg",
    "image/png",
    "image/webp"
]);

export const ImageUploadOptimizer = {
    async OptimizeImage(InputFile: File, Options?: ImageOptimizationOptions): Promise<File> {
        const MaxDimension = Options?.MaxDimension ?? DEFAULT_MAX_DIMENSION;
        const Quality = Options?.Quality ?? DEFAULT_WEBP_QUALITY;
        const MaxInputBytes = Options?.MaxInputBytes ?? DEFAULT_MAX_INPUT_BYTES;

        const NormalizedType = InputFile.type.toLowerCase();
        if (!ALLOWED_MIME_TYPES.has(NormalizedType)) {
            throw new Error("Unsupported image format. Please select a JPEG, PNG, or WebP image.");
        }

        if (InputFile.size > MaxInputBytes) {
            throw new Error("Image exceeds the 10 MB maximum upload size.");
        }

        let SourceBitmap: ImageBitmap | null = null;
        try {
            SourceBitmap = await createImageBitmap(InputFile);
            const SourceWidth = SourceBitmap.width;
            const SourceHeight = SourceBitmap.height;
            if ((SourceWidth <= 0) || (SourceHeight <= 0)) {
                throw new Error("Invalid image dimensions.");
            }

            let TargetWidth = SourceWidth;
            let TargetHeight = SourceHeight;
            if ((SourceWidth > MaxDimension) || (SourceHeight > MaxDimension)) {
                const ScaleRatio = Math.min(MaxDimension / SourceWidth, MaxDimension / SourceHeight);
                TargetWidth = Math.max(1, Math.round(SourceWidth * ScaleRatio));
                TargetHeight = Math.max(1, Math.round(SourceHeight * ScaleRatio));
            }

            const TargetCanvas = document.createElement("canvas");
            TargetCanvas.width = TargetWidth;
            TargetCanvas.height = TargetHeight;
            const CanvasContext = TargetCanvas.getContext("2d", { alpha: true });
            if (!CanvasContext) {
                throw new Error("Canvas rendering context unavailable.");
            }

            CanvasContext.clearRect(0, 0, TargetWidth, TargetHeight);
            CanvasContext.drawImage(SourceBitmap, 0, 0, TargetWidth, TargetHeight);

            const OutputBlob = await new Promise<Blob | null>((Resolve) => {
                TargetCanvas.toBlob((ResultBlob) => Resolve(ResultBlob), "image/webp", Quality);
            });
            if (!OutputBlob) {
                throw new Error("Failed to encode image as WebP.");
            }

            const BaseName = InputFile.name.replace(/\.[^.]+$/, "") || "portrait";
            return new File([OutputBlob], `${BaseName}.webp`, { type: "image/webp", lastModified: Date.now() });
        } finally {
            if (SourceBitmap) {
                SourceBitmap.close();
            }
        }
    }
};
