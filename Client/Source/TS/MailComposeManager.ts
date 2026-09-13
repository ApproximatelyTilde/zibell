interface MailRecipientCandidate {
    ID?: string;
    Username: string;
    DisplayName: string;
    FormattedTag: string;
}

export const MailComposer = {
    EligibleRecipientsCache: null as MailRecipientCandidate[] | null,
    IsFetchingRecipients   : false,
    ActiveTagContainer     : null as Element | null,
    ActiveInputElement     : null as HTMLInputElement | null,
    PopoverElement         : null as HTMLElement | null,
    PendingBlurTimeoutId   : null as number | null,
    PreviewUpdateTimeoutId : null as number | null,
    ComposeResizeObserver  : null as ResizeObserver | null,

    Initialize(): void {
        window.MailComposer = this;
        this.EnsurePopover();
        this.BindEventListeners();
        this.ObserveComposeWindow();
    },

    EnsurePopover(): void {
        let ExistingPopover    = document.getElementById("MailRecipientSuggestionPopover");
        const DesktopContainer = document.getElementById("DesktopContainer");
        if (!ExistingPopover) {
            ExistingPopover           = document.createElement("div");
            ExistingPopover.id        = "MailRecipientSuggestionPopover";
            ExistingPopover.className = "FuzzySuggestionPopover HiddenElement";
            if (DesktopContainer) {
                DesktopContainer.appendChild(ExistingPopover);
            } else {
                document.body.appendChild(ExistingPopover);
            }
        } else if (DesktopContainer && (ExistingPopover.parentElement !== DesktopContainer)) {
            DesktopContainer.appendChild(ExistingPopover);
        }

        this.PopoverElement = ExistingPopover;
    },

    FetchEligibleRecipients(): void {
        if ((this.EligibleRecipientsCache !== null) || this.IsFetchingRecipients) {
            return;
        }

        this.IsFetchingRecipients = true;
        NetworkClient.Fetch("/Mail/Recipients")
            .then((Response: Response) => {
                if (!Response.ok) {
                    throw new Error(`HTTP error ${Response.status}`);
                }

                return Response.json() as Promise<unknown>;
            })
            .then((Data: unknown) => {
                this.EligibleRecipientsCache = Array.isArray(Data) ? (Data as MailRecipientCandidate[]) : [];
                this.IsFetchingRecipients    = false;
            })
            .catch(() => {
                this.EligibleRecipientsCache = [];
                this.IsFetchingRecipients    = false;
            });
    },

    BindEventListeners(): void {
        document.addEventListener("focusin", (EventObject: FocusEvent) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const InputElement = EventTarget.closest("#MailRecipientTextInput") as HTMLInputElement | null;
            if (InputElement) {
                this.FetchEligibleRecipients();
                const ContainerElement = InputElement.closest(".TagInputContainer");
                if (ContainerElement) {
                    this.OnRecipientInput(InputElement, ContainerElement);
                }

                return;
            }

            if (EventTarget.closest("#MailComposeBody")) {
                this.ObserveComposeWindow();
                this.UpdateMarkdownPreview();
            }
        });

        document.addEventListener("input", (EventObject: Event) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const InputElement = EventTarget.closest("#MailRecipientTextInput") as HTMLInputElement | null;
            if (InputElement) {
                const ContainerElement = InputElement.closest(".TagInputContainer");
                if (ContainerElement) {
                    this.OnRecipientInput(InputElement, ContainerElement);
                }

                return;
            }

            if (EventTarget.closest("#MailComposeBody")) {
                this.SchedulePreviewUpdate();
            }
        });

        document.addEventListener("keydown", (EventObject: KeyboardEvent) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const InputElement = EventTarget.closest("#MailRecipientTextInput") as HTMLInputElement | null;
            if (!InputElement) {
                return;
            }

            const ContainerElement = InputElement.closest(".TagInputContainer");
            if (!ContainerElement) {
                return;
            }

            if ((EventObject.key === "Enter") || (EventObject.key === ",")) {
                EventObject.preventDefault();
                const PopoverButton = this.PopoverElement ? this.PopoverElement.querySelector(".MailFuzzySuggestionButton") : null;
                if (PopoverButton && this.PopoverElement && (!this.PopoverElement.classList.contains("HiddenElement"))) {
                    const TagValue = PopoverButton.getAttribute("data-tag");
                    if (TagValue) {
                        this.AddRecipientTag(ContainerElement, TagValue);
                    }

                    this.HidePopover();
                    return;
                }

                const RawValue = InputElement.value.trim();
                if (RawValue.length > 0) {
                    const FormattedTag = RawValue.startsWith("@") ? RawValue : `@${RawValue}`;
                    this.AddRecipientTag(ContainerElement, FormattedTag);
                    this.HidePopover();
                }
            } else if ((EventObject.key === "Backspace") && (InputElement.value.length === 0)) {
                const TagItems = ContainerElement.querySelectorAll(".TagItem");
                const LastTag  = TagItems[TagItems.length - 1];
                if (LastTag) {
                    this.RemoveRecipientTag(LastTag);
                }
            } else if (EventObject.key === "Escape") {
                this.HidePopover();
            }
        });

        document.addEventListener("click", (EventObject: MouseEvent) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const RemoveButton = EventTarget.closest("#MailRecipientTagContainer .TagRemoveButton");
            if (RemoveButton) {
                EventObject.stopPropagation();
                const TagItem = RemoveButton.closest(".TagItem");
                if (TagItem) {
                    this.RemoveRecipientTag(TagItem);
                }

                return;
            }

            const SuggestionButton = EventTarget.closest(".MailFuzzySuggestionButton");
            if (SuggestionButton) {
                EventObject.preventDefault();
                EventObject.stopPropagation();
                const FormattedTag     = SuggestionButton.getAttribute("data-tag");
                const ContainerElement = this.ActiveTagContainer ?? document.getElementById("MailRecipientTagContainer");
                if (ContainerElement && FormattedTag) {
                    this.AddRecipientTag(ContainerElement, FormattedTag);
                }

                this.HidePopover();
                const TextInput = ContainerElement ? (ContainerElement.querySelector(".TagTextInput") as HTMLInputElement | null) : null;
                if (TextInput) {
                    TextInput.focus();
                }

                return;
            }

            const TagContainer = EventTarget.closest(".MailTagInputContainer");
            if (TagContainer) {
                if (!EventTarget.closest(".TagRemoveButton")) {
                    const TextInput = TagContainer.querySelector(".TagTextInput") as HTMLInputElement | null;
                    if (TextInput) {
                        TextInput.focus();
                    }
                }

                return;
            }

            const ToggleRawButton = EventTarget.closest("#MailToggleRawButton");
            if (ToggleRawButton) {
                const RenderedContainer = document.getElementById("MailMessageRenderedText");
                const RawContainer      = document.getElementById("MailMessageRawText");
                if (RawContainer && RenderedContainer) {
                    if (RawContainer.classList.contains("HiddenElement")) {
                        RawContainer.classList.remove("HiddenElement");
                        RenderedContainer.classList.add("HiddenElement");
                        ToggleRawButton.classList.add("ActiveRawButton", "ButtonActive");
                    } else {
                        RawContainer.classList.add("HiddenElement");
                        RenderedContainer.classList.remove("HiddenElement");
                        ToggleRawButton.classList.remove("ActiveRawButton", "ButtonActive");
                    }
                }

                return;
            }

            if (EventTarget.closest("#MailComposeCancelButton, #MailComposeSuccessCloseButton")) {
                if ((typeof WindowManager !== "undefined") && WindowManager.CloseWindow) {
                    WindowManager.CloseWindow("WindowMailCompose");
                }
            }
        });

        document.addEventListener("focusout", (EventObject: FocusEvent) => {
            const EventTarget = EventObject.target;
            if ((!(EventTarget instanceof Element)) || (!EventTarget.closest("#MailRecipientTextInput"))) {
                return;
            }

            this.PendingBlurTimeoutId = window.setTimeout(() => {
                this.HidePopover();
            }, 150);
        });

        document.addEventListener("htmx:after:swap", (EventObject: Event) => {
            const EventTarget = EventObject.target;
            if ((EventTarget instanceof Element) && (EventTarget.closest("#WindowMailCompose") || EventTarget.matches("#WindowMailCompose"))) {
                this.ObserveComposeWindow();
            }
        });
    },

    SchedulePreviewUpdate(): void {
        if (this.PreviewUpdateTimeoutId !== null) {
            window.clearTimeout(this.PreviewUpdateTimeoutId);
        }

        this.PreviewUpdateTimeoutId = window.setTimeout(() => {
            this.UpdateMarkdownPreview();
        }, 150);
    },

    UpdateMarkdownPreview(): void {
        const BodyElement = document.getElementById("MailComposeBody") as HTMLTextAreaElement | null;
        const PreviewPane = document.getElementById("MailPreviewPane");
        if ((!BodyElement) || (!PreviewPane)) {
            return;
        }

        const ContentText = BodyElement.value;
        NetworkClient.Fetch("/Mail/Preview/Partial", {
            method : "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({ Body: ContentText })
        })
            .then((Response: Response) => Response.text())
            .then((RenderedHtml: string) => {
                const CurrentPreviewPane = document.getElementById("MailPreviewPane");
                if (CurrentPreviewPane) {
                    HTMLSanitizer.SetHTML(CurrentPreviewPane, RenderedHtml);
                }
            })
            .catch(() => {
            });
    },

    ObserveComposeWindow(): void {
        const WindowElement = document.getElementById("WindowMailCompose");
        if (!WindowElement) {
            return;
        }

        if (this.ComposeResizeObserver) {
            this.ComposeResizeObserver.disconnect();
        }

        const UpdatePaneVisibility = (CurrentWidth: number): void => {
            const PreviewPane = document.getElementById("MailPreviewPane");
            if (PreviewPane) {
                PreviewPane.classList.toggle("HiddenElement", (CurrentWidth < 600));
            }
        };

        UpdatePaneVisibility(WindowElement.offsetWidth);
        this.ComposeResizeObserver = new ResizeObserver((Entries: ResizeObserverEntry[]) => {
            for (const Entry of Entries) {
                const CurrentWidth = Entry.contentRect ? Entry.contentRect.width : WindowElement.offsetWidth;
                UpdatePaneVisibility(CurrentWidth);
            }
        });
        this.ComposeResizeObserver.observe(WindowElement);
    },

    OnRecipientInput(InputElement: HTMLInputElement, ContainerElement: Element): void {
        if (!this.EligibleRecipientsCache) {
            this.FetchEligibleRecipients();
            return;
        }

        const RawQuery   = InputElement.value.trim();
        const CleanQuery = RawQuery.startsWith("@") ? RawQuery.slice(1).trim() : RawQuery;
        if (CleanQuery.length < 1) {
            this.HidePopover();
            return;
        }

        const TopCandidate = this.FindBestRecipientCandidate(CleanQuery);
        if (TopCandidate) {
            this.ShowPopover(InputElement, ContainerElement, TopCandidate);
        } else {
            this.HidePopover();
        }
    },

    CalculateLevenshteinDistance(FirstString: string, SecondString: string): number {
        const FirstLength    = FirstString.length;
        const SecondLength   = SecondString.length;
        const DistanceMatrix: number[][] = [];
        for (let RowIndex = 0; RowIndex <= FirstLength; RowIndex += 1) {
            DistanceMatrix[RowIndex] = [RowIndex];
        }

        const FirstRow = DistanceMatrix[0];
        if (FirstRow) {
            for (let ColumnIndex = 0; ColumnIndex <= SecondLength; ColumnIndex += 1) {
                FirstRow[ColumnIndex] = ColumnIndex;
            }
        }

        for (let RowIndex = 1; RowIndex <= FirstLength; RowIndex += 1) {
            const CurrentRow  = DistanceMatrix[RowIndex];
            const PreviousRow = DistanceMatrix[RowIndex - 1];
            if ((!CurrentRow) || (!PreviousRow)) {
                continue;
            }

            for (let ColumnIndex = 1; ColumnIndex <= SecondLength; ColumnIndex += 1) {
                const SubstitutionCost  = (FirstString[RowIndex - 1] === SecondString[ColumnIndex - 1]) ? 0 : 1;
                const DeleteCost        = (PreviousRow[ColumnIndex] ?? 0) + 1;
                const InsertCost        = (CurrentRow[ColumnIndex - 1] ?? 0) + 1;
                const ReplaceCost       = (PreviousRow[ColumnIndex - 1] ?? 0) + SubstitutionCost;
                CurrentRow[ColumnIndex] = Math.min(DeleteCost, InsertCost, ReplaceCost);
            }
        }

        return DistanceMatrix[FirstLength]?.[SecondLength] ?? Math.max(FirstLength, SecondLength);
    },

    CalculateSimilarityScore(QueryString: string, CandidateString: string): number {
        const NormalizedQuery     = QueryString.toLowerCase().trim();
        const NormalizedCandidate = CandidateString.toLowerCase().trim();
        if (NormalizedQuery === NormalizedCandidate) {
            return 1.0;
        }

        if (NormalizedCandidate.startsWith(NormalizedQuery)) {
            return 0.95;
        }

        if (NormalizedCandidate.includes(` ${NormalizedQuery}`)) {
            return 0.9;
        }

        if (NormalizedCandidate.includes(NormalizedQuery)) {
            return 0.85;
        }

        const MaximumLength = Math.max(NormalizedQuery.length, NormalizedCandidate.length);
        if (MaximumLength === 0) {
            return 1.0;
        }

        const EditDistance = this.CalculateLevenshteinDistance(NormalizedQuery, NormalizedCandidate);
        return 1.0 - (EditDistance / MaximumLength);
    },

    FindBestRecipientCandidate(QueryString: string): MailRecipientCandidate | null {
        if ((!this.EligibleRecipientsCache) || (this.EligibleRecipientsCache.length === 0)) {
            return null;
        }

        const CleanQuery                         = QueryString.toLowerCase().trim();
        let BestCandidate: MailRecipientCandidate | null = null;
        let HighestScore                         = 0.45;

        for (const Candidate of this.EligibleRecipientsCache) {
            const UsernameScore    = this.CalculateSimilarityScore(CleanQuery, Candidate.Username);
            const DisplayNameScore = this.CalculateSimilarityScore(CleanQuery, Candidate.DisplayName);
            const MatchScore       = Math.max(UsernameScore, DisplayNameScore);
            if (MatchScore > HighestScore) {
                HighestScore  = MatchScore;
                BestCandidate = Candidate;
            }
        }

        return BestCandidate;
    },

    ShowPopover(InputElement: HTMLInputElement, ContainerElement: Element, Candidate: MailRecipientCandidate): void {
        this.EnsurePopover();
        if (!this.PopoverElement) {
            return;
        }

        this.ActiveInputElement = InputElement;
        this.ActiveTagContainer = ContainerElement;

        const EscapedDisplayName = Candidate.DisplayName.replace(/"/g, "&quot;");
        const EscapedTag         = Candidate.FormattedTag.replace(/"/g, "&quot;");
        const EscapedUsername    = Candidate.Username.replace(/"/g, "&quot;");

        HTMLSanitizer.SetHTML(this.PopoverElement, `Did you mean: <button type="button" class="FuzzySuggestionButton MailFuzzySuggestionButton" data-username="${EscapedUsername}" data-tag="${EscapedTag}">${EscapedDisplayName}</button>?`);
        this.PopoverElement.classList.remove("HiddenElement");

        const DesktopElement   = document.getElementById("DesktopContainer");
        const DesktopRectangle = DesktopElement ? DesktopElement.getBoundingClientRect() : { left: 0, top: 0, width: 960, height: 720 };
        const ScaleFactorX     = DesktopElement ? (DesktopElement.offsetWidth / (DesktopRectangle.width || 1)) : 1;
        const ScaleFactorY     = DesktopElement ? (DesktopElement.offsetHeight / (DesktopRectangle.height || 1)) : 1;
        const ReferenceElement = ContainerElement ?? InputElement;
        const ReferenceRect    = ReferenceElement.getBoundingClientRect();

        let TargetLeft      = (ReferenceRect.left - DesktopRectangle.left) * ScaleFactorX;
        let TargetTop       = ((ReferenceRect.bottom - DesktopRectangle.top) * ScaleFactorY) + 2;
        const DesktopWidth  = DesktopElement ? DesktopElement.offsetWidth : 960;
        const DesktopHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        TargetLeft          = Math.max(0, Math.min((DesktopWidth - 260), TargetLeft));
        TargetTop           = Math.max(0, Math.min((DesktopHeight - 40), TargetTop));

        this.PopoverElement.style.top  = `${Math.round(TargetTop)}px`;
        this.PopoverElement.style.left = `${Math.round(TargetLeft)}px`;
    },

    HidePopover(): void {
        if (this.PendingBlurTimeoutId !== null) {
            window.clearTimeout(this.PendingBlurTimeoutId);
            this.PendingBlurTimeoutId = null;
        }

        if (this.PopoverElement) {
            this.PopoverElement.classList.add("HiddenElement");
        }

        this.ActiveInputElement = null;
        this.ActiveTagContainer = null;
    },

    AddRecipientTag(ContainerElement: Element, FormattedTag: string): void {
        if (!FormattedTag) {
            return;
        }

        const CleanTag = FormattedTag.trim();
        if (!CleanTag) {
            return;
        }

        const TagListElement = ContainerElement.querySelector(".TagList");
        if (!TagListElement) {
            return;
        }

        const ExistingTags = TagListElement.querySelectorAll(".TagItem");
        for (const ExistingTag of Array.from(ExistingTags)) {
            const ExistingValue = ExistingTag.getAttribute("data-value");
            if (ExistingValue && (ExistingValue.toLowerCase() === CleanTag.toLowerCase())) {
                return;
            }
        }

        const TagItem     = document.createElement("span");
        TagItem.className = "TagItem";
        TagItem.setAttribute("data-value", CleanTag);

        const TagTextSpan       = document.createElement("span");
        TagTextSpan.className   = "TagItemText";
        TagTextSpan.textContent = CleanTag;

        const RemoveButton     = document.createElement("button");
        RemoveButton.type      = "button";
        RemoveButton.className = "TagRemoveButton";
        RemoveButton.setAttribute("aria-label", `Remove ${CleanTag}`);

        const RemoveIcon     = document.createElement("span");
        RemoveIcon.className = "TagRemoveIcon";
        RemoveIcon.setAttribute("aria-hidden", "true");

        RemoveButton.appendChild(RemoveIcon);
        TagItem.appendChild(TagTextSpan);
        TagItem.appendChild(RemoveButton);
        TagListElement.appendChild(TagItem);

        this.UpdateHiddenInputFromTags(ContainerElement);

        const TagTextInput = ContainerElement.querySelector(".TagTextInput") as HTMLInputElement | null;
        if (TagTextInput) {
            TagTextInput.value = "";
        }
    },

    RemoveRecipientTag(TagItemElement: Element): void {
        const ContainerElement = TagItemElement.closest(".TagInputContainer");
        TagItemElement.remove();
        if (ContainerElement) {
            this.UpdateHiddenInputFromTags(ContainerElement);
        }
    },

    UpdateHiddenInputFromTags(ContainerElement: Element): void {
        const HiddenInput = ContainerElement.querySelector(".TagHiddenValueInput") as HTMLInputElement | null;
        if (!HiddenInput) {
            return;
        }

        const TagItems  = ContainerElement.querySelectorAll(".TagItem");
        const TagValues: string[] = [];
        for (const Item of Array.from(TagItems)) {
            const Value = Item.getAttribute("data-value");
            if (Value) {
                TagValues.push(Value);
            }
        }

        HiddenInput.value = TagValues.join(", ");
        HiddenInput.dispatchEvent(new Event("change", { bubbles: true }));
        HiddenInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
};

document.addEventListener("DOMContentLoaded", () => {
    MailComposer.Initialize();
});
