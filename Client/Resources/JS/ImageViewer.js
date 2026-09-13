const MINIMUM_IMAGE_VIEWER_WIDTH = 280;
const MINIMUM_IMAGE_VIEWER_HEIGHT = 220;
function EscapeAttribute(RawText) {
    return RawText
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}
function ApplyFitWindowDimensions(WindowElement, ContainerElement, ImageElement) {
    const NaturalWidth = ImageElement.naturalWidth;
    const NaturalHeight = ImageElement.naturalHeight;
    if ((NaturalWidth <= 0) || (NaturalHeight <= 0)) {
        return false;
    }
    const ChromeWidth = Math.max(0, (WindowElement.offsetWidth - ContainerElement.clientWidth));
    const ChromeHeight = Math.max(0, (WindowElement.offsetHeight - ContainerElement.clientHeight));
    const MinContentWidth = Math.max(1, (MINIMUM_IMAGE_VIEWER_WIDTH - ChromeWidth));
    const MinContentHeight = Math.max(1, (MINIMUM_IMAGE_VIEWER_HEIGHT - ChromeHeight));
    const AspectRatio = NaturalWidth / NaturalHeight;
    let ContentWidth = MinContentWidth;
    let ContentHeight = Math.round(ContentWidth / AspectRatio);
    if (ContentHeight < MinContentHeight) {
        ContentHeight = MinContentHeight;
        ContentWidth = Math.round(ContentHeight * AspectRatio);
    }
    if (ContentWidth < MinContentWidth) {
        ContentWidth = MinContentWidth;
        ContentHeight = Math.round(ContentWidth / AspectRatio);
    }
    const TargetWidth = Math.max(MINIMUM_IMAGE_VIEWER_WIDTH, Math.round(ContentWidth + ChromeWidth));
    const TargetHeight = Math.max(MINIMUM_IMAGE_VIEWER_HEIGHT, Math.round(ContentHeight + ChromeHeight));
    WindowElement.style.width = `${TargetWidth}px`;
    WindowElement.style.height = `${TargetHeight}px`;
    return true;
}
function EnableFillMode(ContainerElement) {
    if (!ContainerElement) {
        return;
    }
    ContainerElement.classList.add("ImageViewerFillMode");
}
function AttachImageViewerBehavior(WindowID) {
    const WindowElement = document.getElementById(WindowID);
    const ContainerElement = WindowElement?.querySelector(".ImageViewerContainer") ?? null;
    const ImageElement = WindowElement?.querySelector(".ImageViewerElement") ?? null;
    if ((!WindowElement) || (!ContainerElement) || (!ImageElement)) {
        return;
    }
    let IgnoringResize = true;
    let LastWidth = ContainerElement.clientWidth;
    let LastHeight = ContainerElement.clientHeight;
    const FitAndArm = () => {
        if (ContainerElement.classList.contains("ImageViewerFillMode")) {
            return;
        }
        IgnoringResize = true;
        ApplyFitWindowDimensions(WindowElement, ContainerElement, ImageElement);
        window.requestAnimationFrame(() => {
            LastWidth = ContainerElement.clientWidth;
            LastHeight = ContainerElement.clientHeight;
            IgnoringResize = false;
        });
    };
    if (ImageElement.complete && (ImageElement.naturalWidth > 0)) {
        FitAndArm();
    }
    else {
        ImageElement.addEventListener("load", FitAndArm, { once: true });
    }
    if (typeof ResizeObserver !== "undefined") {
        const Observer = new ResizeObserver(() => {
            if (IgnoringResize) {
                return;
            }
            const CurrentWidth = ContainerElement.clientWidth;
            const CurrentHeight = ContainerElement.clientHeight;
            if ((CurrentWidth !== LastWidth) || (CurrentHeight !== LastHeight)) {
                EnableFillMode(ContainerElement);
                Observer.disconnect();
            }
        });
        Observer.observe(ContainerElement);
    }
}
function OpenImageViewerWindow(WindowID, ImageURL, TitleText, LeftOffset, TopOffset) {
    const SafeTitle = TitleText || "Image";
    const EscapedURL = EscapeAttribute(ImageURL);
    const EscapedAlt = EscapeAttribute(SafeTitle);
    const ContentHTML = `
      <div class="ImageViewerContainer">
        <img src="${EscapedURL}" alt="${EscapedAlt}" class="ImageViewerElement" />
        <div class="TerminalPane ImageViewerErrorPane HiddenElement MarginTopMedium">
          <div class="TextDanger HeaderText MarginBottomSmall">UNABLE TO LOAD IMAGE</div>
          <div class="TextMuted ImageViewerErrorMessage">The image file could not be retrieved or is in an unsupported format.</div>
        </div>
      </div>
    `;
    const Config = {
        ID: WindowID,
        Title: `Image Viewer - ${SafeTitle}`,
        Width: MINIMUM_IMAGE_VIEWER_WIDTH,
        Height: MINIMUM_IMAGE_VIEWER_HEIGHT,
        MinWidth: MINIMUM_IMAGE_VIEWER_WIDTH,
        MinHeight: MINIMUM_IMAGE_VIEWER_HEIGHT,
        Left: LeftOffset,
        Top: TopOffset,
        ContentHTML: ContentHTML,
        BypassPlacement: true
    };
    WindowManager.OpenWindow(Config);
    AttachImageViewerBehavior(WindowID);
}
export const ImageViewer = {
    ViewImage(FileID, FileName) {
        const StreamURL = NetworkClient.BuildURL(`/Storage/Files/${FileID}/Stream`);
        const WindowID = `WindowImage_${FileID.replace(/-/g, "_")}`;
        SystemDebugger.Log("DEBUG", `Displaying Image: "${FileName}" (${FileID}, Window=${WindowID})`);
        OpenImageViewerWindow(WindowID, StreamURL, FileName, 260, 140);
    },
    ViewDirectURL(ImageURL, TitleText) {
        const SafeID = ImageURL.replace(/[^a-zA-Z0-9]/g, "_").slice(-32);
        const WindowID = `WindowImage_${SafeID}`;
        OpenImageViewerWindow(WindowID, ImageURL, TitleText || "Image", 220, 100);
    }
};
window.ImageViewer = ImageViewer;
document.addEventListener("click", (EventObject) => {
    const EventTarget = EventObject.target;
    if (!(EventTarget instanceof Element)) {
        return;
    }
    const Target = EventTarget.closest(".ViewImageButton");
    if (!Target) {
        return;
    }
    const FileID = Target.getAttribute("data-file-id");
    const FileName = Target.getAttribute("data-file-name") ?? "";
    if (!FileID) {
        return;
    }
    ImageViewer.ViewImage(FileID, FileName);
});
document.addEventListener("click", (EventObject) => {
    const EventTarget = EventObject.target;
    if (!(EventTarget instanceof Element)) {
        return;
    }
    const ArtworkButton = EventTarget.closest(".MGT2EArtworkButton");
    if (!ArtworkButton) {
        return;
    }
    const ImageURL = ArtworkButton.getAttribute("data-image-url");
    const ImageName = ArtworkButton.getAttribute("data-image-title") ?? "Image";
    if (!ImageURL) {
        return;
    }
    ImageViewer.ViewDirectURL(ImageURL, ImageName);
});
document.addEventListener("click", (EventObject) => {
    const EventTarget = EventObject.target;
    if (!(EventTarget instanceof HTMLImageElement) || (!EventTarget.matches(".ImageViewerElement"))) {
        return;
    }
    EnableFillMode(EventTarget.closest(".ImageViewerContainer"));
});
document.addEventListener("error", (EventObject) => {
    const ImageElement = EventObject.target;
    if ((!(ImageElement instanceof HTMLImageElement)) || (!ImageElement.matches(".ImageViewerElement"))) {
        return;
    }
    const ImageSource = ImageElement.src;
    const ImageAlt = ImageElement.alt || "Unknown";
    SystemDebugger.Log("ERROR", `Image Load Failure: Unable to load or decode image "${ImageAlt}" (Source: ${ImageSource})`);
    ImageElement.classList.add("HiddenElement");
    const ErrorPane = ImageElement.parentElement ? ImageElement.parentElement.querySelector(".ImageViewerErrorPane") : null;
    if (ErrorPane) {
        ErrorPane.classList.remove("HiddenElement");
    }
}, true);
//# sourceMappingURL=ImageViewer.js.map