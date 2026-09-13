interface SessionStatusPayload {
    IsAuthenticated?: boolean;
    Role?: string;
}

interface MailStatusPayload {
    HasUnread?: boolean;
    UnreadCount?: number;
}

export const DesktopMonitor = {
    ClockTimerIntervalID    : null as number | null,
    MailAnimationIntervalID : null as number | null,
    MailEventSource         : null as EventSource | null,
    CurrentMailSequenceIndex: 0,
    MailFrameSequence       : [0, 1, 2, 1] as readonly number[],
    HasUnreadMail           : false,

    Initialize(): void {
        window.DesktopMonitor = this;
        this.BindEventListeners();
        this.StartClock();
        void this.StartMailStream();
    },

    BindEventListeners(): void {
        document.addEventListener("click", (EventObject: MouseEvent) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const TargetElement = EventTarget.closest("#DesktopMailIndicator");
            if (!TargetElement) {
                return;
            }

            EventObject.stopPropagation();
            this.ResetMailboxAlert();
            if ((typeof DesktopApplication !== "undefined") && DesktopApplication.OpenMailWindow) {
                DesktopApplication.OpenMailWindow();
            }
        });

        document.body.addEventListener("UpdateMailStatus", () => {
            void this.CheckMailStatus();
        });

        window.addEventListener("beforeunload", () => {
            this.StopMailStream();
        });
    },

    StartClock(): void {
        this.UpdateClockHands();
        this.ClockTimerIntervalID = window.setInterval(() => {
            this.UpdateClockHands();
        }, 1000);
    },

    async StartMailStream(): Promise<void> {
        this.StopMailStream();
        if (typeof EventSource === "undefined") {
            void this.CheckMailStatus();
            return;
        }

        try {
            const SessionResponse = await NetworkClient.Fetch("/Authentication/Session/Status");
            if (!SessionResponse.ok) {
                return;
            }

            const SessionData = (await SessionResponse.json()) as SessionStatusPayload;
            if ((!SessionData) || (!SessionData.IsAuthenticated) || (SessionData.Role === "Visitor")) {
                return;
            }
        } catch {
            return;
        }

        const StreamURL        = NetworkClient.BuildURL("/Mail/Stream");
        const StreamConnection = new EventSource(StreamURL, { withCredentials: true });
        this.MailEventSource   = StreamConnection;
        StreamConnection.addEventListener("MailStatus", (MessageEventObject: Event) => {
            try {
                const TypedEvent    = MessageEventObject as MessageEvent<string>;
                const StatusPayload = JSON.parse(TypedEvent.data) as MailStatusPayload;
                this.ApplyMailStatus(StatusPayload);
            } catch {
                return;
            }
        });

        StreamConnection.onerror = (): void => {
            if (StreamConnection.readyState === EventSource.CLOSED) {
                this.MailEventSource = null;
            }
        };
    },

    StopMailStream(): void {
        if (this.MailEventSource !== null) {
            this.MailEventSource.close();
            this.MailEventSource = null;
        }
    },

    ApplyMailStatus(StatusPayload: MailStatusPayload | null): void {
        if (!StatusPayload) {
            return;
        }

        if (StatusPayload.HasUnread && (!this.HasUnreadMail)) {
            this.TriggerMailboxAlert();
        } else if ((!StatusPayload.HasUnread) && this.HasUnreadMail) {
            this.ResetMailboxAlert();
        }
    },

    async CheckMailStatus(): Promise<void> {
        try {
            const Response = await NetworkClient.Fetch("/Mail/Status");
            if (Response.ok) {
                const StatusPayload = (await Response.json()) as MailStatusPayload;
                this.ApplyMailStatus(StatusPayload);
            }
        } catch {
            return;
        }
    },

    UpdateClockHands(): void {
        if ((typeof Temporal !== "undefined") && Temporal.Now) {
            const CurrentZoned     = Temporal.Now.zonedDateTimeISO("UTC");
            const CurrentHours     = CurrentZoned.hour;
            const CurrentMinutes   = CurrentZoned.minute;
            const SnappedMinutes   = Math.floor(CurrentMinutes / 5) * 5;
            const HourAngleIndex   = (((CurrentHours % 12) * 5) + Math.floor(SnappedMinutes / 12)) % 60;
            const MinuteAngleIndex = SnappedMinutes;
            this.AssignHandAngleClass("ClockHandHour", HourAngleIndex);
            this.AssignHandAngleClass("ClockHandMinute", MinuteAngleIndex);
            this.UpdateClockDate(CurrentZoned.toPlainDate());
            return;
        }

        const CurrentDate      = new Date();
        const CurrentHours     = CurrentDate.getUTCHours();
        const CurrentMinutes   = CurrentDate.getUTCMinutes();
        const SnappedMinutes   = Math.floor(CurrentMinutes / 5) * 5;
        const HourAngleIndex   = (((CurrentHours % 12) * 5) + Math.floor(SnappedMinutes / 12)) % 60;
        const MinuteAngleIndex = SnappedMinutes;
        this.AssignHandAngleClass("ClockHandHour", HourAngleIndex);
        this.AssignHandAngleClass("ClockHandMinute", MinuteAngleIndex);
        this.UpdateClockDate(CurrentDate);
    },

    UpdateClockDate(CurrentDate: Date | TemporalPlainDate): void {
        const DateElement = document.getElementById("ClockDateDisplay");
        if (!DateElement) {
            return;
        }

        if (!(CurrentDate instanceof Date)) {
            const TargetPlainDate   = CurrentDate.subtract({ years: 36 });
            const DateFormatOptions: Intl.DateTimeFormatOptions = {
                month: "long",
                day  : "numeric",
                year : "numeric"
            };
            DateElement.textContent = TargetPlainDate.toLocaleString("en-US", DateFormatOptions);
            return;
        }

        const TargetYear        = CurrentDate.getUTCFullYear() - 36;
        const TargetDate        = new Date(Date.UTC(TargetYear, CurrentDate.getUTCMonth(), CurrentDate.getUTCDate()));
        const DateFormatOptions: Intl.DateTimeFormatOptions = {
            month   : "long",
            day     : "numeric",
            year    : "numeric",
            timeZone: "UTC"
        };
        DateElement.textContent = TargetDate.toLocaleDateString("en-US", DateFormatOptions);
    },

    AssignHandAngleClass(ElementID: string, AngleIndex: number): void {
        const HandElement = document.getElementById(ElementID);
        if (!HandElement) {
            return;
        }

        const ExistingClasses = Array.from(HandElement.classList).filter((Item: string) => Item.startsWith("ClockAngle"));
        ExistingClasses.forEach((Item: string) => {
            HandElement.classList.remove(Item);
        });

        HandElement.classList.add(`ClockAngle${AngleIndex}`);
    },

    StartMailAnimation(): void {
        if (this.MailAnimationIntervalID !== null) {
            return;
        }

        this.CurrentMailSequenceIndex = 0;
        this.DisplayMailFrame(this.MailFrameSequence[this.CurrentMailSequenceIndex] ?? 0);
        this.MailAnimationIntervalID = window.setInterval(() => {
            this.CurrentMailSequenceIndex = (this.CurrentMailSequenceIndex + 1) % this.MailFrameSequence.length;
            this.DisplayMailFrame(this.MailFrameSequence[this.CurrentMailSequenceIndex] ?? 0);
        }, 250);
    },

    StopMailAnimation(): void {
        if (this.MailAnimationIntervalID !== null) {
            window.clearInterval(this.MailAnimationIntervalID);
            this.MailAnimationIntervalID = null;
        }

        this.CurrentMailSequenceIndex = 0;
        this.DisplayMailFrame(0);
    },

    DisplayMailFrame(TargetFrameIndex: number): void {
        for (let Index = 0; Index < 3; Index += 1) {
            const FrameElement = document.getElementById(`DesktopMailFrame${Index}`);
            if (FrameElement) {
                FrameElement.classList.toggle("HiddenElement", (Index !== TargetFrameIndex));
            }
        }
    },

    TriggerMailboxAlert(): void {
        this.HasUnreadMail         = true;
        const MailIndicatorElement = document.getElementById("DesktopMailIndicator");
        if (MailIndicatorElement) {
            MailIndicatorElement.classList.remove("HiddenElement");
        }

        this.StartMailAnimation();
        if (typeof SystemAudioFeedback !== "undefined") {
            SystemAudioFeedback.PlaySystemBell(920, 0.25);
        }
    },

    TriggerMailAlert(): void {
        this.TriggerMailboxAlert();
    },

    ResetMailboxAlert(): void {
        this.HasUnreadMail         = false;
        const MailIndicatorElement = document.getElementById("DesktopMailIndicator");
        if (MailIndicatorElement) {
            MailIndicatorElement.classList.add("HiddenElement");
        }

        this.StopMailAnimation();
    },

    ResetMailAlert(): void {
        this.ResetMailboxAlert();
    }
};

document.addEventListener("DOMContentLoaded", () => {
    DesktopMonitor.Initialize();
});
