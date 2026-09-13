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
    FiltersHidden: false,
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
        this.RestoreReaderZoom();
        this.BindEvents();
        this.SwitchCategory("Home");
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
            ResetBtn.addEventListener("click", () => {
                this.SearchQuery = "";
                this.ActiveFilters = {};
                if (ListSearch) ListSearch.value = "";
                this.RefreshList();
                this.SyncOpenFilterModal();
            });
        }

        const FilterChips = this.RootContainer.querySelector("#MGT2EFilterChipsRow");
        if (FilterChips) {
            FilterChips.addEventListener("click", (Ev) => {
                const Chip = Ev.target.closest(".MGT2EFilterChip");
                if (!Chip) return;
                const GroupKey = Chip.getAttribute("data-filter-group");
                const Val = Chip.getAttribute("data-filter-value");
                if (GroupKey && Val && Array.isArray(this.ActiveFilters[GroupKey])) {
                    this.ActiveFilters[GroupKey] = this.ActiveFilters[GroupKey].filter((Item) => Item !== Val);
                    if (this.ActiveFilters[GroupKey].length === 0) {
                        delete this.ActiveFilters[GroupKey];
                    }
                    this.RefreshList();
                    this.SyncOpenFilterModal();
                }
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
        this.ActiveFilters = MGT2EListFilter.GetDefaultFiltersForCategory(Category);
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
        const Schema = MGT2EListFilter.GetFilterSchemaForCategory(this.ActiveCategory);
        const LabelMap = {};
        Schema.forEach((Def) => {
            LabelMap[Def.GroupKey] = Def.GroupLabel;
        });

        const EnabledPills = [];
        Object.entries(this.ActiveFilters || {}).forEach(([GroupKey, Values]) => {
            if (!Array.isArray(Values)) return;
            Values.forEach((Val) => {
                EnabledPills.push({
                    GroupKey: GroupKey,
                    GroupLabel: LabelMap[GroupKey] || GroupKey,
                    Value: Val
                });
            });
        });

        if (EnabledPills.length === 0 || this.FiltersHidden || Records.length === 0) {
            Container.innerHTML = "";
            Container.classList.add("HiddenElement");
            return;
        }

        Container.classList.remove("HiddenElement");
        Container.innerHTML = EnabledPills.map((Pill) => {
            return '<button type="button" class="MGT2EFilterChip ActiveChip" data-filter-group="' +
                MGT2ERenderer.EscapeHtml(Pill.GroupKey) + '" data-filter-value="' +
                MGT2ERenderer.EscapeHtml(Pill.Value) + '" title="Remove filter">' +
                MGT2ERenderer.EscapeHtml(Pill.GroupLabel + ": " + Pill.Value) + ' &times;</button>';
        }).join("");
    },

    BuildFilterModalHtml: function () {
        const Records = this.Datasets[this.ActiveCategory] || [];
        const Groups = MGT2EListFilter.ExtractFilterGroups(this.ActiveCategory, Records);
        let Html = '<div class="MGT2EFilterModalBody">';
        Html += '<div class="MGT2EFilterModalActions">' +
            '<span class="MGT2EStatblockSubtitle">' + MGT2ERenderer.EscapeHtml(this.ActiveCategory) + ' Filters (' + Records.length + ' total)</span>' +
            '<button type="button" class="Button MGT2ESmallButton MGT2EFilterModalClearAll">Clear All</button>' +
            '</div>';

        if (Groups.length === 0) {
            Html += '<div class="MGT2EEmptyListMessage">No filter options available for this category.</div>';
        } else {
            Groups.forEach((Grp) => {
                const Selected = this.ActiveFilters[Grp.GroupKey] || [];
                Html += '<div class="MGT2EFilterCategoryGroup">' +
                    '<div class="MGT2EFilterCategoryTitle">' + MGT2ERenderer.EscapeHtml(Grp.GroupLabel) + '</div>' +
                    '<div class="MGT2EFilterOptionsGrid">';
                Grp.Options.forEach((Opt) => {
                    const IsActive = Selected.includes(Opt.Value) ? " ActiveOption" : "";
                    Html += '<button type="button" class="Button MGT2EFilterOptionButton' + IsActive + '" data-filter-group="' +
                        MGT2ERenderer.EscapeHtml(Grp.GroupKey) + '" data-filter-value="' +
                        MGT2ERenderer.EscapeHtml(Opt.Value) + '">' +
                        MGT2ERenderer.EscapeHtml(Opt.Value) + '</button>';
                });
                Html += '</div></div>';
            });
        }
        Html += '</div>';
        return Html;
    },

    SyncOpenFilterModal: function () {
        const ModalContent = document.getElementById("WindowContent_WindowMGT2EFilters");
        if (!ModalContent) return;
        ModalContent.querySelectorAll(".MGT2EFilterOptionButton").forEach((Btn) => {
            const GroupKey = Btn.getAttribute("data-filter-group");
            const Val = Btn.getAttribute("data-filter-value");
            const ActiveList = this.ActiveFilters[GroupKey] || [];
            Btn.classList.toggle("ActiveOption", ActiveList.includes(Val));
        });
    },

    OpenFilterOptionsWindow: function (RefreshOnly) {
        if (typeof WindowManager === "undefined") return;
        const WindowId = "WindowMGT2EFilters";
        if (RefreshOnly && !document.getElementById(WindowId)) {
            return;
        }
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopWidth = DesktopElement ? DesktopElement.offsetWidth : window.innerWidth;
        const DesktopHeight = DesktopElement ? DesktopElement.offsetHeight : window.innerHeight;
        const ModalWidth = Math.min(820, Math.max(560, DesktopWidth - 60));
        const ModalHeight = Math.min(620, Math.max(420, DesktopHeight - 60));
        const ModalLeft = Math.max(12, Math.round((DesktopWidth - ModalWidth) / 2));
        const ModalTop = Math.max(12, Math.round((DesktopHeight - ModalHeight) / 2));

        WindowManager.OpenWindow({
            ID: WindowId,
            Title: MGT2ERenderer.EscapeHtml(this.ActiveCategory + " Filter Options"),
            Width: ModalWidth,
            Height: ModalHeight,
            MinWidth: 420,
            MinHeight: 320,
            Left: ModalLeft,
            Top: ModalTop,
            BypassPlacement: true,
            IsResizable: false,
            IsModal: true,
            KillOnClose: true,
            ContentHTML: this.BuildFilterModalHtml()
        });

        const ModalContent = document.getElementById("WindowContent_" + WindowId);
        if (ModalContent && !ModalContent.dataset.mgt2eFilterModalBound) {
            ModalContent.dataset.mgt2eFilterModalBound = "true";
            ModalContent.addEventListener("click", (Ev) => {
                const ClearBtn = Ev.target.closest(".MGT2EFilterModalClearAll");
                if (ClearBtn) {
                    this.ActiveFilters = {};
                    this.RefreshList();
                    this.SyncOpenFilterModal();
                    return;
                }
                const OptBtn = Ev.target.closest(".MGT2EFilterOptionButton");
                if (!OptBtn) return;
                const GroupKey = OptBtn.getAttribute("data-filter-group");
                const Val = OptBtn.getAttribute("data-filter-value");
                if (!GroupKey || !Val) return;

                if (!Array.isArray(this.ActiveFilters[GroupKey])) {
                    this.ActiveFilters[GroupKey] = [];
                }
                const ExistingIdx = this.ActiveFilters[GroupKey].indexOf(Val);
                if (ExistingIdx >= 0) {
                    this.ActiveFilters[GroupKey].splice(ExistingIdx, 1);
                    if (this.ActiveFilters[GroupKey].length === 0) {
                        delete this.ActiveFilters[GroupKey];
                    }
                } else {
                    this.ActiveFilters[GroupKey].push(Val);
                }
                this.RefreshList();
                this.SyncOpenFilterModal();
            });
        }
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
