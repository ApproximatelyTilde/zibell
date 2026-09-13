import { CompendiumCache } from "./CompendiumCacheManager.js";

interface HoverState {
    Category: string;
    Name: string;
    ClientX: number;
    ClientY: number;
    Record: Record<string, unknown> | null;
    PoppedOut: boolean;
    PreviewLeft?: number;
    PreviewTop?: number;
    PreviewBodyLeft?: number;
    PreviewBodyTop?: number;
}

interface BookReaderRef {
    LoadBookAtPage: (BookId: string, TargetPage: number, TargetHeaderName?: string) => Promise<void>;
    LoadBook: (BookId: string, TargetChapterIndex?: number, TargetHeaderName?: string) => Promise<void>;
}

export const MGT2EHover = {
    TooltipElement        : null as HTMLElement | null,
    HoverTimer            : null as number | null,
    HideTimer             : null as number | null,
    IsPointerInTooltip    : false,
    Cache                 : {} as Record<string, Record<string, unknown>>,
    CurrentHover          : null as HoverState | null,
    GlobalKeyListenerBound: false,
    DesktopDelegatesBound : false,

    Initialize(RootContainer: HTMLElement | null): void {
        if (!RootContainer) {
            return;
        }

        this.EnsureTooltip();
        this.BindGlobalListeners();

        if (!RootContainer.dataset.mgt2eHoverBound) {
            RootContainer.dataset.mgt2eHoverBound = "true";
            this.BindHoverListeners(RootContainer);
        }
    },

    BindGlobalListeners(): void {
        if (this.GlobalKeyListenerBound) {
            return;
        }

        this.GlobalKeyListenerBound = true;
        window.addEventListener("keydown", async (Ev: KeyboardEvent) => {
            if ((Ev.key !== "Shift") || (!this.CurrentHover) || this.CurrentHover.PoppedOut) {
                return;
            }

            const TargetHover           = Object.assign({}, this.CurrentHover);
            this.CurrentHover.PoppedOut = true;
            if (this.HoverTimer !== null) {
                window.clearTimeout(this.HoverTimer);
            }

            this.HidePreview();
            const Record = TargetHover.Record ?? (await this.FetchRecord(TargetHover.Category, TargetHover.Name));
            if (Record) {
                this.OpenPopoutWindow(
                    TargetHover.Category,
                    Record,
                    TargetHover.ClientX,
                    TargetHover.ClientY,
                    TargetHover.PreviewLeft,
                    TargetHover.PreviewTop,
                    TargetHover.PreviewBodyLeft,
                    TargetHover.PreviewBodyTop
                );
            }
        });
    },

    BindHoverListeners(Container: HTMLElement): void {
        Container.addEventListener("mouseover", (EventObject: MouseEvent) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const NoteEl = EventTarget.closest(".MGT2ECharacteristicNote");
            if (NoteEl) {
                const NoteTitle = NoteEl.getAttribute("data-note-title") ?? "";
                const NoteBody  = NoteEl.getAttribute("data-note-body") ?? "";
                if (NoteTitle && NoteBody) {
                    if (this.HoverTimer !== null) {
                        window.clearTimeout(this.HoverTimer);
                    }

                    if (this.HideTimer !== null) {
                        window.clearTimeout(this.HideTimer);
                    }

                    this.HoverTimer = window.setTimeout(() => {
                        this.ShowNotePreview(NoteTitle, NoteBody, EventObject.clientX, EventObject.clientY);
                    }, 120);
                }

                return;
            }

            const Link = EventTarget.closest(".MGT2ERefLink");
            if (!Link) {
                return;
            }

            const Category = Link.getAttribute("data-hover-category");
            const Name     = Link.getAttribute("data-hover-name");
            if ((!Category) || (!Name)) {
                return;
            }

            this.CurrentHover = {
                Category : Category,
                Name     : Name,
                ClientX  : EventObject.clientX,
                ClientY  : EventObject.clientY,
                Record   : null,
                PoppedOut: false
            };
            if (this.HoverTimer !== null) {
                window.clearTimeout(this.HoverTimer);
            }

            if (this.HideTimer !== null) {
                window.clearTimeout(this.HideTimer);
            }

            if (EventObject.shiftKey) {
                this.CurrentHover.PoppedOut = true;
                this.HidePreview();
                void this.FetchRecord(Category, Name).then((Record) => {
                    if (Record) {
                        this.OpenPopoutWindow(Category, Record, EventObject.clientX, EventObject.clientY);
                    }
                });
                return;
            }

            this.HoverTimer = window.setTimeout(() => {
                void this.ShowPreview(Category, Name, EventObject.clientX, EventObject.clientY);
            }, 140);
        });

        Container.addEventListener("mousemove", (EventObject: MouseEvent) => {
            const EventTarget = EventObject.target;
            if (this.CurrentHover && (EventTarget instanceof Element) && EventTarget.closest(".MGT2ERefLink")) {
                this.CurrentHover.ClientX = EventObject.clientX;
                this.CurrentHover.ClientY = EventObject.clientY;
            }
        });

        Container.addEventListener("mouseout", (EventObject: MouseEvent) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const Related = EventObject.relatedTarget as Node | null;
            const NoteEl  = EventTarget.closest(".MGT2ECharacteristicNote");
            if (NoteEl) {
                if (Related && NoteEl.contains(Related)) {
                    return;
                }

                if (this.HoverTimer !== null) {
                    window.clearTimeout(this.HoverTimer);
                }

                this.ScheduleHide();
                return;
            }

            const Link = EventTarget.closest(".MGT2ERefLink");
            if (Link) {
                if (Related && Link.contains(Related)) {
                    return;
                }

                if (this.HoverTimer !== null) {
                    window.clearTimeout(this.HoverTimer);
                }

                this.ScheduleHide();
            }
        });
    },

    ScheduleHide(): void {
        if (this.HideTimer !== null) {
            window.clearTimeout(this.HideTimer);
        }

        this.HideTimer = window.setTimeout(() => {
            if (!this.IsPointerInTooltip) {
                this.CurrentHover = null;
                this.HidePreview();
            }
        }, 220);
    },

    EnsureTooltip(): HTMLElement {
        const DesktopElement = document.getElementById("DesktopContainer") ?? document.body;
        if (this.TooltipElement && DesktopElement.contains(this.TooltipElement)) {
            return this.TooltipElement;
        }

        if (this.TooltipElement && this.TooltipElement.parentNode) {
            this.TooltipElement.parentNode.removeChild(this.TooltipElement);
        }

        const Tooltip     = document.createElement("div");
        Tooltip.id        = "MGT2EHoverPreviewTooltip";
        Tooltip.className = "DesktopWindow ActiveWindow MGT2EHoverPreviewTooltip HiddenElement";
        HTMLSanitizer.SetHTML(
            Tooltip,
            '<div class="WindowContent MGT2EHoverTooltipContent">' +
            '<div class="MGT2EHoverTooltipBody" id="MGT2EHoverTooltipBody"></div>' +
            '<div class="MGT2EHoverShiftHint">Hold Shift while hovering to open in window</div>' +
            "</div>"
        );
        DesktopElement.appendChild(Tooltip);

        Tooltip.addEventListener("mouseenter", () => {
            this.IsPointerInTooltip = true;
            if (this.HideTimer !== null) {
                window.clearTimeout(this.HideTimer);
            }
        });
        Tooltip.addEventListener("mouseleave", () => {
            this.IsPointerInTooltip = false;
            this.ScheduleHide();
        });
        const BodyNode = Tooltip.querySelector("#MGT2EHoverTooltipBody") as HTMLElement | null;
        if (BodyNode) {
            this.BindPopoutContentEvents(BodyNode);
        }

        this.TooltipElement = Tooltip;
        return Tooltip;
    },

    async FetchRecord(Category: string, Name: string): Promise<Record<string, unknown> | null> {
        const CacheKey = `${Category}::${Name.toLowerCase()}`;
        const Cached   = this.Cache[CacheKey];
        if (Cached) {
            return Cached;
        }

        try {
            const CanonicalCategory = CompendiumCache.ResolveCategoryName(String(Category));
            const DatasetPayload    = await CompendiumCache.GetJSON<{ Records?: Record<string, unknown>[] }>(`MGT2E/Datasets/${encodeURIComponent(CanonicalCategory)}.json`);
            if (DatasetPayload && Array.isArray(DatasetPayload.Records)) {
                const TargetName = Name.trim().toLowerCase();
                const Matched    = DatasetPayload.Records.find((Entry) => String(Entry.name ?? Entry.Name ?? "").trim().toLowerCase() === TargetName);
                if (Matched) {
                    const Norm           = MGT2ERenderer.NormalizeRecord(Matched);
                    this.Cache[CacheKey] = Norm;
                    return Norm;
                }
            }

            const Url      = `/Library/MGT2E/Hover/${encodeURIComponent(String(Category))}/${encodeURIComponent(Name)}`;
            const Response = await NetworkClient.Fetch(Url);
            if (!Response.ok) {
                return null;
            }

            const Payload = (await Response.json()) as { Record?: Record<string, unknown> };
            if (Payload && Payload.Record) {
                const Norm           = MGT2ERenderer.NormalizeRecord(Payload.Record);
                this.Cache[CacheKey] = Norm;
                return Norm;
            }
        } catch {
            return null;
        }

        return null;
    },

    ComputeDynamicBodyHeight(ContentContainer: HTMLElement | null, MaxAvailableHeight: number): number {
        if (!ContentContainer) {
            return Math.min(280, MaxAvailableHeight);
        }

        const FullScrollHeight = ContentContainer.scrollHeight;
        const ContainerRect    = ContentContainer.getBoundingClientRect();
        const ComputedStyle    = window.getComputedStyle(ContentContainer);
        const PadBottom        = parseFloat(ComputedStyle.paddingBottom) || 0;
        const FirstPara        = ContentContainer.querySelector(".MGT2EEntryParagraph");
        const FirstTable       = ContentContainer.querySelector("table.MGT2EDataTable");
        let TargetEl: Element | null = null;
        if (FirstPara && FirstTable) {
            const Pos = FirstPara.compareDocumentPosition(FirstTable);
            TargetEl  = (Pos & Node.DOCUMENT_POSITION_FOLLOWING) ? FirstPara : FirstTable;
        } else {
            TargetEl = FirstPara ?? FirstTable;
        }

        let TargetBottom = FullScrollHeight;
        if (TargetEl) {
            if ((TargetEl === FirstTable) && FirstTable) {
                const BodyRows = FirstTable.querySelectorAll("tbody tr");
                const BoundEl  = (BodyRows.length > 6) ? (BodyRows[5] ?? FirstTable) : FirstTable;
                TargetBottom   = BoundEl.getBoundingClientRect().bottom - ContainerRect.top + PadBottom;
            } else {
                TargetBottom = TargetEl.getBoundingClientRect().bottom - ContainerRect.top + PadBottom;
            }
        }

        return Math.max(48, Math.min(FullScrollHeight, Math.ceil(TargetBottom), MaxAvailableHeight));
    },

    ComputePopupPosition(ClientX: number, ClientY: number, Width: number, Height: number, DesktopWidth: number, DesktopHeight: number, DesktopRect: { left: number; top: number; width: number; height: number }): { Left: number; Top: number } {
        const ScaleFactorX = DesktopRect.width ? (DesktopWidth / DesktopRect.width) : 1;
        const ScaleFactorY = DesktopRect.height ? (DesktopHeight / DesktopRect.height) : 1;
        const RelX         = (ClientX - DesktopRect.left) * ScaleFactorX;
        const RelY         = (ClientY - DesktopRect.top) * ScaleFactorY;
        const Margin       = 16;
        let Left           = RelX + Margin;
        let Top            = RelY + Margin;
        if ((Left + Width) > (DesktopWidth - 8)) {
            Left = RelX - Width - Margin;
        }

        Left = Math.max(4, Math.min((DesktopWidth - Width - 4), Left));
        if ((Top + Height) > (DesktopHeight - 8)) {
            Top = RelY - Height - Margin;
        }

        Top  = Math.max(4, Math.min((DesktopHeight - Height - 4), Top));
        Left = Math.round(Left / 4) * 4;
        Top  = Math.round(Top / 4) * 4;
        return { Left, Top };
    },

    ShowNotePreview(TitleHtml: string, BodyText: string, ClientX: number, ClientY: number): void {
        const Tooltip  = this.EnsureTooltip();
        const BodyNode = Tooltip.querySelector("#MGT2EHoverTooltipBody") as HTMLElement | null;
        const HintEl   = Tooltip.querySelector(".MGT2EHoverShiftHint");
        if (HintEl) {
            HintEl.classList.add("HiddenElement");
        }

        if (BodyNode) {
            BodyNode.style.maxHeight = "none";
            HTMLSanitizer.SetHTML(
                BodyNode,
                '<div class="MGT2EStatblock">' +
                `<div class="MGT2EStatblockHeader"><div class="MGT2EStatblockTitleRow"><h2 class="MGT2EStatblockTitle">${TitleHtml}</h2></div></div>` +
                `<div class="MGT2EStatblockBody"><p class="MGT2EEntryParagraph">${MGT2ERenderer.EscapeHTML(BodyText)}</p></div>` +
                "</div>"
            );
        }

        Tooltip.classList.remove("HiddenElement");
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopRect    = DesktopElement ? DesktopElement.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
        const DesktopWidth   = DesktopElement ? DesktopElement.offsetWidth : window.innerWidth;
        const DesktopHeight  = DesktopElement ? DesktopElement.offsetHeight : window.innerHeight;
        const Width          = Tooltip.offsetWidth || 360;
        const Height         = Tooltip.offsetHeight || 120;
        const Pos            = this.ComputePopupPosition(ClientX, ClientY, Width, Height, DesktopWidth, DesktopHeight, DesktopRect);
        Tooltip.style.left   = `${Pos.Left}px`;
        Tooltip.style.top    = `${Pos.Top}px`;
    },

    async ShowPreview(Category: string, Name: string, ClientX: number, ClientY: number): Promise<void> {
        const Record = await this.FetchRecord(Category, Name);
        if ((!Record) || (!this.CurrentHover) || this.CurrentHover.PoppedOut) {
            return;
        }

        this.CurrentHover.Record = Record;
        const Tooltip            = this.EnsureTooltip();
        const HintEl             = Tooltip.querySelector(".MGT2EHoverShiftHint");
        if (HintEl) {
            HintEl.classList.remove("HiddenElement");
        }

        const BodyNode = Tooltip.querySelector("#MGT2EHoverTooltipBody") as HTMLElement | null;
        if (BodyNode) {
            BodyNode.style.maxHeight = "none";
            HTMLSanitizer.SetHTML(BodyNode, MGT2ERenderer.RenderStatblock(Category, Record, null));
        }

        Tooltip.classList.remove("HiddenElement");
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopRect    = DesktopElement ? DesktopElement.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
        const DesktopWidth   = DesktopElement ? DesktopElement.offsetWidth : window.innerWidth;
        const DesktopHeight  = DesktopElement ? DesktopElement.offsetHeight : window.innerHeight;

        if (BodyNode) {
            const HintNode       = Tooltip.querySelector(".MGT2EHoverShiftHint") as HTMLElement | null;
            const HintHeight     = HintNode ? HintNode.offsetHeight : 24;
            const MaxBodyHeight  = Math.max(80, (DesktopHeight - HintHeight - 32));
            BodyNode.style.maxHeight = `${this.ComputeDynamicBodyHeight(BodyNode, MaxBodyHeight)}px`;
        }

        const Width                    = Tooltip.offsetWidth || 460;
        const Height                   = Tooltip.offsetHeight || 200;
        const Pos                      = this.ComputePopupPosition(ClientX, ClientY, Width, Height, DesktopWidth, DesktopHeight, DesktopRect);
        this.CurrentHover.PreviewLeft  = Pos.Left;
        this.CurrentHover.PreviewTop   = Pos.Top;
        Tooltip.style.left             = `${Pos.Left}px`;
        Tooltip.style.top              = `${Pos.Top}px`;
        Tooltip.style.setProperty("--WindowLeft", `${Pos.Left}px`);
        Tooltip.style.setProperty("--WindowTop", `${Pos.Top}px`);
        if (BodyNode) {
            const ScaleFactorX                = DesktopRect.width ? (DesktopWidth / DesktopRect.width) : 1;
            const ScaleFactorY                = DesktopRect.height ? (DesktopHeight / DesktopRect.height) : 1;
            const BodyRect                    = BodyNode.getBoundingClientRect();
            this.CurrentHover.PreviewBodyLeft = (BodyRect.left - DesktopRect.left) * ScaleFactorX;
            this.CurrentHover.PreviewBodyTop  = (BodyRect.top - DesktopRect.top) * ScaleFactorY;
        }
    },

    HidePreview(): void {
        if (this.TooltipElement) {
            this.TooltipElement.classList.add("HiddenElement");
        }
    },

    BindPopoutContentEvents(ContentElement: HTMLElement | null): void {
        if ((!ContentElement) || ContentElement.dataset.mgt2ePopoutBound) {
            return;
        }

        ContentElement.dataset.mgt2ePopoutBound = "true";
        this.BindHoverListeners(ContentElement);

        ContentElement.addEventListener("click", (Ev: MouseEvent) => {
            const EventTarget = Ev.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const RefLink = EventTarget.closest(".MGT2ERefLink");
            if (RefLink) {
                const Cat  = RefLink.getAttribute("data-hover-category") ?? "";
                const Name = RefLink.getAttribute("data-hover-name") ?? "";
                if (Ev.shiftKey) {
                    void this.FetchRecord(Cat, Name).then((Rec) => {
                        if (Rec) {
                            this.OpenPopoutWindow(Cat, Rec, Ev.clientX, Ev.clientY);
                        }
                    });
                } else if (window.CompendiumManager && window.CompendiumManager.OpenEntity) {
                    this.IsPointerInTooltip = false;
                    this.HidePreview();
                    window.CompendiumManager.OpenEntity(Cat, Name);
                }

                return;
            }

            const BookLink = EventTarget.closest(".MGT2EBookLink");
            if (BookLink && window.CompendiumManager && window.CompendiumManager.SwitchCategory) {
                const BookId   = BookLink.getAttribute("data-book-id") ?? "CRB";
                const Chap     = BookLink.getAttribute("data-chapter") ?? "";
                const Hdr      = BookLink.getAttribute("data-header") ?? "";
                const PageAttr = BookLink.getAttribute("data-page") ?? "";
                const PageNum  = PageAttr ? Number(PageAttr) : NaN;
                this.IsPointerInTooltip = false;
                this.HidePreview();
                void window.CompendiumManager.SwitchCategory("Books", true).then(() => {
                    const Reader = window.MGT2EBookReader as BookReaderRef | undefined;
                    if (!Reader) {
                        return;
                    }

                    if (Number.isFinite(PageNum) && (PageNum > 0)) {
                        void Reader.LoadBookAtPage(BookId, PageNum, Hdr);
                    } else {
                        const ChapIdx = (Chap && (!Number.isNaN(Number(Chap)))) ? Number(Chap) : 0;
                        void Reader.LoadBook(BookId, ChapIdx, Hdr);
                    }
                });
                return;
            }

            if (EventTarget.closest(".MGT2ETableDmInput")) {
                return;
            }

            const DiceHeader = EventTarget.closest(".MGT2EDiceHeader");
            if (DiceHeader && window.CompendiumManager && window.CompendiumManager.RollTableElement) {
                const TableEl  = DiceHeader.closest("table");
                const RollExpr = DiceHeader.getAttribute("data-roll-expr");
                if (TableEl && RollExpr) {
                    window.CompendiumManager.RollTableElement(TableEl, RollExpr, DiceHeader);
                }

                return;
            }

            const DiceBtn = EventTarget.closest(".MGT2EDiceLink");
            if (DiceBtn && window.CompendiumManager && window.CompendiumManager.RollDiceButton) {
                window.CompendiumManager.RollDiceButton(DiceBtn);
            }
        });
    },

    OpenPopoutWindow(Category: string, Record: Record<string, unknown>, ClientX?: number, ClientY?: number, PreviewLeft?: number, PreviewTop?: number, PreviewBodyLeft?: number, PreviewBodyTop?: number): void {
        if ((!Record) || (typeof WindowManager === "undefined")) {
            return;
        }

        const RecordName    = String(Record.Name ?? Category ?? "Entry");
        const SafeSlug      = RecordName.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 48);
        const WindowId      = `WindowMGT2EPopout_${Category}_${SafeSlug || "Entry"}`;
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopWidth   = DesktopElement ? DesktopElement.offsetWidth : window.innerWidth;
        const DesktopHeight  = DesktopElement ? DesktopElement.offsetHeight : window.innerHeight;
        const PopWidth       = Math.min(460, Math.max(360, (DesktopWidth - 40)));
        const StatblockHtml  = MGT2ERenderer.RenderStatblock(Category, Record, null);
        const PopoutHtml     = `<div class="MGT2EPopoutContent">${StatblockHtml}</div>`;

        const MeasureHost            = document.createElement("div");
        MeasureHost.className        = "MGT2EPopoutContent";
        MeasureHost.style.position   = "absolute";
        MeasureHost.style.left       = "-9999px";
        MeasureHost.style.top        = "0px";
        MeasureHost.style.visibility = "hidden";
        MeasureHost.style.width      = `${Math.max(240, (PopWidth - 8))}px`;
        MeasureHost.style.height     = "auto";
        MeasureHost.style.overflow   = "visible";
        HTMLSanitizer.SetHTML(MeasureHost, StatblockHtml);
        (DesktopElement ?? document.body).appendChild(MeasureHost);
        const MaxBodyHeight      = Math.max(110, (DesktopHeight - 80));
        const MeasuredBodyHeight = this.ComputeDynamicBodyHeight(MeasureHost, MaxBodyHeight);
        MeasureHost.parentNode?.removeChild(MeasureHost);

        const ChromeHeight = 60;
        const PopHeight    = Math.max(150, Math.min((DesktopHeight - 16), Math.round((MeasuredBodyHeight + ChromeHeight) / 4) * 4));
        let SpawnLeft      = Math.round((DesktopWidth - PopWidth) / 2);
        let SpawnTop       = Math.round((DesktopHeight - PopHeight) / 2);
        if ((typeof PreviewLeft === "number") && (typeof PreviewTop === "number")) {
            SpawnLeft = Math.max(4, Math.min((DesktopWidth - PopWidth - 4), PreviewLeft));
            SpawnTop  = Math.max(4, Math.min((DesktopHeight - PopHeight - 4), (PreviewTop - 28)));
        } else if ((typeof ClientX === "number") && (typeof ClientY === "number") && (ClientX > 0) && (ClientY > 0)) {
            const DesktopRect = DesktopElement ? DesktopElement.getBoundingClientRect() : { left: 0, top: 0, width: DesktopWidth, height: DesktopHeight };
            const Pos         = this.ComputePopupPosition(ClientX, ClientY, PopWidth, PopHeight, DesktopWidth, DesktopHeight, DesktopRect);
            SpawnLeft         = Pos.Left;
            SpawnTop          = Pos.Top;
        }

        WindowManager.OpenWindow({
            ID             : WindowId,
            Title          : MGT2ERenderer.EscapeHTML(`${RecordName} [${Category}]`),
            Width          : PopWidth,
            Height         : PopHeight,
            MinWidth       : PopWidth,
            MinHeight      : 150,
            Left           : SpawnLeft,
            Top            : SpawnTop,
            BypassPlacement: true,
            ExactPlacement : true,
            IsResizable    : true,
            ContentHTML    : PopoutHtml
        });

        const WindowElement   = document.getElementById(WindowId);
        const PopoutContentEl = document.getElementById(`WindowContent_${WindowId}`);
        if (WindowElement && PopoutContentEl && (typeof PreviewBodyLeft === "number") && (typeof PreviewBodyTop === "number")) {
            const PopoutInner  = (PopoutContentEl.querySelector(".MGT2EPopoutContent") ?? PopoutContentEl) as HTMLElement;
            const DesktopRect  = DesktopElement ? DesktopElement.getBoundingClientRect() : { left: 0, top: 0, width: DesktopWidth, height: DesktopHeight };
            const ScaleFactorX = DesktopRect.width ? (DesktopWidth / DesktopRect.width) : 1;
            const ScaleFactorY = DesktopRect.height ? (DesktopHeight / DesktopRect.height) : 1;
            const NewBodyRect  = PopoutInner.getBoundingClientRect();
            const NewBodyLeft  = (NewBodyRect.left - DesktopRect.left) * ScaleFactorX;
            const NewBodyTop   = (NewBodyRect.top - DesktopRect.top) * ScaleFactorY;
            const CurrentLeft  = parseFloat(WindowElement.style.left) || SpawnLeft;
            const CurrentTop   = parseFloat(WindowElement.style.top) || SpawnTop;
            const ActualWidth  = WindowElement.offsetWidth || PopWidth;
            const ActualHeight = WindowElement.offsetHeight || PopHeight;
            const AdjustedLeft = Math.round(Math.max(4, Math.min((DesktopWidth - ActualWidth - 4), (CurrentLeft + (PreviewBodyLeft - NewBodyLeft)))) / 4) * 4;
            const AdjustedTop  = Math.round(Math.max(4, Math.min((DesktopHeight - ActualHeight - 4), (CurrentTop + (PreviewBodyTop - NewBodyTop)))) / 4) * 4;
            WindowElement.style.left = `${AdjustedLeft}px`;
            WindowElement.style.top  = `${AdjustedTop}px`;
            WindowElement.style.setProperty("--WindowLeft", `${AdjustedLeft}px`);
            WindowElement.style.setProperty("--WindowTop", `${AdjustedTop}px`);
        }

        if (PopoutContentEl) {
            this.BindPopoutContentEvents(PopoutContentEl);
        }
    }
};

window.MGT2EHover = MGT2EHover;
