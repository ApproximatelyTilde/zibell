const ImageViewerManager = {
  ViewFile: function (FileID, FileName) {
    const StreamURL = NetworkClient.BuildURL(`/Storage/Files/${FileID}/Stream`);
    const WindowID = `WindowImage_${FileID.replace(/-/g, "_")}`;
    SystemDebugger.LogMessage("DEBUG", "Displaying Image: \"" + FileName + "\" (" + FileID + ", Window=" + WindowID + ")");
    const ContentHTML = `
      <div class="ImageViewerContainer">
        <img src="${StreamURL}" alt="${FileName}" class="ImageViewerElement" />
        <div class="TerminalPane ImageViewerErrorPane HiddenElement MarginTopMedium">
          <div class="TextDanger HeaderText MarginBottomSmall">UNABLE TO LOAD IMAGE</div>
          <div class="TextMuted ImageViewerErrorMessage">The image file could not be retrieved from storage or is in an unsupported format.</div>
        </div>
        <div class="TextMuted SmallText MarginTopSmall">${FileName}</div>
      </div>
    `;
    const Config = {
      ID: WindowID,
      Title: `Image Viewer - ${FileName}`,
      Width: 280,
      Height: 220,
      MinWidth: 280,
      MinHeight: 220,
      Left: 260,
      Top: 140,
      ContentHTML: ContentHTML,
      BypassPlacement: true
    };
    WindowManager.OpenWindow(Config);
  }
};

document.addEventListener("click", function (Event) {
  const Target = Event.target.closest(".ViewImageButton");
  if (!Target) {
    return;
  }
  const FileID = Target.getAttribute("data-file-id");
  const FileName = Target.getAttribute("data-file-name");
  if (!FileID) {
    return;
  }
  ImageViewerManager.ViewFile(FileID, FileName);
});

document.addEventListener("error", function (Event) {
  const ImageElement = Event.target;
  if (!(ImageElement instanceof Element) || !ImageElement.matches(".ImageViewerElement")) {
    return;
  }
  const ImageSource = ImageElement.src;
  const ImageAlt = ImageElement.alt || "Unknown";
  SystemDebugger.LogMessage("ERROR", "Image Load Failure: Unable to load or decode image \"" + ImageAlt + "\" (Source: " + ImageSource + ")");
  ImageElement.classList.add("HiddenElement");
  const ErrorPane = ImageElement.parentElement ? ImageElement.parentElement.querySelector(".ImageViewerErrorPane") : null;
  if (ErrorPane) {
    ErrorPane.classList.remove("HiddenElement");
  }
}, true);
