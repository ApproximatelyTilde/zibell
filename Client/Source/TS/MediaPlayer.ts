export const MediaPlayer: MediaPlayerManagerAPI = {
    PlayFile(FileID: string, FileName: string): void {
        this.PlayAudioFile(FileID, FileName);
    },

    PlayAudioFile(FileID: string, FileName: string): void {
        SystemDebugger.Log("DEBUG", `Opening Audio Track: "${FileName}" (${FileID})`);
        const StreamURL = NetworkClient.BuildURL(`/Storage/Files/${FileID}/Stream`);
        this.OpenAudioPlayer(FileName, StreamURL, FileID);
    },

    OpenAudioPlayer(FileName: string, StreamURL: string, _FileID: string): void {
        const WindowID    = "WindowAudioPlayer";
        const ContentHTML = `
      <div class="AudioPlayerContainer">
        <div class="AudioWaveSymbol">&#9835;</div>
        <div class="TextWarm AudioTrackTitle">${FileName}</div>
        <audio controls class="AudioControlElement" src="${StreamURL}" preload="metadata"></audio>
        <div class="TerminalPane AudioPlayerErrorPane HiddenElement MarginTopSmall">
          <div class="TextDanger HeaderText MarginBottomSmall">UNABLE TO PLAY AUDIO</div>
          <div class="TextMuted SmallText AudioPlayerErrorMessage">The requested audio file could not be retrieved from storage.</div>
        </div>
        <div class="TextMuted SmallText">Streaming from Oracle Object Storage</div>
      </div>
    `;
        const Config: WindowOpenConfig = {
            ID             : WindowID,
            Title          : `Audio Player - ${FileName}`,
            Width          : 256,
            Height         : 284,
            MinWidth       : 256,
            MinHeight      : 284,
            Left           : 220,
            Top            : 180,
            ContentHTML    : ContentHTML,
            BypassPlacement: true
        };
        WindowManager.OpenWindow(Config);
    },

    PlayVideoFile(FileID: string, FileName: string): void {
        SystemDebugger.Log("DEBUG", `Opening Video Asset: "${FileName}" (${FileID})`);
        const StreamURL = NetworkClient.BuildURL(`/Storage/Files/${FileID}/Stream`);
        this.OpenVideoPlayer(FileName, StreamURL, FileID);
    },

    OpenVideoPlayer(FileName: string, StreamURL: string, FileID: string): void {
        const WindowID    = `WindowVideo_${FileID.replace(/-/g, "_")}`;
        const ContentHTML = `
      <div class="VideoPlayerContainer">
        <video controls class="VideoControlElement" src="${StreamURL}" preload="metadata"></video>
        <div class="TerminalPane VideoPlayerErrorPane HiddenElement MarginTopSmall">
          <div class="TextDanger HeaderText MarginBottomSmall">UNABLE TO PLAY VIDEO</div>
          <div class="TextMuted SmallText VideoPlayerErrorMessage">The requested video file could not be retrieved from storage.</div>
        </div>
        <div class="TextMuted SmallText MarginTopSmall">${FileName}</div>
      </div>
    `;
        const Config: WindowOpenConfig = {
            ID             : WindowID,
            Title          : `Video Player - ${FileName}`,
            Width          : 256,
            Height         : 284,
            MinWidth       : 256,
            MinHeight      : 284,
            Left           : 240,
            Top            : 140,
            ContentHTML    : ContentHTML,
            BypassPlacement: true
        };
        WindowManager.OpenWindow(Config);
    }
};

window.MediaPlayer = MediaPlayer;

function FormatMediaError(MediaErrorObject: MediaError | null, Kind: "audio" | "video"): { ReasonMessage: string; DiagnosticMessage: string } {
    let ReasonMessage     = `The ${Kind} file could not be retrieved.`;
    let DiagnosticMessage = "Unknown Media Error";
    if (MediaErrorObject) {
        if (MediaErrorObject.code === MediaErrorObject.MEDIA_ERR_ABORTED) {
            ReasonMessage     = `${Kind === "audio" ? "Audio" : "Video"} playback was aborted.`;
            DiagnosticMessage = "Playback aborted by user or agent";
        } else if (MediaErrorObject.code === MediaErrorObject.MEDIA_ERR_NETWORK) {
            ReasonMessage     = `A network error occurred while loading ${Kind}.`;
            DiagnosticMessage = "Network error during media download";
        } else if (MediaErrorObject.code === MediaErrorObject.MEDIA_ERR_DECODE) {
            ReasonMessage     = `The ${Kind} file is corrupted or unsupported.`;
            DiagnosticMessage = "Media decoding failure or corrupted stream";
        } else if (MediaErrorObject.code === MediaErrorObject.MEDIA_ERR_SRC_NOT_SUPPORTED) {
            ReasonMessage     = `${Kind === "audio" ? "Audio" : "Video"} format not supported or file not found.`;
            DiagnosticMessage = "Format unsupported or source URL not found (404/MIME mismatch)";
        }

        if (MediaErrorObject.message) {
            DiagnosticMessage += `: ${MediaErrorObject.message}`;
        }
    }

    return { ReasonMessage, DiagnosticMessage };
}

