const CompendiumManager = {
    RootContainer: null,
    ActiveCategory: "Home",
    Datasets: {},
    FilteredRecords: [],
    SelectedRecord: null,
    ActiveStatblockTab: null,
    PreferredStatblockTabByCategory: {},
    VisibleColumnsByCategory: {},
    SearchQuery: "",
    ActiveFilters: {},
    ActiveFiltersByCategory: {},
    DraftFilters: null,
    ModalSearchQuery: "",
    SourceDisplayNames: {},
    FilterPresetsByCategory: {},
    FiltersHidden: false,
    STORAGE_KEY_FILTERS: "MGT2EActiveFiltersByCategory",
    STORAGE_KEY_FILTERS_HIDDEN: "MGT2EFiltersHidden",
    STORAGE_KEY_PRESETS: "MGT2EFilterPresetsByCategory",
    SortKey: "Name",
    SortAsc: true,
    SublistItems: [],
    OmniSearchTimer: null,
    ReaderFontDelta: 0,
    MinReaderFontDelta: 0,
    MaxReaderFontDelta: 4,

    Initialize: function (ContentDomNode) {
        this.RootContainer = ContentDomNode || document.querySelector(".MGT2ECompendiumRoot");
        if (!this.RootContainer) {
            return;
        }
        MGT2EHover.Initialize(this.RootContainer);
        this.LoadSourceDisplayNames();
        this.LoadPersistedFilterState();
        this.RestoreReaderZoom();
        this.BindEvents();
        this.SwitchCategory("Home");
    },

    LoadSourceDisplayNames: function () {
        this.SourceDisplayNames = {};
        if (!this.RootContainer) return;
        this.RootContainer.querySelectorAll(".CompendiumSourceBadge[data-source-id]").forEach((Badge) => {
            const SourceId = Badge.getAttribute("data-source-id");
            const SourceName = Badge.getAttribute("data-source-name");
            if (SourceId && SourceName) {
                this.SourceDisplayNames[SourceId] = SourceName;
            }
        });
    },

    LoadPersistedFilterState: function () {
        try {
            const RawHidden = localStorage.getItem(this.STORAGE_KEY_FILTERS_HIDDEN);
            if (RawHidden !== null) {
                this.FiltersHidden = RawHidden === "true";
            }
            const HideFiltersBtn = this.RootContainer ? this.RootContainer.querySelector("#MGT2EHideFiltersButton") : null;
            if (HideFiltersBtn) {
                HideFiltersBtn.textContent = this.FiltersHidden ? "Show" : "Hide";
                HideFiltersBtn.title = this.FiltersHidden ? "Show active filters bar" : "Hide active filters bar";
            }
        } catch (Err) {
            this.FiltersHidden = false;
        }
        try {
            const RawFilters = localStorage.getItem(this.STORAGE_KEY_FILTERS);
            if (RawFilters) {
                const Parsed = JSON.parse(RawFilters);
                if (Parsed && typeof Parsed === "object") {
                    Object.entries(Parsed).forEach(([Cat, State]) => {
                        this.ActiveFiltersByCategory[Cat] = MGT2EListFilter.NormalizeFilterState(State);
                    });
                }
            }
        } catch (Err) {
            this.ActiveFiltersByCategory = {};
        }
        try {
            const RawPresets = localStorage.getItem(this.STORAGE_KEY_PRESETS);
            if (RawPresets) {
                const ParsedPresets = JSON.parse(RawPresets);
                if (ParsedPresets && typeof ParsedPresets === "object") {
                    this.FilterPresetsByCategory = ParsedPresets;
                }
            }
        } catch (Err) {
            this.FilterPresetsByCategory = {};
        }
    },

    PersistFilterState: function () {
        try {
            localStorage.setItem(this.STORAGE_KEY_FILTERS_HIDDEN, String(Boolean(this.FiltersHidden)));
            localStorage.setItem(this.STORAGE_KEY_FILTERS, JSON.stringify(this.ActiveFiltersByCategory || {}));
            localStorage.setItem(this.STORAGE_KEY_PRESETS, JSON.stringify(this.FilterPresetsByCategory || {}));
        } catch (Err) {
            // Ignore storage quota errors
        }
    },

    RestoreReaderZoom: function () {
        const SavedValue = Number(localStorage.getItem("MGT2EReaderFontDelta"));
        if (Number.isInteger(SavedValue)) {
            this.ReaderFontDelta = Math.max(this.MinReaderFontDelta, Math.min(this.MaxReaderFontDelta, SavedValue));
        } else {
            this.ReaderFontDelta = 0;
        }
        this.ApplyReaderZoom();
    },

    AdjustReaderZoom: function (Delta) {
        const NextDelta = Math.max(this.MinReaderFontDelta, Math.min(this.MaxReaderFontDelta, this.ReaderFontDelta + Delta));
        if (NextDelta === this.ReaderFontDelta) {
            return;
        }
        this.ReaderFontDelta = NextDelta;
        localStorage.setItem("MGT2EReaderFontDelta", String(this.ReaderFontDelta));
        this.ApplyReaderZoom();
    },

    ApplyReaderZoom: function () {
        if (!this.RootContainer) {
            return;
        }
        this.RootContainer.style.setProperty("--ReaderFontDelta", `${this.ReaderFontDelta}rem`);
        this.RootContainer.querySelectorAll(".MGT2EZoomOutButton").forEach((ButtonElement) => {
            ButtonElement.disabled = this.ReaderFontDelta <= this.MinReaderFontDelta;
        });
        this.RootContainer.querySelectorAll(".MGT2EZoomInButton").forEach((ButtonElement) => {
            ButtonElement.disabled = this.ReaderFontDelta >= this.MaxReaderFontDelta;
        });
    },

    BindEvents: function () {
        const NavRow = this.RootContainer.querySelector("#MGT2ENavTabsRow");
        if (NavRow) {
            NavRow.addEventListener("click", (Ev) => {
                const Btn = Ev.target.closest(".MGT2ENavTab");
                if (Btn) {
                    this.SwitchCategory(Btn.getAttribute("data-category"));
                }
            });
            NavRow.addEventListener("wheel", (Ev) => {
                if (NavRow.scrollWidth > NavRow.clientWidth && Ev.deltaY !== 0) {
                    Ev.preventDefault();
                    NavRow.scrollLeft += Ev.deltaY;
                }
            }, { passive: false });
        }

        const HomeStage = this.RootContainer.querySelector("#MGT2EHomeStage");
        if (HomeStage) {
            HomeStage.addEventListener("click", (Ev) => {
                const Tile = Ev.target.closest(".MGT2EHomeTile");
                if (Tile) {
                    this.SwitchCategory(Tile.getAttribute("data-category"));
                }
            });
        }

        const FilterModalBtn = this.RootContainer.querySelector("#MGT2EFilterModalButton");
        if (FilterModalBtn) {
            FilterModalBtn.addEventListener("click", () => {
                this.OpenFilterOptionsWindow();
            });
        }

        const HideFiltersBtn = this.RootContainer.querySelector("#MGT2EHideFiltersButton");
        if (HideFiltersBtn) {
            HideFiltersBtn.addEventListener("click", () => {
                this.FiltersHidden = !this.FiltersHidden;
                HideFiltersBtn.textContent = this.FiltersHidden ? "Show" : "Hide";
                HideFiltersBtn.title = this.FiltersHidden ? "Show active filters bar" : "Hide active filters bar";
                this.PersistFilterState();
                this.RenderFilterChips();
            });
        }

        const ListSearch = this.RootContainer.querySelector("#MGT2EListSearchInput");
        if (ListSearch) {
            ListSearch.addEventListener("input", (Ev) => {
                this.SearchQuery = Ev.target.value;
                this.RefreshList();
            });
        }

        const ResetBtn = this.RootContainer.querySelector("#MGT2EFilterResetButton");
        if (ResetBtn) {
            ResetBtn.title = "Reset filters to defaults (Shift+Click to clear all)";
            ResetBtn.addEventListener("click", (Ev) => {
                this.SearchQuery = "";
                if (ListSearch) ListSearch.value = "";
                this.ActiveFilters = Ev.shiftKey
                    ? MGT2EListFilter.CreateEmptyFilterState()
                    : MGT2EListFilter.GetDefaultFiltersForCategory(this.ActiveCategory);
                this.ActiveFiltersByCategory[this.ActiveCategory] = this.ActiveFilters;
                this.PersistFilterState();
                this.RefreshList();
                this.SyncOpenFilterModal();
            });
        }

        const FilterChips = this.RootContainer.querySelector("#MGT2EFilterChipsRow");
        if (FilterChips) {
            FilterChips.addEventListener("click", (Ev) => {
                const Chip = Ev.target.closest(".MGT2EFilterChip");
                if (!Chip) return;
                const ChipKind = Chip.getAttribute("data-chip-kind") || "pill";
                const GroupKey = Chip.getAttribute("data-filter-group");
                const Val = Chip.getAttribute("data-filter-value");

                if (ChipKind === "combine") {
                    this.ActiveFilters.CombineMode = "and";
                } else if (ChipKind === "group-combine" && GroupKey && this.ActiveFilters.Groups[GroupKey]) {
                    this.ActiveFilters.Groups[GroupKey].CombineInclude = "or";
                    this.ActiveFilters.Groups[GroupKey].CombineExclude = "or";
                    this.ActiveFilters.Groups[GroupKey].CombineGroupAs = "and";
                } else if (ChipKind === "range" && GroupKey && this.ActiveFilters.Groups[GroupKey]) {
                    this.ActiveFilters.Groups[GroupKey].Min = null;
                    this.ActiveFilters.Groups[GroupKey].Max = null;
                } else if (GroupKey && Val && this.ActiveFilters.Groups[GroupKey] && this.ActiveFilters.Groups[GroupKey].States) {
                    delete this.ActiveFilters.Groups[GroupKey].States[Val];
                }
                this.ActiveFiltersByCategory[this.ActiveCategory] = this.ActiveFilters;
                this.PersistFilterState();
                this.RefreshList();
                this.SyncOpenFilterModal();
            });
        }

        const HeaderRow = this.RootContainer.querySelector("#MGT2EListHeaderRow");
        if (HeaderRow) {
            HeaderRow.addEventListener("click", (Ev) => {
                const ColBtn = Ev.target.closest(".MGT2EListSortCol");
                if (!ColBtn) return;
                const Key = ColBtn.getAttribute("data-sort-key");
                if (this.SortKey === Key) {
                    this.SortAsc = !this.SortAsc;
                } else {
                    this.SortKey = Key;
                    this.SortAsc = true;
                }
                this.RefreshList();
            });
        }

        const ListScroll = this.RootContainer.querySelector("#MGT2EListItemsScroll");
        if (ListScroll) {
            ListScroll.addEventListener("click", (Ev) => {
                const Row = Ev.target.closest(".MGT2EListRow");
                if (!Row) return;
                const Idx = Number(Row.getAttribute("data-index"));
                if (!Number.isNaN(Idx) && this.FilteredRecords[Idx]) {
                    this.SelectRecord(this.FilteredRecords[Idx]);
                }
            });
            ListScroll.addEventListener("keydown", (Ev) => {
                if (Ev.key !== "ArrowDown" && Ev.key !== "ArrowUp") return;
                Ev.preventDefault();
                if (this.FilteredRecords.length === 0) return;
                const CurrentIdx = this.FilteredRecords.indexOf(this.SelectedRecord);
                const NextIdx = Ev.key === "ArrowDown"
                    ? Math.min(this.FilteredRecords.length - 1, CurrentIdx + 1)
                    : Math.max(0, CurrentIdx - 1);
                this.SelectRecord(this.FilteredRecords[NextIdx]);
            });
        }

        const StatblockTabs = this.RootContainer.querySelector("#MGT2EStatblockTabs");
        if (StatblockTabs) {
            StatblockTabs.addEventListener("click", (Ev) => {
                const TabBtn = Ev.target.closest(".TabButton");
                if (!TabBtn) return;
                this.ActiveStatblockTab = TabBtn.getAttribute("data-tab-key");
                this.PreferredStatblockTabByCategory[this.ActiveCategory] = this.ActiveStatblockTab;
                this.RenderSelectedRecord();
            });
            StatblockTabs.addEventListener("wheel", (Ev) => {
                if (StatblockTabs.scrollWidth > StatblockTabs.clientWidth && Ev.deltaY !== 0) {
                    Ev.preventDefault();
                    StatblockTabs.scrollLeft += Ev.deltaY;
                }
            }, { passive: false });
        }

        const PinBtn = this.RootContainer.querySelector("#MGT2EPinButton");
        if (PinBtn) {
            PinBtn.addEventListener("click", () => {
                this.TogglePinSelected();
            });
        }

        const PopoutBtn = this.RootContainer.querySelector("#MGT2EPopoutButton");
        if (PopoutBtn) {
            PopoutBtn.addEventListener("click", () => {
                if (this.SelectedRecord) {
                    MGT2EHover.OpenPopoutWindow(this.ActiveCategory, this.SelectedRecord);
                }
            });
        }

        const SublistClear = this.RootContainer.querySelector("#MGT2ESublistClearButton");
        if (SublistClear) {
            SublistClear.addEventListener("click", () => {
                this.SublistItems = [];
                this.RenderSublist();
            });
        }

        const SublistItems = this.RootContainer.querySelector("#MGT2ESublistItems");
        if (SublistItems) {
            SublistItems.addEventListener("click", (Ev) => {
                const RemoveBtn = Ev.target.closest(".MGT2ESublistRemove");
                if (RemoveBtn) {
                    const Idx = Number(RemoveBtn.getAttribute("data-sublist-idx"));
                    this.SublistItems.splice(Idx, 1);
                    this.RenderSublist();
                    return;
                }
                const ItemBtn = Ev.target.closest(".MGT2ESublistRow");
                if (ItemBtn) {
                    const Cat = ItemBtn.getAttribute("data-category");
                    const Name = ItemBtn.getAttribute("data-name");
                    this.OpenEntity(Cat, Name);
                }
            });
        }

        const BookBackBtn = this.RootContainer.querySelector("#MGT2EBookBackButton");
        if (BookBackBtn) {
            BookBackBtn.addEventListener("click", () => {
                MGT2EBookReader.ShowLibrary();
            });
        }

        const BookSearchInput = this.RootContainer.querySelector("#MGT2EBookSearchInput");
        if (BookSearchInput) {
            BookSearchInput.addEventListener("input", (Ev) => {
                MGT2EBookReader.FilterBooks(Ev.target.value);
            });
        }

        const BookHeaderRow = this.RootContainer.querySelector("#MGT2EBookListHeaderRow");
        if (BookHeaderRow) {
            BookHeaderRow.addEventListener("click", (Ev) => {
                const ColBtn = Ev.target.closest(".MGT2EListSortCol");
                if (!ColBtn) return;
                MGT2EBookReader.ToggleSort(ColBtn.getAttribute("data-sort-key"));
            });
        }

        const TocScroll = this.RootContainer.querySelector("#MGT2EBookTocScroll");
        if (TocScroll) {
            TocScroll.addEventListener("click", (Ev) => {
                const BookBtn = Ev.target.closest(".MGT2EBookListEntry");
                if (BookBtn) {
                    MGT2EBookReader.LoadBook(BookBtn.getAttribute("data-book-id"), 0);
                    return;
                }
                const Btn = Ev.target.closest(".MGT2EBookTocChapter");
                if (Btn) {
                    MGT2EBookReader.RenderChapter(Number(Btn.getAttribute("data-chapter-index")));
                }
            });
        }

        const PrevBook = this.RootContainer.querySelector("#MGT2EBookPrevButton");
        const NextBook = this.RootContainer.querySelector("#MGT2EBookNextButton");
        if (PrevBook) PrevBook.addEventListener("click", () => MGT2EBookReader.PrevChapter());
        if (NextBook) NextBook.addEventListener("click", () => MGT2EBookReader.NextChapter());

        this.RootContainer.addEventListener("click", (Ev) => {
            if (Ev.target.closest(".MGT2EZoomInButton")) {
                this.AdjustReaderZoom(1);
                return;
            }
            if (Ev.target.closest(".MGT2EZoomOutButton")) {
                this.AdjustReaderZoom(-1);
            }
        });

        const OmniInput = this.RootContainer.querySelector("#CompendiumOmniSearchInput");
        const OmniResults = this.RootContainer.querySelector("#CompendiumOmniSearchResults");
        if (OmniInput && OmniResults) {
            OmniInput.addEventListener("input", (Ev) => {
                clearTimeout(this.OmniSearchTimer);
                const Q = Ev.target.value.trim();
                if (Q.length < 2) {
                    OmniResults.classList.add("HiddenElement");
                    return;
                }
                this.OmniSearchTimer = setTimeout(() => this.RunOmniSearch(Q), 180);
            });
            OmniResults.addEventListener("click", (Ev) => {
                const Row = Ev.target.closest(".MGT2EOmniResultItem");
                if (!Row) return;
                const Cat = Row.getAttribute("data-category");
                const Name = Row.getAttribute("data-name");
                OmniResults.classList.add("HiddenElement");
                OmniInput.value = "";
                this.OpenEntity(Cat, Name);
            });
            document.addEventListener("click", (Ev) => {
                if (!Ev.target.closest(".MGT2EOmniSearchWrapper")) {
                    OmniResults.classList.add("HiddenElement");
                }
            });
        }

        this.RootContainer.addEventListener("keydown", (Ev) => {
            if (Ev.key !== "Enter") return;
            const DmInput = Ev.target.closest(".MGT2ETableDmInput");
            if (!DmInput) return;
            Ev.preventDefault();
            const DiceHeader = DmInput.closest(".MGT2EDiceHeader");
            const TableEl = DmInput.closest("table");
            const RollExpr = DiceHeader ? DiceHeader.getAttribute("data-roll-expr") : null;
            if (TableEl && RollExpr) {
                this.RollTableElement(TableEl, RollExpr, DiceHeader);
            }
        });

        this.RootContainer.addEventListener("click", (Ev) => {
            const RefLink = Ev.target.closest(".MGT2ERefLink");
            if (RefLink) {
                const Cat = RefLink.getAttribute("data-hover-category");
                const Name = RefLink.getAttribute("data-hover-name");
                const Source = RefLink.getAttribute("data-hover-source");
                this.OpenEntity(Cat, Name, Source);
                return;
            }
            const BookLink = Ev.target.closest(".MGT2EBookLink");
            if (BookLink) {
                const BookId = BookLink.getAttribute("data-book-id") || "CRB";
                const Chap = BookLink.getAttribute("data-chapter") || "";
                const Hdr = BookLink.getAttribute("data-header") || "";
                this.SwitchCategory("Books").then(() => {
                    const ChapIdx = Chap && !Number.isNaN(Number(Chap)) ? Number(Chap) : 0;
                    MGT2EBookReader.LoadBook(BookId, ChapIdx, Hdr);
                });
                return;
            }
            if (Ev.target.closest(".MGT2ETableDmInput")) {
                return;
            }
            const DiceHeader = Ev.target.closest(".MGT2EDiceHeader");
            if (DiceHeader) {
                const TableEl = DiceHeader.closest("table");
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
            const UwpRandomBtn = Ev.target.closest("#MGT2EUwpRandomiseButton");
            if (UwpRandomBtn) {
                const UwpInput = this.RootContainer.querySelector("#MGT2EUwpInput");
                const UwpOut = this.RootContainer.querySelector("#MGT2EUwpOutput");
                if (UwpInput) {
                    UwpInput.value = MGT2ERenderer.GenerateRandomUwp();
                    if (UwpOut) {
                        UwpOut.innerHTML = MGT2ERenderer.DecodeUwpString(UwpInput.value);
                    }
                }
                return;
            }
            const UwpBtn = Ev.target.closest("#MGT2EUwpDecodeButton");
            if (UwpBtn) {
                const UwpInput = this.RootContainer.querySelector("#MGT2EUwpInput");
                const UwpOut = this.RootContainer.querySelector("#MGT2EUwpOutput");
                if (UwpInput && UwpOut) {
                    UwpOut.innerHTML = MGT2ERenderer.DecodeUwpString(UwpInput.value);
                }
            }
        });
    },

    SwitchCategory: async function (Category) {
        this.ActiveCategory = Category;
        this.SearchQuery = "";
        if (this.ActiveFiltersByCategory[Category]) {
            this.ActiveFilters = MGT2EListFilter.NormalizeFilterState(this.ActiveFiltersByCategory[Category]);
        } else {
            this.ActiveFilters = MGT2EListFilter.GetDefaultFiltersForCategory(Category);
            if (Category !== "Home" && Category !== "Books") {
                this.ActiveFiltersByCategory[Category] = this.ActiveFilters;
            }
        }
        this.SortKey = "Name";
        this.SortAsc = true;

        const ListSearch = this.RootContainer.querySelector("#MGT2EListSearchInput");
        if (ListSearch) ListSearch.value = "";

        this.RootContainer.querySelectorAll(".MGT2ENavTab").forEach((Btn) => {
            Btn.classList.toggle("ActiveTab", Btn.getAttribute("data-category") === Category);
        });

        const HomeStage = this.RootContainer.querySelector("#MGT2EHomeStage");
        const SplitWorkspace = this.RootContainer.querySelector("#MGT2ESplitWorkspace");
        const BookWorkspace = this.RootContainer.querySelector("#MGT2EBookReaderWorkspace");

        if (Category === "Home") {
            HomeStage.classList.remove("HiddenElement");
            SplitWorkspace.classList.add("HiddenElement");
            BookWorkspace.classList.add("HiddenElement");
            return;
        }

        if (Category === "Books") {
            HomeStage.classList.add("HiddenElement");
            SplitWorkspace.classList.add("HiddenElement");
            BookWorkspace.classList.remove("HiddenElement");
            await MGT2EBookReader.ShowLibrary();
            return;
        }

        HomeStage.classList.add("HiddenElement");
        BookWorkspace.classList.add("HiddenElement");
        SplitWorkspace.classList.remove("HiddenElement");

        await this.EnsureCategoryLoaded(Category);
        this.RenderFilterChips();
        this.RefreshList();
        if (this.FilteredRecords.length > 0) {
            this.SelectRecord(this.FilteredRecords[0]);
        } else {
            this.SelectedRecord = null;
            this.RenderSelectedRecord();
        }
    },

    EnsureCategoryLoaded: async function (Category) {
        if (this.Datasets[Category]) {
            return this.Datasets[Category];
        }
        try {
            const Response = await NetworkClient.Fetch("/Library/MGT2E/Dataset/" + encodeURIComponent(String(Category)));
            if (Response.ok) {
                const Payload = await Response.json();
                this.Datasets[Category] = (Payload.Records || []).map((R) => MGT2ERenderer.NormalizeRecord(R));
                return this.Datasets[Category];
            }
        } catch (ErrorValue) {
            this.Datasets[Category] = [];
        }
        return [];
    },

    RenderFilterChips: function () {
        const Container = this.RootContainer.querySelector("#MGT2EFilterChipsRow");
        if (!Container) return;

        const Records = this.Datasets[this.ActiveCategory] || [];
        const NormState = MGT2EListFilter.NormalizeFilterState(this.ActiveFilters);
        if (this.FiltersHidden || Records.length === 0) {
            Container.innerHTML = "";
            Container.classList.add("HiddenElement");
            return;
        }

        const Schema = MGT2EListFilter.GetFilterSchemaForCategory(this.ActiveCategory);
        const BoundsByGroup = MGT2EListFilter.ComputeRangeBounds(this.ActiveCategory, Records);
        const HiddenMiniGroups = NormState.HiddenMiniGroups || {};
        const ChipsHtml = [];

        if (NormState.CombineMode && NormState.CombineMode !== "and") {
            ChipsHtml.push(
                '<button type="button" class="MGT2EFilterChip IncludeChip" data-chip-kind="combine" title="Reset global combine mode to AND">' +
                'Combine: ' + MGT2ERenderer.EscapeHtml(NormState.CombineMode.toUpperCase()) + ' &times;</button>'
            );
        }

        Schema.forEach((Def) => {
            if (HiddenMiniGroups[Def.GroupKey]) return;
            const GroupState = NormState.Groups[Def.GroupKey];
            if (!GroupState) return;

            if (Def.FilterType === "Range") {
                const Bounds = BoundsByGroup[Def.GroupKey];
                if (!Bounds) return;
                const HasMin = GroupState.Min !== null && GroupState.Min > Bounds.BoundsMin;
                const HasMax = GroupState.Max !== null && GroupState.Max < Bounds.BoundsMax;
                if (!HasMin && !HasMax) return;
                const EffMin = HasMin ? GroupState.Min : Bounds.BoundsMin;
                const EffMax = HasMax ? GroupState.Max : Bounds.BoundsMax;
                const LabelText = Def.GroupLabel + ": " +
                    MGT2EListFilter.FormatRangeValue(Def, EffMin) + " - " +
                    MGT2EListFilter.FormatRangeValue(Def, EffMax);
                ChipsHtml.push(
                    '<button type="button" class="MGT2EFilterChip IncludeChip" data-chip-kind="range" data-filter-group="' +
                    MGT2ERenderer.EscapeHtml(Def.GroupKey) + '" title="Reset range">' +
                    MGT2ERenderer.EscapeHtml(LabelText) + ' &times;</button>'
                );
                return;
            }

            const HasCustomCombine = (GroupState.CombineInclude && GroupState.CombineInclude !== "or") ||
                (GroupState.CombineExclude && GroupState.CombineExclude !== "or") ||
                (NormState.CombineMode === "custom" && GroupState.CombineGroupAs === "or");
            if (HasCustomCombine) {
                const Parts = [];
                if (GroupState.CombineInclude !== "or") Parts.push("In:" + GroupState.CombineInclude.toUpperCase());
                if (GroupState.CombineExclude !== "or") Parts.push("Ex:" + GroupState.CombineExclude.toUpperCase());
                if (NormState.CombineMode === "custom" && GroupState.CombineGroupAs === "or") Parts.push("Grp:OR");
                ChipsHtml.push(
                    '<button type="button" class="MGT2EFilterChip LogicChip" data-chip-kind="group-combine" data-filter-group="' +
                    MGT2ERenderer.EscapeHtml(Def.GroupKey) + '" title="Reset group logic">' +
                    MGT2ERenderer.EscapeHtml(Def.GroupLabel + " [" + Parts.join(" ") + "]") + ' &times;</button>'
                );
            }

            const DefaultSet = new Set(Def.DefaultSelected || []);
            const Entries = Object.entries(GroupState.States || {}).filter(([, StateVal]) => StateVal === 1 || StateVal === 2);
            Entries.sort(([KeyA], [KeyB]) => String(KeyA).localeCompare(String(KeyB)));
            Entries.forEach(([Val, StateVal]) => {
                const ModeClass = StateVal === 2 ? "ExcludeChip" : "IncludeChip";
                const DefaultClass = (StateVal === 1 && DefaultSet.has(Val)) ? " DefaultChip" : "";
                const Prefix = StateVal === 2 ? "NOT " : "";
                ChipsHtml.push(
                    '<button type="button" class="MGT2EFilterChip ' + ModeClass + DefaultClass + '" data-chip-kind="pill" data-filter-group="' +
                    MGT2ERenderer.EscapeHtml(Def.GroupKey) + '" data-filter-value="' +
                    MGT2ERenderer.EscapeHtml(Val) + '" title="Remove filter">' +
                    MGT2ERenderer.EscapeHtml(Def.GroupLabel + ": " + Prefix + Val) + ' &times;</button>'
                );
            });
        });

        if (ChipsHtml.length === 0) {
            Container.innerHTML = "";
            Container.classList.add("HiddenElement");
            return;
        }

        Container.classList.remove("HiddenElement");
        Container.innerHTML = ChipsHtml.join("");
    },

    _EnsureDraftGroup: function (GroupKey) {
        if (!this.DraftFilters) {
            this.DraftFilters = MGT2EListFilter.CloneFilterState(this.ActiveFilters);
        }
        if (!this.DraftFilters.Groups[GroupKey]) {
            this.DraftFilters.Groups[GroupKey] = MGT2EListFilter.CreateDefaultGroupState();
        }
        return this.DraftFilters.Groups[GroupKey];
    },

    _NextCombineMode: function (Current) {
        if (Current === "or") return "and";
        if (Current === "and") return "xor";
        return "or";
    },

    _NextGlobalCombineMode: function (Current) {
        if (Current === "and") return "or";
        if (Current === "or") return "custom";
        return "and";
    },

    _BuildPillOptionHtml: function (GroupKey, Opt, PillState) {
        const StateVal = PillState === 1 || PillState === 2 ? PillState : 0;
        const ZeroClass = Opt.FilteredCount === 0 ? " MGT2EFilterOptionZeroMatch" : "";
        const SearchText = String(Opt.DisplayLabel + " " + Opt.Value).toLowerCase();
        const CountLabel = Opt.FilteredCount !== Opt.Count
            ? (Opt.FilteredCount + "/" + Opt.Count)
            : String(Opt.Count);
        return '<button type="button" class="Button MGT2EFilterOptionButton' + ZeroClass + '" data-filter-group="' +
            MGT2ERenderer.EscapeHtml(GroupKey) + '" data-filter-value="' +
            MGT2ERenderer.EscapeHtml(Opt.Value) + '" data-pill-state="' + StateVal + '" data-search-text="' +
            MGT2ERenderer.EscapeHtml(SearchText) + '" title="Left-click: Include/Exclude/Clear | Right-click: Reverse | Shift+Click: Isolate">' +
            '<span class="MGT2EFilterOptionLabel">' + MGT2ERenderer.EscapeHtml(Opt.DisplayLabel) + '</span>' +
            '<span class="MGT2EFilterOptionCount">(' + MGT2ERenderer.EscapeHtml(CountLabel) + ')</span></button>';
    },

    BuildFilterModalHtml: function () {
        const Records = this.Datasets[this.ActiveCategory] || [];
        const Draft = this.DraftFilters || MGT2EListFilter.CloneFilterState(this.ActiveFilters);
        const Groups = MGT2EListFilter.ExtractFilterGroups(this.ActiveCategory, Records, Draft, this.SourceDisplayNames);
        const CombineMode = Draft.CombineMode || "and";
        const Presets = this.FilterPresetsByCategory[this.ActiveCategory] || {};
        const PresetNames = Object.keys(Presets).sort((A, B) => A.localeCompare(B));

        let Html = '<div class="MGT2EFilterModalBody">';
        Html += '<div class="MGT2EFilterModalActions">' +
            '<div class="MGT2EFilterModalActionsLeft">' +
                '<span class="MGT2EStatblockSubtitle">' + MGT2ERenderer.EscapeHtml(this.ActiveCategory) + ' Filters (' + Records.length + ')</span>' +
                '<input type="text" id="MGT2EFilterModalSearchInput" class="MGT2EListSearchInput MGT2EFilterModalSearchInput" placeholder="Search filters..." autocomplete="off" value="' + MGT2ERenderer.EscapeHtml(this.ModalSearchQuery) + '" />' +
            '</div>' +
            '<div class="MGT2EFilterModalActionsRight">' +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalCombineMode" title="Cycle cross-group logic (AND / OR / Custom)">Combine: ' + MGT2ERenderer.EscapeHtml(CombineMode.toUpperCase()) + '</button>' +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalShowAll">Show All</button>' +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalHideAll">Hide All</button>' +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalReset" title="Restore category defaults (Shift+Click to clear all)">Reset</button>' +
                '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalClearAll">Clear All</button>' +
            '</div>' +
            '</div>';

        Html += '<div class="MGT2EFilterModalPresetsRow">' +
            '<span class="MGT2EFilterPresetLabel">Presets:</span>' +
            '<select id="MGT2EFilterPresetSelect" class="MGT2EFilterPresetSelect">' +
                '<option value="">-- Select Preset --</option>' +
                PresetNames.map((Name) => '<option value="' + MGT2ERenderer.EscapeHtml(Name) + '">' + MGT2ERenderer.EscapeHtml(Name) + '</option>').join("") +
            '</select>' +
            '<button type="button" class="Button MGT2ESmallButton MGT2EFilterPresetLoadBtn">Load</button>' +
            '<input type="text" id="MGT2EFilterPresetNameInput" class="MGT2EFilterPresetNameInput" placeholder="Preset name..." autocomplete="off" />' +
            '<button type="button" class="Button MGT2ESmallButton MGT2EFilterPresetSaveBtn">Save Preset</button>' +
            '<button type="button" class="Button MGT2ESmallButton MGT2EFilterPresetDeleteBtn">Delete</button>' +
            '</div>';

        Html += '<div class="MGT2EFilterGroupsScroller">';
        if (Groups.length === 0) {
            Html += '<div class="MGT2EEmptyListMessage">No filter options available for this category.</div>';
        } else {
            Groups.forEach((Grp) => {
                const GroupState = Draft.Groups[Grp.GroupKey] || MGT2EListFilter.CreateDefaultGroupState();
                const IsCollapsed = Boolean(Draft.CollapsedGroups && Draft.CollapsedGroups[Grp.GroupKey]);
                const IsSummaryHidden = Boolean(Draft.HiddenMiniGroups && Draft.HiddenMiniGroups[Grp.GroupKey]);
                const Counts = MGT2EListFilter.CountGroupStates(GroupState);
                const IsRangeActive = Grp.FilterType === "Range" && (
                    (GroupState.Min !== null && GroupState.Min > Grp.BoundsMin) ||
                    (GroupState.Max !== null && GroupState.Max < Grp.BoundsMax)
                );

                let BadgesHtml = "";
                if (IsCollapsed) {
                    if (Grp.FilterType === "Range" && IsRangeActive) {
                        BadgesHtml += '<span class="MGT2EFilterSummaryBadgeInclude">1</span>';
                    } else {
                        if (Counts.IncludeCount > 0) {
                            BadgesHtml += '<span class="MGT2EFilterSummaryBadgeInclude">' + Counts.IncludeCount + '</span>';
                        }
                        if (Counts.ExcludeCount > 0) {
                            BadgesHtml += '<span class="MGT2EFilterSummaryBadgeExclude">' + Counts.ExcludeCount + '</span>';
                        }
                    }
                }

                Html += '<div class="MGT2EFilterCategoryGroup" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '">' +
                    '<div class="MGT2EFilterCategoryHeader">' +
                        '<div class="MGT2EFilterCategoryTitleWrap">' +
                            '<span class="MGT2EFilterCategoryTitle">' + MGT2ERenderer.EscapeHtml(Grp.GroupLabel) + '</span>' +
                            BadgesHtml +
                        '</div>' +
                        '<div class="MGT2EFilterGroupControls">';

                if (CombineMode === "custom") {
                    const GroupAs = (GroupState.CombineGroupAs || "and").toUpperCase();
                    Html += '<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupCombineAsBtn" data-filter-group="' +
                        MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" title="Combine this group as AND or OR">' + GroupAs + '</button>';
                }

                if (Grp.FilterType === "Pill") {
                    const IncMode = (GroupState.CombineInclude || "or").toUpperCase();
                    const ExcMode = (GroupState.CombineExclude || "or").toUpperCase();
                    Html += '<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupBulkBtn" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" data-bulk-action="all" title="Include all (respects search unless Shift held)">All</button>' +
                        '<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupBulkBtn" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" data-bulk-action="clear" title="Clear group">Clear</button>' +
                        '<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupBulkBtn" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" data-bulk-action="none" title="Exclude all">None</button>' +
                        '<button type="button" class="Button MGT2ESmallButton MGT2EFilterGroupBulkBtn" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" data-bulk-action="default" title="Restore group default">Default</button>' +
                        '<button type="button" class="Button MGT2ESmallButton MGT2EFilterCombineIncludeBtn" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" title="Include match mode (OR / AND / XOR)">In:' + IncMode + '</button>' +
                        '<button type="button" class="Button MGT2ESmallButton MGT2EFilterCombineExcludeBtn" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" title="Exclude match mode (OR / AND / XOR)">Ex:' + ExcMode + '</button>';
                } else {
                    Html += '<button type="button" class="Button MGT2ESmallButton MGT2EFilterRangeResetBtn" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '">Reset</button>';
                }

                Html += '<button type="button" class="Button MGT2ESmallButton MGT2EFilterSummaryToggleBtn' + (IsSummaryHidden ? " ActiveOption" : "") + '" data-filter-group="' +
                    MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" title="Toggle visibility in summary chips bar">' + (IsSummaryHidden ? "Bar:Off" : "Bar:On") + '</button>' +
                    '<button type="button" class="Button MGT2ESmallButton MGT2EFilterCollapseBtn" data-filter-group="' +
                    MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" title="Collapse or expand group">' + (IsCollapsed ? "[+]" : "[-]") + '</button>' +
                    '</div></div>';

                if (!IsCollapsed) {
                    if (Grp.FilterType === "Range") {
                        const EffMin = GroupState.Min !== null ? Math.max(Grp.BoundsMin, Math.min(Grp.BoundsMax, GroupState.Min)) : Grp.BoundsMin;
                        const EffMax = GroupState.Max !== null ? Math.min(Grp.BoundsMax, Math.max(Grp.BoundsMin, GroupState.Max)) : Grp.BoundsMax;
                        Html += '<div class="MGT2ERangeControlsRow" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" data-bounds-min="' + Grp.BoundsMin + '" data-bounds-max="' + Grp.BoundsMax + '">' +
                            '<label class="MGT2ERangeLabel">Min: <input type="number" class="MGT2ERangeNumberInput MGT2ERangeMinInput" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" min="' + Grp.BoundsMin + '" max="' + Grp.BoundsMax + '" step="' + Grp.Step + '" value="' + EffMin + '" /></label>' +
                            '<input type="range" class="MGT2ERangeSlider MGT2ERangeMinSlider" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" min="' + Grp.BoundsMin + '" max="' + Grp.BoundsMax + '" step="' + Grp.Step + '" value="' + EffMin + '" />' +
                            '<input type="range" class="MGT2ERangeSlider MGT2ERangeMaxSlider" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" min="' + Grp.BoundsMin + '" max="' + Grp.BoundsMax + '" step="' + Grp.Step + '" value="' + EffMax + '" />' +
                            '<label class="MGT2ERangeLabel">Max: <input type="number" class="MGT2ERangeNumberInput MGT2ERangeMaxInput" data-filter-group="' + MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" min="' + Grp.BoundsMin + '" max="' + Grp.BoundsMax + '" step="' + Grp.Step + '" value="' + EffMax + '" /></label>' +
                            '<span class="MGT2ERangePreview">' + MGT2ERenderer.EscapeHtml(MGT2EListFilter.FormatRangeValue(Grp, EffMin) + " - " + MGT2EListFilter.FormatRangeValue(Grp, EffMax)) + '</span>' +
                            '</div>';
                    } else if (Grp.Nests && Grp.Nests.length > 1) {
                        Html += '<div class="MGT2EFilterNestHeaderRow">';
                        Grp.Nests.forEach((NestName) => {
                            const FullNestKey = Grp.GroupKey + "::" + NestName;
                            const NestHidden = Boolean(Draft.CollapsedNests && Draft.CollapsedNests[FullNestKey]);
                            Html += '<button type="button" class="Button MGT2ESmallButton MGT2EFilterNestButton" data-nest-key="' + MGT2ERenderer.EscapeHtml(FullNestKey) + '">' +
                                MGT2ERenderer.EscapeHtml(NestName) + ' [' + (NestHidden ? "+" : "-") + ']</button>';
                        });
                        Html += '</div>';
                        Grp.Nests.forEach((NestName) => {
                            const FullNestKey = Grp.GroupKey + "::" + NestName;
                            const NestHidden = Boolean(Draft.CollapsedNests && Draft.CollapsedNests[FullNestKey]);
                            if (NestHidden) return;
                            const NestOpts = Grp.Options.filter((Opt) => Opt.NestKey === NestName);
                            if (NestOpts.length === 0) return;
                            Html += '<div class="MGT2EFilterNestSection" data-nest-key="' + MGT2ERenderer.EscapeHtml(FullNestKey) + '">' +
                                '<div class="MGT2EFilterNestTitle">' + MGT2ERenderer.EscapeHtml(NestName) + '</div>' +
                                '<div class="MGT2EFilterOptionsGrid">' +
                                NestOpts.map((Opt) => this._BuildPillOptionHtml(Grp.GroupKey, Opt, (GroupState.States || {})[Opt.Value])).join("") +
                                '</div></div>';
                        });
                    } else {
                        Html += '<div class="MGT2EFilterOptionsGrid">' +
                            Grp.Options.map((Opt) => this._BuildPillOptionHtml(Grp.GroupKey, Opt, (GroupState.States || {})[Opt.Value])).join("") +
                            '</div>';
                    }
                }
                Html += '</div>';
            });
        }
        Html += '</div>';

        Html += '<div class="MGT2EFilterModalFooter">' +
            '<span class="MGT2EFilterModalHint">Left-click: Include / Exclude / Clear &bull; Right-click: Reverse &bull; Shift+Click: Isolate</span>' +
            '<div class="MGT2EFilterModalFooterButtons">' +
                '<button type="button" class="Button MGT2EFilterModalSave">Save</button>' +
                '<button type="button" class="Button MGT2EFilterModalCancel">Cancel</button>' +
            '</div>' +
            '</div>';
        Html += '</div>';
        return Html;
    },

    ApplyModalSearchFilter: function () {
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
                const SearchText = Btn.getAttribute("data-search-text") || "";
                const Match = !Term || SearchText.includes(Term);
                Btn.classList.toggle("HiddenElement", !Match);
                if (Match) AnyVisible = true;
            });
            GroupEl.querySelectorAll(".MGT2EFilterNestSection").forEach((NestEl) => {
                const VisibleInNest = NestEl.querySelectorAll(".MGT2EFilterOptionButton:not(.HiddenElement)").length > 0;
                NestEl.classList.toggle("HiddenElement", !VisibleInNest);
            });
            GroupEl.classList.toggle("HiddenElement", !AnyVisible);
        });
    },

    ReRenderOpenFilterModal: function () {
        const ModalContent = document.getElementById("WindowContent_WindowMGT2EFilters");
        if (!ModalContent) return;
        const Scroller = ModalContent.querySelector(".MGT2EFilterGroupsScroller");
        const PrevScrollTop = Scroller ? Scroller.scrollTop : 0;
        ModalContent.innerHTML = this.BuildFilterModalHtml();
        this.ApplyModalSearchFilter();
        const NewScroller = ModalContent.querySelector(".MGT2EFilterGroupsScroller");
        if (NewScroller) {
            NewScroller.scrollTop = PrevScrollTop;
        }
    },

    SyncOpenFilterModal: function () {
        const ModalContent = document.getElementById("WindowContent_WindowMGT2EFilters");
        if (!ModalContent) return;
        this.DraftFilters = MGT2EListFilter.CloneFilterState(this.ActiveFilters);
        this.ReRenderOpenFilterModal();
    },

    OpenFilterOptionsWindow: function (RefreshOnly) {
        if (typeof WindowManager === "undefined") return;
        const WindowId = "WindowMGT2EFilters";
        if (RefreshOnly && !document.getElementById(WindowId)) {
            return;
        }
        if (!RefreshOnly) {
            this.DraftFilters = MGT2EListFilter.CloneFilterState(this.ActiveFilters);
            this.ModalSearchQuery = "";
        }
        WindowManager.OpenWindow({
            ID: WindowId,
            Title: "Filter",
            MinWidth: 480,
            MinHeight: 360,
            BypassPlacement: true,
            ExactPlacement: true,
            SizePercent: 75,
            IsResizable: false,
            IsModal: true,
            KillOnClose: true,
            ContentHTML: this.BuildFilterModalHtml()
        });
        this.ApplyModalSearchFilter();

        const ModalContent = document.getElementById("WindowContent_" + WindowId);
        if (ModalContent && !ModalContent.dataset.mgt2eFilterModalBound) {
            ModalContent.dataset.mgt2eFilterModalBound = "true";
            this.BindFilterModalEvents(ModalContent, WindowId);
        }
    },

    BindFilterModalEvents: function (ModalContent, WindowId) {
        ModalContent.addEventListener("input", (Ev) => {
            if (Ev.target && Ev.target.id === "MGT2EFilterModalSearchInput") {
                this.ModalSearchQuery = Ev.target.value || "";
                this.ApplyModalSearchFilter();
                return;
            }
            const RangeInput = Ev.target.closest(".MGT2ERangeMinInput, .MGT2ERangeMaxInput, .MGT2ERangeMinSlider, .MGT2ERangeMaxSlider");
            if (RangeInput) {
                const GroupKey = RangeInput.getAttribute("data-filter-group");
                const Row = ModalContent.querySelector('.MGT2ERangeControlsRow[data-filter-group="' + GroupKey + '"]');
                if (!GroupKey || !Row) return;
                const BoundsMin = Number(Row.getAttribute("data-bounds-min"));
                const BoundsMax = Number(Row.getAttribute("data-bounds-max"));
                const MinNum = Row.querySelector(".MGT2ERangeMinInput");
                const MaxNum = Row.querySelector(".MGT2ERangeMaxInput");
                const MinSlider = Row.querySelector(".MGT2ERangeMinSlider");
                const MaxSlider = Row.querySelector(".MGT2ERangeMaxSlider");
                const IsMinControl = RangeInput.classList.contains("MGT2ERangeMinInput") || RangeInput.classList.contains("MGT2ERangeMinSlider");
                let NextMin = IsMinControl ? Number(RangeInput.value) : Number(MinNum.value);
                let NextMax = !IsMinControl ? Number(RangeInput.value) : Number(MaxNum.value);
                if (Number.isNaN(NextMin)) NextMin = BoundsMin;
                if (Number.isNaN(NextMax)) NextMax = BoundsMax;
                NextMin = Math.max(BoundsMin, Math.min(BoundsMax, NextMin));
                NextMax = Math.max(BoundsMin, Math.min(BoundsMax, NextMax));
                if (NextMin > NextMax) {
                    if (IsMinControl) NextMax = NextMin;
                    else NextMin = NextMax;
                }
                MinNum.value = String(NextMin);
                MinSlider.value = String(NextMin);
                MaxNum.value = String(NextMax);
                MaxSlider.value = String(NextMax);
                const GroupState = this._EnsureDraftGroup(GroupKey);
                GroupState.Min = NextMin <= BoundsMin ? null : NextMin;
                GroupState.Max = NextMax >= BoundsMax ? null : NextMax;
                const SchemaDef = MGT2EListFilter.GetFilterSchemaForCategory(this.ActiveCategory).find((D) => D.GroupKey === GroupKey) || {};
                const Preview = Row.querySelector(".MGT2ERangePreview");
                if (Preview) {
                    Preview.textContent = MGT2EListFilter.FormatRangeValue(SchemaDef, NextMin) + " - " + MGT2EListFilter.FormatRangeValue(SchemaDef, NextMax);
                }
            }
        });

        ModalContent.addEventListener("contextmenu", (Ev) => {
            const OptBtn = Ev.target.closest(".MGT2EFilterOptionButton");
            if (!OptBtn) return;
            Ev.preventDefault();
            const GroupKey = OptBtn.getAttribute("data-filter-group");
            const Val = OptBtn.getAttribute("data-filter-value");
            if (!GroupKey || !Val) return;
            const GroupState = this._EnsureDraftGroup(GroupKey);
            if (Ev.shiftKey) {
                GroupState.States = {};
            }
            const Curr = GroupState.States[Val] || 0;
            const Next = Curr === 0 ? 2 : (Curr === 2 ? 1 : 0);
            if (Next === 0) delete GroupState.States[Val];
            else GroupState.States[Val] = Next;
            this.ReRenderOpenFilterModal();
        });

        ModalContent.addEventListener("click", (Ev) => {
            if (Ev.target.closest(".MGT2EFilterModalSave")) {
                this.ActiveFilters = MGT2EListFilter.CloneFilterState(this.DraftFilters);
                this.ActiveFiltersByCategory[this.ActiveCategory] = this.ActiveFilters;
                this.DraftFilters = null;
                this.PersistFilterState();
                this.RefreshList();
                WindowManager.CloseWindow(WindowId);
                return;
            }
            if (Ev.target.closest(".MGT2EFilterModalCancel")) {
                this.DraftFilters = null;
                WindowManager.CloseWindow(WindowId);
                return;
            }
            if (Ev.target.closest(".MGT2EFilterModalCombineMode")) {
                this.DraftFilters.CombineMode = this._NextGlobalCombineMode(this.DraftFilters.CombineMode || "and");
                this.ReRenderOpenFilterModal();
                return;
            }
            if (Ev.target.closest(".MGT2EFilterModalShowAll")) {
                this.DraftFilters.CollapsedGroups = {};
                this.ReRenderOpenFilterModal();
                return;
            }
            if (Ev.target.closest(".MGT2EFilterModalHideAll")) {
                const Schema = MGT2EListFilter.GetFilterSchemaForCategory(this.ActiveCategory);
                Schema.forEach((Def) => {
                    this.DraftFilters.CollapsedGroups[Def.GroupKey] = true;
                });
                this.ReRenderOpenFilterModal();
                return;
            }
            if (Ev.target.closest(".MGT2EFilterModalReset")) {
                this.DraftFilters = Ev.shiftKey
                    ? MGT2EListFilter.CreateEmptyFilterState()
                    : MGT2EListFilter.GetDefaultFiltersForCategory(this.ActiveCategory);
                this.ReRenderOpenFilterModal();
                return;
            }
            if (Ev.target.closest(".MGT2EFilterModalClearAll")) {
                this.DraftFilters = MGT2EListFilter.CreateEmptyFilterState();
                this.ReRenderOpenFilterModal();
                return;
            }
            if (Ev.target.closest(".MGT2EFilterPresetSaveBtn")) {
                const NameInput = ModalContent.querySelector("#MGT2EFilterPresetNameInput");
                const PresetName = NameInput ? NameInput.value.trim() : "";
                if (!PresetName) return;
                if (!this.FilterPresetsByCategory[this.ActiveCategory]) {
                    this.FilterPresetsByCategory[this.ActiveCategory] = {};
                }
                this.FilterPresetsByCategory[this.ActiveCategory][PresetName] = MGT2EListFilter.CloneFilterState(this.DraftFilters);
                this.PersistFilterState();
                this.ReRenderOpenFilterModal();
                return;
            }
            if (Ev.target.closest(".MGT2EFilterPresetLoadBtn")) {
                const Select = ModalContent.querySelector("#MGT2EFilterPresetSelect");
                const PresetName = Select ? Select.value : "";
                const Presets = this.FilterPresetsByCategory[this.ActiveCategory] || {};
                if (PresetName && Presets[PresetName]) {
                    this.DraftFilters = MGT2EListFilter.CloneFilterState(Presets[PresetName]);
                    this.ReRenderOpenFilterModal();
                }
                return;
            }
            if (Ev.target.closest(".MGT2EFilterPresetDeleteBtn")) {
                const Select = ModalContent.querySelector("#MGT2EFilterPresetSelect");
                const PresetName = Select ? Select.value : "";
                const Presets = this.FilterPresetsByCategory[this.ActiveCategory] || {};
                if (PresetName && Presets[PresetName]) {
                    delete Presets[PresetName];
                    this.PersistFilterState();
                    this.ReRenderOpenFilterModal();
                }
                return;
            }

            const BulkBtn = Ev.target.closest(".MGT2EFilterGroupBulkBtn");
            if (BulkBtn) {
                const GroupKey = BulkBtn.getAttribute("data-filter-group");
                const Action = BulkBtn.getAttribute("data-bulk-action");
                if (!GroupKey || !Action) return;
                const GroupState = this._EnsureDraftGroup(GroupKey);
                if (Action === "default") {
                    const Defaults = MGT2EListFilter.GetDefaultFiltersForCategory(this.ActiveCategory);
                    GroupState.States = Defaults.Groups[GroupKey] ? Object.assign({}, Defaults.Groups[GroupKey].States) : {};
                    this.ReRenderOpenFilterModal();
                    return;
                }
                const TargetState = Action === "all" ? 1 : (Action === "none" ? 2 : 0);
                const UseSearchScope = Boolean((this.ModalSearchQuery || "").trim()) && !Ev.shiftKey;
                const GroupEl = ModalContent.querySelector('.MGT2EFilterCategoryGroup[data-filter-group="' + GroupKey + '"]');
                if (GroupEl) {
                    GroupEl.querySelectorAll(".MGT2EFilterOptionButton").forEach((Btn) => {
                        const Val = Btn.getAttribute("data-filter-value");
                        if (!Val) return;
                        if (UseSearchScope && Btn.classList.contains("HiddenElement")) {
                            return;
                        }
                        if (TargetState === 0) delete GroupState.States[Val];
                        else GroupState.States[Val] = TargetState;
                    });
                }
                this.ReRenderOpenFilterModal();
                return;
            }

            const CombineIncBtn = Ev.target.closest(".MGT2EFilterCombineIncludeBtn");
            if (CombineIncBtn) {
                const GroupKey = CombineIncBtn.getAttribute("data-filter-group");
                const GroupState = this._EnsureDraftGroup(GroupKey);
                GroupState.CombineInclude = this._NextCombineMode(GroupState.CombineInclude || "or");
                this.ReRenderOpenFilterModal();
                return;
            }
            const CombineExcBtn = Ev.target.closest(".MGT2EFilterCombineExcludeBtn");
            if (CombineExcBtn) {
                const GroupKey = CombineExcBtn.getAttribute("data-filter-group");
                const GroupState = this._EnsureDraftGroup(GroupKey);
                GroupState.CombineExclude = this._NextCombineMode(GroupState.CombineExclude || "or");
                this.ReRenderOpenFilterModal();
                return;
            }
            const GroupAsBtn = Ev.target.closest(".MGT2EFilterGroupCombineAsBtn");
            if (GroupAsBtn) {
                const GroupKey = GroupAsBtn.getAttribute("data-filter-group");
                const GroupState = this._EnsureDraftGroup(GroupKey);
                GroupState.CombineGroupAs = GroupState.CombineGroupAs === "or" ? "and" : "or";
                this.ReRenderOpenFilterModal();
                return;
            }
            const RangeResetBtn = Ev.target.closest(".MGT2EFilterRangeResetBtn");
            if (RangeResetBtn) {
                const GroupKey = RangeResetBtn.getAttribute("data-filter-group");
                const GroupState = this._EnsureDraftGroup(GroupKey);
                GroupState.Min = null;
                GroupState.Max = null;
                this.ReRenderOpenFilterModal();
                return;
            }
            const SummaryToggleBtn = Ev.target.closest(".MGT2EFilterSummaryToggleBtn");
            if (SummaryToggleBtn) {
                const GroupKey = SummaryToggleBtn.getAttribute("data-filter-group");
                if (this.DraftFilters.HiddenMiniGroups[GroupKey]) {
                    delete this.DraftFilters.HiddenMiniGroups[GroupKey];
                } else {
                    this.DraftFilters.HiddenMiniGroups[GroupKey] = true;
                }
                this.ReRenderOpenFilterModal();
                return;
            }
            const CollapseBtn = Ev.target.closest(".MGT2EFilterCollapseBtn");
            if (CollapseBtn) {
                const GroupKey = CollapseBtn.getAttribute("data-filter-group");
                if (this.DraftFilters.CollapsedGroups[GroupKey]) {
                    delete this.DraftFilters.CollapsedGroups[GroupKey];
                } else {
                    this.DraftFilters.CollapsedGroups[GroupKey] = true;
                }
                this.ReRenderOpenFilterModal();
                return;
            }
            const NestBtn = Ev.target.closest(".MGT2EFilterNestButton");
            if (NestBtn) {
                const NestKey = NestBtn.getAttribute("data-nest-key");
                if (this.DraftFilters.CollapsedNests[NestKey]) {
                    delete this.DraftFilters.CollapsedNests[NestKey];
                } else {
                    this.DraftFilters.CollapsedNests[NestKey] = true;
                }
                this.ReRenderOpenFilterModal();
                return;
            }

            const OptBtn = Ev.target.closest(".MGT2EFilterOptionButton");
            if (!OptBtn) return;
            const GroupKey = OptBtn.getAttribute("data-filter-group");
            const Val = OptBtn.getAttribute("data-filter-value");
            if (!GroupKey || !Val) return;
            const GroupState = this._EnsureDraftGroup(GroupKey);
            if (Ev.shiftKey) {
                GroupState.States = {};
            }
            const Curr = GroupState.States[Val] || 0;
            const Next = (Curr + 1) % 3;
            if (Next === 0) delete GroupState.States[Val];
            else GroupState.States[Val] = Next;
            this.ReRenderOpenFilterModal();
        });
    },

    GetVisibleColumnKeys: function (Category) {
        const AllCols = MGT2EListFilter.GetColumnsForCategory(Category);
        if (!this.VisibleColumnsByCategory[Category]) {
            const Defaults = ["Name", "Source"].filter((Key) => AllCols.some((C) => C.Key === Key));
            this.VisibleColumnsByCategory[Category] = Defaults.length > 0 ? Defaults : AllCols.slice(0, 2).map((C) => C.Key);
        }
        const Visible = this.VisibleColumnsByCategory[Category];
        if (AllCols.some((C) => C.Key === "Name") && !Visible.includes("Name")) {
            Visible.unshift("Name");
        }
        return Visible;
    },

    ToggleColumnVisibility: function (ColKey) {
        if (ColKey === "Name") {
            return;
        }
        const Category = this.ActiveCategory;
        const Visible = this.GetVisibleColumnKeys(Category).slice();
        const Idx = Visible.indexOf(ColKey);
        if (Idx >= 0) {
            if (Visible.length <= 1) {
                return;
            }
            Visible.splice(Idx, 1);
        } else {
            Visible.push(ColKey);
        }
        this.VisibleColumnsByCategory[Category] = Visible;
        this.RefreshList();
    },

    GetNormalizedVisibleColumns: function (Category) {
        const AllCols = MGT2EListFilter.GetColumnsForCategory(Category);
        const VisibleKeys = this.GetVisibleColumnKeys(Category);
        const ActiveCols = AllCols.filter((Col) => VisibleKeys.includes(Col.Key));
        const FinalCols = ActiveCols.length > 0 ? ActiveCols : AllCols.slice(0, 1);
        const TotalRaw = FinalCols.reduce((Sum, Col) => Sum + (parseFloat(Col.Width) || 25), 0);
        return FinalCols.map((Col) => ({
            Key: Col.Key,
            Label: Col.Label,
            Width: ((parseFloat(Col.Width) || 25) / TotalRaw * 100).toFixed(2) + "%"
        }));
    },

    RefreshList: function () {
        this.RenderFilterChips();
        const Records = this.Datasets[this.ActiveCategory] || [];
        this.FilteredRecords = MGT2EListFilter.FilterAndSort(
            Records,
            this.SearchQuery,
            this.ActiveFilters,
            this.SortKey,
            this.SortAsc,
            this.ActiveCategory
        );

        const CountLabel = this.RootContainer.querySelector("#MGT2EListCountLabel");
        if (CountLabel) {
            CountLabel.textContent = this.FilteredRecords.length + " / " + Records.length;
        }

        const Columns = this.GetNormalizedVisibleColumns(this.ActiveCategory);
        const HeaderRow = this.RootContainer.querySelector("#MGT2EListHeaderRow");
        if (HeaderRow) {
            HeaderRow.innerHTML = Columns.map((Column) => {
                const Arrow = this.SortKey === Column.Key ? (this.SortAsc ? " ▲" : " ▼") : "";
                const ExtraClass = Column.Key === "Source" ? " MGT2ESourceCol" : "";
                return '<button type="button" class="MGT2EListSortCol' + ExtraClass + '" data-sort-key="' + Column.Key + '">' + MGT2ERenderer.EscapeHtml(Column.Label) + Arrow + '</button>';
            }).join("");
            HeaderRow.querySelectorAll(".MGT2EListSortCol").forEach((HeaderButton, ColumnIndex) => {
                if (Columns[ColumnIndex]) HeaderButton.style.width = Columns[ColumnIndex].Width;
            });
        }

        const ScrollContainer = this.RootContainer.querySelector("#MGT2EListItemsScroll");
        if (!ScrollContainer) return;
        if (this.FilteredRecords.length === 0) {
            ScrollContainer.innerHTML = '<div class="MGT2EEmptyListMessage">No entries match the current filter.</div>';
            return;
        }

        ScrollContainer.innerHTML = this.FilteredRecords.map((RecordItem, RecordIndex) => {
            const IsActive = this.SelectedRecord && this.SelectedRecord.Name === RecordItem.Name && this.SelectedRecord.Source === RecordItem.Source ? " ActiveRow" : "";
            const Cells = Columns.map((Column) => {
                const RawValue = RecordItem[Column.Key] ?? "—";
                if (Column.Key === "Source") {
                    const EscapedSource = MGT2ERenderer.EscapeHtml(RawValue);
                    return '<span class="MGT2EListCell MGT2ESourceCell"><span class="MGT2EListSourceBadge" data-source="' + EscapedSource + '">' + EscapedSource + '</span></span>';
                }
                return '<span class="MGT2EListCell">' + MGT2ERenderer.EscapeHtml(RawValue) + '</span>';
            }).join("");
            return '<div class="MGT2EListRow' + IsActive + '" data-index="' + RecordIndex + '">' + Cells + '</div>';
        }).join("");

        ScrollContainer.querySelectorAll(".MGT2EListRow").forEach((RowElement) => {
            RowElement.querySelectorAll(".MGT2EListCell").forEach((CellElement, ColumnIndex) => {
                if (Columns[ColumnIndex]) CellElement.style.width = Columns[ColumnIndex].Width;
            });
        });

        MGT2ERenderer.SyncSourceBadgeWidths(ScrollContainer);
    },

    SelectRecord: function (Record) {
        this.SelectedRecord = Record;
        const Tabs = MGT2ERenderer.GetTabsForRecord(this.ActiveCategory, Record);
        const Preferred = this.PreferredStatblockTabByCategory[this.ActiveCategory] || this.ActiveStatblockTab;
        const MatchingTab = Tabs.find((T) => T.Key === Preferred);
        this.ActiveStatblockTab = MatchingTab ? MatchingTab.Key : (Tabs.length > 0 ? Tabs[0].Key : null);
        this.RenderSelectedRecord();

        const Scroll = this.RootContainer.querySelector("#MGT2EListItemsScroll");
        if (Scroll) {
            Scroll.querySelectorAll(".MGT2EListRow").forEach((Row) => {
                const Idx = Number(Row.getAttribute("data-index"));
                Row.classList.toggle("ActiveRow", this.FilteredRecords[Idx] === Record);
            });
        }
    },

    RenderSelectedRecord: function () {
        const TabsRow = this.RootContainer.querySelector("#MGT2EStatblockTabs");
        const Canvas = this.RootContainer.querySelector("#MGT2EStatblockCanvas");
        if (!Canvas) return;

        if (TabsRow) {
            const Tabs = MGT2ERenderer.GetTabsForRecord(this.ActiveCategory, this.SelectedRecord);
            TabsRow.innerHTML = Tabs.map((T) => {
                const Active = T.Key === this.ActiveStatblockTab ? " ActiveTab" : "";
                return '<button type="button" class="TabButton' + Active + '" data-tab-key="' + T.Key + '">' + MGT2ERenderer.EscapeHtml(T.Label) + '</button>';
            }).join("");
        }

        if (!this.SelectedRecord && this.ActiveCategory === "Robots") {
            Canvas.innerHTML = '<div class="MGT2EEmptyState">No Robot entries are present in the Core Rulebook Update 2022. Entries from the Robot Handbook will appear here once added.</div>';
            return;
        }

        Canvas.innerHTML = MGT2ERenderer.RenderStatblock(this.ActiveCategory, this.SelectedRecord, this.ActiveStatblockTab);
        Canvas.scrollTop = 0;

        const UwpOut = this.RootContainer.querySelector("#MGT2EUwpOutput");
        const UwpIn = this.RootContainer.querySelector("#MGT2EUwpInput");
        if (UwpOut && UwpIn) {
            UwpOut.innerHTML = MGT2ERenderer.DecodeUwpString(UwpIn.value);
        }
        const ContractGenHost = this.RootContainer.querySelector("#MGT2ELibraryContractGeneratorHost");
        if (ContractGenHost && typeof ContractGenerator !== "undefined") {
            ContractGenerator.MountInlineWidget(ContractGenHost);
        }
    },

    OpenEntity: async function (Category, EntityName, Source) {
        if (!Category || !EntityName) return;
        await this.SwitchCategory(Category);
        const Records = this.Datasets[Category] || [];
        const NormalizeRef = (S) => String(S || "").replace(/\s*&\s*/g, "and").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
        const Lower = EntityName.trim().toLowerCase();
        const NormQuery = NormalizeRef(EntityName);
        const SourceUpper = Source ? String(Source).trim().toUpperCase() : null;
        const CandidatePool = SourceUpper
            ? Records.filter((R) => String(R.Source || "").toUpperCase() === SourceUpper)
            : Records;
        const SearchList = CandidatePool.length > 0 ? CandidatePool : Records;
        const Match = SearchList.find((R) => (R.Name || "").toLowerCase() === Lower)
            || SearchList.find((R) => NormalizeRef(R.Name) === NormQuery)
            || SearchList.find((R) => (R.Name || "").toLowerCase().includes(Lower))
            || SearchList.find((R) => NormalizeRef(R.Name).includes(NormQuery));
        if (Match) {
            this.SelectRecord(Match);
        }
    },

    TogglePinSelected: function () {
        if (!this.SelectedRecord) return;
        const ExistsIdx = this.SublistItems.findIndex((Item) => Item.Category === this.ActiveCategory && Item.Name === this.SelectedRecord.Name);
        if (ExistsIdx >= 0) {
            this.SublistItems.splice(ExistsIdx, 1);
        } else {
            this.SublistItems.push({ Category: this.ActiveCategory, Name: this.SelectedRecord.Name });
        }
        this.RenderSublist();
    },

    RenderSublist: function () {
        const Count = this.RootContainer.querySelector("#MGT2ESublistCount");
        const Box = this.RootContainer.querySelector("#MGT2ESublistItems");
        if (Count) Count.textContent = String(this.SublistItems.length);
        if (!Box) return;
        Box.innerHTML = this.SublistItems.map((Item, Idx) => {
            return '<div class="MGT2ESublistRow" data-category="' + MGT2ERenderer.EscapeHtml(Item.Category) + '" data-name="' + MGT2ERenderer.EscapeHtml(Item.Name) + '">' +
                '<span>[' + MGT2ERenderer.EscapeHtml(Item.Category) + '] ' + MGT2ERenderer.EscapeHtml(Item.Name) + '</span>' +
                '<button type="button" class="Button ButtonSquare ButtonDanger MGT2ESublistRemove" data-sublist-idx="' + Idx + '" title="Remove from Pinned Sublist" aria-label="Remove"><span class="FunctionIcon FunctionIconDelete" aria-hidden="true"></span></button>' +
                '</div>';
        }).join("");
    },

    RunOmniSearch: async function (Query) {
        const OmniResults = this.RootContainer.querySelector("#CompendiumOmniSearchResults");
        if (!OmniResults) return;
        try {
            const Response = await NetworkClient.Fetch("/Library/MGT2E/Search?Query=" + encodeURIComponent(Query) + "&Limit=6");
            if (!Response.ok) return;
            const Results = await Response.json();
            const CategoryMap = {
                Skills: "Skills",
                Careers: "Careers",
                Gear: "Gear",
                Items: "Gear",
                Vehicles: "Vehicles",
                Spacecraft: "Spacecraft",
                Starships: "Spacecraft",
                Species: "Species",
                Psionics: "Psionics",
                Bestiary: "Bestiary",
                Robots: "Robots",
                Tables: "Tables",
                Rules: "Rules",
                Worlds: "Worlds"
            };
            let Html = "";
            Object.entries(Results).forEach(([Group, Items]) => {
                if (!Array.isArray(Items) || Items.length === 0) return;
                const TargetCat = CategoryMap[Group] || "Rules";
                Items.forEach((Item) => {
                    const Name = Item.Name || Item.name || Item.Title || "";
                    if (!Name) return;
                    Html += '<button type="button" class="MGT2EOmniResultItem" data-category="' + TargetCat + '" data-name="' + MGT2ERenderer.EscapeHtml(Name) + '">' +
                        '<span class="MGT2EOmniBadge">' + MGT2ERenderer.EscapeHtml(Group) + '</span> ' +
                        '<span>' + MGT2ERenderer.EscapeHtml(Name) + '</span>' +
                        '</button>';
                });
            });
            OmniResults.innerHTML = Html || '<div class="MGT2EEmptyListMessage">No matches found.</div>';
            OmniResults.style.left = "0px";
            OmniResults.style.right = "auto";
            OmniResults.classList.remove("HiddenElement");
            const WrapperRect = OmniResults.parentElement ? OmniResults.parentElement.getBoundingClientRect() : null;
            const ResultsRect = OmniResults.getBoundingClientRect();
            const BoundaryRight = (this.RootContainer.getBoundingClientRect().right || window.innerWidth) - 8;
            const BoundaryLeft = (this.RootContainer.getBoundingClientRect().left || 0) + 8;
            if (ResultsRect.right > BoundaryRight && WrapperRect) {
                const ShiftLeft = Math.max(BoundaryLeft - WrapperRect.left, BoundaryRight - ResultsRect.width - WrapperRect.left);
                OmniResults.style.left = ShiftLeft + "px";
            } else if (ResultsRect.left < BoundaryLeft && WrapperRect) {
                OmniResults.style.left = (BoundaryLeft - WrapperRect.left) + "px";
            }
        } catch (ErrorValue) {
            OmniResults.classList.add("HiddenElement");
        }
    },

    EvaluateDiceExpression: function (Expr) {
        const Clean = (Expr || "2D").replace(/[–−]/g, "-").trim().toUpperCase();
        if (Clean === "D66") {
            const Tens = Math.floor(Math.random() * 6) + 1;
            const Units = Math.floor(Math.random() * 6) + 1;
            return Number(String(Tens) + String(Units));
        }
        if (Clean === "D106") {
            const Tens = Math.floor(Math.random() * 10);
            const Units = Math.floor(Math.random() * 6) + 1;
            return String(Tens) + String(Units);
        }
        const Match = Clean.match(/^(\d*)D(\d*)(?:\s*([+-])\s*(\d+))?$/);
        if (!Match) {
            return Math.floor(Math.random() * 6) + 1;
        }
        const Count = Number(Match[1] || 1);
        const Sides = Number(Match[2] || 6);
        const Sign = Match[3];
        const Mod = Number(Match[4] || 0);
        let Total = 0;
        for (let I = 0; I < Count; I += 1) {
            Total += Math.floor(Math.random() * Sides) + 1;
        }
        if (Sign === "+") Total += Mod;
        if (Sign === "-") Total -= Mod;
        return Total;
    },

    RollDiceButton: function (DiceBtn) {
        if (!DiceBtn) return;
        const Expr = DiceBtn.getAttribute("data-dice") || "2D";
        const Val = this.EvaluateDiceExpression(Expr);
        DiceBtn.title = "Rolled " + Expr + ": " + Val;
        DiceBtn.textContent = Expr + " [" + Val + "]";
    },

    ResetDiceButton: function (DiceBtn) {
        if (!DiceBtn) return;
        const Expr = DiceBtn.getAttribute("data-dice") || "2D";
        DiceBtn.title = "Roll " + Expr;
        DiceBtn.textContent = Expr;
    },

    RollTableElement: function (TableEl, RollExpr, HeaderEl) {
        if (!TableEl) return;
        const DmInput = HeaderEl ? HeaderEl.querySelector(".MGT2ETableDmInput") : TableEl.querySelector(".MGT2ETableDmInput");
        const DmVal = DmInput ? (parseInt(DmInput.value, 10) || 0) : 0;
        const BaseRoll = this.EvaluateDiceExpression(RollExpr);
        const Rolled = (typeof BaseRoll === "number") ? (BaseRoll + DmVal) : BaseRoll;
        if (HeaderEl) {
            const DmText = DmVal === 0 ? "" : (DmVal > 0 ? "+" + DmVal : String(DmVal));
            HeaderEl.title = "Rolled (" + RollExpr + DmText + "): " + Rolled + " — click to re-roll";
        }
        const Rows = TableEl.querySelectorAll("tbody tr");
        Rows.forEach((Tr) => {
            Tr.classList.remove("MGT2ERolledRow");
            const RangeStr = (Tr.getAttribute("data-roll-range") || "").trim();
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

    MatchesRollRange: function (Rolled, RangeStr) {
        if (!RangeStr) return false;
        const RolledStr = String(Rolled).trim();
        const RolledNum = Number(Rolled);
        const LowerRange = RangeStr.toLowerCase();
        if (RolledStr === RangeStr) {
            return true;
        }
        if (/^-?\d+$/.test(RangeStr)) {
            const ExactSigned = parseInt(RangeStr, 10);
            return !Number.isNaN(RolledNum) && RolledNum === ExactSigned;
        }
        if (LowerRange.includes("or less") || LowerRange.includes("or lower")) {
            const MaxVal = parseInt(RangeStr, 10);
            return !Number.isNaN(MaxVal) && !Number.isNaN(RolledNum) && RolledNum <= MaxVal;
        }
        if (LowerRange.includes("or more") || LowerRange.includes("or higher") || RangeStr.endsWith("+")) {
            const MinVal = parseInt(RangeStr, 10);
            return !Number.isNaN(MinVal) && !Number.isNaN(RolledNum) && RolledNum >= MinVal;
        }
        if (RangeStr.endsWith("-") || RangeStr.endsWith("–")) {
            const MaxVal = parseInt(RangeStr, 10);
            return !Number.isNaN(MaxVal) && !Number.isNaN(RolledNum) && RolledNum <= MaxVal;
        }
        const RangeMatch = RangeStr.match(/^(-?\d+)\s*(?:[-–]|to)\s*(-?\d+)$/i);
        if (RangeMatch) {
            const FirstVal = parseInt(RangeMatch[1], 10);
            const SecondVal = parseInt(RangeMatch[2], 10);
            const Low = Math.min(FirstVal, SecondVal);
            const High = Math.max(FirstVal, SecondVal);
            return !Number.isNaN(Low) && !Number.isNaN(High) && !Number.isNaN(RolledNum) && RolledNum >= Low && RolledNum <= High;
        }
        return false;
    }
};

window.CompendiumManager = CompendiumManager;
