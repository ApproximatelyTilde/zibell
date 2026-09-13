const WindowManager = {
    TopZIndex: 100,
    BottomZIndex: 90,
    PinnedTopZIndex: 1010,
    PinnedBottomZIndex: 1000,
    ActiveWindow: null,
    LastActiveClientWindow: null,
    WindowInteractionHistory: [],
    Windows: {},
    IsPlacementActive: false,
    JustFinishedPlacement: false,
    IsDraggingWindow: false,
    JustFinishedDragging: false,
    PlacementConfig: null,
    PlacementAbortController: null,
    PreviousPositions: {},
    LastPointerX: 100,
    LastPointerY: 60,

    Initialize: function () {
        SystemDebugger.LogMessage("DEBUG", "Window Manager Initialized: ZRange=" + this.BottomZIndex + ".." + this.TopZIndex);
        window.WindowManager = this;
        document.addEventListener("mousemove", function (Event) {
            WindowManager.LastPointerX = Event.clientX;
            WindowManager.LastPointerY = Event.clientY;
        });

        document.addEventListener("mousedown", function (Event) {
            if (Event.button !== 0) {
                return;
            }
            const WindowElement = Event.target instanceof Element ? Event.target.closest(".DesktopWindow") : null;
            if (!WindowElement) {
                return;
            }
            if (Event.target.closest(".WindowTitlebar")) {
                return;
            }
            const WindowID = WindowElement.getAttribute("id");
            if (WindowID) {
                WindowManager.RecordWindowInteraction(WindowID);
                if (WindowManager.ActiveWindow !== WindowID) {
                    WindowManager.FocusWindow(WindowID);
                }
            }
        });

        document.addEventListener("click", function (Event) {
            const MinimizeButton = Event.target instanceof Element ? Event.target.closest(".WindowControlMinimizeButton") : null;
            if (MinimizeButton) {
                Event.stopPropagation();
                const WindowElement = MinimizeButton.closest(".DesktopWindow");
                const WindowID = WindowElement ? WindowElement.getAttribute("id") : null;
                WindowManager.MinimizeWindow(WindowID);
                return;
            }

            const PinButton = Event.target instanceof Element ? Event.target.closest(".WindowControlPinButton") : null;
            if (PinButton) {
                Event.stopPropagation();
                const WindowElement = PinButton.closest(".DesktopWindow");
                const WindowID = WindowElement ? WindowElement.getAttribute("id") : null;
                WindowManager.TogglePinWindow(WindowID);
            }
        });

        document.addEventListener("dblclick", function (Event) {
            const TitlebarElement = Event.target instanceof Element ? Event.target.closest(".WindowTitlebar") : null;
            if (!TitlebarElement) {
                return;
            }
            if (Event.target.closest(".WindowControlButton")) {
                return;
            }
            const WindowElement = TitlebarElement.closest(".DesktopWindow");
            const WindowID = WindowElement ? WindowElement.getAttribute("id") : null;
            WindowManager.ToggleMaximizeWindow(WindowID);
        });

        const DesktopElement = document.getElementById("DesktopContainer");
        if (DesktopElement && typeof ResizeObserver !== "undefined") {
            this.DesktopResizeObserver = new ResizeObserver(() => {
                this.HandleDesktopResize();
            });
            this.DesktopResizeObserver.observe(DesktopElement);
        }
        window.addEventListener("resize", () => {
            this.HandleDesktopResize();
        });
    },

    HandleDesktopResize: function () {
        const DesktopElement = document.getElementById("DesktopContainer");
        if (!DesktopElement) {
            return;
        }
        const AvailableWidth = DesktopElement.offsetWidth;
        const AvailableHeight = DesktopElement.offsetHeight;
        if (AvailableWidth <= 0 || AvailableHeight <= 0) {
            return;
        }

        Object.keys(this.Windows).forEach((WindowID) => {
            const WindowDom = document.getElementById(WindowID);
            if (!WindowDom) {
                return;
            }
            const Config = this.Windows[WindowID] || {};
            if (Config.IsFullscreenWindow || WindowDom.classList.contains("MaximizedWindow")) {
                WindowDom.style.left = "0px";
                WindowDom.style.top = "0px";
                WindowDom.style.setProperty("--WindowLeft", "0px");
                WindowDom.style.setProperty("--WindowTop", "0px");
                WindowDom.style.width = "100%";
                WindowDom.style.height = "100%";
                return;
            }

            if (WindowDom.classList.contains("MinimizedWindow")) {
                return;
            }

            const MinW = Math.min(Config.MinWidth || 160, AvailableWidth);
            const MinH = Math.min(Config.MinHeight || 120, AvailableHeight);
            let CurW = WindowDom.offsetWidth || Config.Width || 320;
            let CurH = WindowDom.offsetHeight || Config.Height || 240;

            if (CurW > AvailableWidth) {
                CurW = Math.max(MinW, Math.floor(AvailableWidth / 4) * 4);
                WindowDom.style.width = `${CurW}px`;
                WindowDom.style.minWidth = `${Math.min(MinW, CurW)}px`;
            }
            if (CurH > AvailableHeight) {
                CurH = Math.max(MinH, Math.floor(AvailableHeight / 4) * 4);
                WindowDom.style.height = `${CurH}px`;
                WindowDom.style.minHeight = `${Math.min(MinH, CurH)}px`;
            }

            const MaxLeft = Math.max(0, AvailableWidth - CurW);
            const MaxTop = Math.max(0, AvailableHeight - CurH);
            let CurLeft = Math.max(0, Math.min(MaxLeft, WindowDom.offsetLeft || 0));
            let CurTop = Math.max(0, Math.min(MaxTop, WindowDom.offsetTop || 0));
            CurLeft = Math.round(CurLeft / 4) * 4;
            CurTop = Math.round(CurTop / 4) * 4;

            WindowDom.style.left = `${CurLeft}px`;
            WindowDom.style.top = `${CurTop}px`;
            WindowDom.style.setProperty("--WindowLeft", `${CurLeft}px`);
            WindowDom.style.setProperty("--WindowTop", `${CurTop}px`);
        });

        document.querySelectorAll(".DesktopIconBox").forEach((IconDom) => {
            const MaxLeft = Math.max(0, AvailableWidth - IconDom.offsetWidth);
            const MaxTop = Math.max(0, AvailableHeight - IconDom.offsetHeight);
            const NewLeft = Math.round(Math.max(0, Math.min(MaxLeft, IconDom.offsetLeft || 0)) / 4) * 4;
            const NewTop = Math.round(Math.max(0, Math.min(MaxTop, IconDom.offsetTop || 0)) / 4) * 4;
            IconDom.style.left = `${NewLeft}px`;
            IconDom.style.top = `${NewTop}px`;
            IconDom.style.setProperty("--IconLeft", `${NewLeft}px`);
            IconDom.style.setProperty("--IconTop", `${NewTop}px`);
        });
    },

    RecordWindowInteraction: function (WindowID) {
        if (!WindowID) {
            return;
        }
        this.WindowInteractionHistory = this.WindowInteractionHistory.filter(function (ExistingID) {
            return ExistingID !== WindowID;
        });
        this.WindowInteractionHistory.push(WindowID);
    },

    ActivateLastInteractedWindow: function () {
        for (let Index = this.WindowInteractionHistory.length - 1; Index >= 0; Index -= 1) {
            const CandidateID = this.WindowInteractionHistory[Index];
            const CandidateElement = document.getElementById(CandidateID);
            if (CandidateElement && !CandidateElement.classList.contains("MinimizedWindow") && CandidateElement.style.display !== "none") {
                this.FocusWindow(CandidateID);
                return;
            }
        }
    },

    IsWindowPinned: function (WindowID) {
        if (!WindowID) {
            return false;
        }
        const WindowElement = document.getElementById(WindowID);
        return Boolean(WindowElement && WindowElement.classList.contains("PinnedWindow"));
    },

    PinWindow: function (WindowID) {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }
        WindowElement.classList.add("PinnedWindow");
        const PinButton = WindowElement.querySelector(".WindowControlPinButton");
        if (PinButton) {
            PinButton.setAttribute("title", "Unpin");
        }
        const Config = this.Windows[WindowID];
        if (!Config || (!Config.IsModal && !Config.KillOnClose)) {
            const MinimizeButton = WindowElement.querySelector(".WindowControlMinimizeButton");
            if (MinimizeButton) {
                MinimizeButton.disabled = true;
            }
        }
        this.FocusWindow(WindowID);
    },

    UnpinWindow: function (WindowID) {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }
        WindowElement.classList.remove("PinnedWindow");
        const PinButton = WindowElement.querySelector(".WindowControlPinButton");
        if (PinButton) {
            PinButton.setAttribute("title", "Pin");
        }
        const MinimizeButton = WindowElement.querySelector(".WindowControlMinimizeButton");
        if (MinimizeButton) {
            MinimizeButton.disabled = false;
        }
        this.FocusWindow(WindowID);
    },

    TogglePinWindow: function (WindowID) {
        if (!WindowID) {
            return;
        }
        if (this.IsWindowPinned(WindowID)) {
            this.UnpinWindow(WindowID);
        } else {
            this.PinWindow(WindowID);
        }
    },

    FocusWindow: function (WindowID) {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }
        this.RecordWindowInteraction(WindowID);
        const Config = this.Windows[WindowID];
        let TargetZIndex = 0;
        if (Config && Config.IsModal) {
            TargetZIndex = Math.max(8000, this.PinnedTopZIndex + 10) + 1;
        } else if (this.IsWindowPinned(WindowID)) {
            this.PinnedTopZIndex += 1;
            TargetZIndex = this.PinnedTopZIndex;
        } else {
            this.TopZIndex += 1;
            TargetZIndex = this.TopZIndex;
        }
        SystemDebugger.LogMessage("DEBUG", "Window Focused: \"" + WindowID + "\" (ZIndex=" + TargetZIndex + ")");
        WindowElement.style.zIndex = String(TargetZIndex);
        document.querySelectorAll(".DesktopWindow").forEach((El) => {
            El.classList.remove("ActiveWindow");
        });
        WindowElement.classList.remove("MinimizedWindow");
        WindowElement.style.display = "";
        WindowElement.classList.add("ActiveWindow");
        this.ActiveWindow = WindowID;
        if (WindowID !== "WindowApplicationLauncher") {
            this.LastActiveClientWindow = WindowID;
            if (window.DesktopApplication) {
                DesktopApplication.CloseLaunchpadSubmenus();
            }
        }
        this.RemoveIconBox(WindowID);
        if (window.DesktopApplication) {
            DesktopApplication.ZoomIntoScreen();
        }
        this.SyncModalBackdrop();
    },

    SyncModalBackdrop: function () {
        const DesktopElement = document.getElementById("DesktopContainer");
        if (!DesktopElement) {
            return;
        }
        let TopModalID = null;
        let TopModalZ = 0;
        Object.keys(this.Windows).forEach((WinID) => {
            const Cfg = this.Windows[WinID];
            if (!Cfg || !Cfg.IsModal) {
                return;
            }
            const WinEl = document.getElementById(WinID);
            if (!WinEl) {
                return;
            }
            const ZVal = parseInt(WinEl.style.zIndex || "0", 10) || 0;
            if (ZVal >= TopModalZ) {
                TopModalZ = ZVal;
                TopModalID = WinID;
            }
        });
        let Backdrop = document.getElementById("DesktopModalBackdrop");
        if (!TopModalID) {
            if (Backdrop) {
                Backdrop.remove();
            }
            return;
        }
        if (!Backdrop) {
            Backdrop = document.createElement("div");
            Backdrop.id = "DesktopModalBackdrop";
            Backdrop.className = "DesktopModalBackdrop";
            Backdrop.addEventListener("mousedown", (Ev) => {
                Ev.preventDefault();
                Ev.stopPropagation();
                if (Backdrop.dataset.topModalId) {
                    WindowManager.FocusWindow(Backdrop.dataset.topModalId);
                }
            });
            DesktopElement.appendChild(Backdrop);
        }
        Backdrop.dataset.topModalId = TopModalID;
        Backdrop.style.zIndex = String(Math.max(1, TopModalZ - 1));
    },

    LowerWindow: function (WindowID) {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }
        let TargetZIndex = 0;
        if (this.IsWindowPinned(WindowID)) {
            this.PinnedBottomZIndex -= 1;
            TargetZIndex = this.PinnedBottomZIndex;
        } else {
            this.BottomZIndex -= 1;
            TargetZIndex = this.BottomZIndex;
        }
        SystemDebugger.LogMessage("DEBUG", "Window Lowered: \"" + WindowID + "\" (ZIndex=" + TargetZIndex + ")");
        WindowElement.style.zIndex = String(TargetZIndex);
        WindowElement.classList.remove("ActiveWindow");
        if (this.ActiveWindow === WindowID) {
            this.ActiveWindow = null;
            const OpenWindows = Array.from(document.querySelectorAll(".DesktopWindow:not(.MinimizedWindow)")).filter((El) => El.id !== WindowID);
            if (OpenWindows.length > 0) {
                let HighestZIndex = -Infinity;
                let TopWindowID = null;
                OpenWindows.forEach((El) => {
                    const CurrentZIndex = parseInt(getComputedStyle(El).zIndex, 10) || 0;
                    if (CurrentZIndex > HighestZIndex) {
                        HighestZIndex = CurrentZIndex;
                        TopWindowID = El.getAttribute("id");
                    }
                });
                if (TopWindowID) {
                    document.getElementById(TopWindowID)?.classList.add("ActiveWindow");
                    this.ActiveWindow = TopWindowID;
                    this.RecordWindowInteraction(TopWindowID);
                    if (TopWindowID !== "WindowApplicationLauncher") {
                        this.LastActiveClientWindow = TopWindowID;
                    }
                }
            }
        }
    },

    CancelWindowPlacement: function () {
        if (!this.IsPlacementActive) {
            return;
        }
        SystemDebugger.LogMessage("DEBUG", "Window Placement Cancelled: \"" + (this.PlacementConfig ? this.PlacementConfig.ID : "None") + "\"");
        this.IsPlacementActive = false;
        this.JustFinishedPlacement = true;
        setTimeout(() => {
            WindowManager.JustFinishedPlacement = false;
        }, 150);
        this.PlacementConfig = null;
        document.getElementById("WindowPlacementGrid")?.remove();
        document.getElementById("WindowResizeGrid")?.remove();
        if (this.PlacementAbortController) {
            this.PlacementAbortController.abort();
            this.PlacementAbortController = null;
        }
    },

    BeginWindowPlacement: function (Config) {
        this.CancelWindowPlacement();
        this.IsPlacementActive = true;
        this.PlacementConfig = Config;

        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;

        const MinimumWidth = Config.MinWidth || 200;
        const MinimumHeight = Config.MinHeight || 150;
        let CurrentWidth = Math.floor(Math.min(Config.MinWidth || Config.Width || 200, AvailableWidth) / 4) * 4;
        let CurrentHeight = Math.floor(Math.min(Config.MinHeight || Config.Height || 150, AvailableHeight) / 4) * 4;
        CurrentWidth = Math.max(Math.min(MinimumWidth, AvailableWidth), CurrentWidth);
        CurrentHeight = Math.max(Math.min(MinimumHeight, AvailableHeight), CurrentHeight);
        SystemDebugger.LogMessage("DEBUG", "Window Placement Started: \"" + Config.ID + "\" (Initial=" + CurrentWidth + "x" + CurrentHeight + ")");

        const ComputeDesktopCoordinates = (ClientX, ClientY) => {
            if (!DesktopElement) {
                return {
                    RelativeX: ClientX,
                    RelativeY: ClientY
                };
            }
            const DesktopRectangle = DesktopElement.getBoundingClientRect();
            const ScaleFactorX = DesktopElement.offsetWidth / (DesktopRectangle.width || 1);
            const ScaleFactorY = DesktopElement.offsetHeight / (DesktopRectangle.height || 1);
            const RelativeX = (ClientX - DesktopRectangle.left) * ScaleFactorX;
            const RelativeY = (ClientY - DesktopRectangle.top) * ScaleFactorY;
            return {
                RelativeX: RelativeX,
                RelativeY: RelativeY
            };
        };

        let InitialCoordinates = ComputeDesktopCoordinates(this.LastPointerX, this.LastPointerY);
        const InitialMaximumLeft = Math.max(0, AvailableWidth - CurrentWidth);
        const InitialMaximumTop = Math.max(0, AvailableHeight - CurrentHeight);
        let CurrentLeft = Math.max(0, Math.min(InitialMaximumLeft, Math.round(InitialCoordinates.RelativeX / 4) * 4));
        let CurrentTop = Math.max(0, Math.min(InitialMaximumTop, Math.round(InitialCoordinates.RelativeY / 4) * 4));

        const IsResizable = Config.IsResizable !== false;
        let IsMiddleResizing = false;
        let IsInteractiveSizing = false;
        let HasMiddleResized = false;
        let ResizeAnchorLeft = CurrentLeft;
        let ResizeAnchorTop = CurrentTop;
        let IsPlacementReady = false;

        setTimeout(() => {
            IsPlacementReady = true;
        }, 10);

        const GridHTML = `
      <div id="WindowPlacementGrid" class="WindowPlacementGrid">
        <div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div>
      </div>
    `;

        DesktopElement?.insertAdjacentHTML("beforeend", GridHTML);
        const PlacementGrid = document.getElementById("WindowPlacementGrid");

        function UpdateGridGeometry() {
            if (!PlacementGrid) {
                return;
            }
            PlacementGrid.style.width = CurrentWidth + "px";
            PlacementGrid.style.height = CurrentHeight + "px";
            PlacementGrid.style.left = CurrentLeft + "px";
            PlacementGrid.style.top = CurrentTop + "px";
        }

        UpdateGridGeometry();

        this.PlacementAbortController = new AbortController();
        const PlacementSignal = this.PlacementAbortController.signal;

        window.addEventListener("mousemove", (Event) => {
            WindowManager.LastPointerX = Event.clientX;
            WindowManager.LastPointerY = Event.clientY;
            const Coordinates = ComputeDesktopCoordinates(Event.clientX, Event.clientY);

            if (IsResizable && (IsMiddleResizing || IsInteractiveSizing)) {
                HasMiddleResized = true;
                const DeltaWidth = Coordinates.RelativeX - ResizeAnchorLeft;
                const DeltaHeight = Coordinates.RelativeY - ResizeAnchorTop;
                const MaximumWidth = AvailableWidth - ResizeAnchorLeft;
                const MaximumHeight = AvailableHeight - ResizeAnchorTop;
                const WindowConfiguration = Config || {};
                const ConfigMinWidth = WindowConfiguration.MinWidth || 200;
                const ConfigMinHeight = WindowConfiguration.MinHeight || 150;
                const ClampedMinWidth = Math.min(ConfigMinWidth, MaximumWidth);
                const ClampedMinHeight = Math.min(ConfigMinHeight, MaximumHeight);
                CurrentWidth = Math.max(ClampedMinWidth, Math.min(MaximumWidth, Math.round(DeltaWidth / 4) * 4));
                CurrentHeight = Math.max(ClampedMinHeight, Math.min(MaximumHeight, Math.round(DeltaHeight / 4) * 4));
            } else {
                const MaximumLeft = Math.max(0, AvailableWidth - CurrentWidth);
                const MaximumTop = Math.max(0, AvailableHeight - CurrentHeight);
                CurrentLeft = Math.max(0, Math.min(MaximumLeft, Math.round(Coordinates.RelativeX / 4) * 4));
                CurrentTop = Math.max(0, Math.min(MaximumTop, Math.round(Coordinates.RelativeY / 4) * 4));
                ResizeAnchorLeft = CurrentLeft;
                ResizeAnchorTop = CurrentTop;
            }
            UpdateGridGeometry();
        }, { signal: PlacementSignal });

        window.addEventListener("mousedown", (Event) => {
            if (!IsPlacementReady) {
                return;
            }
            Event.preventDefault();
            Event.stopPropagation();

            if (Event.button === 1 && IsResizable) {
                IsMiddleResizing = true;
                HasMiddleResized = false;
                ResizeAnchorLeft = CurrentLeft;
                ResizeAnchorTop = CurrentTop;
                return;
            }

            if (Event.button === 0) {
                WindowManager.FinalizeWindowPlacement(Config, CurrentLeft, CurrentTop, CurrentWidth, CurrentHeight);
                return;
            }

            if (Event.button === 2) {
                if (IsResizable) {
                    const MaximumVerticalHeight = AvailableHeight - CurrentTop;
                    CurrentHeight = Math.floor(MaximumVerticalHeight / 4) * 4;
                }
                WindowManager.FinalizeWindowPlacement(Config, CurrentLeft, CurrentTop, CurrentWidth, CurrentHeight);
                return;
            }
        }, { signal: PlacementSignal });

        window.addEventListener("mouseup", (Event) => {
            if (!IsPlacementReady) {
                return;
            }
            if (Event.button === 1 && IsMiddleResizing) {
                Event.preventDefault();
                Event.stopPropagation();
                IsMiddleResizing = false;
                if (HasMiddleResized) {
                    WindowManager.FinalizeWindowPlacement(Config, ResizeAnchorLeft, ResizeAnchorTop, CurrentWidth, CurrentHeight);
                } else {
                    IsInteractiveSizing = !IsInteractiveSizing;
                }
            }
        }, { signal: PlacementSignal });

        window.addEventListener("contextmenu", (Event) => {
            Event.preventDefault();
            Event.stopPropagation();
        }, { signal: PlacementSignal });

        window.addEventListener("keydown", (Event) => {
            if (Event.key === "Escape") {
                WindowManager.CancelWindowPlacement();
            }
        }, { signal: PlacementSignal });
    },

    FinalizeWindowPlacement: function (Config, Left, Top, Width, Height) {
        this.CancelWindowPlacement();
        this.InstantiateWindow(Config, Left, Top, Width, Height);
    },

    InstantiateWindow: function (Config, Left, Top, Width, Height) {
        const {
            ID,
            Title,
            ContentHTML = "",
            ContentURL = null
        } = Config;
        const IsResizable = Config.IsResizable !== false;
        const ShouldKillOnClose = Boolean(Config.IsModal || Config.KillOnClose);
        const ControlTitle = ShouldKillOnClose ? "Close" : "Iconify";
        const ResizeButtonHTML = IsResizable ? `
          <button class="WindowControlButton WindowControlPinButton" type="button" title="Pin">
            <span class="WindowButtonIcon WindowButtonIconPin" aria-hidden="true"></span>
          </button>
          <button class="WindowControlButton WindowControlResizeButton" type="button" title="Resize">
            <span class="WindowButtonIcon WindowButtonIconResize" aria-hidden="true"></span>
          </button>
        ` : "";
        const WindowHTML = `
      <div id="${ID}" class="DesktopWindow ActiveWindow${Config.IsModal ? " ModalDesktopWindow" : ""}">
        <div class="WindowTitlebar" id="WindowTitlebar_${ID}">
          <button class="WindowControlButton WindowControlMinimizeButton" type="button" title="${ControlTitle}">
            <span class="WindowButtonIcon WindowButtonIconMinimize" aria-hidden="true"></span>
          </button>
          <span class="WindowTitle">${Title}</span>
          ${ResizeButtonHTML}
        </div>
        <div class="WindowTitleDivider"></div>
        <div class="WindowContent" id="WindowContent_${ID}">
          ${ContentHTML}
        </div>
      </div>
    `;

        const DesktopElement = document.getElementById("DesktopContainer");
        DesktopElement?.insertAdjacentHTML("beforeend", WindowHTML);
        const WindowDomNode = document.getElementById(ID);
        const DesktopWidth = DesktopElement ? DesktopElement.offsetWidth : Width;
        const DesktopHeight = DesktopElement ? DesktopElement.offsetHeight : Height;
        if (WindowDomNode) {
            if (Config.IsFullscreenWindow) {
                this.PreviousPositions[ID] = {
                    "left": "0px",
                    "top": "0px",
                    "width": `${Math.max(320, Math.floor(DesktopWidth * 0.8 / 4) * 4)}px`,
                    "height": `${Math.max(240, Math.floor(DesktopHeight * 0.8 / 4) * 4)}px`
                };
                WindowDomNode.style.width = "100%";
                WindowDomNode.style.height = "100%";
                WindowDomNode.style.minWidth = "200px";
                WindowDomNode.style.minHeight = "150px";
                WindowDomNode.style.left = "0px";
                WindowDomNode.style.top = "0px";
                WindowDomNode.style.setProperty("--WindowLeft", "0px");
                WindowDomNode.style.setProperty("--WindowTop", "0px");
                WindowDomNode.style.zIndex = String(++this.TopZIndex);
                WindowDomNode.classList.add("MaximizedWindow");
            } else if (Config.SizePercent) {
                const SizePercent = Number(Config.SizePercent);
                const OffsetPercent = (100 - SizePercent) / 2;
                WindowDomNode.style.width = `${SizePercent}%`;
                WindowDomNode.style.height = `${SizePercent}%`;
                WindowDomNode.style.left = `${OffsetPercent}%`;
                WindowDomNode.style.top = `${OffsetPercent}%`;
                WindowDomNode.style.setProperty("--WindowLeft", `${WindowDomNode.offsetLeft}px`);
                WindowDomNode.style.setProperty("--WindowTop", `${WindowDomNode.offsetTop}px`);
                WindowDomNode.style.zIndex = String(++this.TopZIndex);
                if (Config.MinWidth) {
                    WindowDomNode.style.minWidth = `${Config.MinWidth}px`;
                }
                if (Config.MinHeight) {
                    WindowDomNode.style.minHeight = `${Config.MinHeight}px`;
                }
            } else {
                WindowDomNode.style.width = `${Width}px`;
                WindowDomNode.style.height = `${Height}px`;
                WindowDomNode.style.left = `${Left}px`;
                WindowDomNode.style.top = `${Top}px`;
                WindowDomNode.style.setProperty("--WindowLeft", `${Left}px`);
                WindowDomNode.style.setProperty("--WindowTop", `${Top}px`);
                WindowDomNode.style.zIndex = String(++this.TopZIndex);
                if (Config.MinWidth) {
                    WindowDomNode.style.minWidth = `${Config.MinWidth}px`;
                }
                if (Config.MinHeight) {
                    WindowDomNode.style.minHeight = `${Config.MinHeight}px`;
                }
            }
        }
        SystemDebugger.LogMessage("DEBUG", "Window Instantiated: \"" + ID + "\" (" + Width + "x" + Height + "@" + Left + "," + Top + ", Z=" + this.TopZIndex + ")");
        if (window.htmx && WindowDomNode) {
            htmx.process(WindowDomNode);
        }
        this.Windows[ID] = Config;
        this.MakeDraggable(ID);
        if (IsResizable) {
            this.MakeResizable(ID);
        }
        this.FocusWindow(ID);
        if (ContentURL) {
            this.LoadWindowContent(ID, ContentURL);
        }
    },

    OpenWindow: function (Config) {
        SystemDebugger.LogMessage("DEBUG", "Window Open Requested: \"" + Config.ID + "\" (BypassPlacement=" + (!!Config.BypassPlacement) + ")");
        const {
            ID,
            Width = 640,
            Height = 480,
            Left = 100,
            Top = 60
        } = Config;
        if (document.getElementById(ID)) {
            if (Config.ContentURL && (!this.Windows[ID] || (this.Windows[ID].ContentURL !== Config.ContentURL) || (ID === "WindowCharacterSheet"))) {
                this.Windows[ID] = Config;
                if (Config.Title) {
                    this.SetWindowTitle(ID, Config.Title);
                }

                this.LoadWindowContent(ID, Config.ContentURL);
            }

            else if (Config.ContentHTML) {
                this.Windows[ID] = Config;
                if (Config.Title) {
                    this.SetWindowTitle(ID, Config.Title);
                }

                const ContentTarget = document.getElementById(`WindowContent_${ID}`);
                if (ContentTarget) {
                    ContentTarget.innerHTML = Config.ContentHTML;
                    if (window.htmx) {
                        htmx.process(ContentTarget);
                    }
                }
            }

            this.RestoreWindow(ID);
            return;
        }

        if (Config.BypassPlacement) {
            const OffsetShift = Config.ExactPlacement ? 0 : (Object.keys(this.Windows).length % 6) * 24;
            const DesktopElement = document.getElementById("DesktopContainer");
            const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
            const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
            const MinimumWidth = Config.MinWidth || 160;
            const MinimumHeight = Config.MinHeight || 120;
            const SpawnWidth = Config.ExactPlacement ? Width : (Config.MinWidth || Width);
            const SpawnHeight = Config.ExactPlacement ? Height : (Config.MinHeight || Height);
            const TargetWidth = Math.floor(Math.min(SpawnWidth, Math.max(MinimumWidth, AvailableWidth - 40)) / 4) * 4;
            const TargetHeight = Math.floor(Math.min(SpawnHeight, Math.max(MinimumHeight, AvailableHeight - 40)) / 4) * 4;
            const MaxLeft = Config.ExactPlacement ? Math.max(0, AvailableWidth - TargetWidth - 4) : Math.max(0, AvailableWidth - TargetWidth - 20);
            const MaxTop = Config.ExactPlacement ? Math.max(0, AvailableHeight - TargetHeight - 4) : Math.max(0, AvailableHeight - TargetHeight - 20);
            const TargetLeft = Math.floor(Math.min(Left + OffsetShift, MaxLeft) / 4) * 4;
            const TargetTop = Math.floor(Math.min(Top + OffsetShift, MaxTop) / 4) * 4;
            this.InstantiateWindow(Config, TargetLeft, TargetTop, TargetWidth, TargetHeight);
            return;
        }

        this.BeginWindowPlacement(Config);
    },

    LoadWindowContent: async function (ID, URL) {
        try {
            const Response = await NetworkClient.Fetch(URL);
            const HTML = await Response.text();
            const ContentDomNode = document.getElementById(`WindowContent_${ID}`);
            if (ContentDomNode) {
                ContentDomNode.innerHTML = HTML;
            }
            if (window.htmx && ContentDomNode) {
                htmx.process(ContentDomNode);
            }
            if (window.DesktopApplication && ContentDomNode) {
                DesktopApplication.InitializeAutoResizeTextareas(ContentDomNode);
                if (ID === "WindowCharacterSheet") {
                    DesktopApplication.InitializeAbilitiesTab(ContentDomNode);
                    DesktopApplication.InitializeInventoryTab(ContentDomNode);
                    DesktopApplication.InitializeCharacterSheetBaseline();
                    DesktopApplication.EvaluateCharacterSheetDirtyState();
                }
                if (ID === "WindowSearchCharacters") {
                    DesktopApplication.AdjustSearchCharactersSortSelectWidth();
                }
                if (ID === "WindowClock") {
                    if (window.DesktopMonitoringClients) {
                        DesktopMonitoringClients.UpdateClockHands();
                    }
                }
                if (ID === "WindowCompendium") {
                    if (window.CompendiumManager) {
                        CompendiumManager.Initialize(ContentDomNode);
                    }
                }
                if (ID === "WindowVehicleDesigner") {
                    if (typeof VehicleDesigner !== "undefined") {
                        VehicleDesigner.Initialize(ContentDomNode);
                    }
                }
                if (ID === "WindowContractGenerator") {
                    if (typeof ContractGenerator !== "undefined") {
                        ContractGenerator.Initialize(ContentDomNode);
                    }
                }
                if (ID === "WindowEditFeature") {
                    if (window.EditFeatureManager) {
                        const URLObject = new URL(URL, window.location.origin);
                        const FeatureParam = URLObject.searchParams.get("FeatureName") || "";
                        EditFeatureManager.LoadFeature(FeatureParam);
                    }
                }
            }
            if (window.CharacterSheetFuzzySearch && ContentDomNode) {
                CharacterSheetFuzzySearch.InitializeAllTagContainers(ContentDomNode);
            }
            SystemDebugger.LogMessage("DEBUG", "Window Content Loaded: \"" + ID + "\" (" + HTML.length + " Chars, URL=\"" + URL + "\")");
        } catch (Error) {
            SystemDebugger.LogMessage("DEBUG", "Window Content Failed: \"" + ID + "\" (URL=\"" + URL + "\", Error=" + Error.message + ")");
            const ContentDomNode = document.getElementById(`WindowContent_${ID}`);
            if (ContentDomNode) {
                ContentDomNode.innerHTML = '<div class="TerminalPane MarginTopMedium"><div class="TextDanger HeaderText MarginBottomSmall">CONNECTION FAILED</div><div class="TextMuted">Unable to establish connection to load window content.</div></div>';
            }
        }
    },

    CloseWindow: function (WindowID) {
        SystemDebugger.LogMessage("DEBUG", "Window Closed: \"" + WindowID + "\"");
        this.RemoveIconBox(WindowID);
        if (WindowID === "WindowSearchCharacters") {
            document.getElementById("SearchCharactersFilterModal")?.remove();
        }
        document.getElementById("WindowResizeGrid")?.remove();
        document.getElementById(WindowID)?.remove();
        delete this.Windows[WindowID];
        delete this.PreviousPositions[WindowID];
        this.WindowInteractionHistory = this.WindowInteractionHistory.filter(function (ExistingID) {
            return ExistingID !== WindowID;
        });
        if (this.ActiveWindow === WindowID) {
            this.ActiveWindow = null;
            this.ActivateLastInteractedWindow();
        }
        if (this.LastActiveClientWindow === WindowID) {
            const RemainingWindows = document.querySelectorAll(".DesktopWindow:not(#WindowApplicationLauncher)");
            if (RemainingWindows.length > 0) {
                this.LastActiveClientWindow = RemainingWindows[RemainingWindows.length - 1].getAttribute("id");
            } else {
                this.LastActiveClientWindow = null;
            }
        }
        this.SyncModalBackdrop();
    },

    MinimizeWindow: function (WindowID) {
        const Config = this.Windows[WindowID];
        if (Config && (Config.IsModal || Config.KillOnClose)) {
            this.CloseWindow(WindowID);
            return;
        }
        if (this.IsWindowPinned(WindowID)) {
            return;
        }
        SystemDebugger.LogMessage("DEBUG", "Window Minimized: \"" + WindowID + "\"");
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }
        WindowElement.style.display = "none";
        WindowElement.classList.add("MinimizedWindow");
        WindowElement.classList.remove("ActiveWindow");
        if (this.ActiveWindow === WindowID) {
            this.ActiveWindow = null;
        }
        const WindowTitle = Config && Config.Title ? Config.Title : WindowID;
        this.CreateIconBox(WindowID, WindowTitle);
        if (!this.ActiveWindow) {
            this.ActivateLastInteractedWindow();
        }
    },

    RestoreWindow: function (WindowID) {
        SystemDebugger.LogMessage("DEBUG", "Window Restored: \"" + WindowID + "\"");
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }
        this.RemoveIconBox(WindowID);
        this.FocusWindow(WindowID);
    },

    SetWindowTitle: function (WindowID, NewTitle) {
        SystemDebugger.LogMessage("DEBUG", "Window Title Updated: \"" + WindowID + "\" -> \"" + NewTitle + "\"");
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }
        const TitleElement = WindowElement.querySelector(".WindowTitle");
        if (TitleElement) {
            TitleElement.textContent = NewTitle;
        }
        if (this.Windows[WindowID]) {
            this.Windows[WindowID].Title = NewTitle;
        }
        const IconTitleElement = document.querySelector(`#iconbox-${WindowID} .DesktopIconBoxTitle`);
        if (IconTitleElement) {
            IconTitleElement.textContent = NewTitle;
        }
    },

    DeleteTargetWindow: function () {
        let TargetID = this.LastActiveClientWindow;
        if (!TargetID || !document.getElementById(TargetID)) {
            const OpenWindows = document.querySelectorAll(".DesktopWindow:not(#WindowApplicationLauncher)");
            if (OpenWindows.length > 0) {
                TargetID = OpenWindows[OpenWindows.length - 1].getAttribute("id");
            }
        }
        if (TargetID && document.getElementById(TargetID)) {
            this.CloseWindow(TargetID);
        }
    },

    CreateIconBox: function (WindowID, WindowTitle) {
        if (document.getElementById(`DesktopIcon_${WindowID}`)) {
            return;
        }
        const ExistingIcons = document.querySelectorAll(".DesktopIconBox");
        const OccupiedTops = new Set();
        ExistingIcons.forEach((IconEl) => {
            OccupiedTops.add(parseInt(getComputedStyle(IconEl).top, 10));
        });
        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        let TargetLeft = Math.max(300, AvailableWidth - 200);
        TargetLeft = Math.round(TargetLeft / 4) * 4;
        let SlotIndex = 0;
        let TargetTop = 24;
        while (OccupiedTops.has(TargetTop)) {
            SlotIndex += 1;
            TargetTop = 24 + SlotIndex * 36;
        }
        TargetTop = Math.round(Math.min(AvailableHeight - 40, TargetTop) / 4) * 4;
        const IconHTML = `
      <div id="DesktopIcon_${WindowID}" class="DesktopIconBox" data-window-id="${WindowID}">
        <button class="WindowControlButton WindowControlRestoreButton" type="button" title="Restore">
          <span class="WindowButtonIcon WindowButtonIconMinimize" aria-hidden="true"></span>
        </button>
        <span class="DesktopIconBoxTitle">${WindowTitle}</span>
      </div>
    `;
        DesktopElement?.insertAdjacentHTML("beforeend", IconHTML);
        const IconElement = document.getElementById(`DesktopIcon_${WindowID}`);
        if (IconElement) {
            IconElement.style.left = `${TargetLeft}px`;
            IconElement.style.top = `${TargetTop}px`;
            IconElement.style.setProperty("--IconLeft", `${TargetLeft}px`);
            IconElement.style.setProperty("--IconTop", `${TargetTop}px`);
        }
        SystemDebugger.LogMessage("DEBUG", "Icon Box Created: Window=\"" + WindowID + "\", Pos=" + TargetLeft + "," + TargetTop);
        this.MakeIconDraggable(`DesktopIcon_${WindowID}`);
    },

    RemoveIconBox: function (WindowID) {
        SystemDebugger.LogMessage("DEBUG", "Icon Box Removed: Window=\"" + WindowID + "\"");
        document.getElementById(`DesktopIcon_${WindowID}`)?.remove();
    },

    ResetWindowManager: function () {
        SystemDebugger.LogMessage("DEBUG", "Window Manager State Reset: " + Object.keys(this.Windows).length + " Windows Cleared");
        this.CancelWindowPlacement();
        document.querySelectorAll(".DesktopWindow, .DesktopIconBox, #WindowPlacementGrid, #WindowResizeGrid").forEach((El) => El.remove());
        this.Windows = {};
        this.PreviousPositions = {};
        this.WindowInteractionHistory = [];
        this.ActiveWindow = null;
        this.LastActiveClientWindow = null;
        this.TopZIndex = 100;
        this.BottomZIndex = 90;
        this.PinnedTopZIndex = 1010;
        this.PinnedBottomZIndex = 1000;
        this.IsPlacementActive = false;
        this.JustFinishedPlacement = false;
        this.IsDraggingWindow = false;
        this.JustFinishedDragging = false;
        this.PlacementConfig = null;
    },

    MakeIconDraggable: function (IconID) {
        const IconDOMElement = document.getElementById(IconID);
        if (!IconDOMElement) {
            return;
        }
        let StartMouseX = 0;
        let StartMouseY = 0;
        let StartLeft = 0;
        let StartTop = 0;

        IconDOMElement.onmousedown = function (Event) {
            if (Event.target instanceof Element && Event.target.closest(".WindowControlRestoreButton")) {
                return;
            }
            WindowManager.IsDraggingWindow = true;
            StartMouseX = Event.clientX;
            StartMouseY = Event.clientY;
            StartLeft = IconDOMElement.offsetLeft;
            StartTop = IconDOMElement.offsetTop;

            document.onmousemove = function (MoveEvent) {
                MoveEvent.preventDefault();
                WindowManager.IsDraggingWindow = true;
                const DeltaX = MoveEvent.clientX - StartMouseX;
                const DeltaY = MoveEvent.clientY - StartMouseY;
                const DesktopElement = document.getElementById("DesktopContainer");
                const MaximumLeft = Math.max(0, DesktopElement.offsetWidth - IconDOMElement.offsetWidth);
                const MaximumTop = Math.max(0, DesktopElement.offsetHeight - IconDOMElement.offsetHeight);
                let NewLeft = Math.max(0, Math.min(MaximumLeft, StartLeft + DeltaX));
                let NewTop = Math.max(0, Math.min(MaximumTop, StartTop + DeltaY));
                NewLeft = Math.min(MaximumLeft, Math.max(0, Math.round(NewLeft / 4) * 4));
                NewTop = Math.min(MaximumTop, Math.max(0, Math.round(NewTop / 4) * 4));
                IconDOMElement.style.left = NewLeft + "px";
                IconDOMElement.style.top = NewTop + "px";
                IconDOMElement.style.setProperty("--IconLeft", NewLeft + "px");
                IconDOMElement.style.setProperty("--IconTop", NewTop + "px");
            };

            document.onmouseup = function () {
                document.onmousemove = null;
                document.onmouseup = null;
                WindowManager.IsDraggingWindow = false;
                WindowManager.JustFinishedDragging = true;
                setTimeout(() => {
                    WindowManager.JustFinishedDragging = false;
                }, 150);
            };
        };

        const RestoreButton = IconDOMElement.querySelector(".WindowControlRestoreButton");
        if (RestoreButton) {
            RestoreButton.addEventListener("click", function (Event) {
                Event.stopPropagation();
                const WindowID = IconDOMElement.getAttribute("data-window-id");
                WindowManager.RestoreWindow(WindowID);
            });
        }
    },

    ToggleMaximizeWindow: function (WindowID) {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }
        const IsCurrentlyMaximized = WindowElement.classList.contains("MaximizedWindow");
        SystemDebugger.LogMessage("DEBUG", "Window Maximize Toggled: \"" + WindowID + "\" (Maximized=" + (!IsCurrentlyMaximized) + ")");
        if (IsCurrentlyMaximized) {
            const PreviousPosition = this.PreviousPositions[WindowID] || {
                "left": "24px",
                "top": "24px",
                "width": "640px",
                "height": "480px"
            };
            WindowElement.style.left = PreviousPosition.left;
            WindowElement.style.top = PreviousPosition.top;
            WindowElement.style.setProperty("--WindowLeft", PreviousPosition.left);
            WindowElement.style.setProperty("--WindowTop", PreviousPosition.top);
            WindowElement.style.width = PreviousPosition.width;
            WindowElement.style.height = PreviousPosition.height;
            WindowElement.classList.remove("MaximizedWindow");
            this.HandleDesktopResize();
        } else {
            const ComputedStyles = getComputedStyle(WindowElement);
            this.PreviousPositions[WindowID] = {
                "left": WindowElement.style.left || ComputedStyles.left,
                "top": WindowElement.style.top || ComputedStyles.top,
                "width": WindowElement.style.width || ComputedStyles.width,
                "height": WindowElement.style.height || ComputedStyles.height
            };
            WindowElement.style.left = "0px";
            WindowElement.style.top = "0px";
            WindowElement.style.setProperty("--WindowLeft", "0px");
            WindowElement.style.setProperty("--WindowTop", "0px");
            WindowElement.style.width = "100%";
            WindowElement.style.height = "100%";
            WindowElement.classList.add("MaximizedWindow");
        }
        this.FocusWindow(WindowID);
    },

    MakeDraggable: function (ID) {
        const WindowDOMElement = document.getElementById(ID);
        const TitlebarElement = document.getElementById(`WindowTitlebar_${ID}`);
        let StartMouseX = 0;
        let StartMouseY = 0;
        let StartWindowLeft = 0;
        let StartWindowTop = 0;

        TitlebarElement.onmousedown = DragMouseDown;

        function DragMouseDown(Event) {
            if (Event.button !== 0) {
                return;
            }
            if (Event.target instanceof Element && Event.target.closest(".WindowControlButton")) {
                return;
            }
            WindowManager.RecordWindowInteraction(ID);
            if (WindowManager.ActiveWindow !== ID) {
                WindowManager.FocusWindow(ID);
            }
            WindowManager.IsDraggingWindow = true;
            Event.preventDefault();
            StartMouseX = Event.clientX;
            StartMouseY = Event.clientY;
            StartWindowLeft = WindowDOMElement.offsetLeft;
            StartWindowTop = WindowDOMElement.offsetTop;
            document.onmouseup = CloseDragElement;
            document.onmousemove = ElementDrag;
        }

        function ElementDrag(Event) {
            Event.preventDefault();
            WindowManager.IsDraggingWindow = true;
            const DeltaX = Event.clientX - StartMouseX;
            const DeltaY = Event.clientY - StartMouseY;
            const DesktopElement = document.getElementById("DesktopContainer");
            const MaximumLeft = Math.max(0, DesktopElement.offsetWidth - WindowDOMElement.offsetWidth);
            const MaximumTop = Math.max(0, DesktopElement.offsetHeight - WindowDOMElement.offsetHeight);
            let NewLeft = Math.max(0, Math.min(MaximumLeft, StartWindowLeft + DeltaX));
            let NewTop = Math.max(0, Math.min(MaximumTop, StartWindowTop + DeltaY));
            NewLeft = Math.min(MaximumLeft, Math.max(0, Math.round(NewLeft / 4) * 4));
            NewTop = Math.min(MaximumTop, Math.max(0, Math.round(NewTop / 4) * 4));
            WindowDOMElement.style.left = NewLeft + "px";
            WindowDOMElement.style.top = NewTop + "px";
            WindowDOMElement.style.setProperty("--WindowLeft", NewLeft + "px");
            WindowDOMElement.style.setProperty("--WindowTop", NewTop + "px");
        }

        function CloseDragElement() {
            document.onmouseup = null;
            document.onmousemove = null;
            WindowManager.IsDraggingWindow = false;
            WindowManager.JustFinishedDragging = true;
            setTimeout(() => {
                WindowManager.JustFinishedDragging = false;
            }, 150);
        }
    },

    MakeResizable: function (ID) {
        const WindowDOMElement = document.getElementById(ID);
        const ResizeButton = WindowDOMElement.querySelector(".WindowControlResizeButton");

        if (ResizeButton) {
            ResizeButton.addEventListener("mousedown", StartResizeFromButton);
        }

        function StartResizeFromButton(Event) {
            Event.preventDefault();
            Event.stopPropagation();
            WindowManager.FocusWindow(ID);
            WindowManager.IsDraggingWindow = true;
            ResizeButton.classList.add("WindowControlButtonActive");
            const StartMouseX = Event.clientX;
            const StartMouseY = Event.clientY;
            const StartWidth = WindowDOMElement.offsetWidth;
            const StartHeight = WindowDOMElement.offsetHeight;
            const WindowLeft = WindowDOMElement.offsetLeft;
            const WindowTop = WindowDOMElement.offsetTop;
            const DesktopElement = document.getElementById("DesktopContainer");
            const DesktopRectangle = (DesktopElement !== null) ? DesktopElement.getBoundingClientRect() : { width: 1, height: 1 };
            const ScaleFactorX = (DesktopElement !== null) ? (DesktopElement.offsetWidth / (DesktopRectangle.width || 1)) : 1;
            const ScaleFactorY = (DesktopElement !== null) ? (DesktopElement.offsetHeight / (DesktopRectangle.height || 1)) : 1;
            const MaximumWidth = (DesktopElement !== null) ? (DesktopElement.offsetWidth - WindowLeft) : 960;
            const MaximumHeight = (DesktopElement !== null) ? (DesktopElement.offsetHeight - WindowTop) : 720;
            const WindowConfiguration = WindowManager.Windows[ID] || {};
            const MinimumWidth = WindowConfiguration.MinWidth || 200;
            const MinimumHeight = WindowConfiguration.MinHeight || 150;
            let CurrentWidth = StartWidth;
            let CurrentHeight = StartHeight;
            document.body.style.cursor = "se-resize";

            document.getElementById("WindowResizeGrid")?.remove();
            const GridHTML = `
      <div id="WindowResizeGrid" class="WindowResizeGrid">
        <div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div>
        <div id="WindowResizeGeometryBadge" class="WindowResizeGeometryBadge">${CurrentWidth} × ${CurrentHeight}</div>
      </div>
    `;

            DesktopElement?.insertAdjacentHTML("beforeend", GridHTML);
            const ResizeGrid = document.getElementById("WindowResizeGrid");
            const GeometryBadge = document.getElementById("WindowResizeGeometryBadge");

            function UpdateGridGeometry() {
                if (!ResizeGrid) {
                    return;
                }

                ResizeGrid.style.left = WindowLeft + "px";
                ResizeGrid.style.top = WindowTop + "px";
                ResizeGrid.style.width = CurrentWidth + "px";
                ResizeGrid.style.height = CurrentHeight + "px";
                if (GeometryBadge) {
                    GeometryBadge.textContent = CurrentWidth + " × " + CurrentHeight;
                }
            }

            UpdateGridGeometry();

            function PerformResize(MoveEvent) {
                MoveEvent.preventDefault();
                WindowManager.IsDraggingWindow = true;
                const DeltaX = (MoveEvent.clientX - StartMouseX) * ScaleFactorX;
                const DeltaY = (MoveEvent.clientY - StartMouseY) * ScaleFactorY;
                CurrentWidth = Math.max(MinimumWidth, Math.min(MaximumWidth, Math.round((StartWidth + DeltaX) / 4) * 4));
                CurrentHeight = Math.max(MinimumHeight, Math.min(MaximumHeight, Math.round((StartHeight + DeltaY) / 4) * 4));
                UpdateGridGeometry();
            }

            function StopResize() {
                document.body.style.cursor = "";
                window.removeEventListener("mousemove", PerformResize);
                window.removeEventListener("mouseup", StopResize);
                window.removeEventListener("keydown", HandleKeyDown);
                ResizeButton.classList.remove("WindowControlButtonActive");
                if (ResizeGrid) {
                    ResizeGrid.remove();
                }

                WindowDOMElement.style.width = CurrentWidth + "px";
                WindowDOMElement.style.height = CurrentHeight + "px";
                SystemDebugger.LogMessage("DEBUG", "Window Resized: \"" + ID + "\" (" + CurrentWidth + "x" + CurrentHeight + ")");
                WindowManager.IsDraggingWindow = false;
                WindowManager.JustFinishedDragging = true;
                setTimeout(() => {
                    WindowManager.JustFinishedDragging = false;
                }, 150);
            }

            function HandleKeyDown(KeyEvent) {
                if (KeyEvent.key === "Escape") {
                    document.body.style.cursor = "";
                    window.removeEventListener("mousemove", PerformResize);
                    window.removeEventListener("mouseup", StopResize);
                    window.removeEventListener("keydown", HandleKeyDown);
                    ResizeButton.classList.remove("WindowControlButtonActive");
                    if (ResizeGrid) {
                        ResizeGrid.remove();
                    }

                    WindowManager.IsDraggingWindow = false;
                    WindowManager.JustFinishedDragging = true;
                    setTimeout(() => {
                        WindowManager.JustFinishedDragging = false;
                    }, 150);
                }
            }

            window.addEventListener("mousemove", PerformResize);
            window.addEventListener("mouseup", StopResize);
            window.addEventListener("keydown", HandleKeyDown);
        }
    }
};

document.addEventListener("DOMContentLoaded", function () {
    WindowManager.Initialize();
});
