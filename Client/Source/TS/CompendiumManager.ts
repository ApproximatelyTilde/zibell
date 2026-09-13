import { CompendiumCache } from "./CompendiumCacheManager.js";
import type {
    MGT2EExtractedFilterGroup,
    MGT2EFilterGroupDef,
    MGT2EFilterOption,
    MGT2EFilterState,
    MGT2EGroupFilterState
} from "./MGT2EListFilter.js";

type CompendiumRecord = Record<string, unknown>;

interface SublistItemRecord {
    Category: string;
    Name: string;
    Source: string;
    Quantity: number;
    CostCredits: number | null;
    PurchaseCostMCr: number | null;
    MassKilograms: number | null;
    Tonnage: number | null;
}

interface SavedSublistRecord {
    ID?: string;
    Name: string;
    IsActive?: boolean;
    Items: SublistItemRecord[];
    UpdatedAt?: string;
}

interface SublistSummary {
    TotalEntries: number;
    TotalUnits: number;
    TotalCredits: number;
    HasAnyCost: boolean;
    UseMCr: boolean;
    CostDisplay: string;
    TotalMassKg: number;
    TotalTonnage: number;
}

interface FullSearchResultItem {
    Category?: string;
    Name?: string;
    Source?: string;
    Snippet?: string;
    BookID?: string;
    ChapterIndex?: number;
}

interface BookReaderGlobalRef {
    ShowLibrary: () => Promise<void>;
    FilterBooks: (Query: string) => void;
    ToggleSort: (Key: string) => void;
    LoadBook: (BookId: string, TargetChapterIndex?: number, TargetHeaderName?: string) => Promise<void>;
    LoadBookAtPage: (BookId: string, TargetPage: number, TargetHeaderName?: string) => Promise<void>;
    RenderChapter: (ChapterIndex: number, TargetHeaderName?: string, TargetPage?: number, ChapterTab?: "text" | "artwork") => void;
    ActiveChapterIndex: number;
    PreviousChapter: () => void;
    NextChapter: () => void;
}

interface HoverGlobalRef {
    Initialize: (RootContainer: HTMLElement | null) => void;
    OpenPopoutWindow: (Category: string, Record: CompendiumRecord) => void;
}

interface ListFilterGlobalRef {
    NormalizeFilterState: (RawState: unknown) => MGT2EFilterState;
    CreateEmptyFilterState: () => MGT2EFilterState;
    CreateDefaultGroupState: () => MGT2EGroupFilterState;
    CloneFilterState: (State: MGT2EFilterState | null | undefined) => MGT2EFilterState;
    GetDefaultFilters: (Category: string) => MGT2EFilterState;
    GetFilterSchema: (Category: string) => MGT2EFilterGroupDef[];
    ComputeRangeBounds: (Category: string, Records: CompendiumRecord[]) => Record<string, { BoundsMin: number; BoundsMax: number; ValidCount: number }>;
    CountGroupStates: (GroupState: MGT2EGroupFilterState | undefined) => { IncludeCount: number; ExcludeCount: number };
    FormatRangeValue: (GroupDef: Pick<MGT2EFilterGroupDef, "Prefix" | "Suffix">, Value: number | null | undefined) => string;
    ExtractFilterGroups: (Category: string, Records: CompendiumRecord[], FilterState: unknown, SourceNameMap?: Record<string, string>) => MGT2EExtractedFilterGroup[];
    GetColumnsForCategory: (Category: string) => { Key: string; Label: string; Width: string }[];
    FilterAndSort: (Records: CompendiumRecord[], SearchQuery: string, ActiveFilters: unknown, SortKey: string | undefined, SortAsc: boolean, Category: string) => CompendiumRecord[];
}

interface ContractGeneratorGlobalRef {
    MountInlineWidget: (HostElement: Element | null) => Promise<void>;
}

declare var MGT2EBookReader: BookReaderGlobalRef;
declare var MGT2EHover: HoverGlobalRef;
declare var MGT2EListFilter: ListFilterGlobalRef;
declare var ContractGenerator: ContractGeneratorGlobalRef | undefined;

