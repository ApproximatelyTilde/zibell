interface FuzzyFeatureEntry {
    ID?: string;
    Name?: string;
    SourceType?: string;
    SourceName?: string;
    LevelRequirement?: number | null;
    IsEnabled?: boolean;
    IsManual?: boolean;
    Description?: string;
    Snippet?: string;
    Modifiers?: unknown[];
}

export const CharacterSheetFuzzySearch = {
    ActiveTargetElement     : null as HTMLInputElement | null,
    ActiveCategory          : null as string | null,
    ActiveTagContainer      : null as Element | null,
    PopoverElement          : null as HTMLElement | null,
    PendingBlurTimeoutId    : null as number | null,
    IsInteractingWithPopover: false,

    Initialize(): void {
        window.CharacterSheetFuzzySearch = this;
        this.EnsurePopover();
        this.BindEventListeners();
    },

    EnsurePopover(): void {
        let ExistingPopover    = document.getElementById("FuzzySuggestionPopover");
        const DesktopContainer = document.getElementById("DesktopContainer");
        if (!ExistingPopover) {
            ExistingPopover           = document.createElement("div");
            ExistingPopover.id        = "FuzzySuggestionPopover";
            ExistingPopover.className = "FuzzySuggestionPopover HiddenElement";
            if (DesktopContainer) {
                DesktopContainer.appendChild(ExistingPopover);
            } else {
                document.body.appendChild(ExistingPopover);
            }
        } else if (DesktopContainer && (ExistingPopover.parentElement !== DesktopContainer)) {
            DesktopContainer.appendChild(ExistingPopover);
        }

        if (!ExistingPopover.getAttribute("data-listeners-bound")) {
            ExistingPopover.setAttribute("data-listeners-bound", "true");
            ExistingPopover.addEventListener("pointerdown", (EventObject: PointerEvent) => {
                this.IsInteractingWithPopover = true;
                if (this.PendingBlurTimeoutId !== null) {
                    window.clearTimeout(this.PendingBlurTimeoutId);
                    this.PendingBlurTimeoutId = null;
                }

                EventObject.stopPropagation();
            });
            ExistingPopover.addEventListener("mousedown", (EventObject: MouseEvent) => {
                this.IsInteractingWithPopover = true;
                if (this.PendingBlurTimeoutId !== null) {
                    window.clearTimeout(this.PendingBlurTimeoutId);
                    this.PendingBlurTimeoutId = null;
                }

                const EventTarget = EventObject.target;
                if ((EventTarget instanceof Element) && EventTarget.closest(".FuzzySuggestionButton")) {
                    EventObject.preventDefault();
                }

                EventObject.stopPropagation();
            });
            ExistingPopover.addEventListener("click", (EventObject: MouseEvent) => {
                EventObject.stopPropagation();
                const EventTarget = EventObject.target;
                if (!(EventTarget instanceof Element)) {
                    return;
                }

                const SuggestionButton = EventTarget.closest(".FuzzySuggestionButton");
                if (SuggestionButton) {
                    EventObject.preventDefault();
                    if (this.PendingBlurTimeoutId !== null) {
                        window.clearTimeout(this.PendingBlurTimeoutId);
                        this.PendingBlurTimeoutId = null;
                    }

                    this.ApplySuggestion(SuggestionButton.getAttribute("data-canonical-name"));
                }
            });
        }

        this.PopoverElement = ExistingPopover;
    },

    BindEventListeners(): void {
        document.addEventListener("input", (EventObject: Event) => {
            const Target = EventObject.target;
            if (!(Target instanceof HTMLInputElement)) {
                return;
            }

            if (Target.matches("#CharacterSheetSpeciesInput")) {
                if (!Target.value.trim()) {
                    this.SyncSpeciesFeatures("");
                }

                this.OnSingleInput(Target, "Species");
                return;
            }

            if (Target.matches("#CharacterSheetBackgroundInput")) {
                if (!Target.value.trim()) {
                    this.SyncBackgroundFeatures("");
                }

                this.OnSingleInput(Target, "Backgrounds");
                return;
            }

            if (Target.matches(".ClassInputName")) {
                if (!Target.value.trim()) {
                    this.SyncClassFeatures();
                }

                this.OnSingleInput(Target, "Classes");
                return;
            }

            if (Target.matches(".ClassInputSubclass")) {
                if (!Target.value.trim()) {
                    this.SyncClassFeatures();
                }

                this.OnSubclassInput(Target);
                return;
            }

            if (Target.matches("#NewSpellNameInput")) {
                this.OnSingleInput(Target, "Spells");
                return;
            }

            if (Target.matches("#NewInventoryItemNameInput")) {
                this.OnSingleInput(Target, "Items");
                return;
            }

            if (Target.matches(".TagTextInput")) {
                const ContainerElement = Target.closest(".TagInputContainer");
                if (!ContainerElement) {
                    return;
                }

                const CategoryName = ContainerElement.getAttribute("data-category") ?? "";
                const CurrentValue = Target.value;
                if (CurrentValue.includes(",")) {
                    const Parts = CurrentValue.split(",");
                    for (const Part of Parts) {
                        const PartText = Part.trim();
                        if (PartText) {
                            this.AddTagToContainer(ContainerElement, CategoryName, PartText, null, "", null, true);
                        }
                    }

                    Target.value = "";
                    this.HidePopover();
                    return;
                }

                this.OnTagInput(Target, ContainerElement, CategoryName);
            }
        });

        document.addEventListener("focusout", (EventObject: FocusEvent) => {
            const Target = EventObject.target;
            if (!(Target instanceof HTMLInputElement)) {
                return;
            }

            if (Target.matches("#CharacterSheetSpeciesInput")) {
                this.OnSingleInputBlur(Target, "Species");
                return;
            }

            if (Target.matches("#CharacterSheetBackgroundInput")) {
                this.OnSingleInputBlur(Target, "Backgrounds");
                return;
            }

            if (Target.matches(".ClassInputName")) {
                this.OnSingleInputBlur(Target, "Classes");
                return;
            }

            if (Target.matches(".ClassInputSubclass")) {
                this.OnSubclassBlur(Target);
                return;
            }

            if (Target.matches("#NewSpellNameInput")) {
                this.OnSingleInputBlur(Target, "Spells");
                return;
            }

            if (Target.matches("#NewInventoryItemNameInput")) {
                this.OnSingleInputBlur(Target, "Items");
                return;
            }

            if (Target.matches(".TagTextInput")) {
                const ContainerElement = Target.closest(".TagInputContainer");
                if (!ContainerElement) {
                    return;
                }

                const CategoryName = ContainerElement.getAttribute("data-category") ?? "";
                if (this.PendingBlurTimeoutId !== null) {
                    window.clearTimeout(this.PendingBlurTimeoutId);
                }

                this.PendingBlurTimeoutId = window.setTimeout(() => {
                    this.PendingBlurTimeoutId = null;
                    if (this.IsInteractingWithPopover) {
                        return;
                    }

                    const CleanText = Target.value.replace(/,/g, "").trim();
                    if (CleanText) {
                        this.AddTagToContainer(ContainerElement, CategoryName, CleanText, null, "", null, true);
                        Target.value = "";
                    }

                    if (this.ActiveTargetElement === Target) {
                        this.HidePopover();
                    }
                }, 150);
            }
        });

        document.addEventListener("keydown", (EventObject: KeyboardEvent) => {
            const EventTarget  = EventObject.target;
            const InputElement = (EventTarget instanceof Element) ? (EventTarget.closest(".TagTextInput") as HTMLInputElement | null) : null;
            if (!InputElement) {
                return;
            }

            const ContainerElement = InputElement.closest(".TagInputContainer");
            if (!ContainerElement) {
                return;
            }

            const CategoryName = ContainerElement.getAttribute("data-category") ?? "";
            if ((EventObject.key === "Enter") || (EventObject.key === ",")) {
                EventObject.preventDefault();
                const CleanText = InputElement.value.replace(/,/g, "").trim();
                if (CleanText) {
                    this.AddTagToContainer(ContainerElement, CategoryName, CleanText, null, "", null, true);
                    InputElement.value = "";
                    this.HidePopover();
                }
            } else if ((EventObject.key === "Backspace") && (!InputElement.value)) {
                const TagItems    = ContainerElement.querySelectorAll(".TagItem");
                const LastTagItem = TagItems[TagItems.length - 1];
                if (LastTagItem) {
                    this.RemoveTagItem(LastTagItem);
                }
            }
        });

        document.addEventListener("click", (EventObject: MouseEvent) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const RemoveButton = EventTarget.closest(".TagRemoveButton");
            if (RemoveButton) {
                EventObject.preventDefault();
                EventObject.stopPropagation();
                const TagItem = RemoveButton.closest(".TagItem");
                if (TagItem) {
                    this.RemoveTagItem(TagItem);
                }

                return;
            }

            const EditButton = EventTarget.closest(".TagEditButton");
            if (EditButton) {
                EventObject.preventDefault();
                EventObject.stopPropagation();
                const TagItem     = EditButton.closest(".TagItem");
                const FeatureName = TagItem ? (TagItem.getAttribute("data-value") ?? "") : "";
                if (FeatureName && window.DesktopApplication && window.DesktopApplication.OpenEditFeatureWindow) {
                    window.DesktopApplication.OpenEditFeatureWindow(FeatureName);
                }

                return;
            }

            const FeatureText = EventTarget.closest(".FeaturesTagInputContainer .TagItemText");
            if (FeatureText) {
                EventObject.preventDefault();
                EventObject.stopPropagation();
                const TagItem     = FeatureText.closest(".TagItem");
                const FeatureName = TagItem ? (TagItem.getAttribute("data-value") ?? "") : "";
                if (FeatureName && window.DesktopApplication && window.DesktopApplication.OpenEditFeatureWindow) {
                    window.DesktopApplication.OpenEditFeatureWindow(FeatureName);
                }

                return;
            }

            if (EventTarget.closest("#CharacterSheetEditFeatureTriggerButton")) {
                EventObject.preventDefault();
                EventObject.stopPropagation();
                if (window.DesktopApplication && window.DesktopApplication.OpenEditFeatureWindow) {
                    window.DesktopApplication.OpenEditFeatureWindow("");
                }

                return;
            }

            const TagContainer = EventTarget.closest(".TagInputContainer");
            if (TagContainer && (!EventTarget.closest(".TagRemoveButton"))) {
                const TextInput = TagContainer.querySelector(".TagTextInput") as HTMLInputElement | null;
                if (TextInput) {
                    TextInput.focus();
                }
            }
        });

        document.addEventListener("pointerdown", (EventObject: PointerEvent) => {
            const EventTarget = EventObject.target;
            if (this.PopoverElement && (!this.PopoverElement.classList.contains("HiddenElement")) && (EventTarget instanceof Element)) {
                if ((!EventTarget.closest("#FuzzySuggestionPopover")) && (!EventTarget.closest(".TagTextInput")) && (EventTarget !== this.ActiveTargetElement)) {
                    this.HidePopover();
                }
            }
        });

        document.addEventListener("htmx:after:swap", (EventObject: Event) => {
            const Scope = (EventObject.target instanceof Element) ? EventObject.target : document;
            this.InitializeAllTagContainers(Scope);
        });
    },

    GetSubclassCandidates(SubclassInputElement: HTMLInputElement): string[] {
        if (typeof RulesDataStore === "undefined") {
            return [];
        }

        const ClassContainer = SubclassInputElement.closest(".ClassContainer");
        const ClassNameInput = ClassContainer ? (ClassContainer.querySelector(".ClassInputName") as HTMLInputElement | null) : null;
        const ClassName      = ClassNameInput ? ClassNameInput.value.trim() : "";
        if (!ClassName) {
            return [];
        }

        const CanonicalClass = RulesDataStore.FindCanonicalMatch("Classes", ClassName) ?? ClassName;
        return RulesDataStore.GetSubclassesForClass(CanonicalClass);
    },

    OnSubclassInput(InputElement: HTMLInputElement): void {
        if (typeof RulesDataStore === "undefined") {
            return;
        }

        const QueryString = InputElement.value.trim();
        if (QueryString.length < 2) {
            this.HidePopover();
            return;
        }

        const ScopedCandidates = this.GetSubclassCandidates(InputElement);
        if (ScopedCandidates.length === 0) {
            this.HidePopover();
            return;
        }

        const Suggestions    = RulesDataStore.FindSuggestions(ScopedCandidates, QueryString, 1);
        const BestSuggestion = Suggestions[0];
        if (BestSuggestion && (BestSuggestion.toLowerCase() !== QueryString.toLowerCase())) {
            this.ShowPopover(InputElement, "Subclasses", null, BestSuggestion);
            return;
        }

        this.HidePopover();
    },

    OnSubclassBlur(InputElement: HTMLInputElement): void {
        if (typeof RulesDataStore === "undefined") {
            return;
        }

        const RawValue         = InputElement.value.trim();
        const ScopedCandidates = this.GetSubclassCandidates(InputElement);
        if (RawValue && (ScopedCandidates.length > 0)) {
            const CanonicalMatch = RulesDataStore.FindCanonicalMatch(ScopedCandidates, RawValue);
            if (CanonicalMatch && (CanonicalMatch !== RawValue)) {
                InputElement.value = CanonicalMatch;
                InputElement.dispatchEvent(new Event("change", { bubbles: true }));
            }
        }

        this.SyncClassFeatures();
        if (this.PendingBlurTimeoutId !== null) {
            window.clearTimeout(this.PendingBlurTimeoutId);
        }

        this.PendingBlurTimeoutId = window.setTimeout(() => {
            this.PendingBlurTimeoutId = null;
            if (this.IsInteractingWithPopover) {
                return;
            }

            if (this.ActiveTargetElement === InputElement) {
                this.HidePopover();
            }
        }, 150);
    },

    OnSingleInput(InputElement: HTMLInputElement, CategoryName: string): void {
        if (typeof RulesDataStore === "undefined") {
            return;
        }

        const QueryString = InputElement.value.trim();
        if (QueryString.length < 2) {
            this.HidePopover();
            return;
        }

        const Suggestions    = RulesDataStore.FindSuggestions(CategoryName, QueryString, 1);
        const BestSuggestion = Suggestions[0];
        if (BestSuggestion && (BestSuggestion.toLowerCase() !== QueryString.toLowerCase())) {
            this.ShowPopover(InputElement, CategoryName, null, BestSuggestion);
            return;
        }

        this.HidePopover();
    },

    OnSingleInputBlur(InputElement: HTMLInputElement, CategoryName: string): void {
        if (typeof RulesDataStore === "undefined") {
            return;
        }

        const RawValue = InputElement.value.trim();
        if (RawValue) {
            const CanonicalMatch = RulesDataStore.FindCanonicalMatch(CategoryName, RawValue);
            if (CanonicalMatch && (CanonicalMatch !== RawValue)) {
                InputElement.value = CanonicalMatch;
                InputElement.dispatchEvent(new Event("change", { bubbles: true }));
            }
        }

        if (CategoryName === "Species") {
            this.SyncSpeciesFeatures(InputElement.value);
        } else if (CategoryName === "Backgrounds") {
            this.SyncBackgroundFeatures(InputElement.value);
        } else if (CategoryName === "Classes") {
            this.SyncClassFeatures();
        }

        if (this.PendingBlurTimeoutId !== null) {
            window.clearTimeout(this.PendingBlurTimeoutId);
        }

        this.PendingBlurTimeoutId = window.setTimeout(() => {
            this.PendingBlurTimeoutId = null;
            if (this.IsInteractingWithPopover) {
                return;
            }

            if (this.ActiveTargetElement === InputElement) {
                this.HidePopover();
            }
        }, 150);
    },

    OnTagInput(InputElement: HTMLInputElement, ContainerElement: Element, CategoryName: string): void {
        if (typeof RulesDataStore === "undefined") {
            return;
        }

        const QueryString = InputElement.value.trim();
        if (QueryString.length < 2) {
            this.HidePopover();
            return;
        }

        const Suggestions    = RulesDataStore.FindSuggestions(CategoryName, QueryString, 1);
        const BestSuggestion = Suggestions[0];
        if (BestSuggestion && (BestSuggestion.toLowerCase() !== QueryString.toLowerCase())) {
            this.ShowPopover(InputElement, CategoryName, ContainerElement, BestSuggestion);
            return;
        }

        this.HidePopover();
    },

    ShowPopover(TargetElement: HTMLInputElement, CategoryName: string, ContainerElement: Element | null, SuggestionText: string): void {
        this.EnsurePopover();
        if (!this.PopoverElement) {
            return;
        }

        this.ActiveTargetElement = TargetElement;
        this.ActiveCategory      = CategoryName;
        this.ActiveTagContainer  = ContainerElement;

        const SafeSuggestion = SuggestionText.replace(/"/g, "&quot;");
        HTMLSanitizer.SetHTML(this.PopoverElement, `Did you mean: <button type="button" class="FuzzySuggestionButton" data-canonical-name="${SafeSuggestion}">${SafeSuggestion}</button>?`);
        this.PopoverElement.classList.remove("HiddenElement");

        const DesktopElement   = document.getElementById("DesktopContainer");
        const DesktopRectangle = DesktopElement ? DesktopElement.getBoundingClientRect() : { left: 0, top: 0, width: 960, height: 720 };
        const ScaleFactorX     = DesktopElement ? (DesktopElement.offsetWidth / (DesktopRectangle.width || 1)) : 1;
        const ScaleFactorY     = DesktopElement ? (DesktopElement.offsetHeight / (DesktopRectangle.height || 1)) : 1;
        const ReferenceElement = ContainerElement ?? TargetElement;
        const ReferenceRect    = ReferenceElement.getBoundingClientRect();

        let TargetLeft      = (ReferenceRect.left - DesktopRectangle.left) * ScaleFactorX;
        let TargetTop       = ((ReferenceRect.bottom - DesktopRectangle.top) * ScaleFactorY) + 2;
        const DesktopWidth  = DesktopElement ? DesktopElement.offsetWidth : 960;
        const DesktopHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        TargetLeft          = Math.max(0, Math.min((DesktopWidth - 220), TargetLeft));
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

        this.ActiveTargetElement      = null;
        this.ActiveCategory           = null;
        this.ActiveTagContainer       = null;
        this.IsInteractingWithPopover = false;
    },

    ApplySuggestion(CanonicalName: string | null): void {
        if (this.PendingBlurTimeoutId !== null) {
            window.clearTimeout(this.PendingBlurTimeoutId);
            this.PendingBlurTimeoutId = null;
        }

        if (!CanonicalName) {
            this.IsInteractingWithPopover = false;
            return;
        }

        const ContainerElement = this.ActiveTagContainer ?? (this.ActiveTargetElement ? this.ActiveTargetElement.closest(".TagInputContainer") : null);
        if (ContainerElement) {
            const TargetCategory = this.ActiveCategory ?? (ContainerElement.getAttribute("data-category") ?? "");
            const TagInput       = ContainerElement.querySelector(".TagTextInput") as HTMLInputElement | null;
            if (TagInput) {
                TagInput.value = "";
            }

            this.AddTagToContainer(ContainerElement, TargetCategory, CanonicalName, null, "", null, true);
            if (TagInput) {
                TagInput.focus();
            }
        } else if (this.ActiveTargetElement) {
            this.ActiveTargetElement.value = CanonicalName;
            this.ActiveTargetElement.dispatchEvent(new Event("input", { bubbles: true }));
            this.ActiveTargetElement.dispatchEvent(new Event("change", { bubbles: true }));
            this.ActiveTargetElement.focus();
            if (this.ActiveCategory === "Species") {
                this.SyncSpeciesFeatures(CanonicalName);
            } else if (this.ActiveCategory === "Backgrounds") {
                this.SyncBackgroundFeatures(CanonicalName);
            } else if ((this.ActiveCategory === "Classes") || (this.ActiveCategory === "Subclasses")) {
                this.SyncClassFeatures();
            }
        }

        this.IsInteractingWithPopover = false;
        this.HidePopover();
    },

    DetectFeatureSource(FeatureName: string): string {
        if ((typeof RulesDataStore === "undefined") || (!RulesDataStore.DataStore)) {
            return "Custom";
        }

        const CleanName          = FeatureName.trim().toLowerCase();
        const Store              = RulesDataStore.DataStore;
        const SpeciesFeaturesMap = (Store.SpeciesFeaturesMap ?? {}) as Record<string, string[]>;
        for (const SpeciesKey in SpeciesFeaturesMap) {
            const TraitsList = SpeciesFeaturesMap[SpeciesKey] ?? [];
            if (TraitsList.some((Item) => Item.toLowerCase() === CleanName)) {
                return "Species";
            }
        }

        const ClassFeaturesMap = (Store.ClassFeaturesMap ?? {}) as Record<string, Record<string, string[]>>;
        for (const ClassKey in ClassFeaturesMap) {
            const LevelMap = ClassFeaturesMap[ClassKey] ?? {};
            for (const LevelKey in LevelMap) {
                const FeaturesList = LevelMap[LevelKey] ?? [];
                if (FeaturesList.some((Item) => Item.toLowerCase() === CleanName)) {
                    return "Class";
                }
            }
        }

        const SubclassFeaturesMap = (Store.SubclassFeaturesMap ?? {}) as Record<string, Record<string, string[]>>;
        for (const SubclassKey in SubclassFeaturesMap) {
            const LevelMap = SubclassFeaturesMap[SubclassKey] ?? {};
            for (const LevelKey in LevelMap) {
                const FeaturesList = LevelMap[LevelKey] ?? [];
                if (FeaturesList.some((Item) => Item.toLowerCase() === CleanName)) {
                    return "Class";
                }
            }
        }

        const FeatsList = (Store.Feats ?? []) as string[];
        if (FeatsList.some((Item) => Item.toLowerCase() === CleanName)) {
            return "Feat";
        }

        const BackgroundFeaturesMap = (Store.BackgroundFeaturesMap ?? {}) as Record<string, string[]>;
        for (const BackgroundKey in BackgroundFeaturesMap) {
            const BackgroundFeats = BackgroundFeaturesMap[BackgroundKey] ?? [];
            if (BackgroundFeats.some((Item) => Item.toLowerCase() === CleanName)) {
                return "Feat";
            }
        }

        return "Custom";
    },

    AddTagToContainer(ContainerElement: Element, CategoryName: string, RawTagText: string, FeatureSource: string | null = null, SourceID = "", SourceLevel: number | null = null, IsManual = false): void {
        if (!RawTagText) {
            return;
        }

        let FinalTagText = RawTagText.trim();
        if (!FinalTagText) {
            return;
        }

        if (typeof RulesDataStore !== "undefined") {
            const CanonicalMatch = RulesDataStore.FindCanonicalMatch(CategoryName, FinalTagText);
            if (CanonicalMatch) {
                FinalTagText = CanonicalMatch;
            }
        }

        const TagListElement = ContainerElement.querySelector(".TagList");
        if (!TagListElement) {
            return;
        }

        const ExistingTags = TagListElement.querySelectorAll(".TagItem");
        for (const ExistingTag of Array.from(ExistingTags)) {
            const ExistingText = ExistingTag.getAttribute("data-value");
            if (ExistingText && (ExistingText.toLowerCase() === FinalTagText.toLowerCase())) {
                if (IsManual) {
                    ExistingTag.setAttribute("data-manually-added", "true");
                }

                if (SourceID && (!ExistingTag.getAttribute("data-source-id"))) {
                    ExistingTag.setAttribute("data-source-id", SourceID);
                }

                if ((SourceLevel !== null) && (!ExistingTag.getAttribute("data-source-level"))) {
                    ExistingTag.setAttribute("data-source-level", SourceLevel.toString());
                }

                return;
            }
        }

        const ResolvedSource = FeatureSource ?? ((CategoryName === "Features") ? this.DetectFeatureSource(FinalTagText) : "Custom");
        const TagItem        = document.createElement("span");
        TagItem.className    = "TagItem";
        TagItem.setAttribute("data-value", FinalTagText);
        TagItem.setAttribute("data-feature-source", ResolvedSource);
        if (IsManual) {
            TagItem.setAttribute("data-manually-added", "true");
        }

        if (SourceID) {
            TagItem.setAttribute("data-source-id", SourceID);
        }

        if (SourceLevel !== null) {
            TagItem.setAttribute("data-source-level", SourceLevel.toString());
        }

        const TagTextSpan       = document.createElement("span");
        TagTextSpan.className   = "TagItemText";
        TagTextSpan.textContent = FinalTagText;

        const RemoveButton     = document.createElement("button");
        RemoveButton.type      = "button";
        RemoveButton.className = "TagRemoveButton";
        RemoveButton.setAttribute("aria-label", `Remove ${FinalTagText}`);

        const RemoveIcon     = document.createElement("span");
        RemoveIcon.className = "TagRemoveIcon";
        RemoveIcon.setAttribute("aria-hidden", "true");
        RemoveButton.appendChild(RemoveIcon);

        TagItem.appendChild(TagTextSpan);

        if (CategoryName === "Features") {
            const EditButton     = document.createElement("button");
            EditButton.type      = "button";
            EditButton.className = "TagEditButton";
            EditButton.setAttribute("aria-label", `Edit ${FinalTagText}`);
            EditButton.setAttribute("title", `Edit ${FinalTagText}`);

            const EditIcon     = document.createElement("span");
            EditIcon.className = "TagEditIcon";
            EditIcon.setAttribute("aria-hidden", "true");
            EditButton.appendChild(EditIcon);

            TagItem.appendChild(EditButton);
        }

        TagItem.appendChild(RemoveButton);
        TagListElement.appendChild(TagItem);
        this.UpdateHiddenInputFromTags(ContainerElement);
    },

    RemoveTagItem(TagItemElement: Element): void {
        const ContainerElement = TagItemElement.closest(".TagInputContainer");
        TagItemElement.remove();
        if (ContainerElement) {
            this.UpdateHiddenInputFromTags(ContainerElement);
        }
    },

    SortFeaturesTagContainer(ContainerElement: Element): void {
        const TagListElement = ContainerElement.querySelector(".TagList");
        if (!TagListElement) {
            return;
        }

        const TagItems = Array.from(TagListElement.querySelectorAll(".TagItem"));
        if (TagItems.length <= 1) {
            return;
        }

        const SourcePriority: Record<string, number> = {
            Species: 1,
            Class  : 2,
            Feat   : 3,
            Custom : 4
        };
        TagItems.sort((FirstItem: Element, SecondItem: Element) => {
            const FirstSource   = FirstItem.getAttribute("data-feature-source") ?? "Custom";
            const SecondSource  = SecondItem.getAttribute("data-feature-source") ?? "Custom";
            const FirstPriority = SourcePriority[FirstSource] ?? 4;
            const SecondPriority = SourcePriority[SecondSource] ?? 4;
            if (FirstPriority !== SecondPriority) {
                return FirstPriority - SecondPriority;
            }

            if (FirstSource === "Class") {
                const FirstLevel  = parseInt(FirstItem.getAttribute("data-source-level") ?? "1", 10) || 1;
                const SecondLevel = parseInt(SecondItem.getAttribute("data-source-level") ?? "1", 10) || 1;
                if (FirstLevel !== SecondLevel) {
                    return FirstLevel - SecondLevel;
                }
            }

            return 0;
        });
        for (const Item of TagItems) {
            TagListElement.appendChild(Item);
        }
    },

    UpdateHiddenInputFromTags(ContainerElement: Element): void {
        const CategoryName = ContainerElement.getAttribute("data-category");
        if (CategoryName === "Features") {
            this.SortFeaturesTagContainer(ContainerElement);
        }

        const HiddenInput = ContainerElement.querySelector(".TagHiddenValueInput") as HTMLInputElement | null;
        const TagItems    = Array.from(ContainerElement.querySelectorAll(".TagItem"));
        const TagValues: string[] = [];
        for (const Item of TagItems) {
            const Value = Item.getAttribute("data-value");
            if (Value) {
                TagValues.push(Value);
            }
        }

        const SerializedValue = TagValues.join(", ");
        if (HiddenInput && (HiddenInput.value !== SerializedValue)) {
            HiddenInput.value = SerializedValue;
            HiddenInput.dispatchEvent(new Event("change", { bubbles: true }));
            HiddenInput.dispatchEvent(new Event("input", { bubbles: true }));
        }

        if (CategoryName === "Features") {
            const DataHiddenInput = ContainerElement.querySelector(".TagHiddenDataInput") as HTMLInputElement | null;
            if (DataHiddenInput) {
                const ExistingDataMap: Record<string, FuzzyFeatureEntry> = {};
                if (DataHiddenInput.value) {
                    try {
                        const ParsedList = JSON.parse(DataHiddenInput.value) as FuzzyFeatureEntry[];
                        for (const Entry of ParsedList) {
                            if (Entry && Entry.Name) {
                                ExistingDataMap[Entry.Name.toLowerCase()] = Entry;
                            }
                        }
                    } catch {
                    }
                }

                const FeaturesDataList: FuzzyFeatureEntry[] = [];
                for (const CurrentTag of TagItems) {
                    const FeatureName          = CurrentTag.getAttribute("data-value") ?? "";
                    const FeatureKey           = FeatureName.toLowerCase();
                    const ExistingEntry        = ExistingDataMap[FeatureKey] ?? {};
                    const LevelRequirementAttr = CurrentTag.getAttribute("data-source-level");
                    FeaturesDataList.push({
                        ID              : ExistingEntry.ID ?? FeatureKey.replace(/\s+/g, "-"),
                        Name            : FeatureName,
                        SourceType      : CurrentTag.getAttribute("data-feature-source") ?? ExistingEntry.SourceType ?? "Custom",
                        SourceName      : CurrentTag.getAttribute("data-source-id") ?? ExistingEntry.SourceName ?? "Custom",
                        LevelRequirement: LevelRequirementAttr ? parseInt(LevelRequirementAttr, 10) : (ExistingEntry.LevelRequirement ?? null),
                        IsEnabled       : (ExistingEntry.IsEnabled !== undefined) ? ExistingEntry.IsEnabled : true,
                        IsManual        : (CurrentTag.getAttribute("data-manually-added") === "true"),
                        Description     : ExistingEntry.Description ?? "",
                        Snippet         : ExistingEntry.Snippet ?? "",
                        Modifiers       : ExistingEntry.Modifiers ?? []
                    });
                }

                const SerializedData = JSON.stringify(FeaturesDataList);
                if (DataHiddenInput.value !== SerializedData) {
                    DataHiddenInput.value = SerializedData;
                    DataHiddenInput.dispatchEvent(new Event("change", { bubbles: true }));
                }
            }
        }
    },

    SyncSpeciesFeatures(SpeciesName: string): void {
        const FeaturesContainer = document.querySelector('.TagInputContainer[data-category="Features"]');
        if (!FeaturesContainer) {
            return;
        }

        const ExistingSpeciesTags = FeaturesContainer.querySelectorAll('.TagItem[data-feature-source="Species"]');
        for (const CurrentTag of Array.from(ExistingSpeciesTags)) {
            if (CurrentTag.getAttribute("data-manually-added") === "true") {
                CurrentTag.removeAttribute("data-source-id");
                CurrentTag.setAttribute("data-feature-source", "Custom");
            } else {
                CurrentTag.remove();
            }
        }

        if (SpeciesName && (typeof RulesDataStore !== "undefined")) {
            const CanonicalSpecies = RulesDataStore.FindCanonicalMatch("Species", SpeciesName) ?? SpeciesName;
            const Traits           = RulesDataStore.GetSpeciesTraits(CanonicalSpecies);
            for (const Trait of Traits) {
                this.AddTagToContainer(FeaturesContainer, "Features", Trait, "Species", CanonicalSpecies, null, false);
            }
        }

        this.UpdateHiddenInputFromTags(FeaturesContainer);
    },

    SyncBackgroundFeatures(BackgroundName: string): void {
        const FeaturesContainer = document.querySelector('.TagInputContainer[data-category="Features"]');
        if (!FeaturesContainer) {
            return;
        }

        const ExistingBackgroundTags = FeaturesContainer.querySelectorAll('.TagItem[data-source-id="Background"]');
        for (const CurrentTag of Array.from(ExistingBackgroundTags)) {
            if (CurrentTag.getAttribute("data-manually-added") === "true") {
                CurrentTag.removeAttribute("data-source-id");
                CurrentTag.setAttribute("data-feature-source", "Custom");
            } else {
                CurrentTag.remove();
            }
        }

        if (BackgroundName && (typeof RulesDataStore !== "undefined")) {
            const CanonicalBackground = RulesDataStore.FindCanonicalMatch("Backgrounds", BackgroundName) ?? BackgroundName;
            const Features            = RulesDataStore.GetBackgroundFeatures(CanonicalBackground);
            for (const Feature of Features) {
                this.AddTagToContainer(FeaturesContainer, "Features", Feature, "Feat", "Background", null, false);
            }
        }

        this.UpdateHiddenInputFromTags(FeaturesContainer);
    },

    SyncClassFeatures(): void {
        const FeaturesContainer = document.querySelector('.TagInputContainer[data-category="Features"]');
        if (!FeaturesContainer) {
            return;
        }

        const ExistingClassTags = FeaturesContainer.querySelectorAll('.TagItem[data-feature-source="Class"]');
        for (const CurrentTag of Array.from(ExistingClassTags)) {
            if (CurrentTag.getAttribute("data-manually-added") === "true") {
                CurrentTag.removeAttribute("data-source-id");
                CurrentTag.removeAttribute("data-source-level");
                CurrentTag.setAttribute("data-feature-source", "Custom");
            } else {
                CurrentTag.remove();
            }
        }

        const ContainerList = document.getElementById("CharacterSheetClassContainerList");
        if ((!ContainerList) || (typeof RulesDataStore === "undefined")) {
            this.UpdateHiddenInputFromTags(FeaturesContainer);
            return;
        }

        const ClassContainers = ContainerList.querySelectorAll(".ClassContainer");
        for (const Container of Array.from(ClassContainers)) {
            const NameInput     = Container.querySelector(".ClassInputName") as HTMLInputElement | null;
            const SubclassInput = Container.querySelector(".ClassInputSubclass") as HTMLInputElement | null;
            const LevelInput    = Container.querySelector(".ClassInputLevel") as HTMLInputElement | null;
            const ClassName     = NameInput ? NameInput.value.trim() : "";
            if (!ClassName) {
                continue;
            }

            const CanonicalClass = RulesDataStore.FindCanonicalMatch("Classes", ClassName) ?? ClassName;
            const LevelNumber    = LevelInput ? (parseInt(LevelInput.value, 10) || 1) : 1;
            const SubclassName   = SubclassInput ? SubclassInput.value.trim() : "";
            let CanonicalSubclass = "";
            if (SubclassName) {
                const ScopedSubclasses = RulesDataStore.GetSubclassesForClass(CanonicalClass);
                CanonicalSubclass      = RulesDataStore.FindCanonicalMatch(ScopedSubclasses, SubclassName) ?? SubclassName;
            }

            const Features = RulesDataStore.GetClassFeatures(CanonicalClass, LevelNumber, CanonicalSubclass);
            for (const Feature of Features) {
                this.AddTagToContainer(FeaturesContainer, "Features", Feature, "Class", CanonicalClass, LevelNumber, false);
            }
        }

        this.UpdateHiddenInputFromTags(FeaturesContainer);
    },

    InitializeAllTagContainers(ScopeElement: Document | Element = document): void {
        const Containers = ScopeElement.querySelectorAll(".TagInputContainer");
        for (const Container of Array.from(Containers)) {
            this.SyncTagsFromHiddenInput(Container);
        }
    },

    SyncTagsFromHiddenInput(ContainerElement: Element): void {
        const HiddenInput    = ContainerElement.querySelector(".TagHiddenValueInput") as HTMLInputElement | null;
        const TagListElement = ContainerElement.querySelector(".TagList");
        if ((!HiddenInput) || (!TagListElement)) {
            return;
        }

        const RawValue             = HiddenInput.value || "";
        TagListElement.textContent = "";
        if (!RawValue.trim()) {
            return;
        }

        const CategoryName    = ContainerElement.getAttribute("data-category") ?? "";
        const DataHiddenInput = ContainerElement.querySelector(".TagHiddenDataInput") as HTMLInputElement | null;
        const FeaturesDataMap: Record<string, FuzzyFeatureEntry> = {};
        if ((CategoryName === "Features") && DataHiddenInput && DataHiddenInput.value) {
            try {
                const ParsedList = JSON.parse(DataHiddenInput.value) as FuzzyFeatureEntry[];
                for (const Entry of ParsedList) {
                    if (Entry && Entry.Name) {
                        FeaturesDataMap[Entry.Name.toLowerCase()] = Entry;
                    }
                }
            } catch {
            }
        }

        const ValueList = RawValue.split(/[,;\n]/);
        for (const RawItem of ValueList) {
            const CleanItem = RawItem.trim();
            if (CleanItem) {
                const ExistingFeature = FeaturesDataMap[CleanItem.toLowerCase()];
                const ResolvedSource  = ExistingFeature ? (ExistingFeature.SourceType ?? "Custom") : ((CategoryName === "Features") ? this.DetectFeatureSource(CleanItem) : "Custom");
                const SourceID        = ExistingFeature ? (ExistingFeature.SourceName ?? "") : "";
                const SourceLevel     = ExistingFeature ? (ExistingFeature.LevelRequirement ?? null) : null;
                const IsManual        = ExistingFeature ? Boolean(ExistingFeature.IsManual) : false;
                this.AddTagToContainer(ContainerElement, CategoryName, CleanItem, ResolvedSource, SourceID, SourceLevel, IsManual);
            }
        }
    }
};

document.addEventListener("DOMContentLoaded", () => {
    CharacterSheetFuzzySearch.Initialize();
    CharacterSheetFuzzySearch.InitializeAllTagContainers();
});