document.addEventListener("click", (EventObject: MouseEvent) => {
    const EventTarget = EventObject.target;
    if (!(EventTarget instanceof Element)) {
        return;
    }

    const Target = EventTarget.closest(".PlayMediaButton");
    if (!Target) {
        return;
    }

    const FileID    = Target.getAttribute("data-file-id");
    const FileName  = Target.getAttribute("data-file-name") ?? "";
    const MediaType = Target.getAttribute("data-media-type");
    if (!FileID) {
        return;
    }

    if (MediaType === "video") {
        MediaPlayer.PlayVideoFile(FileID, FileName);
    } else {
        MediaPlayer.PlayAudioFile(FileID, FileName);
    }
});

document.addEventListener("click", (EventObject: MouseEvent) => {
    const EventTarget = EventObject.target;
    if (!(EventTarget instanceof Element)) {
        return;
    }

    const Target = EventTarget.closest(".PlayAudioButton");
    if (!Target) {
        return;
    }

    const FileID   = Target.getAttribute("data-file-id");
    const FileName = Target.getAttribute("data-file-name") ?? "";
    if (!FileID) {
        return;
    }

    MediaPlayer.PlayAudioFile(FileID, FileName);
});

document.addEventListener("error", (EventObject: Event) => {
    const MediaElement = EventObject.target;
    if ((!(MediaElement instanceof HTMLAudioElement)) || (!MediaElement.matches(".AudioControlElement"))) {
        return;
    }

    const { ReasonMessage, DiagnosticMessage } = FormatMediaError(MediaElement.error, "audio");
    SystemDebugger.Log("ERROR", `Audio Playback Failure: ${DiagnosticMessage} (Source: ${MediaElement.src})`);
    const ErrorPane = MediaElement.parentElement ? MediaElement.parentElement.querySelector(".AudioPlayerErrorPane") : null;
    if (ErrorPane) {
        const ErrorMessage = ErrorPane.querySelector(".AudioPlayerErrorMessage");
        if (ErrorMessage) {
            ErrorMessage.textContent = ReasonMessage;
        }

        ErrorPane.classList.remove("HiddenElement");
    }
}, true);

document.addEventListener("error", (EventObject: Event) => {
    const MediaElement = EventObject.target;
    if ((!(MediaElement instanceof HTMLVideoElement)) || (!MediaElement.matches(".VideoControlElement"))) {
        return;
    }

    const { ReasonMessage, DiagnosticMessage } = FormatMediaError(MediaElement.error, "video");
    SystemDebugger.Log("ERROR", `Video Playback Failure: ${DiagnosticMessage} (Source: ${MediaElement.src})`);
    MediaElement.classList.add("HiddenElement");
    const ErrorPane = MediaElement.parentElement ? MediaElement.parentElement.querySelector(".VideoPlayerErrorPane") : null;
    if (ErrorPane) {
        const ErrorMessage = ErrorPane.querySelector(".VideoPlayerErrorMessage");
        if (ErrorMessage) {
            ErrorMessage.textContent = ReasonMessage;
        }

        ErrorPane.classList.remove("HiddenElement");
    }
}, true);

document.body.addEventListener("FileShared", (EventObject: Event) => {
    const CustomEventObject = EventObject as CustomEvent<FileSharedEventDetail>;
    const FileID            = CustomEventObject.detail.FileID;
    const ShareURL          = `${window.location.origin}/Objects/${FileID}`;
    SystemDebugger.Log("DEBUG", `File Shared Event: ID=${FileID}, URL=${ShareURL}`);
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ShareURL).catch((ClipboardError: Error) => {
            SystemDebugger.Log("DEBUG", `Clipboard Write Failed: ${ClipboardError.message}`);
        });
    }

    const TargetButton = document.querySelector(`.ShareFileButton[data-file-id="${FileID}"]`);
    if (TargetButton) {
        TargetButton.classList.add("ButtonSuccess");
        window.setTimeout(() => {
            TargetButton.classList.remove("ButtonSuccess");
        }, 1000);
    }
});
