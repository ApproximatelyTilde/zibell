const SystemBootManager = {
    IsBooting: false,
    BootCancelled: false,
    CanAbortBootToTerminal: false,
    PreloadCompleted: false,
    IsDesktopUnlocked: false,
    AudioContextInstance: null,
    BootSequenceTimeouts: [],
    CurrentAuthenticatedUsername: null,
    CurrentAuthenticatedRole: null,
    CurrentAuthenticatedRoles: [],
    CurrentAuthenticatedIsInGuild: false,
    CurrentDiscordInviteURL: null,

    Initialize: function () {
        window.SystemBootManager = this;
        this.BindEventListeners();

        const IsHardReload = Boolean(document.querySelector('meta[name="ClientHardReload"]'));
        SystemDebugger.LogMessage("DEBUG", "Boot Manager Initialized: HardReload=" + IsHardReload);
        if (IsHardReload) {
            sessionStorage.removeItem("SessionBootCompleted");
            sessionStorage.removeItem("SessionUnlocked");
            sessionStorage.removeItem("CurrentAuthenticatedUsername");
            sessionStorage.removeItem("CurrentAuthenticatedRole");
            sessionStorage.removeItem("CurrentAuthenticatedRoles");
            sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
            sessionStorage.removeItem("CurrentDiscordInviteURL");
            if (typeof RulesDataStoreManager !== "undefined") {
                RulesDataStoreManager.ClearCache();
            }
            const PostSkipOverlay = document.getElementById("PostScreenSkipOverlay");
            if (PostSkipOverlay) {
                PostSkipOverlay.classList.add("HiddenElement");
            }
        }

        const URLParameters = new URLSearchParams(window.location.search);
        const IsAuthenticatedRedirect = URLParameters.get("Authenticated") === "true";
        const IsNotInGuildRedirect = URLParameters.get("NotInGuild") === "true";
        if (IsNotInGuildRedirect) {
            sessionStorage.setItem("PendingGuildMembershipWarning", "true");
        }
        const HasCompletedSessionBoot = sessionStorage.getItem("SessionBootCompleted") === "true";
        const HasUnlockedSession = sessionStorage.getItem("SessionUnlocked") === "true";
        const NavigationEntries = performance.getEntriesByType("navigation");
        const IsBrowserReload = (NavigationEntries.length > 0 && NavigationEntries[0].type === "reload") || (performance.navigation && performance.navigation.type === 1);
        if (IsBrowserReload) {
            sessionStorage.removeItem("GuildMembershipWarningDismissed");
            if (sessionStorage.getItem("CurrentAuthenticatedIsInGuild") === "false") {
                sessionStorage.setItem("PendingGuildMembershipWarning", "true");
            }
        }

        if (IsAuthenticatedRedirect) {
            document.getElementById("PostScreenSkipOverlay")?.classList.add("HiddenElement");
            document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
            sessionStorage.setItem("SessionBootCompleted", "true");
            window.history.replaceState({}, document.title, window.location.pathname);
            this.HandleOAuthReturnFlow();
            return;
        }

        const OAuthErrorCode = URLParameters.get("Error") || URLParameters.get("error");
        if (OAuthErrorCode) {
            document.getElementById("PostScreenSkipOverlay")?.classList.add("HiddenElement");
            document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
            sessionStorage.setItem("SessionBootCompleted", "true");
            window.history.replaceState({}, document.title, window.location.pathname);
            this.HandleOAuthErrorFlow(OAuthErrorCode);
            return;
        }

        if (!IsHardReload && (HasCompletedSessionBoot || IsBrowserReload)) {
            sessionStorage.setItem("SessionBootCompleted", "true");
            document.getElementById("PostScreenSkipOverlay")?.classList.add("HiddenElement");
            document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
            document.getElementById("SystemSplashScreenContainer")?.classList.add("HiddenElement");
            if (typeof RulesDataStoreManager !== "undefined") {
                RulesDataStoreManager.PreloadDataStore();
            }
            if (HasUnlockedSession) {
                this.IsDesktopUnlocked = true;
                this.UnlockDesktopEnvironment();
                this.CheckSessionStatusOnReload();
            } else {
                this.CheckSessionAndProceed(false);
            }
            return;
        }

        this.StartBootSequence();
    },


    BindEventListeners: function () {
        document.addEventListener("click", (Event) => {
            if (Event.target.closest("#LoginButtonNetworkSignIn")) {
                Event.preventDefault();
                document.getElementById("SystemLoginErrorMessage")?.classList.add("HiddenElement");
                this.HandleNetworkSignIn();
                return;
            }

            if (Event.target.closest("#LoginButtonLocalSignIn")) {
                Event.preventDefault();
                document.getElementById("SystemLoginErrorMessage")?.classList.add("HiddenElement");
                this.PerformGuestLogin();
                return;
            }

            if (Event.target.closest("#EmulatedTeletypeContainer")) {
                document.getElementById("TeletypeInputField")?.focus();
            }
        });

        document.addEventListener("pointerdown", () => {
            if (this.IsBooting) {
                this.InitializeAudioContext();
            }
        });

        document.addEventListener("keydown", (Event) => {
            if (Event.target instanceof Element && Event.target.closest("#TeletypeInputField")) {
                if (Event.key === "Enter") {
                    const TeletypeInput = document.getElementById("TeletypeInputField");
                    const InputValue = TeletypeInput ? TeletypeInput.value.trim() : "";
                    if (TeletypeInput) {
                        TeletypeInput.value = "";
                    }
                    this.HandleTeletypeCommand(InputValue);
                }
                return;
            }

            if (!this.IsBooting) {
                return;
            }
            if (Event.key === "Escape") {
                Event.preventDefault();
                if (this.CanAbortBootToTerminal) {
                    this.AbortBootToTerminal();
                }
            } else if (Event.key === " " || Event.code === "Space") {
                const ActiveElement = document.activeElement;
                const ActiveTagName = ActiveElement ? ActiveElement.tagName.toLowerCase() : "";
                if (ActiveTagName !== "input" && ActiveTagName !== "textarea") {
                    Event.preventDefault();
                    this.InitializeAudioContext();
                    this.SkipBootSequence();
                }
            }
        });
    },

    InitializeAudioContext: function () {
        if (!this.AudioContextInstance) {
            const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
            if (AudioContextConstructor) {
                this.AudioContextInstance = new AudioContextConstructor();
            }
        }
        if (this.AudioContextInstance && this.AudioContextInstance.state === "suspended") {
            this.AudioContextInstance.resume();
        }
    },

    PlayPOSTBeep: function () {
        try {
            this.InitializeAudioContext();
            if (!this.AudioContextInstance || this.AudioContextInstance.state !== "running") {
                return;
            }
            const CurrentTime = this.AudioContextInstance.currentTime;
            const OscillatorNode = this.AudioContextInstance.createOscillator();
            const GainNode = this.AudioContextInstance.createGain();

            OscillatorNode.type = "square";
            OscillatorNode.frequency.setValueAtTime(896, CurrentTime);

            GainNode.gain.setValueAtTime(0.06, CurrentTime);
            GainNode.gain.setValueAtTime(0.06, CurrentTime + 0.11);
            GainNode.gain.linearRampToValueAtTime(0.0, CurrentTime + 0.12);

            OscillatorNode.connect(GainNode);
            GainNode.connect(this.AudioContextInstance.destination);

            OscillatorNode.start(CurrentTime);
            OscillatorNode.stop(CurrentTime + 0.12);
        } catch (ErrorObject) {
            SystemDebugger.LogMessage("DEBUG", "POST Beep Audio Failed: " + ErrorObject);
        }
    },

    PlayMemoryTick: function () {
        try {
            this.InitializeAudioContext();
            if (!this.AudioContextInstance || this.AudioContextInstance.state !== "running") {
                return;
            }
            const CurrentTime = this.AudioContextInstance.currentTime;
            const OscillatorNode = this.AudioContextInstance.createOscillator();
            const GainNode = this.AudioContextInstance.createGain();

            OscillatorNode.type = "square";
            OscillatorNode.frequency.setValueAtTime(220, CurrentTime);

            GainNode.gain.setValueAtTime(0.02, CurrentTime);
            GainNode.gain.exponentialRampToValueAtTime(0.0001, CurrentTime + 0.015);

            OscillatorNode.connect(GainNode);
            GainNode.connect(this.AudioContextInstance.destination);

            OscillatorNode.start(CurrentTime);
            OscillatorNode.stop(CurrentTime + 0.015);
        } catch (ErrorObject) {
            SystemDebugger.LogMessage("DEBUG", "Memory Tick Audio Failed: " + ErrorObject);
        }
    },

    Sleep: function (Milliseconds) {
        return new Promise((Resolve) => {
            const TimeoutID = setTimeout(() => {
                const Index = this.BootSequenceTimeouts.indexOf(TimeoutID);
                if (Index !== -1) {
                    this.BootSequenceTimeouts.splice(Index, 1);
                }
                Resolve();
            }, Milliseconds);
            this.BootSequenceTimeouts.push(TimeoutID);
        });
    },

    ClearBootSequenceTimeouts: function () {
        for (let Index = 0; Index < this.BootSequenceTimeouts.length; Index += 1) {
            clearTimeout(this.BootSequenceTimeouts[Index]);
        }
        this.BootSequenceTimeouts = [];
    },

    CancelBootSequence: function () {
        this.BootCancelled = true;
        this.CanAbortBootToTerminal = false;
        this.ClearBootSequenceTimeouts();
        document.getElementById("PostScreenSkipOverlay")?.classList.add("HiddenElement");
    },

    SkipBootSequence: function () {
        if (!this.IsBooting) {
            return;
        }
        SystemDebugger.LogMessage("DEBUG", "POST Sequence Skipped By User");
        this.CancelBootSequence();
        this.ExecuteDisplayModeSwitch();
    },

    AbortBootToTerminal: function () {
        if (!this.IsBooting || !this.CanAbortBootToTerminal) {
            return;
        }
        SystemDebugger.LogMessage("DEBUG", "POST Sequence Aborted To Terminal By User");
        this.CancelBootSequence();
        this.IsBooting = false;
        this.ExitToTeletype();
    },

    GetOrCreateStationHardwareAddress: function () {
        const CookiePrefix = "StationHardwareAddress=";
        const DecodedCookie = decodeURIComponent(document.cookie);
        const CookieTokens = DecodedCookie.split(";");
        for (let Index = 0; Index < CookieTokens.length; Index++) {
            const Token = CookieTokens[Index].trim();
            if (Token.indexOf(CookiePrefix) === 0) {
                const ExistingAddress = Token.substring(CookiePrefix.length);
                SystemDebugger.LogMessage("DEBUG", "Station Hardware Address Found: " + ExistingAddress);
                return ExistingAddress;
            }
        }

        const GenerateHexByte = () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0").toUpperCase();
        const AssignedAddress = `08:00:4E:${GenerateHexByte()}:${GenerateHexByte()}:${GenerateHexByte()}`;
        document.cookie = `StationHardwareAddress=${AssignedAddress}; path=/; max-age=31536000; SameSite=Lax`;
        SystemDebugger.LogMessage("DEBUG", "Station Hardware Address Generated: " + AssignedAddress);
        return AssignedAddress;
    },

    PreloadAssets: function () {
        const ImagePaths = [
            "/Image/Computer.png",
            "/Image/Splash.png",
            "/Graphic/WindowButton/Iconify.svg",
            "/Graphic/WindowButton/Resize.svg",
            "/Graphic/LoginManagerButton/NetworkLogin.svg",
            "/Graphic/LoginManagerButton/LocalLogin.svg",
            "/Graphic/Search.svg",
            "/Graphic/ShowItem.svg",
            "/Graphic/HideItem.svg",
            "/Graphic/Options.svg",
            "/Graphic/Star.svg",
            "/Graphic/Clock/Background.svg",
            "/Graphic/Clock/HandHour.svg",
            "/Graphic/Clock/HandMinute.svg",
            "/Graphic/Mail/Frame0.svg",
            "/Graphic/Mail/Frame1.svg",
            "/Graphic/Mail/Frame2.svg",
            "/Graphic/DocumentR.svg",
            "/Graphic/StatusIndicator/Online.svg",
            "/Graphic/StatusIndicator/Idle.svg",
            "/Graphic/StatusIndicator/DoNotDisturb.svg",
            "/Graphic/Admonition/Attention.svg",
            "/Graphic/Admonition/Caution.svg",
            "/Graphic/Admonition/Danger.svg",
            "/Graphic/Admonition/Error.svg",
            "/Graphic/Admonition/Hint.svg",
            "/Graphic/Admonition/Important.svg",
            "/Graphic/Admonition/Note.svg",
            "/Graphic/Admonition/Tip.svg",
            "/Graphic/Admonition/Warning.svg"
        ];

        const ImagePromises = ImagePaths.map((Path) => {
            return new Promise((Resolve) => {
                const ImageElement = new Image();
                ImageElement.onload = () => Resolve(Path);
                ImageElement.onerror = () => Resolve(Path);
                ImageElement.src = Path;
            });
        });

        const FontPromises = [];
        if (document.fonts && document.fonts.load) {
            FontPromises.push(document.fonts.load("2rem ANK24"));
            FontPromises.push(document.fonts.load("2rem JPN12"));
        }

        const DataStorePromise = typeof RulesDataStoreManager !== "undefined"
            ? RulesDataStoreManager.PreloadDataStore()
            : Promise.resolve();

        return Promise.allSettled([...ImagePromises, ...FontPromises, DataStorePromise]).then(() => {
            this.PreloadCompleted = true;
            SystemDebugger.LogMessage("DEBUG", "System Assets Preloaded: " + ImagePaths.length + " Images, 2 Fonts, Rules Data Store");
        });
    },

    StartBootSequence: async function () {
        SystemDebugger.LogMessage("DEBUG", "Boot Sequence Started");
        this.IsBooting = true;
        this.BootCancelled = false;
        this.CanAbortBootToTerminal = false;
        this.IsDesktopUnlocked = false;
        this.ClearBootSequenceTimeouts();

        document.querySelectorAll(".DesktopWindow, .DesktopIconBox, #WindowPlacementGrid").forEach((El) => El.remove());
        document.getElementById("DesktopContextMenu")?.classList.add("HiddenElement");
        document.getElementById("SystemConfirmationModalContainer")?.classList.add("HiddenElement");
        if (typeof WindowManager !== "undefined") {
            WindowManager.ResetWindowManager();
        }
        if (typeof DesktopApplication !== "undefined") {
            DesktopApplication.ContextMenuTargetWindow = null;
            DesktopApplication.PendingSystemAction = null;
        }
        document.getElementById("DesktopContainer")?.classList.add("HiddenElement", "InteractionDisabled");
        document.getElementById("SystemLoginScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemSplashScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("EmulatedTeletypeContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemBootScreenContainer")?.classList.remove("HiddenElement");
        document.getElementById("PostScreenSkipOverlay")?.classList.remove("HiddenElement");
        const BootTerminalTextElement = document.getElementById("BootTerminalText");
        if (BootTerminalTextElement) {
            BootTerminalTextElement.textContent = "";
        }

        const ScreenContainer = document.getElementById("DesktopScreenContainer");
        ScreenContainer?.classList.add("CRTIgnitionActive");
        setTimeout(() => {
            ScreenContainer?.classList.remove("CRTIgnitionActive");
        }, 1600);

        const StationHardwareAddress = this.GetOrCreateStationHardwareAddress();
        const PreloadPromise = this.PreloadAssets();

        const AppendLine = (LineText) => {
            if (!BootTerminalTextElement) {
                return;
            }
            const CurrentText = BootTerminalTextElement.textContent;
            BootTerminalTextElement.textContent = CurrentText + (CurrentText.length > 0 ? "\n" : "") + LineText;
        };

        const UpdateLastLine = (LineText) => {
            if (!BootTerminalTextElement) {
                return;
            }
            const CurrentText = BootTerminalTextElement.textContent;
            const LastNewlineIndex = CurrentText.lastIndexOf("\n");
            if (LastNewlineIndex === -1) {
                BootTerminalTextElement.textContent = LineText;
            } else {
                BootTerminalTextElement.textContent = CurrentText.substring(0, LastNewlineIndex + 1) + LineText;
            }
        };

        await this.Sleep(350);
        if (this.BootCancelled) {
            return;
        }

        AppendLine("BELL COMPUTERS SX-7300/C WORKSTATION");
        AppendLine("ROM MONITOR VERSION 2.8 - COPYRIGHT (C) 1985-1989 SYMMETRIX CORP. / BELL COMPUTERS");
        AppendLine("ALL RIGHTS RESERVED.\n");

        await this.Sleep(300);
        if (this.BootCancelled) {
            return;
        }

        AppendLine("DIAGNOSTIC STATUS: [00] PASSED\n");

        await this.Sleep(300);
        if (this.BootCancelled) {
            return;
        }

        let CurrentKilobytes = 0;
        const TargetKilobytes = 4096;
        const StepKilobytes = 128;
        const TotalSteps = TargetKilobytes / StepKilobytes;
        const StepDelayMilliseconds = 65;

        AppendLine("MEMORY TEST:       0 KB");

        for (let StepIndex = 1; StepIndex <= TotalSteps; StepIndex += 1) {
            await this.Sleep(StepDelayMilliseconds);
            if (this.BootCancelled) {
                return;
            }
            CurrentKilobytes += StepKilobytes;
            this.PlayMemoryTick();
            const FormattedKilobytes = String(CurrentKilobytes).padStart(7, " ");
            UpdateLastLine(`MEMORY TEST: ${FormattedKilobytes} KB`);
        }

        UpdateLastLine("MEMORY TEST:    4096 KB OK (PARITY ENABLED)");
        this.PlayPOSTBeep();

        await this.Sleep(300);
        if (this.BootCancelled) {
            return;
        }

        AppendLine("\n╔════════════════════════════════════════════════════════════════════╗");
        AppendLine("║ SYSTEM: BELL SX-7300/C           SYSTEM RAM : 4096 KB OK (PARITY)  ║");
        AppendLine("║ CPU   : SH-68030 @ 16.67 MHZ     FPU COPROC : 68882 PRESENT        ║");
        AppendLine("║ VIDEO : CDS-512M (1024x768 MONO) SCSI HBA   : CMS-5000 INITIATOR   ║");
        AppendLine("╚════════════════════════════════════════════════════════════════════╝\n");

        await this.Sleep(350);
        if (this.BootCancelled) {
            return;
        }

        AppendLine("PROBING SCSI TARGETS (CMS-5000 HOST ID 7)...");
        AppendLine("  TARGET 0: NP-3105 FIXED DISK (105 MB)");
        AppendLine("  TARGET 4: TM-1200 TAPE STREAMER READY");
        AppendLine(`NETWORK INTERFACE: TRI-8023 (STATION ${StationHardwareAddress})\n`);

        await this.Sleep(350);
        if (this.BootCancelled) {
            return;
        }

        AppendLine("AUTO-BOOTING sd(0,0,0)vmunix IN 2 SECONDS... (PRESS ESC TO ABORT)");
        this.CanAbortBootToTerminal = true;

        await this.Sleep(1900);
        if (this.BootCancelled) {
            return;
        }

        this.CanAbortBootToTerminal = false;

        AppendLine("\nBOOTING ZIBELL...");
        AppendLine("Size: 245760 + 49152 + 57344 bytes");
        AppendLine("Starting at 0x4000...\n");

        await this.Sleep(250);
        if (this.BootCancelled) {
            return;
        }

        AppendLine("bell0 at root");
        AppendLine("cpu0: SH-68030 @ 16.67 MHz, 68882 FPU, MMU enabled");
        AppendLine("mem0: 4096 KB physical memory");
        AppendLine("obio0 at root: rtc0 fb0 esp0 le0");
        AppendLine("root on sd0a fstype ufs");
        AppendLine("mounting root filesystem: /dev/sd0a ... done.");
        AppendLine("starting system daemons: evbd sockd dspdaemon keyringd.");
        AppendLine("switching display controller to graphical mode...");

        await PreloadPromise;
        if (this.BootCancelled) {
            return;
        }

        await this.Sleep(450);
        if (this.BootCancelled) {
            return;
        }

        document.getElementById("PostScreenSkipOverlay")?.classList.add("HiddenElement");
        this.ExecuteDisplayModeSwitch();
    },

    ExecuteDisplayModeSwitch: function () {
        SystemDebugger.LogMessage("DEBUG", "Boot Display Switch: CRT Sync Relock Active");
        document.getElementById("PostScreenSkipOverlay")?.classList.add("HiddenElement");
        const ScreenContainer = document.getElementById("DesktopScreenContainer");
        ScreenContainer?.classList.add("CRTSyncRelockActive");

        setTimeout(() => {
            document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
            const DesktopContainer = document.getElementById("DesktopContainer");
            if (DesktopContainer) {
                DesktopContainer.classList.remove("HiddenElement");
                DesktopContainer.classList.add("DesktopStippleWipeActive");
            }
            document.getElementById("SystemSplashScreenContainer")?.classList.remove("HiddenElement");
        }, 350);

        setTimeout(() => {
            ScreenContainer?.classList.remove("CRTSyncRelockActive");
            this.ExecuteSplashScreenSequence();
        }, 850);
    },

    ExecuteSplashScreenSequence: function () {
        SystemDebugger.LogMessage("DEBUG", "Boot Splash Screen Sequence Started: 10 Steps");
        const ProgressFill = document.getElementById("SystemSplashProgressFill");
        if (ProgressFill) {
            ProgressFill.style.width = "0%";
        }

        const StepWeights = [];
        const DurationWeights = [];
        for (let Index = 0; Index < 10; Index += 1) {
            StepWeights.push(Math.random() * 0.8 + 0.3);
            DurationWeights.push(Math.random() * 0.8 + 0.3);
        }

        let TotalStepWeight = 0;
        let TotalDurationWeight = 0;
        for (let Index = 0; Index < 10; Index += 1) {
            TotalStepWeight += StepWeights[Index];
            TotalDurationWeight += DurationWeights[Index];
        }

        const ProgressTargets = [];
        let AccumulatedPercentage = 0;
        let LastPercentage = 0;
        for (let Index = 0; Index < 9; Index += 1) {
            AccumulatedPercentage += (StepWeights[Index] / TotalStepWeight) * 100;
            const MinimumPercentage = LastPercentage + 1;
            const MaximumPercentage = 99 - (9 - Index);
            const TargetPercentage = Math.min(MaximumPercentage, Math.max(MinimumPercentage, Math.round(AccumulatedPercentage)));
            LastPercentage = TargetPercentage;
            ProgressTargets.push(TargetPercentage);
        }
        ProgressTargets.push(100);

        const StepDurations = [];
        let AccumulatedDuration = 0;
        for (let Index = 0; Index < 9; Index += 1) {
            const Duration = Math.round((DurationWeights[Index] / TotalDurationWeight) * 1800);
            StepDurations.push(Duration);
            AccumulatedDuration += Duration;
        }
        StepDurations.push(1800 - AccumulatedDuration);

        let CurrentStepIndex = 0;
        const ExecuteNextStep = () => {
            if (CurrentStepIndex < 10) {
                const TargetPercentage = ProgressTargets[CurrentStepIndex];
                const StepDelay = StepDurations[CurrentStepIndex];
                CurrentStepIndex += 1;
                setTimeout(() => {
                    if (ProgressFill) {
                        ProgressFill.style.width = `${TargetPercentage}%`;
                    }
                    ExecuteNextStep();
                }, StepDelay);
            } else {
                setTimeout(() => {
                    document.getElementById("SystemSplashScreenContainer")?.classList.add("HiddenElement");
                    document.getElementById("DesktopContainer")?.classList.remove("DesktopStippleWipeActive");
                    this.FinishBootSequence();
                }, 200);
            }
        };

        ExecuteNextStep();
    },

    FinishBootSequence: function () {
        SystemDebugger.LogMessage("DEBUG", "Boot Sequence Finished");
        this.IsBooting = false;
        this.BootCancelled = false;
        this.CanAbortBootToTerminal = false;
        sessionStorage.setItem("SessionBootCompleted", "true");
        document.getElementById("PostScreenSkipOverlay")?.classList.add("HiddenElement");
        document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemSplashScreenContainer")?.classList.add("HiddenElement");
        this.CheckSessionAndProceed(true);
    },

    CheckSessionAndProceed: function (CameFromBoot) {
        NetworkClient.Fetch("/Authentication/Session/Status")
            .then((Response) => Response.json())
            .then((SessionData) => {
                SystemDebugger.LogMessage("DEBUG", "Session Status Verified: Auth=" + Boolean(SessionData.IsAuthenticated) + ", User=\"" + (SessionData.Username || "Guest") + "\", Role=\"" + (SessionData.Role || "Visitor") + "\"");
                if (SessionData.IsAuthenticated && SessionData.Username) {
                    this.CurrentAuthenticatedUsername = SessionData.Username;
                    this.CurrentAuthenticatedRole = SessionData.Role;
                    this.CurrentAuthenticatedRoles = SessionData.Roles || [];
                    this.CurrentAuthenticatedIsInGuild = Boolean(SessionData.IsInGuild);
                    this.CurrentDiscordInviteURL = SessionData.DiscordInviteURL || null;
                    sessionStorage.setItem("CurrentAuthenticatedUsername", SessionData.Username);
                    sessionStorage.setItem("CurrentAuthenticatedRole", SessionData.Role || "");
                    sessionStorage.setItem("CurrentAuthenticatedRoles", JSON.stringify(SessionData.Roles || []));
                    sessionStorage.setItem("CurrentAuthenticatedIsInGuild", Boolean(SessionData.IsInGuild) ? "true" : "false");
                    if (SessionData.DiscordInviteURL) {
                        sessionStorage.setItem("CurrentDiscordInviteURL", SessionData.DiscordInviteURL);
                    } else {
                        sessionStorage.removeItem("CurrentDiscordInviteURL");
                    }
                    localStorage.setItem("LastAuthenticatedUsername", SessionData.Username);
                    if (SessionData.AvatarURL) {
                        localStorage.setItem("LastAuthenticatedAvatarURL", SessionData.AvatarURL);
                    }
                    if (SessionData.IsInGuild === false && sessionStorage.getItem("GuildMembershipWarningDismissed") !== "true") {
                        sessionStorage.setItem("PendingGuildMembershipWarning", "true");
                    }
                } else {
                    this.CurrentAuthenticatedUsername = null;
                    this.CurrentAuthenticatedRole = null;
                    this.CurrentAuthenticatedRoles = [];
                    this.CurrentAuthenticatedIsInGuild = false;
                    this.CurrentDiscordInviteURL = SessionData.DiscordInviteURL || null;
                    sessionStorage.removeItem("CurrentAuthenticatedUsername");
                    sessionStorage.removeItem("CurrentAuthenticatedRole");
                    sessionStorage.removeItem("CurrentAuthenticatedRoles");
                    sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
                    if (SessionData.DiscordInviteURL) {
                        sessionStorage.setItem("CurrentDiscordInviteURL", SessionData.DiscordInviteURL);
                    } else {
                        sessionStorage.removeItem("CurrentDiscordInviteURL");
                    }
                    localStorage.removeItem("LastAuthenticatedUsername");
                    localStorage.removeItem("LastAuthenticatedAvatarURL");
                }
                this.ShowLoginDialog();
            })
            .catch(() => {
                SystemDebugger.LogMessage("DEBUG", "Session Status Check Failed: Defaulting to Guest");
                this.CurrentAuthenticatedUsername = null;
                this.CurrentAuthenticatedRole = null;
                this.CurrentAuthenticatedRoles = [];
                this.CurrentAuthenticatedIsInGuild = false;
                this.CurrentDiscordInviteURL = null;
                sessionStorage.removeItem("CurrentAuthenticatedRole");
                sessionStorage.removeItem("CurrentAuthenticatedRoles");
                sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
                sessionStorage.removeItem("CurrentDiscordInviteURL");
                this.ShowLoginDialog();
            });
    },

    CheckSessionStatusOnReload: function () {
        NetworkClient.Fetch("/Authentication/Session/Status")
            .then((Response) => Response.json())
            .then((SessionData) => {
                SystemDebugger.LogMessage("DEBUG", "Session Reload Verified: User=\"" + (SessionData.Username || "Guest") + "\", Role=\"" + (SessionData.Role || "Visitor") + "\"");
                if (SessionData.IsAuthenticated && SessionData.Username) {
                    this.CurrentAuthenticatedUsername = SessionData.Username;
                    this.CurrentAuthenticatedRole = SessionData.Role;
                    this.CurrentAuthenticatedRoles = SessionData.Roles || [];
                    this.CurrentAuthenticatedIsInGuild = Boolean(SessionData.IsInGuild);
                    this.CurrentDiscordInviteURL = SessionData.DiscordInviteURL || null;
                    sessionStorage.setItem("CurrentAuthenticatedUsername", SessionData.Username);
                    sessionStorage.setItem("CurrentAuthenticatedRole", SessionData.Role || "");
                    sessionStorage.setItem("CurrentAuthenticatedRoles", JSON.stringify(SessionData.Roles || []));
                    sessionStorage.setItem("CurrentAuthenticatedIsInGuild", Boolean(SessionData.IsInGuild) ? "true" : "false");
                    if (SessionData.DiscordInviteURL) {
                        sessionStorage.setItem("CurrentDiscordInviteURL", SessionData.DiscordInviteURL);
                    }
                    else {
                        sessionStorage.removeItem("CurrentDiscordInviteURL");
                    }
                    localStorage.setItem("LastAuthenticatedUsername", SessionData.Username);
                    if (SessionData.AvatarURL) {
                        localStorage.setItem("LastAuthenticatedAvatarURL", SessionData.AvatarURL);
                    }
                    if (SessionData.IsInGuild === false) {
                        if (typeof DesktopApplication !== "undefined") {
                            DesktopApplication.ShowGuildMembershipWarning();
                        }
                    }
                    else {
                        if (typeof DesktopApplication !== "undefined" && DesktopApplication.PendingSystemAction === "GuildMembershipWarning") {
                            DesktopApplication.CloseSystemConfirmation();
                        }
                    }
                }
                else {
                    this.CurrentAuthenticatedUsername = null;
                    this.CurrentAuthenticatedRole = null;
                    this.CurrentAuthenticatedRoles = [];
                    this.CurrentAuthenticatedIsInGuild = false;
                    this.CurrentDiscordInviteURL = SessionData.DiscordInviteURL || null;
                    sessionStorage.removeItem("CurrentAuthenticatedUsername");
                    sessionStorage.removeItem("CurrentAuthenticatedRole");
                    sessionStorage.removeItem("CurrentAuthenticatedRoles");
                    sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
                    if (SessionData.DiscordInviteURL) {
                        sessionStorage.setItem("CurrentDiscordInviteURL", SessionData.DiscordInviteURL);
                    }
                    else {
                        sessionStorage.removeItem("CurrentDiscordInviteURL");
                    }
                    localStorage.removeItem("LastAuthenticatedUsername");
                    localStorage.removeItem("LastAuthenticatedAvatarURL");
                }
            })
            .catch(() => {
                SystemDebugger.LogMessage("DEBUG", "Session Reload Check Failed");
            });
    },

    HandleOAuthReturnFlow: function () {
        const DesktopContainer = document.getElementById("DesktopContainer");
        if (DesktopContainer) {
            DesktopContainer.classList.remove("HiddenElement");
            DesktopContainer.classList.add("InteractionDisabled");
        }
        document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemSplashScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("EmulatedTeletypeContainer")?.classList.add("HiddenElement");

        this.PreloadAssets().then(() => {
            NetworkClient.Fetch("/Authentication/Session/Status")
                .then((Response) => Response.json())
                .then((SessionData) => {
                    SystemDebugger.LogMessage("DEBUG", "OAuth Return Verified: User=\"" + (SessionData.Username || "Unknown") + "\", Role=\"" + (SessionData.Role || "Visitor") + "\"");
                    if (SessionData.IsAuthenticated && SessionData.Username) {
                        this.CurrentAuthenticatedUsername = SessionData.Username;
                        this.CurrentAuthenticatedRole = SessionData.Role;
                        this.CurrentAuthenticatedRoles = SessionData.Roles || [];
                        this.CurrentAuthenticatedIsInGuild = Boolean(SessionData.IsInGuild);
                        this.CurrentDiscordInviteURL = SessionData.DiscordInviteURL || null;
                        sessionStorage.setItem("CurrentAuthenticatedUsername", SessionData.Username);
                        sessionStorage.setItem("CurrentAuthenticatedRole", SessionData.Role || "");
                        sessionStorage.setItem("CurrentAuthenticatedRoles", JSON.stringify(SessionData.Roles || []));
                        sessionStorage.setItem("CurrentAuthenticatedIsInGuild", Boolean(SessionData.IsInGuild) ? "true" : "false");
                        if (SessionData.DiscordInviteURL) {
                            sessionStorage.setItem("CurrentDiscordInviteURL", SessionData.DiscordInviteURL);
                        } else {
                            sessionStorage.removeItem("CurrentDiscordInviteURL");
                        }
                        localStorage.setItem("LastAuthenticatedUsername", SessionData.Username);
                        if (SessionData.AvatarURL) {
                            localStorage.setItem("LastAuthenticatedAvatarURL", SessionData.AvatarURL);
                        }
                        if (SessionData.IsInGuild === false) {
                            sessionStorage.setItem("PendingGuildMembershipWarning", "true");
                        }
                        this.ShowLoginDialog();
                        document.getElementById("LoginButtonNetworkSignIn")?.classList.add("LoginOptionButtonActive");
                        setTimeout(() => {
                            document.getElementById("LoginButtonNetworkSignIn")?.classList.remove("LoginOptionButtonActive");
                            this.UnlockDesktopEnvironment();
                        }, 800);
                    } else {
                        this.CurrentAuthenticatedUsername = null;
                        this.CurrentAuthenticatedRole = null;
                        this.CurrentAuthenticatedRoles = [];
                        this.CurrentAuthenticatedIsInGuild = false;
                        this.CurrentDiscordInviteURL = SessionData.DiscordInviteURL || null;
                        sessionStorage.removeItem("CurrentAuthenticatedUsername");
                        sessionStorage.removeItem("CurrentAuthenticatedRole");
                        sessionStorage.removeItem("CurrentAuthenticatedRoles");
                        sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
                        if (SessionData.DiscordInviteURL) {
                            sessionStorage.setItem("CurrentDiscordInviteURL", SessionData.DiscordInviteURL);
                        } else {
                            sessionStorage.removeItem("CurrentDiscordInviteURL");
                        }
                        localStorage.removeItem("LastAuthenticatedUsername");
                        localStorage.removeItem("LastAuthenticatedAvatarURL");
                        this.ShowLoginDialog();
                    }
                })
                .catch(() => {
                    this.CurrentAuthenticatedUsername = null;
                    this.CurrentAuthenticatedRole = null;
                    this.CurrentAuthenticatedRoles = [];
                    this.CurrentAuthenticatedIsInGuild = false;
                    this.CurrentDiscordInviteURL = null;
                    sessionStorage.removeItem("CurrentAuthenticatedRole");
                    sessionStorage.removeItem("CurrentAuthenticatedRoles");
                    sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
                    sessionStorage.removeItem("CurrentDiscordInviteURL");
                    this.ShowLoginDialog();
                });
        });
    },

    HandleOAuthErrorFlow: function (ErrorCode) {
        SystemDebugger.LogMessage("DEBUG", "OAuth Error Handled: Error=\"" + ErrorCode + "\"");
        const DesktopContainer = document.getElementById("DesktopContainer");
        if (DesktopContainer) {
            DesktopContainer.classList.remove("HiddenElement");
            DesktopContainer.classList.add("InteractionDisabled");
        }
        document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemSplashScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("EmulatedTeletypeContainer")?.classList.add("HiddenElement");

        const ErrorMessages = {
            "OAuthNetworkError": "Authentication service unavailable. Network request failed.",
            "OAuthFailed": "Authentication failed. Unable to exchange authorization token.",
            "UserFetchFailed": "Failed to retrieve user profile from Discord.",
            "CSRFVerificationFailed": "Security verification failed. Session state mismatch.",
            "OAuthMissingCode": "Authentication was canceled or incomplete."
        };
        const DisplayText = ErrorMessages[ErrorCode] || "An unexpected error occurred during authentication.";

        this.PreloadAssets().then(() => {
            this.ShowLoginDialog();
            const ErrorContainer = document.getElementById("SystemLoginErrorMessage");
            if (ErrorContainer) {
                ErrorContainer.textContent = DisplayText;
                ErrorContainer.classList.remove("HiddenElement");
            }
        });
    },

    ShowLoginDialog: function () {
        SystemDebugger.LogMessage("DEBUG", "Login Dialog Displayed: User=\"" + (this.CurrentAuthenticatedUsername || "None") + "\"");
        document.querySelectorAll(".DesktopWindow, .DesktopIconBox, #WindowPlacementGrid").forEach((El) => El.remove());
        document.getElementById("DesktopContextMenu")?.classList.add("HiddenElement");
        document.getElementById("SystemConfirmationModalContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemSplashScreenContainer")?.classList.add("HiddenElement");
        const DesktopContainer = document.getElementById("DesktopContainer");
        if (DesktopContainer) {
            DesktopContainer.classList.remove("HiddenElement");
            DesktopContainer.classList.add("InteractionDisabled");
        }
        document.getElementById("SystemLoginScreenContainer")?.classList.remove("HiddenElement");
        this.UpdateLoginPromptDisplay();
        this.UpdateAvatarDisplay();
    },

    UpdateLoginPromptDisplay: function () {
        const NetworkLabelElement = document.getElementById("LoginNetworkLabel");
        const NetworkIconElement = document.getElementById("LoginNetworkIcon");
        const LocalLabelElement = document.getElementById("LoginLocalLabel");
        const LocalIconElement = document.getElementById("LoginLocalIcon");

        if (this.CurrentAuthenticatedUsername) {
            if (NetworkLabelElement) {
                NetworkLabelElement.textContent = "Unlock";
            }
            NetworkIconElement?.setAttribute("alt", "Unlock");
        } else {
            if (NetworkLabelElement) {
                NetworkLabelElement.textContent = "Authenticate";
            }
            NetworkIconElement?.setAttribute("alt", "Authenticate");
        }

        if (LocalLabelElement) {
            LocalLabelElement.textContent = "Guest Account";
        }
        LocalIconElement?.setAttribute("alt", "Guest Account");
    },

    UpdateAvatarDisplay: function () {
        const AvatarURL = this.CurrentAuthenticatedUsername ? localStorage.getItem("LastAuthenticatedAvatarURL") : null;
        const NetworkIconElement = document.getElementById("LoginNetworkIcon");
        const CanvasNativeElement = document.getElementById("LoginAvatarCanvas");

        if (!AvatarURL || !CanvasNativeElement) {
            NetworkIconElement?.classList.remove("HiddenElement");
            CanvasNativeElement?.classList.add("HiddenElement");
            return;
        }

        const AvatarImage = new Image();
        AvatarImage.crossOrigin = "Anonymous";
        AvatarImage.onload = () => {
            const CanvasContext = CanvasNativeElement.getContext("2d");
            CanvasContext.imageSmoothingEnabled = false;
            CanvasContext.clearRect(0, 0, CanvasNativeElement.width, CanvasNativeElement.height);
            CanvasContext.save();
            CanvasContext.beginPath();
            CanvasContext.arc(CanvasNativeElement.width / 2, CanvasNativeElement.height / 2, CanvasNativeElement.width / 2, 0, Math.PI * 2);
            CanvasContext.closePath();
            CanvasContext.clip();
            CanvasContext.drawImage(AvatarImage, 0, 0, CanvasNativeElement.width, CanvasNativeElement.height);
            CanvasContext.restore();
            NetworkIconElement?.classList.add("HiddenElement");
            CanvasNativeElement.classList.remove("HiddenElement");
        };
        AvatarImage.onerror = () => {
            NetworkIconElement?.classList.remove("HiddenElement");
            CanvasNativeElement.classList.add("HiddenElement");
        };
        AvatarImage.src = AvatarURL;
    },

    HandleNetworkSignIn: function () {
        SystemDebugger.LogMessage("DEBUG", "Network Sign In Requested: User=\"" + (this.CurrentAuthenticatedUsername || "New") + "\"");
        if (this.CurrentAuthenticatedUsername) {
            this.UnlockDesktopEnvironment();
        } else {
            window.location.href = NetworkClient.BuildURL("/Authentication/Discord/Login");
        }
    },

    PerformGuestLogin: function () {
        SystemDebugger.LogMessage("DEBUG", "Guest Login Requested");
        NetworkClient.Fetch("/Authentication/GuestLogin", {
            method: "POST"
        }).then((Response) => Response.json()).then((GuestData) => {
            this.CurrentAuthenticatedUsername = null;
            this.CurrentAuthenticatedRole = "Visitor";
            this.CurrentAuthenticatedRoles = [];
            this.CurrentAuthenticatedIsInGuild = false;
            if (GuestData && GuestData.DiscordInviteURL) {
                this.CurrentDiscordInviteURL = GuestData.DiscordInviteURL;
                sessionStorage.setItem("CurrentDiscordInviteURL", GuestData.DiscordInviteURL);
            }
            sessionStorage.removeItem("CurrentAuthenticatedUsername");
            sessionStorage.removeItem("CurrentAuthenticatedRole");
            sessionStorage.removeItem("CurrentAuthenticatedRoles");
            sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
            localStorage.removeItem("LastAuthenticatedUsername");
            localStorage.removeItem("LastAuthenticatedAvatarURL");
            this.UnlockDesktopEnvironment();
        }).catch(() => {
            this.CurrentAuthenticatedUsername = null;
            this.CurrentAuthenticatedRole = "Visitor";
            this.CurrentAuthenticatedRoles = [];
            this.CurrentAuthenticatedIsInGuild = false;
            sessionStorage.removeItem("CurrentAuthenticatedUsername");
            sessionStorage.removeItem("CurrentAuthenticatedRole");
            sessionStorage.removeItem("CurrentAuthenticatedRoles");
            sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
            localStorage.removeItem("LastAuthenticatedUsername");
            localStorage.removeItem("LastAuthenticatedAvatarURL");
            this.UnlockDesktopEnvironment();
        });
    },

    UnlockDesktopEnvironment: function () {
        SystemDebugger.LogMessage("DEBUG", "Desktop Environment Unlocked: User=\"" + (this.CurrentAuthenticatedUsername || "Guest") + "\", Role=\"" + (this.CurrentAuthenticatedRole || "Visitor") + "\"");
        this.IsDesktopUnlocked = true;
        sessionStorage.setItem("SessionBootCompleted", "true");
        sessionStorage.setItem("SessionUnlocked", "true");
        document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemLoginScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("DesktopContainer")?.classList.remove("HiddenElement", "InteractionDisabled");
        if (typeof DesktopApplication !== "undefined") {
            DesktopApplication.OpenApplicationLauncherWindow();
            if (sessionStorage.getItem("PendingGuildMembershipWarning") === "true") {
                sessionStorage.removeItem("PendingGuildMembershipWarning");
                DesktopApplication.ShowGuildMembershipWarning();
            }
        }
    },

    RestartSystem: function () {
        SystemDebugger.LogMessage("DEBUG", "System Restart Triggered");
        sessionStorage.removeItem("SessionBootCompleted");
        sessionStorage.removeItem("SessionUnlocked");
        sessionStorage.removeItem("PendingGuildMembershipWarning");
        sessionStorage.removeItem("GuildMembershipWarningDismissed");
        sessionStorage.removeItem("CurrentAuthenticatedUsername");
        sessionStorage.removeItem("CurrentAuthenticatedRole");
        sessionStorage.removeItem("CurrentAuthenticatedRoles");
        sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
        sessionStorage.removeItem("CurrentDiscordInviteURL");
        this.CurrentAuthenticatedRole = null;
        this.CurrentAuthenticatedRoles = [];
        this.CurrentAuthenticatedIsInGuild = false;
        this.CurrentDiscordInviteURL = null;
        this.IsDesktopUnlocked = false;
        document.querySelectorAll(".DesktopWindow, .DesktopIconBox, #WindowPlacementGrid").forEach((El) => El.remove());
        document.getElementById("DesktopContextMenu")?.classList.add("HiddenElement");
        document.getElementById("SystemConfirmationModalContainer")?.classList.add("HiddenElement");
        if (typeof WindowManager !== "undefined") {
            WindowManager.ResetWindowManager();
        }
        if (typeof DesktopApplication !== "undefined") {
            DesktopApplication.ContextMenuTargetWindow = null;
            DesktopApplication.PendingSystemAction = null;
        }
        if (typeof AudioPlayerManager !== "undefined" && AudioPlayerManager.CurrentAudio) {
            AudioPlayerManager.CurrentAudio.pause();
            AudioPlayerManager.IsPlaying = false;
        }
        this.StartBootSequence();
    },

    TeletypeCurrentDirectory: "/home/user",

    TeletypeFileSystem: {
        "/": [
            {
                Name: "bin",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 512
            },
            {
                Name: "dev",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 512
            },
            {
                Name: "etc",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 1024
            },
            {
                Name: "home",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 512
            },
            {
                Name: "tmp",
                Type: "Directory",
                Permissions: "drwxrwxrwt",
                Owner: "root",
                Group: "wheel",
                Size: 512
            },
            {
                Name: "var",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 512
            }
        ],
        "/bin": [
            {
                Name: "cat",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 18432
            },
            {
                Name: "cd",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 12288
            },
            {
                Name: "clear",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 8192
            },
            {
                Name: "date",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 10240
            },
            {
                Name: "echo",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 6144
            },
            {
                Name: "hostname",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 8192
            },
            {
                Name: "ls",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 24576
            },
            {
                Name: "pwd",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 6144
            },
            {
                Name: "reboot",
                Type: "File",
                Permissions: "-rwsr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 14336
            },
            {
                Name: "sh",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 65536
            },
            {
                Name: "startx",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 16384
            },
            {
                Name: "uname",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 8192
            },
            {
                Name: "whoami",
                Type: "File",
                Permissions: "-rwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 8192
            }
        ],
        "/dev": [
            {
                Name: "console",
                Type: "File",
                Permissions: "crw-------",
                Owner: "root",
                Group: "wheel",
                Size: 0
            },
            {
                Name: "null",
                Type: "File",
                Permissions: "crw-rw-rw-",
                Owner: "root",
                Group: "wheel",
                Size: 0
            },
            {
                Name: "sd0a",
                Type: "File",
                Permissions: "brw-r-----",
                Owner: "root",
                Group: "operator",
                Size: 0
            },
            {
                Name: "sd0b",
                Type: "File",
                Permissions: "brw-r-----",
                Owner: "root",
                Group: "operator",
                Size: 0
            },
            {
                Name: "tty01",
                Type: "File",
                Permissions: "crw--w--w-",
                Owner: "user",
                Group: "tty",
                Size: 0
            },
            {
                Name: "zero",
                Type: "File",
                Permissions: "crw-rw-rw-",
                Owner: "root",
                Group: "wheel",
                Size: 0
            }
        ],
        "/etc": [
            {
                Name: "fstab",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 86
            },
            {
                Name: "hostname",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 6
            },
            {
                Name: "hosts",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 60
            },
            {
                Name: "motd",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 96
            },
            {
                Name: "os-release",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 98
            },
            {
                Name: "passwd",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 182
            }
        ],
        "/home": [
            {
                Name: "user",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "user",
                Group: "users",
                Size: 512
            }
        ],
        "/home/user": [
            {
                Name: "notes.txt",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "user",
                Group: "users",
                Size: 148
            },
            {
                Name: "projects",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "user",
                Group: "users",
                Size: 512
            },
            {
                Name: "system.conf",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "user",
                Group: "users",
                Size: 72
            }
        ],
        "/home/user/projects": [
            {
                Name: "core",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "user",
                Group: "users",
                Size: 512
            },
            {
                Name: "synthesizer",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "user",
                Group: "users",
                Size: 512
            }
        ],
        "/home/user/projects/core": [
            {
                Name: "README.md",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "user",
                Group: "users",
                Size: 114
            },
            {
                Name: "manifest.json",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "user",
                Group: "users",
                Size: 84
            }
        ],
        "/home/user/projects/synthesizer": [
            {
                Name: "config.ini",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "user",
                Group: "users",
                Size: 54
            }
        ],
        "/tmp": [],
        "/var": [
            {
                Name: "log",
                Type: "Directory",
                Permissions: "drwxr-xr-x",
                Owner: "root",
                Group: "wheel",
                Size: 512
            }
        ],
        "/var/log": [
            {
                Name: "boot.log",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 186
            },
            {
                Name: "messages",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 104
            },
            {
                Name: "syslog",
                Type: "File",
                Permissions: "-rw-r--r--",
                Owner: "root",
                Group: "wheel",
                Size: 248
            }
        ]
    },

    TeletypeFileContents: {
        "/etc/hostname": "tty01\n",
        "/etc/hosts": "127.0.0.1\tlocalhost\n192.168.1.42\ttty01\n",
        "/etc/motd": "zibell 3.2 (SX-7300/C)\nWelcome to workstation console.\n",
        "/etc/os-release": "NAME=\"zibell\"\nVERSION=\"3.2\"\nID=zibell\nPRETTY_NAME=\"zibell 3.2\"\n",
        "/etc/fstab": "/dev/sd0a\t/\tufs\trw\t1 1\n/dev/sd0b\tnone\tswap\tsw\t0 0\n",
        "/etc/passwd": "root:*:0:0:System Administrator:/root:/bin/sh\nuser:*:1000:1000:User:/home/user:/bin/sh\noperator:*:1001:1001:Operator:/home/operator:/bin/sh\n",
        "/home/user/notes.txt": "Workstation maintenance scheduled for next quarter.\nCheck SCSI drive termination and backup tape rotation.\n",
        "/home/user/system.conf": "DISPLAY=:0.0\nTERMINAL=TTY01\nKEYBOARD=UK-ASCII\nAUDIO=DMA-8BIT\n",
        "/home/user/projects/core/README.md": "# Workstation Core\nDesktop environment and multi-window interface.\n",
        "/home/user/projects/core/manifest.json": "{\n  \"name\": \"SystemCore\",\n  \"version\": \"3.2\",\n  \"platform\": \"Bell-SX-7300/C\"\n}\n",
        "/home/user/projects/synthesizer/config.ini": "[audio]\nchannels=2\nrate=44100\nsamples=16\n",
        "/var/log/boot.log": "zibell kernel initialisation complete.\nRoot filesystem mounted read-write.\nNetwork interface tri0 initialized.\n",
        "/var/log/messages": "System initialized successfully.\nRunlevel 3 active.\n",
        "/var/log/syslog": "syslogd started: zibell 3.2\nWorkstation monitor ready.\nAll daemons operational.\n"
    },

    GetTeletypeUsername: function () {
        const StoredUsername = localStorage.getItem("LastAuthenticatedUsername");
        if (!StoredUsername) {
            return "user";
        }
        const SanitizedUsername = StoredUsername.toLowerCase().replace(/[^a-z0-9_]/g, "");
        return SanitizedUsername.length > 0 ? SanitizedUsername : "user";
    },

    GetHomeDirectory: function () {
        return "/home/" + this.GetTeletypeUsername();
    },

    EnsureUserHomeDirectory: function () {
        const Username = this.GetTeletypeUsername();
        const UserHomePath = "/home/" + Username;
        if (!this.TeletypeFileSystem.hasOwnProperty(UserHomePath)) {
            const HomeEntries = this.TeletypeFileSystem["/home"];
            const ExistsInHome = HomeEntries.some((Item) => Item.Name === Username);
            if (!ExistsInHome) {
                HomeEntries.push({
                    Name: Username,
                    Type: "Directory",
                    Permissions: "drwxr-xr-x",
                    Owner: Username,
                    Group: "users",
                    Size: 512
                });
            }
            this.TeletypeFileSystem[UserHomePath] = [
                {
                    Name: "notes.txt",
                    Type: "File",
                    Permissions: "-rw-r--r--",
                    Owner: Username,
                    Group: "users",
                    Size: 148
                },
                {
                    Name: "projects",
                    Type: "Directory",
                    Permissions: "drwxr-xr-x",
                    Owner: Username,
                    Group: "users",
                    Size: 512
                },
                {
                    Name: "system.conf",
                    Type: "File",
                    Permissions: "-rw-r--r--",
                    Owner: Username,
                    Group: "users",
                    Size: 72
                }
            ];
            this.TeletypeFileSystem[UserHomePath + "/projects"] = [
                {
                    Name: "core",
                    Type: "Directory",
                    Permissions: "drwxr-xr-x",
                    Owner: Username,
                    Group: "users",
                    Size: 512
                },
                {
                    Name: "synthesizer",
                    Type: "Directory",
                    Permissions: "drwxr-xr-x",
                    Owner: Username,
                    Group: "users",
                    Size: 512
                }
            ];
            this.TeletypeFileContents[UserHomePath + "/notes.txt"] = "Workstation maintenance scheduled for next quarter.\nCheck SCSI drive termination and backup tape rotation.\n";
            this.TeletypeFileContents[UserHomePath + "/system.conf"] = "DISPLAY=:0.0\nTERMINAL=TTY01\nKEYBOARD=UK-ASCII\nAUDIO=DMA-8BIT\n";
        }
    },

    GetTeletypePromptString: function () {
        const Username = this.GetTeletypeUsername();
        const CurrentDirectory = this.TeletypeCurrentDirectory || this.GetHomeDirectory();
        let DisplayPath = CurrentDirectory;
        const HomePrefix = this.GetHomeDirectory();
        const DefaultHomePrefix = "/home/user";

        if (DisplayPath === HomePrefix || DisplayPath === DefaultHomePrefix) {
            DisplayPath = "~";
        } else if (DisplayPath.indexOf(HomePrefix + "/") === 0) {
            DisplayPath = "~" + DisplayPath.substring(HomePrefix.length);
        } else if (DisplayPath.indexOf(DefaultHomePrefix + "/") === 0) {
            DisplayPath = "~" + DisplayPath.substring(DefaultHomePrefix.length);
        }

        return `${Username}@tty01:${DisplayPath}$ `;
    },

    UpdateTeletypePromptDisplay: function () {
        const PromptText = this.GetTeletypePromptString();
        const PromptElement = document.getElementById("TeletypePrompt");
        if (PromptElement) {
            PromptElement.textContent = PromptText;
        }
    },

    NormalizeTeletypePath: function (InputPath) {
        if (!InputPath || InputPath === "") {
            return this.TeletypeCurrentDirectory;
        }
        let WorkingPath = InputPath;
        const HomeDirectory = this.GetHomeDirectory();
        if (WorkingPath === "~" || WorkingPath.indexOf("~/") === 0) {
            WorkingPath = HomeDirectory + WorkingPath.substring(1);
        }
        if (WorkingPath.charAt(0) !== "/") {
            WorkingPath = (this.TeletypeCurrentDirectory === "/" ? "" : this.TeletypeCurrentDirectory) + "/" + WorkingPath;
        }

        const PathSegments = WorkingPath.split("/");
        const ResolvedSegments = [];
        for (let Index = 0; Index < PathSegments.length; Index++) {
            const Segment = PathSegments[Index];
            if (Segment === "" || Segment === ".") {
                continue;
            }
            if (Segment === "..") {
                if (ResolvedSegments.length > 0) {
                    ResolvedSegments.pop();
                }
            } else {
                ResolvedSegments.push(Segment);
            }
        }

        if (ResolvedSegments.length === 0) {
            return "/";
        }
        return "/" + ResolvedSegments.join("/");
    },

    ExitToTeletype: function () {
        SystemDebugger.LogMessage("DEBUG", "Teletype Terminal Opened: tty01");
        document.getElementById("PostScreenSkipOverlay")?.classList.add("HiddenElement");
        document.getElementById("DesktopContextMenu")?.classList.add("HiddenElement");
        document.getElementById("SystemConfirmationModalContainer")?.classList.add("HiddenElement");
        document.getElementById("DesktopContainer")?.classList.add("HiddenElement", "InteractionDisabled");
        document.getElementById("SystemLoginScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("SystemBootScreenContainer")?.classList.add("HiddenElement");
        document.getElementById("EmulatedTeletypeContainer")?.classList.remove("HiddenElement");
        this.EnsureUserHomeDirectory();
        this.TeletypeCurrentDirectory = this.GetHomeDirectory();
        this.UpdateTeletypePromptDisplay();
        const OutputElement = document.getElementById("TeletypeOutputText");
        if (OutputElement) {
            OutputElement.textContent = "zibell 3.2 (tty01)\nType 'help' for available commands, or 'startx' to launch desktop.\n";
        }
        const InputField = document.getElementById("TeletypeInputField");
        if (InputField) {
            InputField.value = "";
            InputField.focus();
        }
        const OutputArea = document.getElementById("TeletypeOutputArea");
        if (OutputArea) {
            OutputArea.scrollTop = OutputArea.scrollHeight;
        }
    },

    HandleTeletypeCommand: function (Command) {
        SystemDebugger.LogMessage("DEBUG", "Teletype Executed: \"" + Command + "\"");
        const OutputElement = document.getElementById("TeletypeOutputText");
        const InputField = document.getElementById("TeletypeInputField");
        const CurrentPrompt = this.GetTeletypePromptString();
        let ExecutedLine = `${CurrentPrompt}${Command}\n`;

        const CommandTokens = Command.trim().split(/\s+/).filter(Boolean);
        const CommandName = CommandTokens.length > 0 ? CommandTokens[0].toLowerCase() : "";
        const CommandArguments = CommandTokens.slice(1);

        if (CommandName === "") {
            if (OutputElement) {
                OutputElement.textContent = OutputElement.textContent + ExecutedLine;
            }
            const OutputArea = document.getElementById("TeletypeOutputArea");
            if (OutputArea) {
                OutputArea.scrollTop = OutputArea.scrollHeight;
            }
            if (InputField) {
                InputField.value = "";
                InputField.focus();
            }
            return;
        }

        let CommandOutputText = "";

        if (CommandName === "help") {
            CommandOutputText += "Available Commands:\n  ls [path]     - List directory contents\n  cd [path]     - Change working directory\n  pwd           - Print working directory\n  cat [file]    - Display file contents\n  whoami        - Display effective username\n  uname [-a]    - Display operating system identification\n  hostname      - Display system network hostname\n  date          - Display system clock time\n  echo [text]   - Display line of text\n  clear         - Clear terminal display buffer\n  startx        - Launch graphical desktop environment\n  reboot        - Cold restart workstation monitor\n";
        } else if (CommandName === "startx" || CommandName === "exit") {
            this.ReturnToDesktop();
            return;
        } else if (CommandName === "reboot" || CommandName === "restart") {
            document.getElementById("EmulatedTeletypeContainer")?.classList.add("HiddenElement");
            this.RestartSystem();
            return;
        } else if (CommandName === "clear") {
            if (OutputElement) {
                OutputElement.textContent = "";
            }
            this.UpdateTeletypePromptDisplay();
            if (InputField) {
                InputField.value = "";
                InputField.focus();
            }
            return;
        } else if (CommandName === "pwd") {
            CommandOutputText += `${this.TeletypeCurrentDirectory}\n`;
        } else if (CommandName === "cd") {
            const TargetArgument = CommandArguments[0];
            if (!TargetArgument || TargetArgument === "~") {
                this.TeletypeCurrentDirectory = this.GetHomeDirectory();
                this.UpdateTeletypePromptDisplay();
            } else {
                const TargetPath = this.NormalizeTeletypePath(TargetArgument);
                if (this.TeletypeFileSystem.hasOwnProperty(TargetPath)) {
                    this.TeletypeCurrentDirectory = TargetPath;
                    this.UpdateTeletypePromptDisplay();
                } else {
                    const ParentSlashIndex = TargetPath.lastIndexOf("/");
                    const ParentDirectory = ParentSlashIndex === 0 ? "/" : TargetPath.substring(0, ParentSlashIndex);
                    const EntryName = TargetPath.substring(ParentSlashIndex + 1);
                    if (this.TeletypeFileSystem.hasOwnProperty(ParentDirectory)) {
                        const DirectoryEntries = this.TeletypeFileSystem[ParentDirectory];
                        const MatchingEntry = DirectoryEntries.find((Item) => Item.Name === EntryName);
                        if (MatchingEntry && MatchingEntry.Type === "File") {
                            CommandOutputText += `cd: not a directory: ${TargetArgument}\n`;
                        } else {
                            CommandOutputText += `cd: no such file or directory: ${TargetArgument}\n`;
                        }
                    } else {
                        CommandOutputText += `cd: no such file or directory: ${TargetArgument}\n`;
                    }
                }
            }
        } else if (CommandName === "ls") {
            let TargetArgument = null;
            let LongListingMode = false;
            let ShowAllEntries = false;

            for (let Index = 0; Index < CommandArguments.length; Index++) {
                const Argument = CommandArguments[Index];
                if (Argument.charAt(0) === "-") {
                    if (Argument.indexOf("l") !== -1) {
                        LongListingMode = true;
                    }
                    if (Argument.indexOf("a") !== -1) {
                        ShowAllEntries = true;
                    }
                } else if (!TargetArgument) {
                    TargetArgument = Argument;
                }
            }

            const TargetPath = this.NormalizeTeletypePath(TargetArgument || "");
            if (this.TeletypeFileSystem.hasOwnProperty(TargetPath)) {
                const DirectoryEntries = [...this.TeletypeFileSystem[TargetPath]];
                if (ShowAllEntries) {
                    DirectoryEntries.unshift({
                        Name: "..",
                        Type: "Directory",
                        Permissions: "drwxr-xr-x",
                        Owner: "root",
                        Group: "wheel",
                        Size: 512
                    });
                    DirectoryEntries.unshift({
                        Name: ".",
                        Type: "Directory",
                        Permissions: "drwxr-xr-x",
                        Owner: "root",
                        Group: "wheel",
                        Size: 512
                    });
                }
                if (LongListingMode) {
                    const FormattedLines = DirectoryEntries.map((Entry) => {
                        const OwnerPadded = Entry.Owner.padEnd(8, " ");
                        const GroupPadded = Entry.Group.padEnd(8, " ");
                        const SizePadded = String(Entry.Size).padStart(6, " ");
                        return `${Entry.Permissions}  1 ${OwnerPadded} ${GroupPadded} ${SizePadded} Sep 14 12:00 ${Entry.Name}`;
                    });
                    CommandOutputText += FormattedLines.join("\n") + (FormattedLines.length > 0 ? "\n" : "");
                } else {
                    const EntryNames = DirectoryEntries.map((Entry) => Entry.Name);
                    CommandOutputText += EntryNames.join("  ") + (EntryNames.length > 0 ? "\n" : "");
                }
            } else {
                const ParentSlashIndex = TargetPath.lastIndexOf("/");
                const ParentDirectory = ParentSlashIndex === 0 ? "/" : TargetPath.substring(0, ParentSlashIndex);
                const EntryName = TargetPath.substring(ParentSlashIndex + 1);
                if (this.TeletypeFileSystem.hasOwnProperty(ParentDirectory)) {
                    const DirectoryEntries = this.TeletypeFileSystem[ParentDirectory];
                    const MatchingEntry = DirectoryEntries.find((Item) => Item.Name === EntryName);
                    if (MatchingEntry) {
                        if (LongListingMode) {
                            const OwnerPadded = MatchingEntry.Owner.padEnd(8, " ");
                            const GroupPadded = MatchingEntry.Group.padEnd(8, " ");
                            const SizePadded = String(MatchingEntry.Size).padStart(6, " ");
                            CommandOutputText += `${MatchingEntry.Permissions}  1 ${OwnerPadded} ${GroupPadded} ${SizePadded} Sep 14 12:00 ${MatchingEntry.Name}\n`;
                        } else {
                            CommandOutputText += `${MatchingEntry.Name}\n`;
                        }
                    } else {
                        CommandOutputText += `ls: cannot access '${TargetArgument}': No such file or directory\n`;
                    }
                } else {
                    CommandOutputText += `ls: cannot access '${TargetArgument}': No such file or directory\n`;
                }
            }
        } else if (CommandName === "cat") {
            const TargetArgument = CommandArguments[0];
            if (!TargetArgument) {
                CommandOutputText += "cat: missing file operand\n";
            } else {
                const TargetPath = this.NormalizeTeletypePath(TargetArgument);
                if (this.TeletypeFileSystem.hasOwnProperty(TargetPath)) {
                    CommandOutputText += `cat: ${TargetArgument}: Is a directory\n`;
                } else if (this.TeletypeFileContents.hasOwnProperty(TargetPath)) {
                    CommandOutputText += this.TeletypeFileContents[TargetPath];
                } else {
                    const ParentSlashIndex = TargetPath.lastIndexOf("/");
                    const ParentDirectory = ParentSlashIndex === 0 ? "/" : TargetPath.substring(0, ParentSlashIndex);
                    const EntryName = TargetPath.substring(ParentSlashIndex + 1);
                    if (this.TeletypeFileSystem.hasOwnProperty(ParentDirectory)) {
                        const DirectoryEntries = this.TeletypeFileSystem[ParentDirectory];
                        const MatchingEntry = DirectoryEntries.find((Item) => Item.Name === EntryName);
                        if (MatchingEntry) {
                            CommandOutputText += `[${MatchingEntry.Name}: stream device]\n`;
                        } else {
                            CommandOutputText += `cat: ${TargetArgument}: No such file or directory\n`;
                        }
                    } else {
                        CommandOutputText += `cat: ${TargetArgument}: No such file or directory\n`;
                    }
                }
            }
        } else if (CommandName === "whoami") {
            CommandOutputText += `${this.GetTeletypeUsername()}\n`;
        } else if (CommandName === "hostname") {
            CommandOutputText += "tty01\n";
        } else if (CommandName === "uname") {
            const FirstArgument = CommandArguments[0];
            if (FirstArgument === "-a") {
                CommandOutputText += "zibell tty01 3.2 m68k Bell-SX-7300/C\n";
            } else {
                CommandOutputText += "zibell\n";
            }
        } else if (CommandName === "date") {
            CommandOutputText += `${new Date().toUTCString()}\n`;
        } else if (CommandName === "echo") {
            CommandOutputText += `${CommandArguments.join(" ")}\n`;
        } else if (CommandName.length > 0) {
            CommandOutputText += `${CommandName}: command not found\n`;
        }

        if (OutputElement) {
            OutputElement.textContent = OutputElement.textContent + ExecutedLine + CommandOutputText;
        }
        this.UpdateTeletypePromptDisplay();
        if (InputField) {
            InputField.value = "";
            InputField.focus();
        }
        const OutputArea = document.getElementById("TeletypeOutputArea");
        if (OutputArea) {
            OutputArea.scrollTop = OutputArea.scrollHeight;
        }
    },

    ReturnToDesktop: function () {
        SystemDebugger.LogMessage("DEBUG", "Teletype Terminal Closed: Returning To Desktop");
        document.getElementById("EmulatedTeletypeContainer")?.classList.add("HiddenElement");
        this.UnlockDesktopEnvironment();
    },

    RestartSystem: function () {
        SystemDebugger.LogMessage("DEBUG", "System Restart Triggered");
        sessionStorage.removeItem("SessionBootCompleted");
        sessionStorage.removeItem("SessionUnlocked");
        window.location.reload();
    },

    Logout: function () {
        SystemDebugger.LogMessage("DEBUG", "User Logout Triggered: User=\"" + (this.CurrentAuthenticatedUsername || "Guest") + "\"");
        sessionStorage.removeItem("SessionBootCompleted");
        sessionStorage.removeItem("SessionUnlocked");
        sessionStorage.removeItem("PendingGuildMembershipWarning");
        sessionStorage.removeItem("GuildMembershipWarningDismissed");
        sessionStorage.removeItem("CurrentAuthenticatedUsername");
        sessionStorage.removeItem("CurrentAuthenticatedRole");
        sessionStorage.removeItem("CurrentAuthenticatedRoles");
        sessionStorage.removeItem("CurrentAuthenticatedIsInGuild");
        sessionStorage.removeItem("CurrentDiscordInviteURL");
        this.CurrentAuthenticatedRole = null;
        this.CurrentAuthenticatedRoles = [];
        this.CurrentAuthenticatedIsInGuild = false;
        this.CurrentDiscordInviteURL = null;
        localStorage.removeItem("LastAuthenticatedUsername");
        localStorage.removeItem("LastAuthenticatedAvatarURL");
        NetworkClient.Fetch("/Authentication/Logout", {
            method: "POST"
        }).then(() => {
            window.location.reload();
        }).catch(() => {
            window.location.reload();
        });
    }
};

document.addEventListener("DOMContentLoaded", function () {
    SystemBootManager.Initialize();
});
