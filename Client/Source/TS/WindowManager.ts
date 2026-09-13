interface SavedWindowPosition {
    left: string;
    top: string;
    width: string;
    height: string;
}

export const WindowManager = {
    TopZIndex               : 100,
    BottomZIndex            : 90,
    PinnedTopZIndex         : 1010,
    PinnedBottomZIndex      : 1000,
    ActiveWindow            : null as string | null,
    LastActiveClientWindow  : null as string | null,
    WindowInteractionHistory: [] as string[],
    Windows                 : {} as Record<string, WindowOpenConfig>,
    IsPlacementActive       : false,
    JustFinishedPlacement   : false,
    IsDraggingWindow        : false,
    JustFinishedDragging    : false,
    PlacementConfig         : null as WindowOpenConfig | null,
    PlacementAbortController: null as AbortController | null,
    PreviousPositions       : {} as Record<string, SavedWindowPosition>,
    LastPointerX            : 100,
    LastPointerY            : 60,
    DesktopResizeObserver   : null as ResizeObserver | null,
    WindowShellCache        : new Map<string, string>(),
    InFlightWindowFetches   : new Map<string, Promise<string | null>>(),
    StaticWindowShellURLs   : [
        "/Desktop/Windows/ApplicationLauncher",
        "/Desktop/Windows/DiceRoller",
        "/Desktop/Windows/Clock",
        "/Desktop/Windows/Calendar",
        "/Desktop/Windows/AccountCentre",
        "/Desktop/Windows/VehicleDesigner",
        "/Desktop/Windows/ContractGenerator",
        "/Desktop/Windows/RoleSwitcher"
    ] as string[],
    AuthGatedShellURLs      : [
        "/Desktop/Windows/Storage",
        "/Desktop/Windows/CharacterImport",
        "/Desktop/Windows/PortraitAssetPicker",
        "/Desktop/Windows/Library",
        "/Desktop/Windows/PersonaGenerator"
    ] as string[],

    Initialize(): void {
        SystemDebugger.Log("DEBUG", `Window Manager Initialized: ZRange=${this.BottomZIndex}..${this.TopZIndex}`);
        window.WindowManager = this;

        document.addEventListener("mousemove", (EventObject: MouseEvent) => {
            WindowManager.LastPointerX = EventObject.clientX;
            WindowManager.LastPointerY = EventObject.clientY;
        });

        document.addEventListener("mousedown", (EventObject: MouseEvent) => {
            if (EventObject.button !== 0) {
                return;
            }

            const Target        = EventObject.target;
            const WindowElement = (Target instanceof Element) ? Target.closest(".DesktopWindow") : null;
            if ((!WindowElement) || (!(Target instanceof Element)) || Target.closest(".WindowTitlebar")) {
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

        document.addEventListener("click", (EventObject: MouseEvent) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }

            const MinimizeButton = Target.closest(".WindowControlMinimizeButton");
            if (MinimizeButton) {
                EventObject.stopPropagation();
                const WindowID = MinimizeButton.closest(".DesktopWindow")?.getAttribute("id");
                if (WindowID) {
                    WindowManager.MinimizeWindow(WindowID);
                }

                return;
            }

            const PinButton = Target.closest(".WindowControlPinButton");
            if (PinButton) {
                EventObject.stopPropagation();
                const WindowID = PinButton.closest(".DesktopWindow")?.getAttribute("id");
                if (WindowID) {
                    WindowManager.TogglePinWindow(WindowID);
                }
            }
        });

        document.addEventListener("dblclick", (EventObject: MouseEvent) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }

            const TitlebarElement = Target.closest(".WindowTitlebar");
            if ((!TitlebarElement) || Target.closest(".WindowControlButton")) {
                return;
            }

            const WindowID = TitlebarElement.closest(".DesktopWindow")?.getAttribute("id");
            if (WindowID) {
                WindowManager.ToggleMaximizeWindow(WindowID);
            }
        });

        const DesktopElement = document.getElementById("DesktopContainer");
        if (DesktopElement && (typeof ResizeObserver !== "undefined")) {
            this.DesktopResizeObserver = new ResizeObserver(() => {
                this.OnDesktopResize();
            });
            this.DesktopResizeObserver.observe(DesktopElement);
        }

        window.addEventListener("resize", () => {
            this.OnDesktopResize();
        });
    },

    OnDesktopResize(): void {
        const DesktopElement = document.getElementById("DesktopContainer");
        if (!DesktopElement) {
            return;
        }

        const AvailableWidth  = DesktopElement.offsetWidth;
        const AvailableHeight = DesktopElement.offsetHeight;
        if ((AvailableWidth <= 0) || (AvailableHeight <= 0)) {
            return;
        }

        Object.keys(this.Windows).forEach((WindowID) => {
            const WindowDom = document.getElementById(WindowID);
            if (!WindowDom) {
                return;
            }

            const Config = this.Windows[WindowID];
            if ((Config?.IsFullscreenWindow) || WindowDom.classList.contains("MaximizedWindow")) {
                WindowDom.style.left = "0px";
                WindowDom.style.top  = "0px";
                WindowDom.style.setProperty("--WindowLeft", "0px");
                WindowDom.style.setProperty("--WindowTop", "0px");
                WindowDom.style.width  = "100%";
                WindowDom.style.height = "100%";
                return;
            }

            if (WindowDom.classList.contains("MinimizedWindow")) {
                return;
            }

            const MinW = Math.min((Config?.MinWidth ?? 160), AvailableWidth);
            const MinH = Math.min((Config?.MinHeight ?? 120), AvailableHeight);
            let CurW   = WindowDom.offsetWidth || Config?.Width || 320;
            let CurH   = WindowDom.offsetHeight || Config?.Height || 240;

            if (CurW > AvailableWidth) {
                CurW                       = Math.max(MinW, Math.floor(AvailableWidth / 4) * 4);
                WindowDom.style.width      = `${CurW}px`;
                WindowDom.style.minWidth   = `${Math.min(MinW, CurW)}px`;
            }

            if (CurH > AvailableHeight) {
                CurH                       = Math.max(MinH, Math.floor(AvailableHeight / 4) * 4);
                WindowDom.style.height     = `${CurH}px`;
                WindowDom.style.minHeight  = `${Math.min(MinH, CurH)}px`;
            }

            const MaxLeft = Math.max(0, (AvailableWidth - CurW));
            const MaxTop  = Math.max(0, (AvailableHeight - CurH));
            const CurLeft = Math.round(Math.max(0, Math.min(MaxLeft, (WindowDom.offsetLeft || 0))) / 4) * 4;
            const CurTop  = Math.round(Math.max(0, Math.min(MaxTop, (WindowDom.offsetTop || 0))) / 4) * 4;

            WindowDom.style.left = `${CurLeft}px`;
            WindowDom.style.top  = `${CurTop}px`;
            WindowDom.style.setProperty("--WindowLeft", `${CurLeft}px`);
            WindowDom.style.setProperty("--WindowTop", `${CurTop}px`);
        });

        document.querySelectorAll<HTMLElement>(".DesktopIconBox").forEach((IconDom) => {
            const MaxLeft = Math.max(0, (AvailableWidth - IconDom.offsetWidth));
            const MaxTop  = Math.max(0, (AvailableHeight - IconDom.offsetHeight));
            const NewLeft = Math.round(Math.max(0, Math.min(MaxLeft, (IconDom.offsetLeft || 0))) / 4) * 4;
            const NewTop  = Math.round(Math.max(0, Math.min(MaxTop, (IconDom.offsetTop || 0))) / 4) * 4;
            IconDom.style.left = `${NewLeft}px`;
            IconDom.style.top  = `${NewTop}px`;
            IconDom.style.setProperty("--IconLeft", `${NewLeft}px`);
            IconDom.style.setProperty("--IconTop", `${NewTop}px`);
        });
    },

    RecordWindowInteraction(WindowID: string): void {
        if (!WindowID) {
            return;
        }

        this.WindowInteractionHistory = this.WindowInteractionHistory.filter((ExistingID) => ExistingID !== WindowID);
        this.WindowInteractionHistory.push(WindowID);
    },

    ActivateLastInteractedWindow(): void {
        for (let Index = (this.WindowInteractionHistory.length - 1); Index >= 0; Index -= 1) {
            const CandidateID      = this.WindowInteractionHistory[Index];
            const CandidateElement = CandidateID ? document.getElementById(CandidateID) : null;
            if (CandidateID && CandidateElement && (!CandidateElement.classList.contains("MinimizedWindow")) && (CandidateElement.style.display !== "none")) {
                this.FocusWindow(CandidateID);
                return;
            }
        }
    },

    IsWindowPinned(WindowID: string | null): boolean {
        if (!WindowID) {
            return false;
        }

        const WindowElement = document.getElementById(WindowID);
        return Boolean(WindowElement && WindowElement.classList.contains("PinnedWindow"));
    },

    PinWindow(WindowID: string): void {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }

        WindowElement.classList.add("PinnedWindow");
        WindowElement.querySelector(".WindowControlPinButton")?.setAttribute("title", "Unpin");
        const Config = this.Windows[WindowID];
        if ((!Config) || ((!Config.IsModal) && (!Config.KillOnClose))) {
            const MinimizeButton = WindowElement.querySelector(".WindowControlMinimizeButton") as HTMLButtonElement | null;
            if (MinimizeButton) {
                MinimizeButton.disabled = true;
            }
        }

        this.FocusWindow(WindowID);
    },

    UnpinWindow(WindowID: string): void {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }

        WindowElement.classList.remove("PinnedWindow");
        WindowElement.querySelector(".WindowControlPinButton")?.setAttribute("title", "Pin");
        const MinimizeButton = WindowElement.querySelector(".WindowControlMinimizeButton") as HTMLButtonElement | null;
        if (MinimizeButton) {
            MinimizeButton.disabled = false;
        }

        this.FocusWindow(WindowID);
    },

    TogglePinWindow(WindowID: string): void {
        if (this.IsWindowPinned(WindowID)) {
            this.UnpinWindow(WindowID);
        } else {
            this.PinWindow(WindowID);
        }
    },

    FocusWindow(WindowID: string): void {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }

        this.RecordWindowInteraction(WindowID);
        const Config     = this.Windows[WindowID];
        let TargetZIndex = 0;
        if (Config && Config.IsModal) {
            TargetZIndex = Math.max(8000, (this.PinnedTopZIndex + 10)) + 1;
        } else if (this.IsWindowPinned(WindowID)) {
            this.PinnedTopZIndex += 1;
            TargetZIndex          = this.PinnedTopZIndex;
        } else {
            this.TopZIndex += 1;
            TargetZIndex    = this.TopZIndex;
        }

        SystemDebugger.Log("DEBUG", `Window Focused: "${WindowID}" (ZIndex=${TargetZIndex})`);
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
            window.DesktopApplication?.CloseLaunchpadSubmenus?.();
        }

        this.RemoveIconBox(WindowID);
        window.DesktopApplication?.ZoomIntoScreen?.();
        this.SyncModalBackdrop();
    },

    SyncModalBackdrop(): void {
        const DesktopElement = document.getElementById("DesktopContainer");
        if (!DesktopElement) {
            return;
        }

        let TopModalID: string | null = null;
        let TopModalZ                 = 0;
        Object.keys(this.Windows).forEach((WinID) => {
            const Cfg = this.Windows[WinID];
            if ((!Cfg) || (!Cfg.IsModal)) {
                return;
            }

            const WinEl = document.getElementById(WinID);
            if (!WinEl) {
                return;
            }

            const ZVal = parseInt((WinEl.style.zIndex || "0"), 10) || 0;
            if (ZVal >= TopModalZ) {
                TopModalZ  = ZVal;
                TopModalID = WinID;
            }
        });

        let Backdrop = document.getElementById("DesktopModalBackdrop");
        if (!TopModalID) {
            Backdrop?.remove();
            return;
        }

        if (!Backdrop) {
            Backdrop           = document.createElement("div");
            Backdrop.id        = "DesktopModalBackdrop";
            Backdrop.className = "DesktopModalBackdrop";
            const BackdropRef  = Backdrop;
            Backdrop.addEventListener("mousedown", (Ev: MouseEvent) => {
                Ev.preventDefault();
                Ev.stopPropagation();
                if (BackdropRef.dataset.topModalId) {
                    WindowManager.FocusWindow(BackdropRef.dataset.topModalId);
                }
            });
            DesktopElement.appendChild(Backdrop);
        }

        Backdrop.dataset.topModalId = TopModalID;
        Backdrop.style.zIndex       = String(Math.max(1, (TopModalZ - 1)));
    },

    LowerWindow(WindowID: string): void {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }

        let TargetZIndex = 0;
        if (this.IsWindowPinned(WindowID)) {
            this.PinnedBottomZIndex -= 1;
            TargetZIndex             = this.PinnedBottomZIndex;
        } else {
            this.BottomZIndex -= 1;
            TargetZIndex       = this.BottomZIndex;
        }

        SystemDebugger.Log("DEBUG", `Window Lowered: "${WindowID}" (ZIndex=${TargetZIndex})`);
        WindowElement.style.zIndex = String(TargetZIndex);
        WindowElement.classList.remove("ActiveWindow");
        if (this.ActiveWindow === WindowID) {
            this.ActiveWindow = null;
            const OpenWindows = Array.from(document.querySelectorAll(".DesktopWindow:not(.MinimizedWindow)")).filter((El) => El.id !== WindowID);
            if (OpenWindows.length > 0) {
                let HighestZIndex            = -Infinity;
                let TopWindowID: string | null = null;
                OpenWindows.forEach((El) => {
                    const CurrentZIndex = parseInt(getComputedStyle(El).zIndex, 10) || 0;
                    if (CurrentZIndex > HighestZIndex) {
                        HighestZIndex = CurrentZIndex;
                        TopWindowID   = El.getAttribute("id");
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

    CancelWindowPlacement(): void {
        if (!this.IsPlacementActive) {
            return;
        }

        SystemDebugger.Log("DEBUG", `Window Placement Cancelled: "${this.PlacementConfig?.ID ?? "None"}"`);
        this.IsPlacementActive     = false;
        this.JustFinishedPlacement = true;
        window.setTimeout(() => {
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

    BeginWindowPlacement(Config: WindowOpenConfig): void {
        this.CancelWindowPlacement();
        this.IsPlacementActive = true;
        this.PlacementConfig   = Config;

        const DesktopElement  = document.getElementById("DesktopContainer");
        const AvailableWidth  = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        const MinimumWidth    = Config.MinWidth ?? 200;
        const MinimumHeight   = Config.MinHeight ?? 150;
        let CurrentWidth      = Math.floor(Math.min((Config.MinWidth ?? Config.Width ?? 200), AvailableWidth) / 4) * 4;
        let CurrentHeight     = Math.floor(Math.min((Config.MinHeight ?? Config.Height ?? 150), AvailableHeight) / 4) * 4;
        CurrentWidth          = Math.max(Math.min(MinimumWidth, AvailableWidth), CurrentWidth);
        CurrentHeight         = Math.max(Math.min(MinimumHeight, AvailableHeight), CurrentHeight);
        SystemDebugger.Log("DEBUG", `Window Placement Started: "${Config.ID}" (Initial=${CurrentWidth}x${CurrentHeight})`);

        const ComputeDesktopCoordinates = (ClientX: number, ClientY: number): { RelativeX: number; RelativeY: number } => {
            if (!DesktopElement) {
                return { RelativeX: ClientX, RelativeY: ClientY };
            }

            const DesktopRectangle = DesktopElement.getBoundingClientRect();
            const ScaleFactorX     = DesktopElement.offsetWidth / (DesktopRectangle.width || 1);
            const ScaleFactorY     = DesktopElement.offsetHeight / (DesktopRectangle.height || 1);
            return {
                RelativeX: (ClientX - DesktopRectangle.left) * ScaleFactorX,
                RelativeY: (ClientY - DesktopRectangle.top) * ScaleFactorY
            };
        };

        const InitialCoordinates = ComputeDesktopCoordinates(this.LastPointerX, this.LastPointerY);
        let CurrentLeft          = Math.max(0, Math.min(Math.max(0, (AvailableWidth - CurrentWidth)), (Math.round(InitialCoordinates.RelativeX / 4) * 4)));
        let CurrentTop           = Math.max(0, Math.min(Math.max(0, (AvailableHeight - CurrentHeight)), (Math.round(InitialCoordinates.RelativeY / 4) * 4)));

        const IsResizable      = (Config.IsResizable !== false);
        let IsMiddleResizing   = false;
        let IsInteractiveSizing = false;
        let HasMiddleResized   = false;
        let ResizeAnchorLeft   = CurrentLeft;
        let ResizeAnchorTop    = CurrentTop;
        let IsPlacementReady   = false;

        window.setTimeout(() => { IsPlacementReady = true; }, 10);

        const GridHTML = `
      <div id="WindowPlacementGrid" class="WindowPlacementGrid">
        <div class="WindowPlacementGridCell"></div><div class="WindowPlacementGridCell"></div><div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div><div class="WindowPlacementGridCell"></div><div class="WindowPlacementGridCell"></div>
        <div class="WindowPlacementGridCell"></div><div class="WindowPlacementGridCell"></div><div class="WindowPlacementGridCell"></div>
      </div>`;

        DesktopElement?.insertAdjacentHTML("beforeend", GridHTML);
        const PlacementGrid = document.getElementById("WindowPlacementGrid");

        const UpdateGridGeometry = (): void => {
            if (!PlacementGrid) {
                return;
            }

            PlacementGrid.style.width  = `${CurrentWidth}px`;
            PlacementGrid.style.height = `${CurrentHeight}px`;
            PlacementGrid.style.left   = `${CurrentLeft}px`;
            PlacementGrid.style.top    = `${CurrentTop}px`;
        };
        UpdateGridGeometry();

        this.PlacementAbortController = new AbortController();
        const PlacementSignal         = this.PlacementAbortController.signal;

        window.addEventListener("mousemove", (EventObject: MouseEvent) => {
            WindowManager.LastPointerX = EventObject.clientX;
            WindowManager.LastPointerY = EventObject.clientY;
            const Coordinates          = ComputeDesktopCoordinates(EventObject.clientX, EventObject.clientY);

            if (IsResizable && (IsMiddleResizing || IsInteractiveSizing)) {
                HasMiddleResized      = true;
                const MaximumWidth    = AvailableWidth - ResizeAnchorLeft;
                const MaximumHeight   = AvailableHeight - ResizeAnchorTop;
                const ClampedMinWidth = Math.min((Config.MinWidth ?? 200), MaximumWidth);
                const ClampedMinHeight = Math.min((Config.MinHeight ?? 150), MaximumHeight);
                CurrentWidth          = Math.max(ClampedMinWidth, Math.min(MaximumWidth, (Math.round((Coordinates.RelativeX - ResizeAnchorLeft) / 4) * 4)));
                CurrentHeight         = Math.max(ClampedMinHeight, Math.min(MaximumHeight, (Math.round((Coordinates.RelativeY - ResizeAnchorTop) / 4) * 4)));
            } else {
                CurrentLeft      = Math.max(0, Math.min(Math.max(0, (AvailableWidth - CurrentWidth)), (Math.round(Coordinates.RelativeX / 4) * 4)));
                CurrentTop       = Math.max(0, Math.min(Math.max(0, (AvailableHeight - CurrentHeight)), (Math.round(Coordinates.RelativeY / 4) * 4)));
                ResizeAnchorLeft = CurrentLeft;
                ResizeAnchorTop  = CurrentTop;
            }

            UpdateGridGeometry();
        }, { signal: PlacementSignal });

        window.addEventListener("mousedown", (EventObject: MouseEvent) => {
            if (!IsPlacementReady) {
                return;
            }

            EventObject.preventDefault();
            EventObject.stopPropagation();

            if ((EventObject.button === 1) && IsResizable) {
                IsMiddleResizing = true;
                HasMiddleResized = false;
                ResizeAnchorLeft = CurrentLeft;
                ResizeAnchorTop  = CurrentTop;
                return;
            }

            if (EventObject.button === 0) {
                WindowManager.FinalizeWindowPlacement(Config, CurrentLeft, CurrentTop, CurrentWidth, CurrentHeight);
                return;
            }

            if (EventObject.button === 2) {
                if (IsResizable) {
                    CurrentHeight = Math.floor((AvailableHeight - CurrentTop) / 4) * 4;
                }

                WindowManager.FinalizeWindowPlacement(Config, CurrentLeft, CurrentTop, CurrentWidth, CurrentHeight);
            }
        }, { signal: PlacementSignal });

        window.addEventListener("mouseup", (EventObject: MouseEvent) => {
            if (!IsPlacementReady) {
                return;
            }

            if ((EventObject.button === 1) && IsMiddleResizing) {
                EventObject.preventDefault();
                EventObject.stopPropagation();
                IsMiddleResizing = false;
                if (HasMiddleResized) {
                    WindowManager.FinalizeWindowPlacement(Config, ResizeAnchorLeft, ResizeAnchorTop, CurrentWidth, CurrentHeight);
                } else {
                    IsInteractiveSizing = !IsInteractiveSizing;
                }
            }
        }, { signal: PlacementSignal });

        window.addEventListener("contextmenu", (EventObject: MouseEvent) => {
            EventObject.preventDefault();
            EventObject.stopPropagation();
        }, { signal: PlacementSignal });

        window.addEventListener("keydown", (EventObject: KeyboardEvent) => {
            if (EventObject.key === "Escape") {
                WindowManager.CancelWindowPlacement();
            }
        }, { signal: PlacementSignal });
    },

    FinalizeWindowPlacement(Config: WindowOpenConfig, Left: number, Top: number, Width: number, Height: number): void {
        this.CancelWindowPlacement();
        this.InstantiateWindow(Config, Left, Top, Width, Height);
    },

    InstantiateWindow(Config: WindowOpenConfig, Left: number, Top: number, Width: number, Height: number): void {
        const ID                = Config.ID;
        const Title             = Config.Title;
        const ContentHTML       = Config.ContentHTML ?? "";
        const ContentURL        = Config.ContentURL ?? null;
        const IsResizable       = (Config.IsResizable !== false);
        const ShouldKillOnClose = Boolean(Config.IsModal || Config.KillOnClose);
        const ControlTitle      = ShouldKillOnClose ? "Close" : "Iconify";
        const ResizeButtonHTML  = IsResizable ? `
          <button class="WindowControlButton WindowControlPinButton" type="button" title="Pin">
            <span class="WindowButtonIcon WindowButtonIconPin" aria-hidden="true"></span>
          </button>
          <button class="WindowControlButton WindowControlResizeButton" type="button" title="Resize">
            <span class="WindowButtonIcon WindowButtonIconResize" aria-hidden="true"></span>
          </button>` : "";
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
        <div class="WindowContent" id="WindowContent_${ID}">${ContentHTML}</div>
      </div>`;

        const DesktopElement = document.getElementById("DesktopContainer");
        DesktopElement?.insertAdjacentHTML("beforeend", WindowHTML);
        const WindowDomNode  = document.getElementById(ID);
        const DesktopWidth   = DesktopElement ? DesktopElement.offsetWidth : Width;
        const DesktopHeight  = DesktopElement ? DesktopElement.offsetHeight : Height;
        if (WindowDomNode) {
            if (Config.IsFullscreenWindow) {
                this.PreviousPositions[ID] = {
                    left  : "0px",
                    top   : "0px",
                    width : `${Math.max(320, (Math.floor((DesktopWidth * 0.8) / 4) * 4))}px`,
                    height: `${Math.max(240, (Math.floor((DesktopHeight * 0.8) / 4) * 4))}px`
                };
                WindowDomNode.style.width     = "100%";
                WindowDomNode.style.height    = "100%";
                WindowDomNode.style.minWidth  = "200px";
                WindowDomNode.style.minHeight = "150px";
                WindowDomNode.style.left      = "0px";
                WindowDomNode.style.top       = "0px";
                WindowDomNode.style.setProperty("--WindowLeft", "0px");
                WindowDomNode.style.setProperty("--WindowTop", "0px");
                WindowDomNode.style.zIndex = String(++this.TopZIndex);
                WindowDomNode.classList.add("MaximizedWindow");
            } else if (Config.SizePercent) {
                const SizePercent          = Number(Config.SizePercent);
                const OffsetPercent        = (100 - SizePercent) / 2;
                WindowDomNode.style.width  = `${SizePercent}%`;
                WindowDomNode.style.height = `${SizePercent}%`;
                WindowDomNode.style.left   = `${OffsetPercent}%`;
                WindowDomNode.style.top    = `${OffsetPercent}%`;
                WindowDomNode.style.setProperty("--WindowLeft", `${WindowDomNode.offsetLeft}px`);
                WindowDomNode.style.setProperty("--WindowTop", `${WindowDomNode.offsetTop}px`);
                WindowDomNode.style.zIndex = String(++this.TopZIndex);
                if (Config.MinWidth) WindowDomNode.style.minWidth = `${Config.MinWidth}px`;
                if (Config.MinHeight) WindowDomNode.style.minHeight = `${Config.MinHeight}px`;
            } else {
                WindowDomNode.style.width  = `${Width}px`;
                WindowDomNode.style.height = `${Height}px`;
                WindowDomNode.style.left   = `${Left}px`;
                WindowDomNode.style.top    = `${Top}px`;
                WindowDomNode.style.setProperty("--WindowLeft", `${Left}px`);
                WindowDomNode.style.setProperty("--WindowTop", `${Top}px`);
                WindowDomNode.style.zIndex = String(++this.TopZIndex);
                if (Config.MinWidth) WindowDomNode.style.minWidth = `${Config.MinWidth}px`;
                if (Config.MinHeight) WindowDomNode.style.minHeight = `${Config.MinHeight}px`;
            }
        }

        SystemDebugger.Log("DEBUG", `Window Instantiated: "${ID}" (${Width}x${Height}@${Left},${Top}, Z=${this.TopZIndex})`);
        if (window.htmx?.process && WindowDomNode) {
            window.htmx.process(WindowDomNode);
        }

        this.Windows[ID] = Config;
        this.MakeDraggable(ID);
        if (IsResizable) {
            this.MakeResizable(ID);
        }

        this.FocusWindow(ID);
        if (ContentURL) {
            void this.LoadWindowContent(ID, ContentURL);
        }
    },

    OpenWindow(Config: WindowOpenConfig): void {
        SystemDebugger.Log("DEBUG", `Window Open Requested: "${Config.ID}" (BypassPlacement=${Boolean(Config.BypassPlacement)})`);
        const ID     = Config.ID;
        const Width  = Config.Width ?? 640;
        const Height = Config.Height ?? 480;
        const Left   = Config.Left ?? 100;
        const Top    = Config.Top ?? 60;
        if (document.getElementById(ID)) {
            if (Config.ContentURL && ((!this.Windows[ID]) || (this.Windows[ID].ContentURL !== Config.ContentURL) || (ID === "WindowCharacterSheet"))) {
                this.Windows[ID] = Config;
                if (Config.Title) this.SetWindowTitle(ID, Config.Title);
                void this.LoadWindowContent(ID, Config.ContentURL);
            } else if (Config.ContentHTML) {
                this.Windows[ID] = Config;
                if (Config.Title) this.SetWindowTitle(ID, Config.Title);
                const ContentTarget = document.getElementById(`WindowContent_${ID}`);
                if (ContentTarget) {
                    HTMLSanitizer.SetHTML(ContentTarget, Config.ContentHTML);
                    if (window.htmx?.process) {
                        window.htmx.process(ContentTarget);
                    }
                }
            }

            this.RestoreWindow(ID);
            return;
        }

        if (Config.BypassPlacement) {
            const OffsetShift     = Config.ExactPlacement ? 0 : ((Object.keys(this.Windows).length % 6) * 24);
            const DesktopElement  = document.getElementById("DesktopContainer");
            const AvailableWidth  = DesktopElement ? DesktopElement.offsetWidth : 960;
            const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
            const MinimumWidth    = Config.MinWidth ?? 160;
            const MinimumHeight   = Config.MinHeight ?? 120;
            const SpawnWidth      = Config.ExactPlacement ? Width : (Config.MinWidth ?? Width);
            const SpawnHeight     = Config.ExactPlacement ? Height : (Config.MinHeight ?? Height);
            const TargetWidth     = Math.floor(Math.min(SpawnWidth, Math.max(MinimumWidth, (AvailableWidth - 40))) / 4) * 4;
            const TargetHeight    = Math.floor(Math.min(SpawnHeight, Math.max(MinimumHeight, (AvailableHeight - 40))) / 4) * 4;
            const MaxLeft         = Config.ExactPlacement ? Math.max(0, (AvailableWidth - TargetWidth - 4)) : Math.max(0, (AvailableWidth - TargetWidth - 20));
            const MaxTop          = Config.ExactPlacement ? Math.max(0, (AvailableHeight - TargetHeight - 4)) : Math.max(0, (AvailableHeight - TargetHeight - 20));
            const TargetLeft      = Math.floor(Math.min((Left + OffsetShift), MaxLeft) / 4) * 4;
            const TargetTop       = Math.floor(Math.min((Top + OffsetShift), MaxTop) / 4) * 4;
            this.InstantiateWindow(Config, TargetLeft, TargetTop, TargetWidth, TargetHeight);
            return;
        }

        this.BeginWindowPlacement(Config);
    },

    IsCacheableWindowShell(URLString: string): boolean {
        return this.StaticWindowShellURLs.includes(URLString) || this.AuthGatedShellURLs.includes(URLString);
    },

    ClearWindowShellCache(): void {
        this.WindowShellCache.clear();
        this.InFlightWindowFetches.clear();
        SystemDebugger.Log("DEBUG", "Window Shell Cache Cleared");
    },

    PrefetchWindowContent(URLString: string, CacheResult = true): Promise<string | null> {
        if (CacheResult && this.WindowShellCache.has(URLString)) {
            return Promise.resolve(this.WindowShellCache.get(URLString) ?? null);
        }

        const ExistingPromise = this.InFlightWindowFetches.get(URLString);
        if (ExistingPromise) {
            return ExistingPromise;
        }

        const FetchPromise = NetworkClient.Fetch(URLString)
            .then(async (Response: Response): Promise<string | null> => {
                if (!Response.ok) {
                    return null;
                }

                const HTML = await Response.text();
                if (CacheResult && HTML) {
                    this.WindowShellCache.set(URLString, HTML);
                }

                return HTML;
            })
            .catch((): null => null)
            .finally((): void => {
                this.InFlightWindowFetches.delete(URLString);
            });

        this.InFlightWindowFetches.set(URLString, FetchPromise);
        return FetchPromise;
    },

    async PrefetchWindowShells(URLs: string[]): Promise<void> {
        if (!URLs.length) {
            return;
        }

        await Promise.allSettled(URLs.map((URLString: string): Promise<string | null> => this.PrefetchWindowContent(URLString, true)));
    },

    ApplyWindowContent(ID: string, URLString: string, HTML: string): void {
        const ContentDomNode = document.getElementById(`WindowContent_${ID}`);
        if (ContentDomNode) {
            ContentDomNode.innerHTML = HTML;
            if (window.htmx?.process) {
                window.htmx.process(ContentDomNode);
            }

            if (window.DesktopApplication) {
                window.DesktopApplication.InitializeAutoResize?.(ContentDomNode);
                if (ID === "WindowCharacterSheet") {
                    window.DesktopApplication.InitializeAbilitiesTab?.(ContentDomNode);
                    window.DesktopApplication.InitializeInventoryTab?.(ContentDomNode);
                    window.DesktopApplication.InitializeCharacterBaseline?.();
                    window.DesktopApplication.IsCharacterSheetDirty?.();
                }

                if (ID === "WindowSearchCharacters") {
                    window.DesktopApplication.ResizeCharacterSortSelect?.();
                }

                if (ID === "WindowClock") {
                    window.DesktopMonitor && (DesktopMonitor?.UpdateClockHands?.());
                }

                if (ID === "WindowCompendium") {
                    CompendiumManager?.Initialize?.(ContentDomNode);
                }

                if (ID === "WindowVehicleDesigner") {
                    VehicleDesigner?.Initialize?.(ContentDomNode);
                }

                if (ID === "WindowContractGenerator") {
                    ContractGenerator?.Initialize?.(ContentDomNode);
                }

                if ((ID === "WindowEditFeature") && FeatureEditor?.LoadFeature) {
                    const URLObject = new URL(URLString, window.location.origin);
                    FeatureEditor.LoadFeature(URLObject.searchParams.get("FeatureName") ?? "");
                }
            }

            CharacterSheetFuzzySearch?.InitializeAllTagContainers?.(ContentDomNode);
        }

        SystemDebugger.Log("DEBUG", `Window Content Loaded: "${ID}" (${HTML.length} Chars, URL="${URLString}")`);
    },

    async LoadWindowContent(ID: string, URLString: string): Promise<void> {
        const IsCacheable = this.IsCacheableWindowShell(URLString);
        if (IsCacheable && this.WindowShellCache.has(URLString)) {
            const CachedHTML = this.WindowShellCache.get(URLString);
            if (CachedHTML !== undefined) {
                this.ApplyWindowContent(ID, URLString, CachedHTML);
                return;
            }
        }

        const ContentDomNode = document.getElementById(`WindowContent_${ID}`);
        if (ContentDomNode) {
            HTMLSanitizer.SetHTML(ContentDomNode, '<div class="TerminalPane MarginTopMedium"><div class="TextMuted">LOADING MODULE...</div></div>');
        }

        try {
            const InFlightPromise = this.InFlightWindowFetches.get(URLString);
            let HTML: string | null = null;
            if (InFlightPromise) {
                HTML = await InFlightPromise;
            }

            if (HTML === null) {
                const Response = await NetworkClient.Fetch(URLString);
                if (!Response.ok) {
                    throw new Error(`HTTP ${Response.status}`);
                }

                HTML = await Response.text();
                if (IsCacheable && HTML) {
                    this.WindowShellCache.set(URLString, HTML);
                }
            }

            this.ApplyWindowContent(ID, URLString, HTML);
        } catch (ErrorValue) {
            const ErrMessage = (ErrorValue instanceof Error) ? ErrorValue.message : String(ErrorValue);
            SystemDebugger.Log("DEBUG", `Window Content Failed: "${ID}" (URL="${URLString}", Error=${ErrMessage})`);
            const ErrorTarget = document.getElementById(`WindowContent_${ID}`);
            if (ErrorTarget) {
                HTMLSanitizer.SetHTML(ErrorTarget, '<div class="TerminalPane MarginTopMedium"><div class="TextDanger HeaderText MarginBottomSmall">CONNECTION FAILED</div><div class="TextMuted">Unable to establish connection to load window content.</div></div>');
            }
        }
    },

    CloseWindow(WindowID: string): void {
        SystemDebugger.Log("DEBUG", `Window Closed: "${WindowID}"`);
        this.RemoveIconBox(WindowID);
        if (WindowID === "WindowSearchCharacters") {
            document.getElementById("SearchCharactersFilterModal")?.remove();
        }

        document.getElementById("WindowResizeGrid")?.remove();
        document.getElementById(WindowID)?.remove();
        delete this.Windows[WindowID];
        delete this.PreviousPositions[WindowID];
        this.WindowInteractionHistory = this.WindowInteractionHistory.filter((ExistingID) => ExistingID !== WindowID);
        if (this.ActiveWindow === WindowID) {
            this.ActiveWindow = null;
            this.ActivateLastInteractedWindow();
        }

        if (this.LastActiveClientWindow === WindowID) {
            const RemainingWindows      = document.querySelectorAll(".DesktopWindow:not(#WindowApplicationLauncher)");
            this.LastActiveClientWindow = (RemainingWindows.length > 0) ? (RemainingWindows[RemainingWindows.length - 1]?.getAttribute("id") ?? null) : null;
        }

        this.SyncModalBackdrop();
    },

    MinimizeWindow(WindowID: string): void {
        const Config = this.Windows[WindowID];
        if (Config && (Config.IsModal || Config.KillOnClose)) {
            this.CloseWindow(WindowID);
            return;
        }

        if (this.IsWindowPinned(WindowID)) {
            return;
        }

        SystemDebugger.Log("DEBUG", `Window Minimized: "${WindowID}"`);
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

        this.CreateIconBox(WindowID, (Config?.Title ?? WindowID));
        if (!this.ActiveWindow) {
            this.ActivateLastInteractedWindow();
        }
    },

    RestoreWindow(WindowID: string): void {
        SystemDebugger.Log("DEBUG", `Window Restored: "${WindowID}"`);
        if (!document.getElementById(WindowID)) {
            return;
        }

        this.RemoveIconBox(WindowID);
        this.FocusWindow(WindowID);
    },

    SetWindowTitle(WindowID: string, NewTitle: string): void {
        SystemDebugger.Log("DEBUG", `Window Title Updated: "${WindowID}" -> "${NewTitle}"`);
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

    DeleteWindow(): void {
        let TargetID = this.LastActiveClientWindow;
        if ((!TargetID) || (!document.getElementById(TargetID))) {
            const OpenWindows = document.querySelectorAll(".DesktopWindow:not(#WindowApplicationLauncher)");
            TargetID          = (OpenWindows.length > 0) ? (OpenWindows[OpenWindows.length - 1]?.getAttribute("id") ?? null) : null;
        }

        if (TargetID && document.getElementById(TargetID)) {
            this.CloseWindow(TargetID);
        }
    },

    CreateIconBox(WindowID: string, WindowTitle: string): void {
        if (document.getElementById(`DesktopIcon_${WindowID}`)) {
            return;
        }

        const OccupiedTops = new Set<number>();
        document.querySelectorAll(".DesktopIconBox").forEach((IconEl) => {
            OccupiedTops.add(parseInt(getComputedStyle(IconEl).top, 10));
        });
        const DesktopElement  = document.getElementById("DesktopContainer");
        const AvailableWidth  = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        const TargetLeft      = Math.round(Math.max(300, (AvailableWidth - 200)) / 4) * 4;
        let SlotIndex         = 0;
        let TargetTop         = 24;
        while (OccupiedTops.has(TargetTop)) {
            SlotIndex += 1;
            TargetTop  = 24 + (SlotIndex * 36);
        }

        TargetTop = Math.round(Math.min((AvailableHeight - 40), TargetTop) / 4) * 4;
        const IconHTML = `
      <div id="DesktopIcon_${WindowID}" class="DesktopIconBox" data-window-id="${WindowID}">
        <button class="WindowControlButton WindowControlRestoreButton" type="button" title="Restore">
          <span class="WindowButtonIcon WindowButtonIconMinimize" aria-hidden="true"></span>
        </button>
        <span class="DesktopIconBoxTitle">${WindowTitle}</span>
      </div>`;
        DesktopElement?.insertAdjacentHTML("beforeend", IconHTML);
        const IconElement = document.getElementById(`DesktopIcon_${WindowID}`);
        if (IconElement) {
            IconElement.style.left = `${TargetLeft}px`;
            IconElement.style.top  = `${TargetTop}px`;
            IconElement.style.setProperty("--IconLeft", `${TargetLeft}px`);
            IconElement.style.setProperty("--IconTop", `${TargetTop}px`);
        }

        SystemDebugger.Log("DEBUG", `Icon Box Created: Window="${WindowID}", Pos=${TargetLeft},${TargetTop}`);
        this.MakeIconDraggable(`DesktopIcon_${WindowID}`);
    },

    RemoveIconBox(WindowID: string): void {
        SystemDebugger.Log("DEBUG", `Icon Box Removed: Window="${WindowID}"`);
        document.getElementById(`DesktopIcon_${WindowID}`)?.remove();
    },

    ResetWindowManager(): void {
        SystemDebugger.Log("DEBUG", `Window Manager State Reset: ${Object.keys(this.Windows).length} Windows Cleared`);
        this.CancelWindowPlacement();
        document.querySelectorAll(".DesktopWindow, .DesktopIconBox, #WindowPlacementGrid, #WindowResizeGrid").forEach((El) => El.remove());
        this.Windows                  = {};
        this.PreviousPositions        = {};
        this.WindowInteractionHistory = [];
        this.ActiveWindow             = null;
        this.LastActiveClientWindow   = null;
        this.TopZIndex                = 100;
        this.BottomZIndex             = 90;
        this.PinnedTopZIndex          = 1010;
        this.PinnedBottomZIndex       = 1000;
        this.IsPlacementActive        = false;
        this.JustFinishedPlacement    = false;
        this.IsDraggingWindow         = false;
        this.JustFinishedDragging     = false;
        this.PlacementConfig          = null;
    },

    MakeIconDraggable(IconID: string): void {
        const IconDOMElement = document.getElementById(IconID);
        if (!IconDOMElement) {
            return;
        }

        let StartMouseX = 0;
        let StartMouseY = 0;
        let StartLeft   = 0;
        let StartTop    = 0;

        IconDOMElement.onmousedown = (EventObject: MouseEvent): void => {
            if ((EventObject.target instanceof Element) && EventObject.target.closest(".WindowControlRestoreButton")) {
                return;
            }

            WindowManager.IsDraggingWindow = true;
            StartMouseX                    = EventObject.clientX;
            StartMouseY                    = EventObject.clientY;
            StartLeft                      = IconDOMElement.offsetLeft;
            StartTop                       = IconDOMElement.offsetTop;

            document.onmousemove = (MoveEvent: MouseEvent): void => {
                MoveEvent.preventDefault();
                WindowManager.IsDraggingWindow = true;
                const DesktopElement           = document.getElementById("DesktopContainer");
                const MaximumLeft              = Math.max(0, ((DesktopElement?.offsetWidth ?? 960) - IconDOMElement.offsetWidth));
                const MaximumTop               = Math.max(0, ((DesktopElement?.offsetHeight ?? 720) - IconDOMElement.offsetHeight));
                const NewLeft                  = Math.min(MaximumLeft, Math.max(0, (Math.round((StartLeft + (MoveEvent.clientX - StartMouseX)) / 4) * 4)));
                const NewTop                   = Math.min(MaximumTop, Math.max(0, (Math.round((StartTop + (MoveEvent.clientY - StartMouseY)) / 4) * 4)));
                IconDOMElement.style.left      = `${NewLeft}px`;
                IconDOMElement.style.top       = `${NewTop}px`;
                IconDOMElement.style.setProperty("--IconLeft", `${NewLeft}px`);
                IconDOMElement.style.setProperty("--IconTop", `${NewTop}px`);
            };

            document.onmouseup = (): void => {
                document.onmousemove               = null;
                document.onmouseup                 = null;
                WindowManager.IsDraggingWindow     = false;
                WindowManager.JustFinishedDragging = true;
                window.setTimeout(() => { WindowManager.JustFinishedDragging = false; }, 150);
            };
        };

        IconDOMElement.querySelector(".WindowControlRestoreButton")?.addEventListener("click", (EventObject: Event) => {
            EventObject.stopPropagation();
            const WindowID = IconDOMElement.getAttribute("data-window-id");
            if (WindowID) {
                WindowManager.RestoreWindow(WindowID);
            }
        });
    },

    ToggleMaximizeWindow(WindowID: string): void {
        const WindowElement = document.getElementById(WindowID);
        if (!WindowElement) {
            return;
        }

        const IsCurrentlyMaximized = WindowElement.classList.contains("MaximizedWindow");
        SystemDebugger.Log("DEBUG", `Window Maximize Toggled: "${WindowID}" (Maximized=${!IsCurrentlyMaximized})`);
        if (IsCurrentlyMaximized) {
            const PreviousPosition = this.PreviousPositions[WindowID] ?? { left: "24px", top: "24px", width: "640px", height: "480px" };
            WindowElement.style.left   = PreviousPosition.left;
            WindowElement.style.top    = PreviousPosition.top;
            WindowElement.style.setProperty("--WindowLeft", PreviousPosition.left);
            WindowElement.style.setProperty("--WindowTop", PreviousPosition.top);
            WindowElement.style.width  = PreviousPosition.width;
            WindowElement.style.height = PreviousPosition.height;
            WindowElement.classList.remove("MaximizedWindow");
            this.OnDesktopResize();
        } else {
            const ComputedStyles       = getComputedStyle(WindowElement);
            this.PreviousPositions[GetIDOrFallback(WindowID)] = {
                left  : WindowElement.style.left || ComputedStyles.left,
                top   : WindowElement.style.top || ComputedStyles.top,
                width : WindowElement.style.width || ComputedStyles.width,
                height: WindowElement.style.height || ComputedStyles.height
            };
            WindowElement.style.left   = "0px";
            WindowElement.style.top    = "0px";
            WindowElement.style.setProperty("--WindowLeft", "0px");
            WindowElement.style.setProperty("--WindowTop", "0px");
            WindowElement.style.width  = "100%";
            WindowElement.style.height = "100%";
            WindowElement.classList.add("MaximizedWindow");
        }

        this.FocusWindow(WindowID);
    },

    MakeDraggable(ID: string): void {
        const WindowDOMElement = document.getElementById(ID);
        const TitlebarElement  = document.getElementById(`WindowTitlebar_${ID}`);
        if ((!WindowDOMElement) || (!TitlebarElement)) {
            return;
        }

        let StartMouseX     = 0;
        let StartMouseY     = 0;
        let StartWindowLeft = 0;
        let StartWindowTop  = 0;

        const ElementDrag = (EventObject: MouseEvent): void => {
            EventObject.preventDefault();
            WindowManager.IsDraggingWindow = true;
            const DesktopElement           = document.getElementById("DesktopContainer");
            const MaximumLeft              = Math.max(0, ((DesktopElement?.offsetWidth ?? 960) - WindowDOMElement.offsetWidth));
            const MaximumTop               = Math.max(0, ((DesktopElement?.offsetHeight ?? 720) - WindowDOMElement.offsetHeight));
            const NewLeft                  = Math.min(MaximumLeft, Math.max(0, (Math.round((StartWindowLeft + (EventObject.clientX - StartMouseX)) / 4) * 4)));
            const NewTop                   = Math.min(MaximumTop, Math.max(0, (Math.round((StartWindowTop + (EventObject.clientY - StartMouseY)) / 4) * 4)));
            WindowDOMElement.style.left    = `${NewLeft}px`;
            WindowDOMElement.style.top     = `${NewTop}px`;
            WindowDOMElement.style.setProperty("--WindowLeft", `${NewLeft}px`);
            WindowDOMElement.style.setProperty("--WindowTop", `${NewTop}px`);
        };

        const CloseDragElement = (): void => {
            document.onmouseup                 = null;
            document.onmousemove               = null;
            WindowManager.IsDraggingWindow     = false;
            WindowManager.JustFinishedDragging = true;
            window.setTimeout(() => { WindowManager.JustFinishedDragging = false; }, 150);
        };

        TitlebarElement.onmousedown = (EventObject: MouseEvent): void => {
            if (EventObject.button !== 0) {
                return;
            }

            if ((EventObject.target instanceof Element) && EventObject.target.closest(".WindowControlButton")) {
                return;
            }

            WindowManager.RecordWindowInteraction(ID);
            if (WindowManager.ActiveWindow !== ID) {
                WindowManager.FocusWindow(ID);
            }

            WindowManager.IsDraggingWindow = true;
            EventObject.preventDefault();
            StartMouseX         = EventObject.clientX;
            StartMouseY         = EventObject.clientY;
            StartWindowLeft     = WindowDOMElement.offsetLeft;
            StartWindowTop      = WindowDOMElement.offsetTop;
            document.onmouseup  = CloseDragElement;
            document.onmousemove = ElementDrag;
        };
    },

    MakeResizable(ID: string): void {
        const WindowDOMElement = document.getElementById(ID);
        const ResizeButton     = WindowDOMElement?.querySelector(".WindowControlResizeButton") as HTMLElement | null;
        if ((!WindowDOMElement) || (!ResizeButton)) {
            return;
        }

        ResizeButton.addEventListener("mousedown", (EventObject: MouseEvent): void => {
            EventObject.preventDefault();
            EventObject.stopPropagation();
            WindowManager.FocusWindow(ID);
            WindowManager.IsDraggingWindow = true;
            ResizeButton.classList.add("WindowControlButtonActive");
            const StartMouseX     = EventObject.clientX;
            const StartMouseY     = EventObject.clientY;
            const StartWidth      = WindowDOMElement.offsetWidth;
            const StartHeight     = WindowDOMElement.offsetHeight;
            const WindowLeft      = WindowDOMElement.offsetLeft;
            const WindowTop       = WindowDOMElement.offsetTop;
            const DesktopElement  = document.getElementById("DesktopContainer");
            const DesktopRect     = DesktopElement ? DesktopElement.getBoundingClientRect() : { width: 1, height: 1 };
            const ScaleFactorX    = DesktopElement ? (DesktopElement.offsetWidth / (DesktopRect.width || 1)) : 1;
            const ScaleFactorY    = DesktopElement ? (DesktopElement.offsetHeight / (DesktopRect.height || 1)) : 1;
            const MaximumWidth    = DesktopElement ? (DesktopElement.offsetWidth - WindowLeft) : 960;
            const MaximumHeight   = DesktopElement ? (DesktopElement.offsetHeight - WindowTop) : 720;
            const WindowConfig    = WindowManager.Windows[ID];
            const MinimumWidth    = WindowConfig?.MinWidth ?? 200;
            const MinimumHeight   = WindowConfig?.MinHeight ?? 150;
            let CurrentWidth      = StartWidth;
            let CurrentHeight     = StartHeight;
            document.body.style.cursor = "se-resize";

            document.getElementById("WindowResizeGrid")?.remove();
            const GridHTML = `
      <div id="WindowResizeGrid" class="WindowResizeGrid">
        <div class="WindowResizeGridCell"></div><div class="WindowResizeGridCell"></div><div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div><div class="WindowResizeGridCell"></div><div class="WindowResizeGridCell"></div>
        <div class="WindowResizeGridCell"></div><div class="WindowResizeGridCell"></div><div class="WindowResizeGridCell"></div>
        <div id="WindowResizeGeometryBadge" class="WindowResizeGeometryBadge">${CurrentWidth} × ${CurrentHeight}</div>
      </div>`;
            DesktopElement?.insertAdjacentHTML("beforeend", GridHTML);
            const ResizeGrid    = document.getElementById("WindowResizeGrid");
            const GeometryBadge = document.getElementById("WindowResizeGeometryBadge");

            const UpdateGridGeometry = (): void => {
                if (!ResizeGrid) {
                    return;
                }

                ResizeGrid.style.left   = `${WindowLeft}px`;
                ResizeGrid.style.top    = `${WindowTop}px`;
                ResizeGrid.style.width  = `${CurrentWidth}px`;
                ResizeGrid.style.height = `${CurrentHeight}px`;
                if (GeometryBadge) {
                    GeometryBadge.textContent = `${CurrentWidth} × ${CurrentHeight}`;
                }
            };
            UpdateGridGeometry();

            const PerformResize = (MoveEvent: MouseEvent): void => {
                MoveEvent.preventDefault();
                WindowManager.IsDraggingWindow = true;
                const DeltaX                   = (MoveEvent.clientX - StartMouseX) * ScaleFactorX;
                const DeltaY                   = (MoveEvent.clientY - StartMouseY) * ScaleFactorY;
                CurrentWidth                   = Math.max(MinimumWidth, Math.min(MaximumWidth, (Math.round((StartWidth + DeltaX) / 4) * 4)));
                CurrentHeight                  = Math.max(MinimumHeight, Math.min(MaximumHeight, (Math.round((StartHeight + DeltaY) / 4) * 4)));
                UpdateGridGeometry();
            };

            const CleanupResize = (): void => {
                document.body.style.cursor = "";
                window.removeEventListener("mousemove", PerformResize);
                window.removeEventListener("mouseup", StopResize);
                window.removeEventListener("keydown", HandleKeyDown);
                ResizeButton.classList.remove("WindowControlButtonActive");
                ResizeGrid?.remove();
                WindowManager.IsDraggingWindow     = false;
                WindowManager.JustFinishedDragging = true;
                window.setTimeout(() => { WindowManager.JustFinishedDragging = false; }, 150);
            };

            const StopResize = (): void => {
                WindowDOMElement.style.width  = `${CurrentWidth}px`;
                WindowDOMElement.style.height = `${CurrentHeight}px`;
                SystemDebugger.Log("DEBUG", `Window Resized: "${ID}" (${CurrentWidth}x${CurrentHeight})`);
                CleanupResize();
            };

            const HandleKeyDown = (KeyEvent: KeyboardEvent): void => {
                if (KeyEvent.key === "Escape") {
                    CleanupResize();
                }
            };

            window.addEventListener("mousemove", PerformResize);
            window.addEventListener("mouseup", StopResize);
            window.addEventListener("keydown", HandleKeyDown);
        });
    }
};

function GetIDOrFallback(ID: string): string {
    return ID;
}

document.addEventListener("DOMContentLoaded", () => {
    WindowManager.Initialize();
});
