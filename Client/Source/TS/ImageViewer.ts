const MINIMUM_IMAGE_VIEWER_WIDTH  : number = 280;
const MINIMUM_IMAGE_VIEWER_HEIGHT : number = 220;

function EscapeAttribute(RawText: string): string {
    return RawText
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function ApplyFitWindowDimensions(WindowElement: HTMLElement, ContainerElement: HTMLElement, ImageElement: HTMLImageElement): boolean {
    const NaturalWidth  : number = ImageElement.naturalWidth;
    const NaturalHeight : number = ImageElement.naturalHeight;
    if ((NaturalWidth <= 0) || (NaturalHeight <= 0)) {
        return false;
    }

    const ChromeWidth      : number = Math.max(0, (WindowElement.offsetWidth - ContainerElement.clientWidth));
    const ChromeHeight     : number = Math.max(0, (WindowElement.offsetHeight - ContainerElement.clientHeight));
    const MinContentWidth  : number = Math.max(1, (MINIMUM_IMAGE_VIEWER_WIDTH - ChromeWidth));
    const MinContentHeight : number = Math.max(1, (MINIMUM_IMAGE_VIEWER_HEIGHT - ChromeHeight));
    const AspectRatio      : number = NaturalWidth / NaturalHeight;

    let ContentWidth  : number = MinContentWidth;
    let ContentHeight : number = Math.round(ContentWidth / AspectRatio);
    if (ContentHeight < MinContentHeight) {
        ContentHeight = MinContentHeight;
        ContentWidth  = Math.round(ContentHeight * AspectRatio);
    }

    if (ContentWidth < MinContentWidth) {
        ContentWidth  = MinContentWidth;
        ContentHeight = Math.round(ContentWidth / AspectRatio);
    }

    const TargetWidth  : number = Math.max(MINIMUM_IMAGE_VIEWER_WIDTH, Math.round(ContentWidth + ChromeWidth));
    const TargetHeight : number = Math.max(MINIMUM_IMAGE_VIEWER_HEIGHT, Math.round(ContentHeight + ChromeHeight));
    WindowElement.style.width  = `${TargetWidth}px`;
    WindowElement.style.height = `${TargetHeight}px`;
    return true;
}

function EnableFillMode(ContainerElement: Element | null): void {
    if (!ContainerElement) {
        return;
    }

    ContainerElement.classList.add("ImageViewerFillMode");
}

function AttachImageViewerBehavior(WindowID: string): void {
    const WindowElement    : HTMLElement | null = document.getElementById(WindowID);
    const ContainerElement : HTMLElement | null = WindowElement?.querySelector(".ImageViewerContainer") ?? null;
    const ImageElement     : HTMLImageElement | null = WindowElement?.querySelector(".ImageViewerElement") ?? null;
    if ((!WindowElement) || (!ContainerElement) || (!ImageElement)) {
        return;
    }

    let IgnoringResize : boolean = true;
    let LastWidth      : number  = ContainerElement.clientWidth;
    let LastHeight     : number  = ContainerElement.clientHeight;

    const FitAndArm = (): void => {
        if (ContainerElement.classList.contains("ImageViewerFillMode")) {
            return;
        }

        IgnoringResize = true;
        ApplyFitWindowDimensions(WindowElement, ContainerElement, ImageElement);
        window.requestAnimationFrame(() => {
            LastWidth      = ContainerElement.clientWidth;
            LastHeight     = ContainerElement.clientHeight;
            IgnoringResize = false;
        });
    };

    if (ImageElement.complete && (ImageElement.naturalWidth > 0)) {
        FitAndArm();
    } else {
        ImageElement.addEventListener("load", FitAndArm, { once: true });
    }

    if (typeof ResizeObserver !== "undefined") {
        const Observer = new ResizeObserver(() => {
            if (IgnoringResize) {
                return;
            }

            const CurrentWidth  : number = ContainerElement.clientWidth;
            const CurrentHeight : number = ContainerElement.clientHeight;
            if ((CurrentWidth !== LastWidth) || (CurrentHeight !== LastHeight)) {
                EnableFillMode(ContainerElement);
                Observer.disconnect();
            }
        });
        Observer.observe(ContainerElement);
    }
}

function OpenImageViewerWindow(WindowID: string, ImageURL: string, TitleText: string, LeftOffset: number, TopOffset: number): void {
    const SafeTitle   : string = TitleText || "Image";
    const EscapedURL  : string = EscapeAttribute(ImageURL);
    const EscapedAlt  : string = EscapeAttribute(SafeTitle);
    const ContentHTML : string = `
      <div class="ImageViewerContainer">
        <img src="${EscapedURL}" alt="${EscapedAlt}" class="ImageViewerElement" />
        <div class="TerminalPane ImageViewerErrorPane HiddenElement MarginTopMedium">
          <div class="TextDanger HeaderText MarginBottomSmall">UNABLE TO LOAD IMAGE</div>
          <div class="TextMuted ImageViewerErrorMessage">The image file could not be retrieved or is in an unsupported format.</div>
        </div>
      </div>
    `;
    const Config: WindowOpenConfig = {
        ID             : WindowID,
        Title          : `Image Viewer - ${SafeTitle}`,
        Width          : MINIMUM_IMAGE_VIEWER_WIDTH,
        Height         : MINIMUM_IMAGE_VIEWER_HEIGHT,
        MinWidth       : MINIMUM_IMAGE_VIEWER_WIDTH,
        MinHeight      : MINIMUM_IMAGE_VIEWER_HEIGHT,
        Left           : LeftOffset,
        Top            : TopOffset,
        ContentHTML    : ContentHTML,
        BypassPlacement: true
    };
    WindowManager.OpenWindow(Config);
    AttachImageViewerBehavior(WindowID);
}

export const ImageViewer: ImageViewerManagerAPI = {
    ViewImage(FileID: string, FileName: string): void {
        const StreamURL : string = NetworkClient.BuildURL(`/Storage/Files/${FileID}/Stream`);
        const WindowID  : string = `WindowImage_${FileID.replace(/-/g, "_")}`;
        SystemDebugger.Log("DEBUG", `Displaying Image: "${FileName}" (${FileID}, Window=${WindowID})`);
        OpenImageViewerWindow(WindowID, StreamURL, FileName, 260, 140);
    },

    ViewDirectURL(ImageURL: string, TitleText: string): void {
        const SafeID   : string = ImageURL.replace(/[^a-zA-Z0-9]/g, "_").slice(-32);
        const WindowID : string = `WindowImage_${SafeID}`;
        OpenImageViewerWindow(WindowID, ImageURL, TitleText || "Image", 220, 100);
    }
};

window.ImageViewer = ImageViewer;

document.addEventListener("click", (EventObject: MouseEvent) => {
    const EventTarget = EventObject.target;
    if (!(EventTarget instanceof Element)) {
        return;
    }

    const Target = EventTarget.closest(".ViewImageButton");
    if (!Target) {
        return;
    }

    const FileID   = Target.getAttribute("data-file-id");
    const FileName = Target.getAttribute("data-file-name") ?? "";
    if (!FileID) {
        return;
    }

    ImageViewer.ViewImage(FileID, FileName);
});

document.addEventListener("click", (EventObject: MouseEvent) => {
    const EventTarget = EventObject.target;
    if (!(EventTarget instanceof Element)) {
        return;
    }

    const ArtworkButton = EventTarget.closest(".MGT2EArtworkButton");
    if (!ArtworkButton) {
        return;
    }

    const ImageURL  = ArtworkButton.getAttribute("data-image-url");
    const ImageName = ArtworkButton.getAttribute("data-image-title") ?? "Image";
    if (!ImageURL) {
        return;
    }

    ImageViewer.ViewDirectURL(ImageURL, ImageName);
});

document.addEventListener("click", (EventObject: MouseEvent) => {
    const EventTarget = EventObject.target;
    if (!(EventTarget instanceof HTMLImageElement) || (!EventTarget.matches(".ImageViewerElement"))) {
        return;
    }

    EnableFillMode(EventTarget.closest(".ImageViewerContainer"));
});

document.addEventListener("error", (EventObject: Event) => {
    const ImageElement = EventObject.target;
    if ((!(ImageElement instanceof HTMLImageElement)) || (!ImageElement.matches(".ImageViewerElement"))) {
        return;
    }

    const ImageSource = ImageElement.src;
    const ImageAlt    = ImageElement.alt || "Unknown";
    SystemDebugger.Log("ERROR", `Image Load Failure: Unable to load or decode image "${ImageAlt}" (Source: ${ImageSource})`);
    ImageElement.classList.add("HiddenElement");
    const ErrorPane = ImageElement.parentElement ? ImageElement.parentElement.querySelector(".ImageViewerErrorPane") : null;
    if (ErrorPane) {
        ErrorPane.classList.remove("HiddenElement");
    }
}, true);