export const CompendiumManager = {
    RootContainer                  : null as HTMLElement | null,
    ActiveCategory                 : "Home",
    Datasets                       : {} as Record<string, CompendiumRecord[]>,
    FilteredRecords                : [] as CompendiumRecord[],
    SelectedRecord                 : null as CompendiumRecord | null,
    ActiveStatblockTab             : null as string | null,
    PreferredStatblockTabByCategory: {} as Record<string, string | null>,
    VisibleColumnsByCategory       : {} as Record<string, string[]>,
    SearchQuery                    : "",
    ActiveFilters                  : { CombineMode: "and", Groups: {}, CollapsedGroups: {}, CollapsedNests: {}, HiddenMiniGroups: {} } as MGT2EFilterState,
    ActiveFiltersByCategory        : {} as Record<string, MGT2EFilterState>,
    DraftFilters                   : null as MGT2EFilterState | null,
    ModalSearchQuery               : "",
    SourceDisplayNames             : {} as Record<string, string>,
    FilterPresetsByCategory        : {} as Record<string, Record<string, MGT2EFilterState>>,
    FiltersHidden                  : false,
    STORAGE_KEY_FILTERS            : "MGT2EActiveFiltersByCategory",
    STORAGE_KEY_FILTERS_HIDDEN     : "MGT2EFiltersHidden",
    STORAGE_KEY_PRESETS            : "MGT2EFilterPresetsByCategory",
    STORAGE_KEY_ACTIVE_SUBLIST     : "MGT2EActiveSublist",
    STORAGE_KEY_ACTIVE_SUBLIST_NAME: "MGT2EActiveSublistName",
    STORAGE_KEY_SAVED_SUBLISTS     : "MGT2ESavedSublists",
    SortKey                        : "Name",
    SortAsc                        : true,
    SublistItems                   : [] as SublistItemRecord[],
    ActiveSublistName              : "Active Sublist",
    SavedSublists                  : [] as SavedSublistRecord[],
    SublistServerAuthenticated     : false,
    SublistSyncTimer               : null as number | null,
    OmniSearchTimer                : null as number | null,
    FullSearchQuery                : "",
    FullSearchIncludeBody          : false,
    FullSearchCategories           : [] as string[],
    FullSearchSources              : [] as string[],
    FullSearchTimer                : null as number | null,
    ReaderFontDelta                : 0,
    MinReaderFontDelta             : 0,
    MaxReaderFontDelta             : 4,

    Initialize(ContentDomNode?: HTMLElement | null): void {
        this.RootContainer = ContentDomNode ?? (document.querySelector(".MGT2ECompendiumRoot") as HTMLElement | null);
        if (!this.RootContainer) {
            return;
        }

        MGT2EHover.Initialize(this.RootContainer);
        this.LoadSourceDisplayNames();
        this.LoadPersistedFilterState();
        this.LoadPersistedSublistState();
        this.RestoreReaderZoom();
        this.BindEvents();
        void this.SwitchCategory("Home");
        void this.SyncSublistsFromServer();
    },

    LoadSourceDisplayNames(): void {
        this.SourceDisplayNames = {};
        if (!this.RootContainer) {
            return;
        }

        this.RootContainer.querySelectorAll(".CompendiumSourceBadge[data-source-id]").forEach((Badge) => {
            const SourceId   = Badge.getAttribute("data-source-id");
            const SourceName = Badge.getAttribute("data-source-name");
            if (SourceId && SourceName) {
                this.SourceDisplayNames[SourceId] = SourceName;
            }
        });
    },

    LoadPersistedFilterState(): void {
        try {
            const RawHidden = localStorage.getItem(this.STORAGE_KEY_FILTERS_HIDDEN);
            if (RawHidden !== null) {
                this.FiltersHidden = (RawHidden === "true");
            }

            const HideFiltersBtn = this.RootContainer?.querySelector("#MGT2EHideFiltersButton") as HTMLElement | null;
            if (HideFiltersBtn) {
                HideFiltersBtn.textContent = this.FiltersHidden ? "Show" : "Hide";
                HideFiltersBtn.title       = this.FiltersHidden ? "Show active filters bar" : "Hide active filters bar";
            }
        } catch {
            this.FiltersHidden = false;
        }

        try {
            const RawFilters = localStorage.getItem(this.STORAGE_KEY_FILTERS);
            if (RawFilters) {
                const Parsed = JSON.parse(RawFilters) as unknown;
                if (Parsed && (typeof Parsed === "object")) {
                    Object.entries(Parsed as Record<string, unknown>).forEach(([Cat, State]) => {
                        this.ActiveFiltersByCategory[Cat] = MGT2EListFilter.NormalizeFilterState(State);
                    });
                }
            }
        } catch {
            this.ActiveFiltersByCategory = {};
        }

        try {
            const RawPresets = localStorage.getItem(this.STORAGE_KEY_PRESETS);
            if (RawPresets) {
                const ParsedPresets = JSON.parse(RawPresets) as unknown;
                if (ParsedPresets && (typeof ParsedPresets === "object")) {
                    this.FilterPresetsByCategory = ParsedPresets as Record<string, Record<string, MGT2EFilterState>>;
                }
            }
        } catch {
            this.FilterPresetsByCategory = {};
        }
    },

    PersistFilterState(): void {
        try {
            localStorage.setItem(this.STORAGE_KEY_FILTERS_HIDDEN, String(Boolean(this.FiltersHidden)));
            localStorage.setItem(this.STORAGE_KEY_FILTERS, JSON.stringify(this.ActiveFiltersByCategory ?? {}));
            localStorage.setItem(this.STORAGE_KEY_PRESETS, JSON.stringify(this.FilterPresetsByCategory ?? {}));
        } catch {
        }
    },

    RestoreReaderZoom(): void {
        const SavedValue = Number(localStorage.getItem("MGT2EReaderFontDelta"));
        this.ReaderFontDelta = Number.isInteger(SavedValue)
            ? Math.max(this.MinReaderFontDelta, Math.min(this.MaxReaderFontDelta, SavedValue))
            : 0;
        this.ApplyReaderZoom();
    },

    AdjustReaderZoom(Delta: number): void {
        const NextDelta = Math.max(this.MinReaderFontDelta, Math.min(this.MaxReaderFontDelta, (this.ReaderFontDelta + Delta)));
        if (NextDelta === this.ReaderFontDelta) {
            return;
        }

        this.ReaderFontDelta = NextDelta;
        localStorage.setItem("MGT2EReaderFontDelta", String(this.ReaderFontDelta));
        this.ApplyReaderZoom();
    },

    ApplyReaderZoom(): void {
        if (!this.RootContainer) {
            return;
        }

        this.RootContainer.style.setProperty("--ReaderFontDelta", `${this.ReaderFontDelta}rem`);
        this.RootContainer.querySelectorAll<HTMLButtonElement>(".MGT2EZoomOutButton").forEach((ButtonElement) => {
            ButtonElement.disabled = (this.ReaderFontDelta <= this.MinReaderFontDelta);
        });
        this.RootContainer.querySelectorAll<HTMLButtonElement>(".MGT2EZoomInButton").forEach((ButtonElement) => {
            ButtonElement.disabled = (this.ReaderFontDelta >= this.MaxReaderFontDelta);
        });
    },

    BindEvents(): void {
        const Root = this.RootContainer;
        if (!Root) {
            return;
        }

        const NavRow = Root.querySelector("#MGT2ENavTabsRow");
        if (NavRow) {
            NavRow.addEventListener("click", (Ev: Event) => {
                const Target = Ev.target;
                if (!(Target instanceof Element)) {
                    return;
                }

                const Btn = Target.closest(".MGT2ENavTab");
                if (Btn) {
                    void this.SwitchCategory(Btn.getAttribute("data-category") ?? "Home");
                }
            });
            NavRow.addEventListener("wheel", (Ev: Event) => {
                const WheelEv = Ev as WheelEvent;
                if ((NavRow.scrollWidth > NavRow.clientWidth) && (WheelEv.deltaY !== 0)) {
                    WheelEv.preventDefault();
                    NavRow.scrollLeft += WheelEv.deltaY;
                }
            }, { passive: false });
        }

        const FullSearchInput = Root.querySelector("#MGT2EFullSearchInput") as HTMLInputElement | null;
        if (FullSearchInput) {
            FullSearchInput.addEventListener("input", () => {
                this.FullSearchQuery = FullSearchInput.value;
                if (this.FullSearchTimer !== null) {
                    window.clearTimeout(this.FullSearchTimer);
                }

                this.FullSearchTimer = window.setTimeout(() => { void this.RunFullSearch(); }, 220);
            });
            FullSearchInput.addEventListener("keydown", (Ev: KeyboardEvent) => {
                if (Ev.key === "Enter") {
                    Ev.preventDefault();
                    if (this.FullSearchTimer !== null) {
                        window.clearTimeout(this.FullSearchTimer);
                    }

                    this.FullSearchQuery = FullSearchInput.value;
                    void this.RunFullSearch();
                }
            });
        }

        const FullSearchBtn = Root.querySelector("#MGT2EFullSearchSubmitButton");
        if (FullSearchBtn) {
            FullSearchBtn.addEventListener("click", () => {
                if (FullSearchInput) {
                    this.FullSearchQuery = FullSearchInput.value;
                }

                void this.RunFullSearch();
            });
        }

        const FullSearchBodyToggle = Root.querySelector("#MGT2EFullSearchBodyToggle") as HTMLInputElement | null;
        if (FullSearchBodyToggle) {
            FullSearchBodyToggle.addEventListener("change", () => {
                this.FullSearchIncludeBody = Boolean(FullSearchBodyToggle.checked);
                void this.RunFullSearch();
            });
        }

        const FullSearchResetBtn = Root.querySelector("#MGT2EFullSearchResetButton");
        if (FullSearchResetBtn) {
            FullSearchResetBtn.addEventListener("click", () => {
                this.FullSearchQuery       = "";
                this.FullSearchIncludeBody = false;
                this.FullSearchCategories  = [];
                this.FullSearchSources     = [];
                if (FullSearchInput) FullSearchInput.value = "";
                if (FullSearchBodyToggle) FullSearchBodyToggle.checked = false;
                this.RenderFullSearchFacets();
                void this.RunFullSearch();
            });
        }

        const FullSearchCatBox = Root.querySelector("#MGT2EFullSearchCategoryFilters");
        if (FullSearchCatBox) {
            FullSearchCatBox.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const Pill = Ev.target.closest(".MGT2ESearchFacetPill");
                const Cat  = Pill?.getAttribute("data-facet-value");
                if (!Cat) return;
                const Idx = this.FullSearchCategories.indexOf(Cat);
                if (Idx >= 0) this.FullSearchCategories.splice(Idx, 1);
                else this.FullSearchCategories.push(Cat);
                this.RenderFullSearchFacets();
                void this.RunFullSearch();
            });
        }

        const FullSearchSrcBox = Root.querySelector("#MGT2EFullSearchSourceFilters");
        if (FullSearchSrcBox) {
            FullSearchSrcBox.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const Pill = Ev.target.closest(".MGT2ESearchFacetPill");
                const Src  = Pill?.getAttribute("data-facet-value");
                if (!Src) return;
                const Idx = this.FullSearchSources.indexOf(Src);
                if (Idx >= 0) this.FullSearchSources.splice(Idx, 1);
                else this.FullSearchSources.push(Src);
                this.RenderFullSearchFacets();
                void this.RunFullSearch();
            });
        }

        const FullSearchList = Root.querySelector("#MGT2EFullSearchResultsList");
        if (FullSearchList) {
            FullSearchList.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const Row = Ev.target.closest(".MGT2EFullSearchResultRow");
                if (!Row) return;
                const Cat     = Row.getAttribute("data-category") ?? "";
                const Name    = Row.getAttribute("data-name") ?? "";
                const Source  = Row.getAttribute("data-source") ?? undefined;
                const BookId  = Row.getAttribute("data-book-id");
                const ChapIdx = Row.getAttribute("data-chapter-index");
                if ((Cat === "Books") && BookId) {
                    void this.SwitchCategory("Books").then(() => {
                        void MGT2EBookReader.LoadBook(BookId, Number(ChapIdx) || 0);
                    });
                    return;
                }

                void this.OpenEntity(Cat, Name, Source);
            });
        }

        const HomeStage = Root.querySelector("#MGT2EHomeStage");
        if (HomeStage) {
            HomeStage.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const Tile = Ev.target.closest(".MGT2EHomeTile");
                if (Tile) {
                    void this.SwitchCategory(Tile.getAttribute("data-category") ?? "Home");
                }
            });
        }

        const FilterModalBtn = Root.querySelector("#MGT2EFilterModalButton");
        if (FilterModalBtn) {
            FilterModalBtn.addEventListener("click", () => {
                this.OpenFilterOptionsWindow();
            });
        }

        const HideFiltersBtn = Root.querySelector("#MGT2EHideFiltersButton") as HTMLElement | null;
        if (HideFiltersBtn) {
            HideFiltersBtn.addEventListener("click", () => {
                this.FiltersHidden         = !this.FiltersHidden;
                HideFiltersBtn.textContent = this.FiltersHidden ? "Show" : "Hide";
                HideFiltersBtn.title       = this.FiltersHidden ? "Show active filters bar" : "Hide active filters bar";
                this.PersistFilterState();
                this.RenderFilterChips();
            });
        }

        const ListSearch = Root.querySelector("#MGT2EListSearchInput") as HTMLInputElement | null;
        if (ListSearch) {
            ListSearch.addEventListener("input", () => {
                this.SearchQuery = ListSearch.value;
                this.RefreshList();
            });
        }

        const ResetBtn = Root.querySelector("#MGT2EFilterResetButton") as HTMLElement | null;
        if (ResetBtn) {
            ResetBtn.title = "Reset filters to defaults (Shift+Click to clear all)";
            ResetBtn.addEventListener("click", (Ev: Event) => {
                const MouseEv    = Ev as MouseEvent;
                this.SearchQuery = "";
                if (ListSearch) ListSearch.value = "";
                this.ActiveFilters = MouseEv.shiftKey
                    ? MGT2EListFilter.CreateEmptyFilterState()
                    : MGT2EListFilter.GetDefaultFilters(this.ActiveCategory);
                this.ActiveFiltersByCategory[this.ActiveCategory] = this.ActiveFilters;
                this.PersistFilterState();
                this.RefreshList();
                this.SyncOpenFilterModal();
            });
        }

        const FilterChips = Root.querySelector("#MGT2EFilterChipsRow");
        if (FilterChips) {
            FilterChips.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const Chip = Ev.target.closest(".MGT2EFilterChip");
                if (!Chip) return;
                const ChipKind = Chip.getAttribute("data-chip-kind") ?? "pill";
                const GroupKey = Chip.getAttribute("data-filter-group");
                const Val      = Chip.getAttribute("data-filter-value");
                const GroupObj = GroupKey ? this.ActiveFilters.Groups[GroupKey] : undefined;

                if (ChipKind === "combine") {
                    this.ActiveFilters.CombineMode = "and";
                } else if ((ChipKind === "group-combine") && GroupObj) {
                    GroupObj.CombineInclude = "or";
                    GroupObj.CombineExclude = "or";
                    GroupObj.CombineGroupAs = "and";
                } else if ((ChipKind === "range") && GroupObj) {
                    GroupObj.Min = null;
                    GroupObj.Max = null;
                } else if (GroupObj && Val && GroupObj.States) {
                    delete GroupObj.States[Val];
                }

                this.ActiveFiltersByCategory[this.ActiveCategory] = this.ActiveFilters;
                this.PersistFilterState();
                this.RefreshList();
                this.SyncOpenFilterModal();
            });
        }

        const HeaderRow = Root.querySelector("#MGT2EListHeaderRow");
        if (HeaderRow) {
            HeaderRow.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const ColBtn = Ev.target.closest(".MGT2EListSortCol");
                const Key    = ColBtn?.getAttribute("data-sort-key");
                if (!Key) return;
                if (this.SortKey === Key) {
                    this.SortAsc = !this.SortAsc;
                } else {
                    this.SortKey = Key;
                    this.SortAsc = true;
                }

                this.RefreshList();
            });
        }

        const ListScroll = Root.querySelector("#MGT2EListItemsScroll");
        if (ListScroll) {
            ListScroll.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const Row = Ev.target.closest(".MGT2EListRow");
                if (!Row) return;
                const Idx = Number(Row.getAttribute("data-index"));
                const Rec = this.FilteredRecords[Idx];
                if ((!Number.isNaN(Idx)) && Rec) {
                    this.SelectRecord(Rec);
                }
            });
            ListScroll.addEventListener("keydown", (Ev: Event) => {
                const KeyEv = Ev as KeyboardEvent;
                if ((KeyEv.key !== "ArrowDown") && (KeyEv.key !== "ArrowUp")) return;
                KeyEv.preventDefault();
                if (this.FilteredRecords.length === 0) return;
                const CurrentIdx = this.SelectedRecord ? this.FilteredRecords.indexOf(this.SelectedRecord) : -1;
                const NextIdx    = (KeyEv.key === "ArrowDown")
                    ? Math.min((this.FilteredRecords.length - 1), (CurrentIdx + 1))
                    : Math.max(0, (CurrentIdx - 1));
                const NextRec = this.FilteredRecords[NextIdx];
                if (NextRec) {
                    this.SelectRecord(NextRec);
                }
            });
        }

        const StatblockTabs = Root.querySelector("#MGT2EStatblockTabs");
        if (StatblockTabs) {
            StatblockTabs.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const TabBtn = Ev.target.closest(".TabButton");
                if (!TabBtn) return;
                this.ActiveStatblockTab                                 = TabBtn.getAttribute("data-tab-key");
                this.PreferredStatblockTabByCategory[this.ActiveCategory] = this.ActiveStatblockTab;
                this.RenderSelectedRecord();
            });
            StatblockTabs.addEventListener("wheel", (Ev: Event) => {
                const WheelEv = Ev as WheelEvent;
                if ((StatblockTabs.scrollWidth > StatblockTabs.clientWidth) && (WheelEv.deltaY !== 0)) {
                    WheelEv.preventDefault();
                    StatblockTabs.scrollLeft += WheelEv.deltaY;
                }
            }, { passive: false });
        }

        const SublistAddBtn = Root.querySelector("#MGT2ESublistAddButton");
        if (SublistAddBtn) {
            SublistAddBtn.addEventListener("click", (Ev: Event) => {
                this.AdjustPinSelected((Ev as MouseEvent).shiftKey ? 5 : 1);
            });
        }

        const SublistSubBtn = Root.querySelector("#MGT2ESublistSubButton");
        if (SublistSubBtn) {
            SublistSubBtn.addEventListener("click", (Ev: Event) => {
                this.AdjustPinSelected((Ev as MouseEvent).shiftKey ? -5 : -1);
            });
        }

        Root.addEventListener("keydown", (Ev: KeyboardEvent) => {
            const TargetEl = Ev.target as HTMLElement | null;
            const Tag      = TargetEl?.tagName?.toUpperCase() ?? "";
            if ((Tag === "INPUT") || (Tag === "TEXTAREA") || (Tag === "SELECT") || Boolean(TargetEl?.isContentEditable)) {
                return;
            }

            if (((Ev.key === "p") || (Ev.key === "P")) && (!Ev.ctrlKey) && (!Ev.metaKey) && (!Ev.altKey)) {
                if ((this.ActiveCategory !== "Home") && (this.ActiveCategory !== "Books") && (this.ActiveCategory !== "Search") && this.SelectedRecord) {
                    Ev.preventDefault();
                    this.AdjustPinSelected((Ev.key === "P") ? -1 : 1);
                }
            }
        });

        const PopoutBtn = Root.querySelector("#MGT2EPopoutButton");
        if (PopoutBtn) {
            PopoutBtn.addEventListener("click", () => {
                if (this.SelectedRecord) {
                    MGT2EHover.OpenPopoutWindow(this.ActiveCategory, this.SelectedRecord);
                }
            });
        }

        const SublistNewBtn = Root.querySelector("#MGT2ESublistNewButton");
        if (SublistNewBtn) {
            SublistNewBtn.addEventListener("click", () => { this.CreateSublist(); });
        }

        const SublistSaveBtn = Root.querySelector("#MGT2ESublistSaveButton");
        if (SublistSaveBtn) {
            SublistSaveBtn.addEventListener("click", () => { this.OpenSublistManagerWindow("save"); });
        }

        const SublistLoadBtn = Root.querySelector("#MGT2ESublistLoadButton");
        if (SublistLoadBtn) {
            SublistLoadBtn.addEventListener("click", () => { this.OpenSublistManagerWindow("load"); });
        }

        const SublistDownloadBtn = Root.querySelector("#MGT2ESublistDownloadButton");
        if (SublistDownloadBtn) {
            SublistDownloadBtn.addEventListener("click", () => { this.DownloadSublistJSON(); });
        }

        const SublistUploadBtn = Root.querySelector("#MGT2ESublistUploadButton");
        const SublistFileInput = Root.querySelector("#MGT2ESublistFileInput") as HTMLInputElement | null;
        if (SublistUploadBtn && SublistFileInput) {
            SublistUploadBtn.addEventListener("click", () => {
                SublistFileInput.value = "";
                SublistFileInput.click();
            });
            SublistFileInput.addEventListener("change", () => {
                const File = SublistFileInput.files?.[0];
                if (File) {
                    this.UploadSublistJSON(File);
                }
            });
        }

        const SublistClear = Root.querySelector("#MGT2ESublistClearButton");
        if (SublistClear) {
            SublistClear.addEventListener("click", () => {
                this.SublistItems = [];
                this.PersistSublistState();
                this.RenderSublist();
            });
        }

        const SublistItems = Root.querySelector("#MGT2ESublistItems");
        if (SublistItems) {
            SublistItems.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const MouseEv  = Ev as MouseEvent;
                const MinusBtn = Ev.target.closest(".MGT2ESublistQtyMinus");
                if (MinusBtn) {
                    this.AdjustSublistItemQuantity(Number(MinusBtn.getAttribute("data-sublist-idx")), MouseEv.shiftKey ? -5 : -1);
                    return;
                }

                const PlusBtn = Ev.target.closest(".MGT2ESublistQtyPlus");
                if (PlusBtn) {
                    this.AdjustSublistItemQuantity(Number(PlusBtn.getAttribute("data-sublist-idx")), MouseEv.shiftKey ? 5 : 1);
                    return;
                }

                const RemoveBtn = Ev.target.closest(".MGT2ESublistRemove");
                if (RemoveBtn) {
                    this.SublistItems.splice(Number(RemoveBtn.getAttribute("data-sublist-idx")), 1);
                    this.PersistSublistState();
                    this.RenderSublist();
                    return;
                }

                if (Ev.target.closest(".MGT2ESublistQtyInput")) {
                    return;
                }

                const ItemBtn = Ev.target.closest(".MGT2ESublistRow");
                if (ItemBtn) {
                    void this.OpenEntity(
                        ItemBtn.getAttribute("data-category") ?? "",
                        ItemBtn.getAttribute("data-name") ?? "",
                        ItemBtn.getAttribute("data-source") ?? undefined
                    );
                }
            });
            SublistItems.addEventListener("change", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const QtyInput = Ev.target.closest(".MGT2ESublistQtyInput") as HTMLInputElement | null;
                if (!QtyInput) return;
                const Idx    = Number(QtyInput.getAttribute("data-sublist-idx"));
                const Parsed = parseInt(QtyInput.value, 10);
                const Target = this.SublistItems[Idx];
                if (!Target) return;
                if (Number.isNaN(Parsed) || (Parsed <= 0)) {
                    this.SublistItems.splice(Idx, 1);
                } else {
                    Target.Quantity = Parsed;
                }

                this.PersistSublistState();
                this.RenderSublist();
            });
        }

        const BookBackBtn = Root.querySelector("#MGT2EBookBackButton");
        if (BookBackBtn) {
            BookBackBtn.addEventListener("click", () => { void MGT2EBookReader.ShowLibrary(); });
        }

        const BookSearchInput = Root.querySelector("#MGT2EBookSearchInput") as HTMLInputElement | null;
        if (BookSearchInput) {
            BookSearchInput.addEventListener("input", () => { MGT2EBookReader.FilterBooks(BookSearchInput.value); });
        }

        const BookHeaderRow = Root.querySelector("#MGT2EBookListHeaderRow");
        if (BookHeaderRow) {
            BookHeaderRow.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const ColBtn = Ev.target.closest(".MGT2EListSortCol");
                if (ColBtn) {
                    MGT2EBookReader.ToggleSort(ColBtn.getAttribute("data-sort-key") ?? "Name");
                }
            });
        }

        const TocScroll = Root.querySelector("#MGT2EBookTocScroll");
        if (TocScroll) {
            TocScroll.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const BookBtn = Ev.target.closest(".MGT2EBookListEntry");
                if (BookBtn) {
                    void MGT2EBookReader.LoadBook(BookBtn.getAttribute("data-book-id") ?? "CRB", 0);
                    return;
                }

                const Btn = Ev.target.closest(".MGT2EBookTocChapter");
                if (Btn) {
                    MGT2EBookReader.RenderChapter(Number(Btn.getAttribute("data-chapter-index")));
                }
            });
        }

        const BookChapterTabs = Root.querySelector("#MGT2EBookChapterTabs");
        if (BookChapterTabs) {
            BookChapterTabs.addEventListener("click", (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const TabBtn = Ev.target.closest(".TabButton");
                const TabKey = TabBtn?.getAttribute("data-chapter-tab");
                if ((TabKey === "text") || (TabKey === "artwork")) {
                    MGT2EBookReader.RenderChapter(MGT2EBookReader.ActiveChapterIndex, undefined, undefined, TabKey);
                }
            });
        }

        Root.addEventListener("click", (Ev: MouseEvent) => {
            if (!(Ev.target instanceof Element)) return;
            if (Ev.target.closest(".MGT2EZoomInButton")) {
                this.AdjustReaderZoom(1);
                return;
            }

            if (Ev.target.closest(".MGT2EZoomOutButton")) {
                this.AdjustReaderZoom(-1);
            }
        });

        const OmniInput   = Root.querySelector("#CompendiumOmniSearchInput") as HTMLInputElement | null;
        const OmniResults = Root.querySelector("#CompendiumOmniSearchResults") as HTMLElement | null;
        if (OmniInput && OmniResults) {
            OmniInput.addEventListener("input", () => {
                if (this.OmniSearchTimer !== null) {
                    window.clearTimeout(this.OmniSearchTimer);
                }

                const Q = OmniInput.value.trim();
                if (Q.length < 2) {
                    OmniResults.classList.add("HiddenElement");
                    return;
                }

                this.OmniSearchTimer = window.setTimeout(() => { void this.RunOmniSearch(Q); }, 180);
            });
            OmniInput.addEventListener("keydown", (Ev: KeyboardEvent) => {
                if (Ev.key === "Enter") {
                    Ev.preventDefault();
                    OmniResults.classList.add("HiddenElement");
                    this.FullSearchQuery = OmniInput.value.trim();
                    void this.SwitchCategory("Search");
                }
            });
            OmniResults.addEventListener("click", (Ev: MouseEvent) => {
                if (!(Ev.target instanceof Element)) return;
                if (Ev.target.closest(".MGT2EOmniViewAllButton")) {
                    OmniResults.classList.add("HiddenElement");
                    this.FullSearchQuery = OmniInput.value.trim();
                    void this.SwitchCategory("Search");
                    return;
                }

                const Row = Ev.target.closest(".MGT2EOmniResultItem");
                if (!Row) return;
                OmniResults.classList.add("HiddenElement");
                OmniInput.value = "";
                void this.OpenEntity(Row.getAttribute("data-category") ?? "", Row.getAttribute("data-name") ?? "");
            });
            document.addEventListener("click", (Ev: MouseEvent) => {
                if ((!(Ev.target instanceof Element)) || (!Ev.target.closest(".MGT2EOmniSearchWrapper"))) {
                    OmniResults.classList.add("HiddenElement");
                }
            });
        }

        Root.addEventListener("keydown", (Ev: KeyboardEvent) => {
            if ((Ev.key !== "Enter") || (!(Ev.target instanceof Element))) return;
            const DmInput = Ev.target.closest(".MGT2ETableDmInput");
            if (!DmInput) return;
            Ev.preventDefault();
            const DiceHeader = DmInput.closest(".MGT2EDiceHeader");
            const TableEl    = DmInput.closest("table");
            const RollExpr   = DiceHeader?.getAttribute("data-roll-expr");
            if (TableEl && RollExpr) {
                this.RollTableElement(TableEl, RollExpr, DiceHeader);
            }
        });

        Root.addEventListener("click", (Ev: MouseEvent) => {
            if (!(Ev.target instanceof Element)) return;
            const RefLink = Ev.target.closest(".MGT2ERefLink");
            if (RefLink) {
                void this.OpenEntity(
                    RefLink.getAttribute("data-hover-category") ?? "",
                    RefLink.getAttribute("data-hover-name") ?? "",
                    RefLink.getAttribute("data-hover-source") ?? undefined
                );
                return;
            }

            const BookLink = Ev.target.closest(".MGT2EBookLink");
            if (BookLink) {
                const BookId   = BookLink.getAttribute("data-book-id") ?? "CRB";
                const Chap     = BookLink.getAttribute("data-chapter") ?? "";
                const Hdr      = BookLink.getAttribute("data-header") ?? "";
                const PageAttr = BookLink.getAttribute("data-page") ?? "";
                const PageNum  = PageAttr ? Number(PageAttr) : NaN;
                void this.SwitchCategory("Books", true).then(() => {
                    if (Number.isFinite(PageNum) && (PageNum > 0)) {
                        void MGT2EBookReader.LoadBookAtPage(BookId, PageNum, Hdr);
                    } else {
                        const ChapIdx = (Chap && (!Number.isNaN(Number(Chap)))) ? Number(Chap) : 0;
                        void MGT2EBookReader.LoadBook(BookId, ChapIdx, Hdr);
                    }
                });
                return;
            }

            if (Ev.target.closest(".MGT2ETableDmInput")) {
                return;
            }

            const DiceHeader = Ev.target.closest(".MGT2EDiceHeader");
            if (DiceHeader) {
                const TableEl  = DiceHeader.closest("table");
                const RollExpr = DiceHeader.getAttribute("data-roll-expr");
                if (TableEl && RollExpr) {
                    this.RollTableElement(TableEl, RollExpr, DiceHeader);
                }

                return;
            }

            const DiceBtn = Ev.target.closest(".MGT2EDiceLink");
            if (DiceBtn) {
                this.RollDiceButton(DiceBtn);
                return;
            }

            if (Ev.target.closest("#MGT2EUwpRandomiseButton")) {
                const UwpInput = Root.querySelector("#MGT2EUwpInput") as HTMLInputElement | null;
                const UwpOut   = Root.querySelector("#MGT2EUwpOutput");
                if (UwpInput) {
                    UwpInput.value = MGT2ERenderer.GenerateRandomUwp();
                    if (UwpOut) {
                        HTMLSanitizer.SetHTML(UwpOut, MGT2ERenderer.DecodeUwpString(UwpInput.value));
                    }
                }

                return;
            }

            if (Ev.target.closest("#MGT2EUwpDecodeButton")) {
                const UwpInput = Root.querySelector("#MGT2EUwpInput") as HTMLInputElement | null;
                const UwpOut   = Root.querySelector("#MGT2EUwpOutput");
                if (UwpInput && UwpOut) {
                    HTMLSanitizer.SetHTML(UwpOut, MGT2ERenderer.DecodeUwpString(UwpInput.value));
                }
            }
        });
    },

    async SwitchCategory(Category: string, SkipShowLibrary = false): Promise<void> {
        this.ActiveCategory = Category;
        this.SearchQuery    = "";
        const SavedFilters  = this.ActiveFiltersByCategory[Category];
        if (SavedFilters) {
            this.ActiveFilters = MGT2EListFilter.NormalizeFilterState(SavedFilters);
        } else {
            this.ActiveFilters = MGT2EListFilter.GetDefaultFilters(Category);
            if ((Category !== "Home") && (Category !== "Books")) {
                this.ActiveFiltersByCategory[Category] = this.ActiveFilters;
            }
        }

        this.SortKey = "Name";
        this.SortAsc = true;

        const Root       = this.RootContainer;
        const ListSearch = Root?.querySelector("#MGT2EListSearchInput") as HTMLInputElement | null;
        if (ListSearch) ListSearch.value = "";
        if (!Root) return;

        Root.querySelectorAll(".MGT2ENavTab").forEach((Btn) => {
            Btn.classList.toggle("ActiveTab", (Btn.getAttribute("data-category") === Category));
        });

        const HomeStage       = Root.querySelector("#MGT2EHomeStage");
        const SplitWorkspace  = Root.querySelector("#MGT2ESplitWorkspace");
        const BookWorkspace   = Root.querySelector("#MGT2EBookReaderWorkspace");
        const SearchWorkspace = Root.querySelector("#MGT2ESearchWorkspace");

        if (Category === "Home") {
            HomeStage?.classList.remove("HiddenElement");
            SplitWorkspace?.classList.add("HiddenElement");
            BookWorkspace?.classList.add("HiddenElement");
            SearchWorkspace?.classList.add("HiddenElement");
            return;
        }

        if (Category === "Books") {
            HomeStage?.classList.add("HiddenElement");
            SplitWorkspace?.classList.add("HiddenElement");
            SearchWorkspace?.classList.add("HiddenElement");
            BookWorkspace?.classList.remove("HiddenElement");
            if (!SkipShowLibrary) {
                await MGT2EBookReader.ShowLibrary();
            }

            return;
        }

        if (Category === "Search") {
            HomeStage?.classList.add("HiddenElement");
            SplitWorkspace?.classList.add("HiddenElement");
            BookWorkspace?.classList.add("HiddenElement");
            SearchWorkspace?.classList.remove("HiddenElement");
            const FullInput = Root.querySelector("#MGT2EFullSearchInput") as HTMLInputElement | null;
            if (FullInput) FullInput.value = this.FullSearchQuery || "";
            this.RenderFullSearchFacets();
            await this.RunFullSearch();
            FullInput?.focus();
            return;
        }

        HomeStage?.classList.add("HiddenElement");
        BookWorkspace?.classList.add("HiddenElement");
        SearchWorkspace?.classList.add("HiddenElement");
        SplitWorkspace?.classList.remove("HiddenElement");

        await this.EnsureCategoryLoaded(Category);
        this.RenderFilterChips();
        this.RefreshList();
        const FirstRec = this.FilteredRecords[0];
        if (FirstRec) {
            this.SelectRecord(FirstRec);
        } else {
            this.SelectedRecord = null;
            this.RenderSelectedRecord();
        }
    },

    async EnsureCategoryLoaded(Category: string): Promise<CompendiumRecord[]> {
        const Existing = this.Datasets[Category];
        if (Existing) {
            return Existing;
        }

        try {
            const CanonicalCategory = CompendiumCache.ResolveCategoryName(String(Category));
            const Payload           = await CompendiumCache.GetJSON<{ Records?: CompendiumRecord[] }>(`MGT2E/Datasets/${encodeURIComponent(CanonicalCategory)}.json`);
            if (Payload) {
                this.Datasets[Category] = (Payload.Records ?? []).map((R) => MGT2ERenderer.NormalizeRecord(R));
                this.HydrateSublistMetadata(Category);
                return this.Datasets[Category] ?? [];
            }
        } catch {
            this.Datasets[Category] = [];
        }

        return [];
    },

    RenderFilterChips(): void {
        const Container = this.RootContainer?.querySelector("#MGT2EFilterChipsRow");
        if (!Container) return;

        const Records   = this.Datasets[this.ActiveCategory] ?? [];
        const NormState = MGT2EListFilter.NormalizeFilterState(this.ActiveFilters);
        if (this.FiltersHidden || (Records.length === 0)) {
            Container.textContent = "";
            Container.classList.add("HiddenElement");
            return;
        }

        const Schema           = MGT2EListFilter.GetFilterSchema(this.ActiveCategory);
        const BoundsByGroup    = MGT2EListFilter.ComputeRangeBounds(this.ActiveCategory, Records);
        const HiddenMiniGroups = NormState.HiddenMiniGroups ?? {};
        const ChipsHtml: string[] = [];

        if (NormState.CombineMode && (NormState.CombineMode !== "and")) {
            ChipsHtml.push(
                '<button type="button" class="MGT2EFilterChip IncludeChip" data-chip-kind="combine" title="Reset global combine mode to AND">' +
                `Combine: ${MGT2ERenderer.EscapeHTML(NormState.CombineMode.toUpperCase())} &times;</button>`
            );
        }

        Schema.forEach((Def) => {
            if (HiddenMiniGroups[Def.GroupKey]) return;
            const GroupState = NormState.Groups[Def.GroupKey];
            if (!GroupState) return;

            if (Def.FilterType === "Range") {
                const Bounds = BoundsByGroup[Def.GroupKey];
                if (!Bounds) return;
                const HasMin = (GroupState.Min !== null) && (GroupState.Min > Bounds.BoundsMin);
                const HasMax = (GroupState.Max !== null) && (GroupState.Max < Bounds.BoundsMax);
                if ((!HasMin) && (!HasMax)) return;
                const EffMin    = HasMin ? GroupState.Min : Bounds.BoundsMin;
                const EffMax    = HasMax ? GroupState.Max : Bounds.BoundsMax;
                const LabelText = `${Def.GroupLabel}: ${MGT2EListFilter.FormatRangeValue(Def, EffMin)} - ${MGT2EListFilter.FormatRangeValue(Def, EffMax)}`;
                ChipsHtml.push(
                    `<button type="button" class="MGT2EFilterChip IncludeChip" data-chip-kind="range" data-filter-group="${MGT2ERenderer.EscapeHTML(Def.GroupKey)}" title="Reset range">` +
                    `${MGT2ERenderer.EscapeHTML(LabelText)} &times;</button>`
                );
                return;
            }

            const HasCustomCombine = (GroupState.CombineInclude !== "or") || (GroupState.CombineExclude !== "or") || ((NormState.CombineMode === "custom") && (GroupState.CombineGroupAs === "or"));
            if (HasCustomCombine) {
                const Parts: string[] = [];
                if (GroupState.CombineInclude !== "or") Parts.push(`In:${GroupState.CombineInclude.toUpperCase()}`);
                if (GroupState.CombineExclude !== "or") Parts.push(`Ex:${GroupState.CombineExclude.toUpperCase()}`);
                if ((NormState.CombineMode === "custom") && (GroupState.CombineGroupAs === "or")) Parts.push("Grp:OR");
                ChipsHtml.push(
                    `<button type="button" class="MGT2EFilterChip LogicChip" data-chip-kind="group-combine" data-filter-group="${MGT2ERenderer.EscapeHTML(Def.GroupKey)}" title="Reset group logic">` +
                    `${MGT2ERenderer.EscapeHTML(`${Def.GroupLabel} [${Parts.join(" ")}]`)} &times;</button>`
                );
            }

            const DefaultSet = new Set(Def.DefaultSelected ?? []);
            const Entries    = Object.entries(GroupState.States ?? {}).filter(([, StateVal]) => (StateVal === 1) || (StateVal === 2));
            Entries.sort(([KeyA], [KeyB]) => String(KeyA).localeCompare(String(KeyB)));
            Entries.forEach(([Val, StateVal]) => {
                const ModeClass    = (StateVal === 2) ? "ExcludeChip" : "IncludeChip";
                const DefaultClass = ((StateVal === 1) && DefaultSet.has(Val)) ? " DefaultChip" : "";
                const Prefix       = (StateVal === 2) ? "NOT " : "";
                ChipsHtml.push(
                    `<button type="button" class="MGT2EFilterChip ${ModeClass}${DefaultClass}" data-chip-kind="pill" data-filter-group="${MGT2ERenderer.EscapeHTML(Def.GroupKey)}" data-filter-value="${MGT2ERenderer.EscapeHTML(Val)}" title="Remove filter">` +
                    `${MGT2ERenderer.EscapeHTML(`${Def.GroupLabel}: ${Prefix}${Val}`)} &times;</button>`
                );
            });
        });

        if (ChipsHtml.length === 0) {
            Container.textContent = "";
            Container.classList.add("HiddenElement");
            return;
        }

        Container.classList.remove("HiddenElement");
        HTMLSanitizer.SetHTML(Container, ChipsHtml.join(""));
    },

    EnsureDraftGroup(GroupKey: string): MGT2EGroupFilterState {
        if (!this.DraftFilters) {
            this.DraftFilters = MGT2EListFilter.CloneFilterState(this.ActiveFilters);
        }

        let Existing = this.DraftFilters.Groups[GroupKey];
        if (!Existing) {
            Existing                        = MGT2EListFilter.CreateDefaultGroupState();
            this.DraftFilters.Groups[GroupKey] = Existing;
        }

        return Existing;
    },

    NextCombineMode(Current: "or" | "and" | "xor"): "or" | "and" | "xor" {
        if (Current === "or") return "and";
        if (Current === "and") return "xor";
        return "or";
    },

    NextGlobalCombineMode(Current: "and" | "or" | "custom"): "and" | "or" | "custom" {
        if (Current === "and") return "or";
        if (Current === "or") return "custom";
        return "and";
    },

    BuildPillOptionHTML(GroupKey: string, Opt: MGT2EFilterOption, PillState: number | undefined): string {
        const StateVal   = ((PillState === 1) || (PillState === 2)) ? PillState : 0;
        const ZeroClass  = (Opt.FilteredCount === 0) ? " MGT2EFilterOptionZeroMatch" : "";
        const SearchText = `${Opt.DisplayLabel} ${Opt.Value}`.toLowerCase();
        const CountLabel = (Opt.FilteredCount !== Opt.Count) ? `${Opt.FilteredCount}/${Opt.Count}` : String(Opt.Count);
        return `<button type="button" class="Button MGT2EFilterOptionButton${ZeroClass}" data-filter-group="${MGT2ERenderer.EscapeHTML(GroupKey)}" data-filter-value="${MGT2ERenderer.EscapeHTML(Opt.Value)}" data-pill-state="${StateVal}" data-search-text="${MGT2ERenderer.EscapeHTML(SearchText)}" title="Left-click: Include/Exclude/Clear | Right-click: Reverse | Shift+Click: Isolate">` +
            `<span class="MGT2EFilterOptionLabel">${MGT2ERenderer.EscapeHTML(Opt.DisplayLabel)}</span>` +
            `<span class="MGT2EFilterOptionCount">(${MGT2ERenderer.EscapeHTML(CountLabel)})</span></button>`;
    },

    BuildFilterModalHTML(): string {
        const Records     = this.Datasets[this.ActiveCategory] ?? [];
        const Draft       = this.DraftFilters ?? MGT2EListFilter.CloneFilterState(this.ActiveFilters);
        const Groups      = MGT2EListFilter.ExtractFilterGroups(this.ActiveCategory, Records, Draft, this.SourceDisplayNames);
        const CombineMode = Draft.CombineMode ?? "and";
        const Presets     = this.FilterPresetsByCategory[this.ActiveCategory] ?? {};
        const PresetNames = Object.keys(Presets).sort((A, B) => A.localeCompare(B));

        let Html = '<div class="MGT2EFilterModalBody">' +
            '<div class="MGT2EFilterModalActions">' +
            '<div class="MGT2EFilterModalActionsLeft">' +
                `<span class="MGT2EStatblockSubtitle">${MGT2ERenderer.EscapeHTML(this.ActiveCategory)} Filters (${Records.length})</span>` +
                `<input type="text" id="MGT2EFilterModalSearchInput" class="MGT2EListSearchInput MGT2EFilterModalSearchInput" placeholder="Search filters..." autocomplete="off" value="${MGT2ERenderer.EscapeHTML(this.ModalSearchQuery)}" />` +
            "</div>" +
            '<div class="MGT2EFilterModalActionsRight">' +
                `<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalCombineMode" title="Cycle cross-group logic (AND / OR / Custom)">Combine: ${MGT2ERenderer.EscapeHTML(CombineMode.toUpperCase())}</button>` +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalShowAll">Show All</button>' +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalHideAll">Hide All</button>' +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalReset" title="Restore category defaults (Shift+Click to clear all)">Reset</button>' +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalClearAll">Clear All</button>' +
            "</div></div>" +
            '<div class="MGT2EFilterModalPresetsRow">' +
            '<span class="MGT2EFilterPresetLabel">Presets:</span>' +
            '<select id="MGT2EFilterPresetSelect" class="MGT2EFilterPresetSelect"><option value="">-- Select Preset --</option>' +
            PresetNames.map((Name) => `<option value="${MGT2ERenderer.EscapeHTML(Name)}">${MGT2ERenderer.EscapeHTML(Name)}</option>`).join("") +
            "</select>" +
            '<button type="button" class="Button MGT2ESmallButton MGT2EFilterPresetLoadBtn">Load</button>' +
            '<input type="text" id="MGT2EFilterPresetNameInput" class="MGT2EFilterPresetNameInput" placeholder="Preset name..." autocomplete="off" />' +
            '<button type="button" class="Button MGT2ESmallButton MGT2EFilterPresetSaveBtn">Save Preset</button>' +
            '<button type="button" class="Button MGT2ESmallButton MGT2EFilterPresetDeleteBtn">Delete</button>' +
            '</div><div class="MGT2EFilterGroupsScroller">';

        if (Groups.length === 0) {
            Html += '<div class="MGT2EEmptyListMessage">No filter options available for this category.</div>';
        } else {
            Groups.forEach((Grp) => {
                const GroupState      = Draft.Groups[Grp.GroupKey] ?? MGT2EListFilter.CreateDefaultGroupState();
                const IsCollapsed     = Boolean(Draft.CollapsedGroups[Grp.GroupKey]);
                const IsSummaryHidden = Boolean(Draft.HiddenMiniGroups[Grp.GroupKey]);
                const Counts          = MGT2EListFilter.CountGroupStates(GroupState);
                const BoundsMin       = Grp.BoundsMin ?? 0;
                const BoundsMax       = Grp.BoundsMax ?? 0;
                const IsRangeActive   = (Grp.FilterType === "Range") && (((GroupState.Min !== null) && (GroupState.Min > BoundsMin)) || ((GroupState.Max !== null) && (GroupState.Max < BoundsMax)));

                let BadgesHtml = "";
                if (IsCollapsed) {
                    if ((Grp.FilterType === "Range") && IsRangeActive) {
                        BadgesHtml += '<span class="MGT2EFilterSummaryBadgeInclude">1</span>';
                    } else {
                        if (Counts.IncludeCount > 0) BadgesHtml += `<span class="MGT2EFilterSummaryBadgeInclude">${Counts.IncludeCount}</span>`;
                        if (Counts.ExcludeCount > 0) BadgesHtml += `<span class="MGT2EFilterSummaryBadgeExclude">${Counts.ExcludeCount}</span>`;
                    }
                }

                const EscGroup = MGT2ERenderer.EscapeHTML(Grp.GroupKey);
                Html          += `<div class="MGT2EFilterCategoryGroup" data-filter-group="${EscGroup}">` +
                    '<div class="MGT2EFilterCategoryHeader">' +
                    `<div class="MGT2EFilterCategoryTitleWrap"><span class="MGT2EFilterCategoryTitle">${MGT2ERenderer.EscapeHTML(Grp.GroupLabel)}</span>${BadgesHtml}</div>` +
                    '<div class="MGT2EFilterGroupControls">';

                if (CombineMode === "custom") {
                    Html += `<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupCombineAsBtn" data-filter-group="${EscGroup}" title="Combine this group as AND or OR">${(GroupState.CombineGroupAs ?? "and").toUpperCase()}</button>`;
                }

                if (Grp.FilterType === "Pill") {
                    Html += `<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupBulkBtn" data-filter-group="${EscGroup}" data-bulk-action="all" title="Include all (respects search unless Shift held)">All</button>` +
                        `<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupBulkBtn" data-filter-group="${EscGroup}" data-bulk-action="clear" title="Clear group">Clear</button>` +
                        `<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupBulkBtn" data-filter-group="${EscGroup}" data-bulk-action="none" title="Exclude all">None</button>` +
                        `<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupBulkBtn" data-filter-group="${EscGroup}" data-bulk-action="default" title="Restore group default">Default</button>` +
                        `<button type="button" class="Button MGT2ESmallButton MGT2EFilterCombineIncludeBtn" data-filter-group="${EscGroup}" title="Include match mode (OR / AND / XOR)">In:${(GroupState.CombineInclude ?? "or").toUpperCase()}</button>` +
                        `<button type="button" class="Button MGT2ESmallButton MGT2EFilterCombineExcludeBtn" data-filter-group="${EscGroup}" title="Exclude match mode (OR / AND / XOR)">Ex:${(GroupState.CombineExclude ?? "or").toUpperCase()}</button>`;
                } else {
                    Html += `<button type="button" class="Button MGT2ESmallButton MGT2EFilterRangeResetBtn" data-filter-group="${EscGroup}">Reset</button>`;
                }

                Html += `<button type="button" class="Button MGT2ESmallButton MGT2EFilterSummaryToggleBtn${IsSummaryHidden ? " ActiveOption" : ""}" data-filter-group="${EscGroup}" title="Toggle visibility in summary chips bar">${IsSummaryHidden ? "Bar:Off" : "Bar:On"}</button>` +
                    `<button type="button" class="Button MGT2ESmallButton MGT2EFilterCollapseBtn" data-filter-group="${EscGroup}" title="Collapse or expand group">${IsCollapsed ? "[+]" : "[-]"}</button>` +
                    "</div></div>";

                if (!IsCollapsed) {
                    const OptionsList = Grp.Options ?? [];
                    if (Grp.FilterType === "Range") {
                        const EffMin = (GroupState.Min !== null) ? Math.max(BoundsMin, Math.min(BoundsMax, GroupState.Min)) : BoundsMin;
                        const EffMax = (GroupState.Max !== null) ? Math.min(BoundsMax, Math.max(BoundsMin, GroupState.Max)) : BoundsMax;
                        const Step   = Grp.Step ?? 1;
                        Html        += `<div class="MGT2ERangeControlsRow" data-filter-group="${EscGroup}" data-bounds-min="${BoundsMin}" data-bounds-max="${BoundsMax}">` +
                            `<label class="MGT2ERangeLabel">Min: <input type="number" class="MGT2ERangeNumberInput MGT2ERangeMinInput" data-filter-group="${EscGroup}" min="${BoundsMin}" max="${BoundsMax}" step="${Step}" value="${EffMin}" /></label>` +
                            `<input type="range" class="MGT2ERangeSlider MGT2ERangeMinSlider" data-filter-group="${EscGroup}" min="${BoundsMin}" max="${BoundsMax}" step="${Step}" value="${EffMin}" />` +
                            `<input type="range" class="MGT2ERangeSlider MGT2ERangeMaxSlider" data-filter-group="${EscGroup}" min="${BoundsMin}" max="${BoundsMax}" step="${Step}" value="${EffMax}" />` +
                            `<label class="MGT2ERangeLabel">Max: <input type="number" class="MGT2ERangeNumberInput MGT2ERangeMaxInput" data-filter-group="${EscGroup}" min="${BoundsMin}" max="${BoundsMax}" step="${Step}" value="${EffMax}" /></label>` +
                            `<span class="MGT2ERangePreview">${MGT2ERenderer.EscapeHTML(`${MGT2EListFilter.FormatRangeValue(Grp, EffMin)} - ${MGT2EListFilter.FormatRangeValue(Grp, EffMax)}`)}</span>` +
                            "</div>";
                    } else if (Grp.Nests && (Grp.Nests.length > 1)) {
                        Html += '<div class="MGT2EFilterNestHeaderRow">';
                        Grp.Nests.forEach((NestName) => {
                            const FullNestKey = `${Grp.GroupKey}::${NestName}`;
                            const NestHidden  = Boolean(Draft.CollapsedNests[FullNestKey]);
                            Html             += `<button type="button" class="Button MGT2ESmallButton MGT2EFilterNestButton" data-nest-key="${MGT2ERenderer.EscapeHTML(FullNestKey)}">${MGT2ERenderer.EscapeHTML(NestName)} [${NestHidden ? "+" : "-"}]</button>`;
                        });
                        Html += "</div>";
                        Grp.Nests.forEach((NestName) => {
                            const FullNestKey = `${Grp.GroupKey}::${NestName}`;
                            if (Draft.CollapsedNests[FullNestKey]) return;
                            const NestOpts = OptionsList.filter((Opt) => Opt.NestKey === NestName);
                            if (NestOpts.length === 0) return;
                            Html += `<div class="MGT2EFilterNestSection" data-nest-key="${MGT2ERenderer.EscapeHTML(FullNestKey)}"><div class="MGT2EFilterNestTitle">${MGT2ERenderer.EscapeHTML(NestName)}</div><div class="MGT2EFilterOptionsGrid">` +
                                NestOpts.map((Opt) => this.BuildPillOptionHTML(Grp.GroupKey, Opt, GroupState.States[Opt.Value])).join("") +
                                "</div></div>";
                        });
                    } else {
                        Html += '<div class="MGT2EFilterOptionsGrid">' +
                            OptionsList.map((Opt) => this.BuildPillOptionHTML(Grp.GroupKey, Opt, GroupState.States[Opt.Value])).join("") +
                            "</div>";
                    }
                }

                Html += "</div>";
            });
        }

        Html += '</div><div class="MGT2EFilterModalFooter">' +
            '<span class="MGT2EFilterModalHint">Left-click: Include / Exclude / Clear &bull; Right-click: Reverse &bull; Shift+Click: Isolate</span>' +
            '<div class="MGT2EFilterModalFooterButtons">' +
            '<button type="button" class="Button MGT2EFilterModalSave">Save</button>' +
            '<button type="button" class="Button MGT2EFilterModalCancel">Cancel</button>' +
            "</div></div></div>";
        return Html;
    },

    ApplyModalSearchFilter(): void {
        const ModalContent = document.getElementById("WindowContent_WindowMGT2EFilters");
        if (!ModalContent) return;
        const Term = (this.ModalSearchQuery || "").trim().toLowerCase();
        ModalContent.querySelectorAll(".MGT2EFilterCategoryGroup").forEach((GroupEl) => {
            const OptionBtns = GroupEl.querySelectorAll(".MGT2EFilterOptionButton");
            if (OptionBtns.length === 0) {
                GroupEl.classList.remove("HiddenElement");
                return;
            }

            let AnyVisible = false;
            OptionBtns.forEach((Btn) => {
                const SearchText = Btn.getAttribute("data-search-text") ?? "";
                const Match      = (!Term) || SearchText.includes(Term);
                Btn.classList.toggle("HiddenElement", (!Match));
                if (Match) AnyVisible = true;
            });
            GroupEl.querySelectorAll(".MGT2EFilterNestSection").forEach((NestEl) => {
                NestEl.classList.toggle("HiddenElement", (NestEl.querySelectorAll(".MGT2EFilterOptionButton:not(.HiddenElement)").length === 0));
            });
            GroupEl.classList.toggle("HiddenElement", (!AnyVisible));
        });
    },

    RenderOpenFilterModal(): void {
        const ModalContent = document.getElementById("WindowContent_WindowMGT2EFilters");
        if (!ModalContent) return;
        const Scroller      = ModalContent.querySelector(".MGT2EFilterGroupsScroller");
        const PrevScrollTop = Scroller ? Scroller.scrollTop : 0;
        HTMLSanitizer.SetHTML(ModalContent, this.BuildFilterModalHTML());
        this.ApplyModalSearchFilter();
        const NewScroller = ModalContent.querySelector(".MGT2EFilterGroupsScroller");
        if (NewScroller) {
            NewScroller.scrollTop = PrevScrollTop;
        }
    },

    SyncOpenFilterModal(): void {
        if (!document.getElementById("WindowContent_WindowMGT2EFilters")) return;
        this.DraftFilters = MGT2EListFilter.CloneFilterState(this.ActiveFilters);
        this.RenderOpenFilterModal();
    },

    OpenFilterOptionsWindow(RefreshOnly = false): void {
        if (typeof WindowManager === "undefined") return;
        const WindowId = "WindowMGT2EFilters";
        if (RefreshOnly && (!document.getElementById(WindowId))) {
            return;
        }

        if (!RefreshOnly) {
            this.DraftFilters     = MGT2EListFilter.CloneFilterState(this.ActiveFilters);
            this.ModalSearchQuery = "";
        }

        WindowManager.OpenWindow({
            ID             : WindowId,
            Title          : "Filter",
            MinWidth       : 480,
            MinHeight      : 360,
            BypassPlacement: true,
            ExactPlacement : true,
            SizePercent    : 75,
            IsResizable    : false,
            IsModal        : true,
            KillOnClose    : true,
            ContentHTML    : this.BuildFilterModalHTML()
        });
        this.ApplyModalSearchFilter();

        const ModalContent = document.getElementById(`WindowContent_${WindowId}`);
        if (ModalContent && (!ModalContent.dataset.mgt2eFilterModalBound)) {
            ModalContent.dataset.mgt2eFilterModalBound = "true";
            this.BindFilterModalEvents(ModalContent, WindowId);
        }
    },

    BindFilterModalEvents(ModalContent: HTMLElement, WindowId: string): void {
        ModalContent.addEventListener("input", (Ev: Event) => {
            const Target = Ev.target;
            if (!(Target instanceof Element)) return;
            if (Target instanceof HTMLInputElement && (Target.id === "MGT2EFilterModalSearchInput")) {
                this.ModalSearchQuery = Target.value || "";
                this.ApplyModalSearchFilter();
                return;
            }

            const RangeInput = Target.closest(".MGT2ERangeMinInput, .MGT2ERangeMaxInput, .MGT2ERangeMinSlider, .MGT2ERangeMaxSlider") as HTMLInputElement | null;
            if (!RangeInput) return;
            const GroupKey = RangeInput.getAttribute("data-filter-group");
            const Row      = GroupKey ? ModalContent.querySelector(`.MGT2ERangeControlsRow[data-filter-group="${GroupKey}"]`) : null;
            if ((!GroupKey) || (!Row)) return;
            const BoundsMin = Number(Row.getAttribute("data-bounds-min"));
            const BoundsMax = Number(Row.getAttribute("data-bounds-max"));
            const MinNum    = Row.querySelector(".MGT2ERangeMinInput") as HTMLInputElement | null;
            const MaxNum    = Row.querySelector(".MGT2ERangeMaxInput") as HTMLInputElement | null;
            const MinSlider = Row.querySelector(".MGT2ERangeMinSlider") as HTMLInputElement | null;
            const MaxSlider = Row.querySelector(".MGT2ERangeMaxSlider") as HTMLInputElement | null;
            if ((!MinNum) || (!MaxNum) || (!MinSlider) || (!MaxSlider)) return;
            const IsMinControl = RangeInput.classList.contains("MGT2ERangeMinInput") || RangeInput.classList.contains("MGT2ERangeMinSlider");
            let NextMin        = IsMinControl ? Number(RangeInput.value) : Number(MinNum.value);
            let NextMax        = (!IsMinControl) ? Number(RangeInput.value) : Number(MaxNum.value);
            if (Number.isNaN(NextMin)) NextMin = BoundsMin;
            if (Number.isNaN(NextMax)) NextMax = BoundsMax;
            NextMin = Math.max(BoundsMin, Math.min(BoundsMax, NextMin));
            NextMax = Math.max(BoundsMin, Math.min(BoundsMax, NextMax));
            if (NextMin > NextMax) {
                if (IsMinControl) NextMax = NextMin;
                else NextMin = NextMax;
            }

            MinNum.value    = String(NextMin);
            MinSlider.value = String(NextMin);
            MaxNum.value    = String(NextMax);
            MaxSlider.value = String(NextMax);
            const GroupState = this.EnsureDraftGroup(GroupKey);
            GroupState.Min   = (NextMin <= BoundsMin) ? null : NextMin;
            GroupState.Max   = (NextMax >= BoundsMax) ? null : NextMax;
            const SchemaDef  = MGT2EListFilter.GetFilterSchema(this.ActiveCategory).find((D) => D.GroupKey === GroupKey) ?? { Prefix: "", Suffix: "" };
            const Preview    = Row.querySelector(".MGT2ERangePreview");
            if (Preview) {
                Preview.textContent = `${MGT2EListFilter.FormatRangeValue(SchemaDef, NextMin)} - ${MGT2EListFilter.FormatRangeValue(SchemaDef, NextMax)}`;
            }
        });

        ModalContent.addEventListener("contextmenu", (Ev: MouseEvent) => {
            if (!(Ev.target instanceof Element)) return;
            const OptBtn = Ev.target.closest(".MGT2EFilterOptionButton");
            if (!OptBtn) return;
            Ev.preventDefault();
            const GroupKey = OptBtn.getAttribute("data-filter-group");
            const Val      = OptBtn.getAttribute("data-filter-value");
            if ((!GroupKey) || (!Val)) return;
            const GroupState = this.EnsureDraftGroup(GroupKey);
            if (Ev.shiftKey) GroupState.States = {};
            const Curr = GroupState.States[Val] ?? 0;
            const Next = (Curr === 0) ? 2 : ((Curr === 2) ? 1 : 0);
            if (Next === 0) delete GroupState.States[Val];
            else GroupState.States[Val] = Next;
            this.RenderOpenFilterModal();
        });

        ModalContent.addEventListener("click", (Ev: MouseEvent) => {
            if (!(Ev.target instanceof Element)) return;
            if (Ev.target.closest(".MGT2EFilterModalSave")) {
                this.ActiveFilters                              = MGT2EListFilter.CloneFilterState(this.DraftFilters);
                this.ActiveFiltersByCategory[this.ActiveCategory] = this.ActiveFilters;
                this.DraftFilters                               = null;
                this.PersistFilterState();
                this.RefreshList();
                WindowManager.CloseWindow?.(WindowId);
                return;
            }

            if (Ev.target.closest(".MGT2EFilterModalCancel")) {
                this.DraftFilters = null;
                WindowManager.CloseWindow?.(WindowId);
                return;
            }

            if (!this.DraftFilters) {
                this.DraftFilters = MGT2EListFilter.CloneFilterState(this.ActiveFilters);
            }

            if (Ev.target.closest(".MGT2EFilterModalCombineMode")) {
                this.DraftFilters.CombineMode = this.NextGlobalCombineMode(this.DraftFilters.CombineMode ?? "and");
                this.RenderOpenFilterModal();
                return;
            }

            if (Ev.target.closest(".MGT2EFilterModalShowAll")) {
                this.DraftFilters.CollapsedGroups = {};
                this.RenderOpenFilterModal();
                return;
            }

            if (Ev.target.closest(".MGT2EFilterModalHideAll")) {
                MGT2EListFilter.GetFilterSchema(this.ActiveCategory).forEach((Def) => {
                    if (this.DraftFilters) this.DraftFilters.CollapsedGroups[Def.GroupKey] = true;
                });
                this.RenderOpenFilterModal();
                return;
            }

            if (Ev.target.closest(".MGT2EFilterModalReset")) {
                this.DraftFilters = Ev.shiftKey
                    ? MGT2EListFilter.CreateEmptyFilterState()
                    : MGT2EListFilter.GetDefaultFilters(this.ActiveCategory);
                this.RenderOpenFilterModal();
                return;
            }

            if (Ev.target.closest(".MGT2EFilterModalClearAll")) {
                this.DraftFilters = MGT2EListFilter.CreateEmptyFilterState();
                this.RenderOpenFilterModal();
                return;
            }

            if (Ev.target.closest(".MGT2EFilterPresetSaveBtn")) {
                const NameInput  = ModalContent.querySelector("#MGT2EFilterPresetNameInput") as HTMLInputElement | null;
                const PresetName = NameInput ? NameInput.value.trim() : "";
                if (!PresetName) return;
                let CatPresets = this.FilterPresetsByCategory[this.ActiveCategory];
                if (!CatPresets) {
                    CatPresets                                       = {};
                    this.FilterPresetsByCategory[this.ActiveCategory] = CatPresets;
                }

                CatPresets[PresetName] = MGT2EListFilter.CloneFilterState(this.DraftFilters);
                this.PersistFilterState();
                this.RenderOpenFilterModal();
                return;
            }

            if (Ev.target.closest(".MGT2EFilterPresetLoadBtn")) {
                const Select     = ModalContent.querySelector("#MGT2EFilterPresetSelect") as HTMLSelectElement | null;
                const PresetName = Select ? Select.value : "";
                const Saved      = PresetName ? this.FilterPresetsByCategory[this.ActiveCategory]?.[PresetName] : undefined;
                if (Saved) {
                    this.DraftFilters = MGT2EListFilter.CloneFilterState(Saved);
                    this.RenderOpenFilterModal();
                }

                return;
            }

            if (Ev.target.closest(".MGT2EFilterPresetDeleteBtn")) {
                const Select     = ModalContent.querySelector("#MGT2EFilterPresetSelect") as HTMLSelectElement | null;
                const PresetName = Select ? Select.value : "";
                const Presets    = this.FilterPresetsByCategory[this.ActiveCategory];
                if (PresetName && Presets && Presets[PresetName]) {
                    delete Presets[PresetName];
                    this.PersistFilterState();
                    this.RenderOpenFilterModal();
                }

                return;
            }

            const BulkBtn = Ev.target.closest(".MGT2EFilterGroupBulkBtn");
            if (BulkBtn) {
                const GroupKey = BulkBtn.getAttribute("data-filter-group");
                const Action   = BulkBtn.getAttribute("data-bulk-action");
                if ((!GroupKey) || (!Action)) return;
                const GroupState = this.EnsureDraftGroup(GroupKey);
                if (Action === "default") {
                    const Defaults    = MGT2EListFilter.GetDefaultFilters(this.ActiveCategory);
                    const DefGroup    = Defaults.Groups[GroupKey];
                    GroupState.States = DefGroup ? Object.assign({}, DefGroup.States) : {};
                    this.RenderOpenFilterModal();
                    return;
                }

                const TargetState    = (Action === "all") ? 1 : ((Action === "none") ? 2 : 0);
                const UseSearchScope = Boolean((this.ModalSearchQuery || "").trim()) && (!Ev.shiftKey);
                const GroupEl        = ModalContent.querySelector(`.MGT2EFilterCategoryGroup[data-filter-group="${GroupKey}"]`);
                if (GroupEl) {
                    GroupEl.querySelectorAll(".MGT2EFilterOptionButton").forEach((Btn) => {
                        const Val = Btn.getAttribute("data-filter-value");
                        if (!Val) return;
                        if (UseSearchScope && Btn.classList.contains("HiddenElement")) return;
                        if (TargetState === 0) delete GroupState.States[Val];
                        else GroupState.States[Val] = TargetState;
                    });
                }

                this.RenderOpenFilterModal();
                return;
            }

            const CombineIncBtn = Ev.target.closest(".MGT2EFilterCombineIncludeBtn");
            if (CombineIncBtn) {
                const GroupKey = CombineIncBtn.getAttribute("data-filter-group");
                if (GroupKey) {
                    const GroupState          = this.EnsureDraftGroup(GroupKey);
                    GroupState.CombineInclude = this.NextCombineMode(GroupState.CombineInclude ?? "or");
                    this.RenderOpenFilterModal();
                }

                return;
            }

            const CombineExcBtn = Ev.target.closest(".MGT2EFilterCombineExcludeBtn");
            if (CombineExcBtn) {
                const GroupKey = CombineExcBtn.getAttribute("data-filter-group");
                if (GroupKey) {
                    const GroupState          = this.EnsureDraftGroup(GroupKey);
                    GroupState.CombineExclude = this.NextCombineMode(GroupState.CombineExclude ?? "or");
                    this.RenderOpenFilterModal();
                }

                return;
            }

            const GroupAsBtn = Ev.target.closest(".MGT2EFilterGroupCombineAsBtn");
            if (GroupAsBtn) {
                const GroupKey = GroupAsBtn.getAttribute("data-filter-group");
                if (GroupKey) {
                    const GroupState          = this.EnsureDraftGroup(GroupKey);
                    GroupState.CombineGroupAs = (GroupState.CombineGroupAs === "or") ? "and" : "or";
                    this.RenderOpenFilterModal();
                }

                return;
            }

            const RangeResetBtn = Ev.target.closest(".MGT2EFilterRangeResetBtn");
            if (RangeResetBtn) {
                const GroupKey = RangeResetBtn.getAttribute("data-filter-group");
                if (GroupKey) {
                    const GroupState = this.EnsureDraftGroup(GroupKey);
                    GroupState.Min   = null;
                    GroupState.Max   = null;
                    this.RenderOpenFilterModal();
                }

                return;
            }

            const SummaryToggleBtn = Ev.target.closest(".MGT2EFilterSummaryToggleBtn");
            if (SummaryToggleBtn) {
                const GroupKey = SummaryToggleBtn.getAttribute("data-filter-group");
                if (GroupKey) {
                    if (this.DraftFilters.HiddenMiniGroups[GroupKey]) delete this.DraftFilters.HiddenMiniGroups[GroupKey];
                    else this.DraftFilters.HiddenMiniGroups[GroupKey] = true;
                    this.RenderOpenFilterModal();
                }

                return;
            }

            const CollapseBtn = Ev.target.closest(".MGT2EFilterCollapseBtn");
            if (CollapseBtn) {
                const GroupKey = CollapseBtn.getAttribute("data-filter-group");
                if (GroupKey) {
                    if (this.DraftFilters.CollapsedGroups[GroupKey]) delete this.DraftFilters.CollapsedGroups[GroupKey];
                    else this.DraftFilters.CollapsedGroups[GroupKey] = true;
                    this.RenderOpenFilterModal();
                }

                return;
            }

            const NestBtn = Ev.target.closest(".MGT2EFilterNestButton");
            if (NestBtn) {
                const NestKey = NestBtn.getAttribute("data-nest-key");
                if (NestKey) {
                    if (this.DraftFilters.CollapsedNests[NestKey]) delete this.DraftFilters.CollapsedNests[NestKey];
                    else this.DraftFilters.CollapsedNests[NestKey] = true;
                    this.RenderOpenFilterModal();
                }

                return;
            }

            const OptBtn = Ev.target.closest(".MGT2EFilterOptionButton");
            if (!OptBtn) return;
            const GroupKey = OptBtn.getAttribute("data-filter-group");
            const Val      = OptBtn.getAttribute("data-filter-value");
            if ((!GroupKey) || (!Val)) return;
            const GroupState = this.EnsureDraftGroup(GroupKey);
            if (Ev.shiftKey) GroupState.States = {};
            const Curr = GroupState.States[Val] ?? 0;
            const Next = ((Curr + 1) % 3) as 0 | 1 | 2;
            if (Next === 0) delete GroupState.States[Val];
            else GroupState.States[Val] = Next;
            this.RenderOpenFilterModal();
        });
    },

    GetVisibleColumnKeys(Category: string): string[] {
        const AllCols = MGT2EListFilter.GetColumnsForCategory(Category);
        let Visible   = this.VisibleColumnsByCategory[Category];
        if (!Visible) {
            const Defaults                          = ["Name", "Source"].filter((Key) => AllCols.some((C) => C.Key === Key));
            Visible                                 = (Defaults.length > 0) ? Defaults : AllCols.slice(0, 2).map((C) => C.Key);
            this.VisibleColumnsByCategory[Category] = Visible;
        }

        if (AllCols.some((C) => C.Key === "Name") && (!Visible.includes("Name"))) {
            Visible.unshift("Name");
        }

        return Visible;
    },

    ToggleColumnVisibility(ColKey: string): void {
        if (ColKey === "Name") return;
        const Category = this.ActiveCategory;
        const Visible  = this.GetVisibleColumnKeys(Category).slice();
        const Idx      = Visible.indexOf(ColKey);
        if (Idx >= 0) {
            if (Visible.length <= 1) return;
            Visible.splice(Idx, 1);
        } else {
            Visible.push(ColKey);
        }

        this.VisibleColumnsByCategory[Category] = Visible;
        this.RefreshList();
    },

    NormalizeVisibleColumns(Category: string): { Key: string; Label: string; Width: string }[] {
        const AllCols     = MGT2EListFilter.GetColumnsForCategory(Category);
        const VisibleKeys = this.GetVisibleColumnKeys(Category);
        const ActiveCols  = AllCols.filter((Col) => VisibleKeys.includes(Col.Key));
        const FinalCols   = (ActiveCols.length > 0) ? ActiveCols : AllCols.slice(0, 1);
        const TotalRaw    = FinalCols.reduce((Sum, Col) => Sum + (parseFloat(Col.Width) || 25), 0);
        return FinalCols.map((Col) => ({
            Key  : Col.Key,
            Label: Col.Label,
            Width: `${(((parseFloat(Col.Width) || 25) / TotalRaw) * 100).toFixed(2)}%`
        }));
    },

    RefreshList(): void {
        const Root = this.RootContainer;
        if (!Root) return;
        this.RenderFilterChips();
        const Records        = this.Datasets[this.ActiveCategory] ?? [];
        this.FilteredRecords = MGT2EListFilter.FilterAndSort(Records, this.SearchQuery, this.ActiveFilters, this.SortKey, this.SortAsc, this.ActiveCategory);

        const CountLabel = Root.querySelector("#MGT2EListCountLabel");
        if (CountLabel) {
            CountLabel.textContent = `${this.FilteredRecords.length} / ${Records.length}`;
        }

        const Columns   = this.NormalizeVisibleColumns(this.ActiveCategory);
        const HeaderRow = Root.querySelector("#MGT2EListHeaderRow");
        if (HeaderRow) {
            HTMLSanitizer.SetHTML(HeaderRow, Columns.map((Column) => {
                const Arrow      = (this.SortKey === Column.Key) ? (this.SortAsc ? " ▲" : " ▼") : "";
                const ExtraClass = (Column.Key === "Source") ? " MGT2ESourceCol" : "";
                return `<button type="button" class="MGT2EListSortCol${ExtraClass}" data-sort-key="${Column.Key}">${MGT2ERenderer.EscapeHTML(Column.Label)}${Arrow}</button>`;
            }).join(""));
            HeaderRow.querySelectorAll<HTMLElement>(".MGT2EListSortCol").forEach((HeaderButton, ColumnIndex) => {
                const ColSpec = Columns[ColumnIndex];
                if (ColSpec) HeaderButton.style.width = ColSpec.Width;
            });
        }

        const ScrollContainer = Root.querySelector("#MGT2EListItemsScroll") as HTMLElement | null;
        if (!ScrollContainer) return;
        if (this.FilteredRecords.length === 0) {
            HTMLSanitizer.SetHTML(ScrollContainer, '<div class="MGT2EEmptyListMessage">No entries match the current filter.</div>');
            return;
        }

        HTMLSanitizer.SetHTML(ScrollContainer, this.FilteredRecords.map((RecordItem, RecordIndex) => {
            const IsActive = (this.SelectedRecord && (this.SelectedRecord.Name === RecordItem.Name) && (this.SelectedRecord.Source === RecordItem.Source)) ? " ActiveRow" : "";
            const Cells    = Columns.map((Column) => {
                const RawValue = RecordItem[Column.Key] ?? "—";
                if (Column.Key === "Source") {
                    const EscapedSource = MGT2ERenderer.EscapeHTML(RawValue);
                    return `<span class="MGT2EListCell MGT2ESourceCell"><span class="MGT2EListSourceBadge" data-source="${EscapedSource}">${EscapedSource}</span></span>`;
                }

                return `<span class="MGT2EListCell">${MGT2ERenderer.EscapeHTML(RawValue)}</span>`;
            }).join("");
            return `<div class="MGT2EListRow${IsActive}" data-index="${RecordIndex}">${Cells}</div>`;
        }).join(""));

        ScrollContainer.querySelectorAll(".MGT2EListRow").forEach((RowElement) => {
            RowElement.querySelectorAll<HTMLElement>(".MGT2EListCell").forEach((CellElement, ColumnIndex) => {
                const ColSpec = Columns[ColumnIndex];
                if (ColSpec) CellElement.style.width = ColSpec.Width;
            });
        });

        MGT2ERenderer.SyncSourceBadgeWidths(ScrollContainer);
    },

    SelectRecord(Record: CompendiumRecord): void {
        this.SelectedRecord     = Record;
        const Tabs              = MGT2ERenderer.GetTabsForRecord(this.ActiveCategory, Record);
        const Preferred         = this.PreferredStatblockTabByCategory[this.ActiveCategory] ?? this.ActiveStatblockTab;
        const MatchingTab       = Tabs.find((T) => T.Key === Preferred);
        this.ActiveStatblockTab = MatchingTab ? MatchingTab.Key : (Tabs[0]?.Key ?? null);
        this.RenderSelectedRecord();

        const Scroll = this.RootContainer?.querySelector("#MGT2EListItemsScroll");
        if (Scroll) {
            Scroll.querySelectorAll(".MGT2EListRow").forEach((Row) => {
                const Idx = Number(Row.getAttribute("data-index"));
                Row.classList.toggle("ActiveRow", (this.FilteredRecords[Idx] === Record));
            });
        }
    },

    RenderSelectedRecord(): void {
        const Root = this.RootContainer;
        if (!Root) return;
        const TabsRow = Root.querySelector("#MGT2EStatblockTabs");
        const Canvas  = Root.querySelector("#MGT2EStatblockCanvas") as HTMLElement | null;
        if (!Canvas) return;

        if (TabsRow) {
            const Tabs = MGT2ERenderer.GetTabsForRecord(this.ActiveCategory, this.SelectedRecord);
            HTMLSanitizer.SetHTML(TabsRow, Tabs.map((T) => {
                const Active = (T.Key === this.ActiveStatblockTab) ? " ActiveTab" : "";
                return `<button type="button" class="TabButton${Active}" data-tab-key="${T.Key}">${MGT2ERenderer.EscapeHTML(T.Label)}</button>`;
            }).join(""));
        }

        if ((!this.SelectedRecord) && (this.ActiveCategory === "Robots")) {
            HTMLSanitizer.SetHTML(Canvas, '<div class="MGT2EEmptyState">No Robot entries are present in the Core Rulebook Update 2022. Entries from the Robot Handbook will appear here once added.</div>');
            return;
        }

        HTMLSanitizer.SetHTML(Canvas, MGT2ERenderer.RenderStatblock(this.ActiveCategory, this.SelectedRecord, this.ActiveStatblockTab));
        Canvas.scrollTop = 0;

        const UwpOut = Root.querySelector("#MGT2EUwpOutput");
        const UwpIn  = Root.querySelector("#MGT2EUwpInput") as HTMLInputElement | null;
        if (UwpOut && UwpIn) {
            HTMLSanitizer.SetHTML(UwpOut, MGT2ERenderer.DecodeUwpString(UwpIn.value));
        }

        const ContractGenHost = Root.querySelector("#MGT2ELibraryContractGeneratorHost");
        if (ContractGenHost && (typeof ContractGenerator !== "undefined")) {
            void ContractGenerator.MountInlineWidget(ContractGenHost);
        }
    },

    async OpenEntity(Category: string, EntityName: string, Source?: string): Promise<void> {
        if ((!Category) || (!EntityName)) return;
        await this.SwitchCategory(Category);
        const Records       = this.Datasets[Category] ?? [];
        const NormalizeRef  = (S: unknown): string => String(S ?? "").replace(/\s*&\s*/g, "and").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
        const Lower         = EntityName.trim().toLowerCase();
        const NormQuery     = NormalizeRef(EntityName);
        const SourceUpper   = Source ? String(Source).trim().toUpperCase() : null;
        const CandidatePool = SourceUpper ? Records.filter((R) => String(R.Source ?? "").toUpperCase() === SourceUpper) : Records;
        const SearchList    = (CandidatePool.length > 0) ? CandidatePool : Records;
        const Match         = SearchList.find((R) => String(R.Name ?? "").toLowerCase() === Lower)
            ?? SearchList.find((R) => NormalizeRef(R.Name) === NormQuery)
            ?? SearchList.find((R) => String(R.Name ?? "").toLowerCase().includes(Lower))
            ?? SearchList.find((R) => NormalizeRef(R.Name).includes(NormQuery));
        if (Match) {
            this.SelectRecord(Match);
        }
    },

    LoadPersistedSublistState(): void {
        try {
            const RawActive = localStorage.getItem(this.STORAGE_KEY_ACTIVE_SUBLIST);
            if (RawActive) {
                const Parsed = JSON.parse(RawActive) as unknown;
                if (Array.isArray(Parsed)) {
                    this.SublistItems = Parsed.map((Item) => this.NormalizeSublistItem(Item)).filter((I): I is SublistItemRecord => I !== null);
                }
            }

            const RawName = localStorage.getItem(this.STORAGE_KEY_ACTIVE_SUBLIST_NAME);
            if (RawName) this.ActiveSublistName = String(RawName);
            const RawSaved = localStorage.getItem(this.STORAGE_KEY_SAVED_SUBLISTS);
            if (RawSaved) {
                const ParsedSaved = JSON.parse(RawSaved) as unknown;
                if (Array.isArray(ParsedSaved)) {
                    this.SavedSublists = ParsedSaved as SavedSublistRecord[];
                }
            }
        } catch {
            this.SublistItems = [];
        }

        this.RenderSublist();
    },

    NormalizeSublistItem(Raw: unknown): SublistItemRecord | null {
        if ((!Raw) || (typeof Raw !== "object")) return null;
        const R = Raw as Record<string, unknown>;
        if ((!R.Category) || (!R.Name)) return null;
        const Qty = parseInt(String(R.Quantity ?? "1"), 10);
        return {
            Category       : String(R.Category),
            Name           : String(R.Name),
            Source         : String(R.Source ?? "CRB"),
            Quantity       : ((!Number.isNaN(Qty)) && (Qty > 0)) ? Qty : 1,
            CostCredits    : ((R.CostCredits !== undefined) && (R.CostCredits !== null)) ? Number(R.CostCredits) : null,
            PurchaseCostMCr: ((R.PurchaseCostMCr !== undefined) && (R.PurchaseCostMCr !== null)) ? Number(R.PurchaseCostMCr) : null,
            MassKilograms  : ((R.MassKilograms !== undefined) && (R.MassKilograms !== null)) ? Number(R.MassKilograms) : null,
            Tonnage        : ((R.Tonnage !== undefined) && (R.Tonnage !== null)) ? Number(R.Tonnage) : null
        };
    },

    PersistSublistState(SkipServerSync = false): void {
        try {
            localStorage.setItem(this.STORAGE_KEY_ACTIVE_SUBLIST, JSON.stringify(this.SublistItems ?? []));
            localStorage.setItem(this.STORAGE_KEY_ACTIVE_SUBLIST_NAME, String(this.ActiveSublistName || "Active Sublist"));
            localStorage.setItem(this.STORAGE_KEY_SAVED_SUBLISTS, JSON.stringify(this.SavedSublists ?? []));
        } catch {
        }

        if ((!SkipServerSync) && this.SublistServerAuthenticated) {
            if (this.SublistSyncTimer !== null) {
                window.clearTimeout(this.SublistSyncTimer);
            }

            this.SublistSyncTimer = window.setTimeout(() => { void this.SaveActiveSublistToServer(); }, 350);
        }
    },

    async SyncSublistsFromServer(): Promise<void> {
        try {
            const Response = await NetworkClient.Fetch("/Library/MGT2E/Sublists");
            if (!Response.ok) return;
            const Payload                   = (await Response.json()) as { Authenticated?: boolean; Active?: { Name?: string; Items?: unknown[] }; Saved?: SavedSublistRecord[] };
            this.SublistServerAuthenticated = Boolean(Payload.Authenticated);
            if (!this.SublistServerAuthenticated) return;

            if (Payload.Active && Array.isArray(Payload.Active.Items)) {
                this.SublistItems      = Payload.Active.Items.map((Item) => this.NormalizeSublistItem(Item)).filter((I): I is SublistItemRecord => I !== null);
                this.ActiveSublistName = Payload.Active.Name ?? "Active Sublist";
            }

            if (Array.isArray(Payload.Saved)) {
                this.SavedSublists = Payload.Saved;
            }

            this.PersistSublistState(true);
            this.RenderSublist();
        } catch {
        }
    },

    async SaveActiveSublistToServer(): Promise<void> {
        if (!this.SublistServerAuthenticated) return;
        try {
            await NetworkClient.Fetch("/Library/MGT2E/Sublists/Active", {
                method : "PUT",
                headers: { "Content-Type": "application/json" },
                body   : JSON.stringify({
                    Name : this.ActiveSublistName || "Active Sublist",
                    Items: this.SublistItems ?? []
                })
            });
        } catch {
        }
    },

    BuildSublistEntryFromRecord(Category: string, Record: CompendiumRecord, Quantity: number): SublistItemRecord {
        const NumOrNull = (Val: unknown): number | null => ((Val !== undefined) && (Val !== null) && (!Number.isNaN(Number(Val)))) ? Number(Val) : null;
        return {
            Category       : String(Category),
            Name           : String(Record.Name ?? ""),
            Source         : String(Record.Source ?? "CRB"),
            Quantity       : Math.max(1, (Number(Quantity) || 1)),
            CostCredits    : NumOrNull(Record.CostCredits),
            PurchaseCostMCr: NumOrNull(Record.PurchaseCostMCr),
            MassKilograms  : NumOrNull(Record.MassKilograms),
            Tonnage        : NumOrNull(Record.Tonnage)
        };
    },

    HydrateSublistMetadata(Category: string): void {
        const Records = this.Datasets[Category];
        if ((!Array.isArray(Records)) || (this.SublistItems.length === 0)) return;
        let Changed = false;
        this.SublistItems.forEach((Item) => {
            if (Item.Category !== Category) return;
            const Match = Records.find((R) => (R.Name === Item.Name) && ((!Item.Source) || (R.Source === Item.Source)))
                ?? Records.find((R) => R.Name === Item.Name);
            if (!Match) return;
            const Fresh = this.BuildSublistEntryFromRecord(Category, Match, Item.Quantity);
            if ((Item.CostCredits === null) && (Fresh.CostCredits !== null)) { Item.CostCredits = Fresh.CostCredits; Changed = true; }
            if ((Item.PurchaseCostMCr === null) && (Fresh.PurchaseCostMCr !== null)) { Item.PurchaseCostMCr = Fresh.PurchaseCostMCr; Changed = true; }
            if ((Item.MassKilograms === null) && (Fresh.MassKilograms !== null)) { Item.MassKilograms = Fresh.MassKilograms; Changed = true; }
            if ((Item.Tonnage === null) && (Fresh.Tonnage !== null)) { Item.Tonnage = Fresh.Tonnage; Changed = true; }
        });
        if (Changed) {
            this.PersistSublistState(true);
            this.RenderSublist();
        }
    },

    AdjustPinSelected(Delta: number): void {
        const Selected = this.SelectedRecord;
        if (!Selected) return;
        const Source    = String(Selected.Source ?? "CRB");
        const ExistsIdx = this.SublistItems.findIndex((Item) => (Item.Category === this.ActiveCategory) && (Item.Name === Selected.Name) && (String(Item.Source || "CRB") === Source));
        if (ExistsIdx >= 0) {
            const Existing = this.SublistItems[ExistsIdx];
            if (Existing) {
                const NextQty = (Existing.Quantity || 1) + Delta;
                if (NextQty <= 0) this.SublistItems.splice(ExistsIdx, 1);
                else Existing.Quantity = NextQty;
            }
        } else if (Delta > 0) {
            this.SublistItems.push(this.BuildSublistEntryFromRecord(this.ActiveCategory, Selected, Delta));
        }

        this.PersistSublistState();
        this.RenderSublist();
    },

    AdjustSublistItemQuantity(Idx: number, Delta: number): void {
        const Item = this.SublistItems[Idx];
        if (!Item) return;
        const NextQty = (Item.Quantity || 1) + Delta;
        if (NextQty <= 0) this.SublistItems.splice(Idx, 1);
        else Item.Quantity = NextQty;
        this.PersistSublistState();
        this.RenderSublist();
    },

    CreateSublist(): void {
        this.SublistItems      = [];
        this.ActiveSublistName = "Active Sublist";
        this.PersistSublistState();
        this.RenderSublist();
    },

    GetItemUnitCredits(Item: SublistItemRecord): number | null {
        if ((Item.CostCredits !== null) && (!Number.isNaN(Number(Item.CostCredits)))) return Number(Item.CostCredits);
        if ((Item.PurchaseCostMCr !== null) && (!Number.isNaN(Number(Item.PurchaseCostMCr)))) return Number(Item.PurchaseCostMCr) * 1000000;
        return null;
    },

    FormatDynamicCurrency(TotalCredits: number, UseMCr: boolean): string {
        if (UseMCr) {
            return `MCr ${(TotalCredits / 1000000).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
        }

        return `Cr ${TotalCredits.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    },

    ComputeSublistSummary(): SublistSummary {
        const MCrThreshold = 1000000;
        let TotalUnits     = 0;
        let TotalCredits   = 0;
        let HasSubMCr      = false;
        let HasMCr         = false;
        let TotalMassKg    = 0;
        let TotalTonnage   = 0;

        this.SublistItems.forEach((Item) => {
            const Qty   = Math.max(1, (Number(Item.Quantity) || 1));
            TotalUnits += Qty;
            const UnitCr = this.GetItemUnitCredits(Item);
            if (UnitCr !== null) {
                TotalCredits += UnitCr * Qty;
                if (UnitCr < MCrThreshold) HasSubMCr = true;
                else HasMCr = true;
            }

            if ((Item.MassKilograms !== null) && (!Number.isNaN(Number(Item.MassKilograms)))) TotalMassKg += Number(Item.MassKilograms) * Qty;
            if ((Item.Tonnage !== null) && (!Number.isNaN(Number(Item.Tonnage)))) TotalTonnage += Number(Item.Tonnage) * Qty;
        });

        const UseMCr     = HasMCr && (!HasSubMCr);
        const HasAnyCost = HasMCr || HasSubMCr;
        return {
            TotalEntries: this.SublistItems.length,
            TotalUnits  : TotalUnits,
            TotalCredits: TotalCredits,
            HasAnyCost  : HasAnyCost,
            UseMCr      : UseMCr,
            CostDisplay : HasAnyCost ? this.FormatDynamicCurrency(TotalCredits, UseMCr) : "",
            TotalMassKg : TotalMassKg,
            TotalTonnage: TotalTonnage
        };
    },

    RenderSublist(): void {
        const Root      = this.RootContainer;
        const Count     = Root?.querySelector("#MGT2ESublistCount");
        const Box       = Root?.querySelector("#MGT2ESublistItems");
        const SummaryEl = Root?.querySelector("#MGT2ESublistSummary");
        const Summary   = this.ComputeSublistSummary();

        if (Count) Count.textContent = String(Summary.TotalUnits);
        if (Box) {
            HTMLSanitizer.SetHTML(Box, this.SublistItems.map((Item, Idx) => {
                const UnitCr   = this.GetItemUnitCredits(Item);
                const CostHtml = (UnitCr !== null) ? `<span class="MGT2ESublistRowCost">${MGT2ERenderer.EscapeHTML(this.FormatDynamicCurrency((UnitCr * Item.Quantity), (UnitCr >= 1000000)))}</span>` : "";
                return `<div class="MGT2ESublistRow" data-category="${MGT2ERenderer.EscapeHTML(Item.Category)}" data-name="${MGT2ERenderer.EscapeHTML(Item.Name)}" data-source="${MGT2ERenderer.EscapeHTML(Item.Source || "CRB")}">` +
                    `<span class="MGT2ESublistRowLabel">[${MGT2ERenderer.EscapeHTML(Item.Category)}] ${MGT2ERenderer.EscapeHTML(Item.Name)}</span>` +
                    '<div class="MGT2ESublistRowControls">' + CostHtml +
                    `<button type="button" class="Button MGT2ESmallButton MGT2ESublistQtyMinus" data-sublist-idx="${Idx}" title="Subtract 1 (Shift for 5)">-</button>` +
                    `<input type="number" class="MGT2ESublistQtyInput" data-sublist-idx="${Idx}" min="1" value="${Item.Quantity}" aria-label="Quantity" />` +
                    `<button type="button" class="Button MGT2ESmallButton MGT2ESublistQtyPlus" data-sublist-idx="${Idx}" title="Add 1 (Shift for 5)">+</button>` +
                    `<button type="button" class="Button ButtonSquare ButtonDanger MGT2ESublistRemove" data-sublist-idx="${Idx}" title="Remove from Pinned Sublist" aria-label="Remove"><span class="FunctionIcon FunctionIconDelete" aria-hidden="true"></span></button>` +
                    "</div></div>";
            }).join(""));
        }

        if (SummaryEl) {
            if (Summary.TotalEntries === 0) {
                SummaryEl.textContent = "";
                SummaryEl.classList.add("HiddenElement");
            } else {
                const Parts = [`${Summary.TotalUnits} units`];
                if (Summary.HasAnyCost) Parts.push(`Cost: ${Summary.CostDisplay}`);
                if (Summary.TotalMassKg > 0) Parts.push(`Mass: ${Summary.TotalMassKg.toLocaleString(undefined, { maximumFractionDigits: 2 })} kg`);
                if (Summary.TotalTonnage > 0) Parts.push(`Hull: ${Summary.TotalTonnage.toLocaleString(undefined, { maximumFractionDigits: 2 })} t`);
                SummaryEl.textContent = Parts.join(" | ");
                SummaryEl.classList.remove("HiddenElement");
            }
        }
    },

    OpenSublistManagerWindow(InitialTab: string): void {
        if (typeof WindowManager === "undefined") return;
        const WindowId      = "WindowMGT2ESublistManager";
        const SavedRowsHtml = (this.SavedSublists.length === 0)
            ? '<div class="MGT2EEmptyListMessage">No saved sublists yet.</div>'
            : this.SavedSublists.map((ListItem, Idx) => {
                const ItemCount = Array.isArray(ListItem.Items) ? ListItem.Items.reduce((Acc, It) => Acc + (Number(It.Quantity) || 1), 0) : 0;
                return `<div class="MGT2ESavedSublistRow" data-saved-idx="${Idx}" data-saved-id="${MGT2ERenderer.EscapeHTML(ListItem.ID ?? "")}">` +
                    `<span class="MGT2ESavedSublistName">${MGT2ERenderer.EscapeHTML(ListItem.Name)} (${ItemCount} units)</span>` +
                    '<div class="MGT2ESavedSublistActions">' +
                    `<button type="button" class="Button MGT2ESmallButton MGT2ESavedSublistLoadBtn" data-saved-idx="${Idx}">Load</button>` +
                    `<button type="button" class="Button ButtonDanger MGT2ESmallButton MGT2ESavedSublistDeleteBtn" data-saved-idx="${Idx}">Delete</button>` +
                    "</div></div>";
            }).join("");

        const DefaultName = (this.ActiveSublistName && (this.ActiveSublistName !== "Active Sublist")) ? this.ActiveSublistName : "";
        const ContentHtml = '<div class="MGT2ESublistManagerBody">' +
            '<div class="MGT2ESublistSaveRow">' +
            `<input type="text" id="MGT2ESublistSaveNameInput" class="MGT2EListSearchInput" placeholder="Sublist name..." value="${MGT2ERenderer.EscapeHTML(DefaultName)}" autocomplete="off" />` +
            '<button type="button" id="MGT2ESublistConfirmSaveBtn" class="Button ButtonPrimary MGT2ESmallButton">Save Current</button>' +
            "</div>" +
            `<div class="MGT2ESearchFacetGroupTitle">Saved Sublists (${this.SavedSublists.length})</div>` +
            `<div id="MGT2ESavedSublistsList" class="MGT2ESavedSublistsList">${SavedRowsHtml}</div>` +
            "</div>";

        WindowManager.OpenWindow({
            ID         : WindowId,
            Title      : "Manage Pinned Sublists",
            Width      : 460,
            Height     : 360,
            MinWidth   : 360,
            MinHeight  : 240,
            IsResizable: true,
            ContentHTML: ContentHtml
        });

        const ModalEl = document.getElementById(`WindowContent_${WindowId}`);
        if (ModalEl) {
            this.BindSublistManagerEvents(ModalEl, WindowId);
            if (InitialTab === "save") {
                (ModalEl.querySelector("#MGT2ESublistSaveNameInput") as HTMLInputElement | null)?.focus();
            }
        }
    },

    BindSublistManagerEvents(ModalEl: HTMLElement, WindowId: string): void {
        const SaveBtn   = ModalEl.querySelector("#MGT2ESublistConfirmSaveBtn");
        const NameInput = ModalEl.querySelector("#MGT2ESublistSaveNameInput") as HTMLInputElement | null;
        if (SaveBtn && NameInput) {
            SaveBtn.addEventListener("click", async () => {
                const Name = NameInput.value.trim();
                if (!Name) return;
                await this.SaveNamedSublist(Name);
                this.OpenSublistManagerWindow("load");
            });
        }

        const ListBox = ModalEl.querySelector("#MGT2ESavedSublistsList");
        if (ListBox) {
            ListBox.addEventListener("click", async (Ev: Event) => {
                if (!(Ev.target instanceof Element)) return;
                const LoadBtn = Ev.target.closest(".MGT2ESavedSublistLoadBtn");
                if (LoadBtn) {
                    const Target = this.SavedSublists[Number(LoadBtn.getAttribute("data-saved-idx"))];
                    if (Target && Array.isArray(Target.Items)) {
                        this.SublistItems      = Target.Items.map((Item) => this.NormalizeSublistItem(Item)).filter((I): I is SublistItemRecord => I !== null);
                        this.ActiveSublistName = Target.Name || "Active Sublist";
                        this.PersistSublistState();
                        this.RenderSublist();
                        WindowManager.CloseWindow?.(WindowId);
                    }

                    return;
                }

                const DelBtn = Ev.target.closest(".MGT2ESavedSublistDeleteBtn");
                if (DelBtn) {
                    await this.DeleteNamedSublist(Number(DelBtn.getAttribute("data-saved-idx")));
                    this.OpenSublistManagerWindow("load");
                }
            });
        }
    },

    async SaveNamedSublist(Name: string): Promise<void> {
        const ItemsSnapshot    = this.SublistItems.map((Item) => this.NormalizeSublistItem(Item)).filter((I): I is SublistItemRecord => I !== null);
        this.ActiveSublistName = Name;
        if (this.SublistServerAuthenticated) {
            try {
                const Response = await NetworkClient.Fetch("/Library/MGT2E/Sublists", {
                    method : "POST",
                    headers: { "Content-Type": "application/json" },
                    body   : JSON.stringify({ Name, Items: ItemsSnapshot })
                });
                if (Response.ok) {
                    const SavedRecord = (await Response.json()) as SavedSublistRecord;
                    const ExistingIdx = this.SavedSublists.findIndex((S) => (S.Name === SavedRecord.Name) || (S.ID === SavedRecord.ID));
                    if (ExistingIdx >= 0) this.SavedSublists[ExistingIdx] = SavedRecord;
                    else this.SavedSublists.unshift(SavedRecord);
                    this.PersistSublistState();
                    return;
                }
            } catch {
            }
        }

        const LocalRecord: SavedSublistRecord = { ID: `local-${Date.now()}`, Name, IsActive: false, Items: ItemsSnapshot, UpdatedAt: new Date().toISOString() };
        const ExistingIdx                     = this.SavedSublists.findIndex((S) => S.Name === Name);
        if (ExistingIdx >= 0) this.SavedSublists[ExistingIdx] = LocalRecord;
        else this.SavedSublists.unshift(LocalRecord);
        this.PersistSublistState();
    },

    async DeleteNamedSublist(Idx: number): Promise<void> {
        const Target = this.SavedSublists[Idx];
        if (!Target) return;
        if (this.SublistServerAuthenticated && Target.ID && (!String(Target.ID).startsWith("local-"))) {
            try {
                await NetworkClient.Fetch(`/Library/MGT2E/Sublists/${encodeURIComponent(Target.ID)}`, { method: "DELETE" });
            } catch {
            }
        }

        this.SavedSublists.splice(Idx, 1);
        this.PersistSublistState(true);
    },

    DownloadSublistJSON(): void {
        const Payload = {
            Format    : "ZibellMGT2ESublist",
            Version   : 1,
            Name      : this.ActiveSublistName || "Active Sublist",
            ExportedAt: new Date().toISOString(),
            Items     : this.SublistItems ?? []
        };
        const BlobObj = new Blob([JSON.stringify(Payload, null, 2)], { type: "application/json" });
        const Url     = URL.createObjectURL(BlobObj);
        const Slug    = (this.ActiveSublistName || "sublist").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sublist";
        const Link    = document.createElement("a");
        Link.href     = Url;
        Link.download = `${Slug}.mgt2e-sublist.json`;
        document.body.appendChild(Link);
        Link.click();
        document.body.removeChild(Link);
        URL.revokeObjectURL(Url);
    },

    UploadSublistJSON(File: File): void {
        const Reader  = new FileReader();
        Reader.onload = (): void => {
            try {
                const Parsed   = JSON.parse(String(Reader.result ?? "")) as { Name?: string; Items?: unknown[] } | unknown[];
                const RawItems = Array.isArray(Parsed) ? Parsed : (Array.isArray(Parsed.Items) ? Parsed.Items : null);
                if (!RawItems) return;
                const Normalized  = RawItems.map((Item) => this.NormalizeSublistItem(Item)).filter((I): I is SublistItemRecord => I !== null);
                this.SublistItems = Normalized;
                if ((!Array.isArray(Parsed)) && Parsed.Name) {
                    this.ActiveSublistName = String(Parsed.Name);
                }

                this.PersistSublistState();
                this.RenderSublist();
                Array.from(new Set(Normalized.map((I) => I.Category))).forEach((Cat) => { void this.EnsureCategoryLoaded(Cat); });
            } catch {
            }
        };
        Reader.readAsText(File);
    },

    RenderFullSearchFacets(): void {
        const Root          = this.RootContainer;
        const CatBox        = Root?.querySelector("#MGT2EFullSearchCategoryFilters");
        const SrcBox        = Root?.querySelector("#MGT2EFullSearchSourceFilters");
        const AllCategories = ["Rules", "Skills", "Tables", "Psionics", "Species", "Careers", "Gear", "Vehicles", "Spacecraft", "Bestiary", "Robots", "Worlds", "Books"];
        if (CatBox) {
            HTMLSanitizer.SetHTML(CatBox, AllCategories.map((Cat) => `<button type="button" class="Button MGT2ESmallButton MGT2ESearchFacetPill${this.FullSearchCategories.includes(Cat) ? " ActiveOption" : ""}" data-facet-value="${Cat}">${Cat}</button>`).join(""));
        }

        if (SrcBox) {
            const SourceIds = Object.keys(this.SourceDisplayNames ?? {}).sort();
            HTMLSanitizer.SetHTML(SrcBox, SourceIds.map((SrcId) => `<button type="button" class="Button MGT2ESmallButton MGT2ESearchFacetPill${this.FullSearchSources.includes(SrcId) ? " ActiveOption" : ""}" data-facet-value="${MGT2ERenderer.EscapeHTML(SrcId)}" title="${MGT2ERenderer.EscapeHTML(this.SourceDisplayNames[SrcId] ?? SrcId)}">${MGT2ERenderer.EscapeHTML(SrcId)}</button>`).join(""));
        }
    },

    async RunFullSearch(): Promise<void> {
        const ListEl  = this.RootContainer?.querySelector("#MGT2EFullSearchResultsList") as HTMLElement | null;
        const CountEl = this.RootContainer?.querySelector("#MGT2EFullSearchCountLabel");
        if (!ListEl) return;

        const Query = (this.FullSearchQuery || "").trim();
        if ((!Query) && (this.FullSearchCategories.length === 0) && (this.FullSearchSources.length === 0)) {
            if (CountEl) CountEl.textContent = "0 results";
            HTMLSanitizer.SetHTML(ListEl, '<div class="MGT2EEmptyState">Enter a search query or select a category/source facet to search across the Library.</div>');
            return;
        }

        const Params = new URLSearchParams();
        Params.set("Query", Query);
        Params.set("IncludeBody", this.FullSearchIncludeBody ? "true" : "false");
        Params.set("Limit", "150");
        if (this.FullSearchCategories.length > 0) Params.set("Categories", this.FullSearchCategories.join(","));
        if (this.FullSearchSources.length > 0) Params.set("Sources", this.FullSearchSources.join(","));

        try {
            const Response = await NetworkClient.Fetch(`/Library/MGT2E/Search/Full?${Params.toString()}`);
            if (!Response.ok) return;
            const Payload = (await Response.json()) as { Items?: FullSearchResultItem[]; TotalCount?: number };
            const Items   = Payload.Items ?? [];
            const Total   = Payload.TotalCount ?? Items.length;
            if (CountEl) CountEl.textContent = `${Items.length}${(Total > Items.length) ? ` / ${Total}` : ""} results`;
            if (Items.length === 0) {
                HTMLSanitizer.SetHTML(ListEl, '<div class="MGT2EEmptyListMessage">No matching entries found.</div>');
                return;
            }

            HTMLSanitizer.SetHTML(ListEl, Items.map((Item) => {
                const Cat        = MGT2ERenderer.EscapeHTML(Item.Category ?? "Rules");
                const Name       = MGT2ERenderer.EscapeHTML(Item.Name ?? "");
                const Source     = MGT2ERenderer.EscapeHTML(Item.Source ?? "CRB");
                const Snippet    = Item.Snippet ? `<div class="MGT2EFullSearchSnippet">${MGT2ERenderer.EscapeHTML(Item.Snippet)}</div>` : "";
                const BookAttrs  = Item.BookID ? ` data-book-id="${MGT2ERenderer.EscapeHTML(Item.BookID)}" data-chapter-index="${Item.ChapterIndex ?? 0}"` : "";
                const HoverClass = (Item.Category !== "Books") ? " MGT2ERefLink" : "";
                const HoverAttrs = (Item.Category !== "Books") ? ` data-hover-category="${Cat}" data-hover-name="${Name}" data-hover-source="${Source}"` : "";
                return `<button type="button" class="MGT2EFullSearchResultRow${HoverClass}" data-category="${Cat}" data-name="${Name}" data-source="${Source}"${BookAttrs}${HoverAttrs}>` +
                    `<div class="MGT2EFullSearchRowTop"><span class="MGT2EOmniBadge">${Cat}</span><span class="MGT2EFullSearchRowTitle">${Name}</span><span class="MGT2EListSourceBadge" data-source="${Source}">${Source}</span></div>` +
                    Snippet +
                    "</button>";
            }).join(""));
            MGT2ERenderer.SyncSourceBadgeWidths(ListEl);
        } catch {
            HTMLSanitizer.SetHTML(ListEl, '<div class="MGT2EEmptyListMessage">Search request failed.</div>');
        }
    },

    async RunOmniSearch(Query: string): Promise<void> {
        const Root        = this.RootContainer;
        const OmniResults = Root?.querySelector("#CompendiumOmniSearchResults") as HTMLElement | null;
        if ((!Root) || (!OmniResults)) return;
        try {
            const Response = await NetworkClient.Fetch(`/Library/MGT2E/Search?Query=${encodeURIComponent(Query)}&Limit=6`);
            if (!Response.ok) return;
            const Results = (await Response.json()) as Record<string, CompendiumRecord[]>;
            const CategoryMap: Record<string, string> = {
                Skills: "Skills", Careers: "Careers", Gear: "Gear", Items: "Gear",
                Vehicles: "Vehicles", Spacecraft: "Spacecraft", Starships: "Spacecraft",
                Species: "Species", Psionics: "Psionics", Bestiary: "Bestiary",
                Robots: "Robots", Tables: "Tables", Rules: "Rules", Worlds: "Worlds"
            };
            let Html = "";
            Object.entries(Results).forEach(([Group, Items]) => {
                if ((!Array.isArray(Items)) || (Items.length === 0)) return;
                const TargetCat = CategoryMap[Group] ?? "Rules";
                Items.forEach((Item) => {
                    const Name = String(Item.Name ?? Item.name ?? Item.Title ?? "");
                    if (!Name) return;
                    Html += `<button type="button" class="MGT2EOmniResultItem" data-category="${TargetCat}" data-name="${MGT2ERenderer.EscapeHTML(Name)}"><span class="MGT2EOmniBadge">${MGT2ERenderer.EscapeHTML(Group)}</span> <span>${MGT2ERenderer.EscapeHTML(Name)}</span></button>`;
                });
            });
            Html += '<button type="button" class="MGT2EOmniResultItem MGT2EOmniViewAllButton">View All Search Results &rarr;</button>';
            HTMLSanitizer.SetHTML(OmniResults, Html);
            OmniResults.style.left  = "0px";
            OmniResults.style.right = "auto";
            OmniResults.classList.remove("HiddenElement");
            const WrapperRect   = OmniResults.parentElement ? OmniResults.parentElement.getBoundingClientRect() : null;
            const ResultsRect   = OmniResults.getBoundingClientRect();
            const BoundaryRight = (Root.getBoundingClientRect().right || window.innerWidth) - 8;
            const BoundaryLeft  = (Root.getBoundingClientRect().left || 0) + 8;
            if ((ResultsRect.right > BoundaryRight) && WrapperRect) {
                OmniResults.style.left = `${Math.max((BoundaryLeft - WrapperRect.left), (BoundaryRight - ResultsRect.width - WrapperRect.left))}px`;
            } else if ((ResultsRect.left < BoundaryLeft) && WrapperRect) {
                OmniResults.style.left = `${BoundaryLeft - WrapperRect.left}px`;
            }
        } catch {
            OmniResults.classList.add("HiddenElement");
        }
    },

    EvaluateDiceExpression(Expr: string): number | string {
        const Clean = (Expr || "2D").replace(/[–−]/g, "-").trim().toUpperCase();
        if (Clean === "D66") {
            return Number(`${Math.floor(Math.random() * 6) + 1}${Math.floor(Math.random() * 6) + 1}`);
        }

        if (Clean === "D106") {
            return `${Math.floor(Math.random() * 10)}${Math.floor(Math.random() * 6) + 1}`;
        }

        const Match = Clean.match(/^(\d*)D(\d*)(?:\s*([+-])\s*(\d+))?$/);
        if (!Match) {
            return Math.floor(Math.random() * 6) + 1;
        }

        const Count = Number(Match[1] || 1);
        const Sides = Number(Match[2] || 6);
        const Sign  = Match[3];
        const Mod   = Number(Match[4] || 0);
        let Total   = 0;
        for (let I = 0; I < Count; I += 1) {
            Total += Math.floor(Math.random() * Sides) + 1;
        }

        if (Sign === "+") Total += Mod;
        if (Sign === "-") Total -= Mod;
        return Total;
    },

    RollDiceButton(DiceBtn: Element | null): void {
        if (!DiceBtn) return;
        const Expr          = DiceBtn.getAttribute("data-dice") ?? "2D";
        const Val           = this.EvaluateDiceExpression(Expr);
        (DiceBtn as HTMLElement).title = `Rolled ${Expr}: ${String(Val)}`;
        DiceBtn.textContent = `${Expr} [${String(Val)}]`;
    },

    ResetDiceButton(DiceBtn: Element | null): void {
        if (!DiceBtn) return;
        const Expr          = DiceBtn.getAttribute("data-dice") ?? "2D";
        (DiceBtn as HTMLElement).title = `Roll ${Expr}`;
        DiceBtn.textContent = Expr;
    },

    RollTableElement(TableEl: Element | null, RollExpr: string, HeaderEl?: Element | null): void {
        if (!TableEl) return;
        const DmInput  = (HeaderEl ? HeaderEl.querySelector(".MGT2ETableDmInput") : TableEl.querySelector(".MGT2ETableDmInput")) as HTMLInputElement | null;
        const DmVal    = DmInput ? (parseInt(DmInput.value, 10) || 0) : 0;
        const BaseRoll = this.EvaluateDiceExpression(RollExpr);
        const Rolled   = (typeof BaseRoll === "number") ? (BaseRoll + DmVal) : BaseRoll;
        if (HeaderEl) {
            const DmText                    = (DmVal === 0) ? "" : ((DmVal > 0) ? `+${DmVal}` : String(DmVal));
            (HeaderEl as HTMLElement).title = `Rolled (${RollExpr}${DmText}): ${String(Rolled)} — click to re-roll`;
        }

        TableEl.querySelectorAll("tbody tr").forEach((Tr) => {
            Tr.classList.remove("MGT2ERolledRow");
            const RangeStr   = (Tr.getAttribute("data-roll-range") ?? "").trim();
            const InlineDice = Tr.querySelectorAll(".MGT2EDiceLink");
            if (this.MatchesRollRange(Rolled, RangeStr)) {
                Tr.classList.add("MGT2ERolledRow");
                Tr.scrollIntoView({ behavior: "smooth", block: "nearest" });
                InlineDice.forEach((Btn) => this.RollDiceButton(Btn));
            } else {
                InlineDice.forEach((Btn) => this.ResetDiceButton(Btn));
            }
        });
    },

    MatchesRollRange(Rolled: number | string, RangeStr: string): boolean {
        if (!RangeStr) return false;
        const RolledStr  = String(Rolled).trim();
        const RolledNum  = Number(Rolled);
        const LowerRange = RangeStr.toLowerCase();
        if (RolledStr === RangeStr) return true;
        if ((/^-?\d+$/).test(RangeStr)) {
            return (!Number.isNaN(RolledNum)) && (RolledNum === parseInt(RangeStr, 10));
        }

        if (LowerRange.includes("or less") || LowerRange.includes("or lower")) {
            const MaxVal = parseInt(RangeStr, 10);
            return (!Number.isNaN(MaxVal)) && (!Number.isNaN(RolledNum)) && (RolledNum <= MaxVal);
        }

        if (LowerRange.includes("or more") || LowerRange.includes("or higher") || RangeStr.endsWith("+")) {
            const MinVal = parseInt(RangeStr, 10);
            return (!Number.isNaN(MinVal)) && (!Number.isNaN(RolledNum)) && (RolledNum >= MinVal);
        }

        if (RangeStr.endsWith("-") || RangeStr.endsWith("–")) {
            const MaxVal = parseInt(RangeStr, 10);
            return (!Number.isNaN(MaxVal)) && (!Number.isNaN(RolledNum)) && (RolledNum <= MaxVal);
        }

        const RangeMatch = RangeStr.match(/^(-?\d+)\s*(?:[-–]|to)\s*(-?\d+)$/i);
        if (RangeMatch && RangeMatch[1] && RangeMatch[2]) {
            const FirstVal  = parseInt(RangeMatch[1], 10);
            const SecondVal = parseInt(RangeMatch[2], 10);
            const Low       = Math.min(FirstVal, SecondVal);
            const High      = Math.max(FirstVal, SecondVal);
            return (!Number.isNaN(Low)) && (!Number.isNaN(High)) && (!Number.isNaN(RolledNum)) && (RolledNum >= Low) && (RolledNum <= High);
        }

        return false;
    }
};

window.CompendiumManager = CompendiumManager;
