import { CompendiumCache } from "./CompendiumCacheManager.js";

interface BookMetadata {
    id: string;
    name?: string;
    author?: string;
    published?: string;
}

interface BookChapterEntry {
    name?: string;
    Name?: string;
    page?: number | string;
    Page?: number | string;
    media?: unknown[];
    Media?: unknown[];
    entries?: unknown[];
    Entries?: unknown[];
}

export const MGT2EBookReader = {
    BooksList         : [] as BookMetadata[],
    BooksDataCache    : {} as Record<string, BookChapterEntry[]>,
    ActiveBookId      : "CRB",
    ActiveBookData    : [] as BookChapterEntry[],
    ActiveChapterIndex: 0,
    ActiveChapterTab  : "text" as "text" | "artwork",
    ViewMode          : "library",
    FilterQuery       : "",
    SortKey           : "Name",
    SortAsc           : true,

    async EnsureBooksLoaded(): Promise<BookMetadata[]> {
        if (this.BooksList.length > 0) {
            return this.BooksList;
        }

        try {
            const Payload  = await CompendiumCache.GetJSON<BookMetadata[]>("MGT2E/Books.json");
            this.BooksList = Array.isArray(Payload) ? Payload : [];
        } catch {
            this.BooksList = [];
        }

        return this.BooksList;
    },

    async ShowLibrary(): Promise<void> {
        this.ViewMode = "library";
        await this.EnsureBooksLoaded();
        const BackBtn      = document.getElementById("MGT2EBookBackButton");
        const SidebarTitle = document.getElementById("MGT2EBookSidebarTitle");
        const ListControls = document.getElementById("MGT2EBookListControls");
        const HeaderRow    = document.getElementById("MGT2EBookListHeaderRow");
        const Breadcrumb   = document.getElementById("MGT2EBookBreadcrumb");
        const TabsRow      = document.getElementById("MGT2EBookChapterTabs");
        const Canvas       = document.getElementById("MGT2EBookReadingCanvas");
        if (BackBtn) {
            BackBtn.classList.add("HiddenElement");
        }

        if (TabsRow) {
            HTMLSanitizer.SetHTML(TabsRow, "");
        }

        if (SidebarTitle) {
            SidebarTitle.textContent = "Books";
        }

        if (ListControls) {
            ListControls.classList.remove("HiddenElement");
        }

        if (HeaderRow) {
            HeaderRow.classList.remove("HiddenElement");
        }

        if (Breadcrumb) {
            Breadcrumb.textContent = "Books";
        }

        this.RenderBooksList();
        if (Canvas) {
            HTMLSanitizer.SetHTML(Canvas, '<div class="MGT2EEmptyState">Select a book from the list to read its chapters.</div>');
        }
    },

    ToggleSort(Key: string): void {
        if (!Key) {
            return;
        }

        if (this.SortKey === Key) {
            this.SortAsc = !this.SortAsc;
        } else {
            this.SortKey = Key;
            this.SortAsc = true;
        }

        this.RenderBooksList();
    },

    FilterBooks(Query: string): void {
        this.FilterQuery = String(Query ?? "");
        if (this.ViewMode === "library") {
            this.RenderBooksList();
        }
    },

    RenderBooksList(): void {
        const HeaderRow = document.getElementById("MGT2EBookListHeaderRow");
        if (HeaderRow) {
            const NameArrow   = (this.SortKey === "Name") ? (this.SortAsc ? " ▲" : " ▼") : "";
            const SourceArrow = (this.SortKey === "Source") ? (this.SortAsc ? " ▲" : " ▼") : "";
            HTMLSanitizer.SetHTML(
                HeaderRow,
                `<button type="button" class="MGT2EListSortCol MGT2EColumnWidth75" data-sort-key="Name">Name${NameArrow}</button>` +
                `<button type="button" class="MGT2EListSortCol MGT2ESourceCol MGT2EColumnWidth25" data-sort-key="Source">Source${SourceArrow}</button>`
            );
        }

        const TableOfContentsScroll = document.getElementById("MGT2EBookTocScroll");
        if (!TableOfContentsScroll) {
            return;
        }

        const Query    = (this.FilterQuery || "").trim().toLowerCase();
        const Filtered = (this.BooksList ?? []).filter((Book: BookMetadata) => {
            if (!Query) {
                return true;
            }

            const Haystack = [Book.id, Book.name, Book.author, Book.published].filter(Boolean).join(" ").toLowerCase();
            return Haystack.includes(Query);
        });
        Filtered.sort((FirstBook: BookMetadata, SecondBook: BookMetadata) => {
            const FirstValue  = (this.SortKey === "Source") ? String(FirstBook.id ?? "") : String(FirstBook.name ?? FirstBook.id ?? "");
            const SecondValue = (this.SortKey === "Source") ? String(SecondBook.id ?? "") : String(SecondBook.name ?? SecondBook.id ?? "");
            const Comparison  = FirstValue.localeCompare(SecondValue);
            return this.SortAsc ? Comparison : -Comparison;
        });
        if (Filtered.length === 0) {
            HTMLSanitizer.SetHTML(TableOfContentsScroll, '<div class="MGT2EEmptyListMessage">No books match the current filter.</div>');
            return;
        }

        const RowsHtml = Filtered.map((Book: BookMetadata) => {
            const EscapedBookID = MGT2ERenderer.EscapeHTML(Book.id);
            return `<div class="MGT2EListRow MGT2EBookListEntry" data-book-id="${EscapedBookID}">` +
                `<span class="MGT2EListCell MGT2EColumnWidth75">${MGT2ERenderer.EscapeHTML(Book.name ?? Book.id)}</span>` +
                `<span class="MGT2EListCell MGT2ESourceCell MGT2EColumnWidth25"><span class="MGT2EListSourceBadge" data-source="${EscapedBookID}">${EscapedBookID}</span></span>` +
                "</div>";
        }).join("");
        HTMLSanitizer.SetHTML(TableOfContentsScroll, RowsHtml);
        MGT2ERenderer.SyncSourceBadgeWidths(TableOfContentsScroll);
    },

    async LoadBook(BookId: string, TargetChapterIndex?: number, TargetHeaderName?: string, TargetPage?: number): Promise<void> {
        this.ActiveBookId = BookId || "CRB";
        this.ViewMode     = "chapters";
        await this.EnsureBooksLoaded();
        const TocScroll    = document.getElementById("MGT2EBookTocScroll");
        const Canvas       = document.getElementById("MGT2EBookReadingCanvas");
        const BackBtn      = document.getElementById("MGT2EBookBackButton");
        const SidebarTitle = document.getElementById("MGT2EBookSidebarTitle");
        const ListControls = document.getElementById("MGT2EBookListControls");
        const HeaderRow    = document.getElementById("MGT2EBookListHeaderRow");
        if (BackBtn) {
            BackBtn.classList.remove("HiddenElement");
        }

        if (SidebarTitle) {
            SidebarTitle.textContent = "Table of Contents";
        }

        if (ListControls) {
            ListControls.classList.add("HiddenElement");
        }

        if (HeaderRow) {
            HeaderRow.classList.add("HiddenElement");
        }

        if ((!TocScroll) || (!Canvas)) {
            return;
        }

        const CachedBook = this.BooksDataCache[this.ActiveBookId];
        if (CachedBook) {
            this.ActiveBookData = CachedBook;
        } else {
            HTMLSanitizer.SetHTML(Canvas, `<div class="MGT2EEmptyState">Loading ${MGT2ERenderer.EscapeHTML(this.ActiveBookId)}...</div>`);
            try {
                const Payload = await CompendiumCache.GetJSON<{ data?: BookChapterEntry[]; Data?: BookChapterEntry[] }>(`MGT2E/Books/${encodeURIComponent(this.ActiveBookId.toUpperCase())}.json`);
                if (Payload) {
                    this.ActiveBookData                    = Payload.data ?? Payload.Data ?? [];
                    this.BooksDataCache[this.ActiveBookId] = this.ActiveBookData;
                }
            } catch {
                HTMLSanitizer.SetHTML(Canvas, '<div class="MGT2EEmptyState">Failed to load book data.</div>');
                return;
            }
        }

        this.RenderTOC();
        let Index = ((typeof TargetChapterIndex === "number") && (TargetChapterIndex >= 0) && (TargetChapterIndex < this.ActiveBookData.length)) ? TargetChapterIndex : 0;
        if ((typeof TargetPage === "number") && Number.isFinite(TargetPage) && (TargetPage > 0)) {
            Index = this.FindChapterForPage(TargetPage);
        }

        this.RenderChapter(Index, TargetHeaderName, TargetPage);
    },

    async LoadBookAtPage(BookId: string, TargetPage: number | string, TargetHeaderName?: string): Promise<void> {
        const NumericPage = Number(TargetPage);
        if ((!Number.isFinite(NumericPage)) || (NumericPage <= 0)) {
            await this.LoadBook(BookId, 0, TargetHeaderName);
            return;
        }

        await this.LoadBook(BookId, 0, TargetHeaderName, NumericPage);
    },

    FindChapterForPage(TargetPage: number): number {
        let BestIndex = 0;
        let BestPage  = -1;
        this.ActiveBookData.forEach((Chapter: BookChapterEntry, Index: number) => {
            const ChapPage = Number(Chapter.page ?? Chapter.Page ?? 0);
            if (Number.isFinite(ChapPage) && (ChapPage > 0) && (ChapPage <= TargetPage) && (ChapPage >= BestPage)) {
                BestPage  = ChapPage;
                BestIndex = Index;
            }
        });
        return BestIndex;
    },

    RenderTOC(): void {
        const TocScroll = document.getElementById("MGT2EBookTocScroll");
        if (!TocScroll) {
            return;
        }

        let Html = "";
        this.ActiveBookData.forEach((Chapter: BookChapterEntry, Index: number) => {
            const ActiveClass = (Index === this.ActiveChapterIndex) ? " ActiveRow" : "";
            const PageBadge   = Chapter.page ? `<span class="MGT2EPageBadge">p.${Chapter.page}</span>` : "";
            Html             += `<button type="button" class="MGT2EBookTocChapter${ActiveClass}" data-chapter-index="${Index}">` +
                `<span class="MGT2EBookTocNum">${Index + 1}.</span> ` +
                `<span>${MGT2ERenderer.EscapeHTML(Chapter.name ?? Chapter.Name ?? "Chapter")}</span>` +
                PageBadge +
                "</button>";
        });
        HTMLSanitizer.SetHTML(TocScroll, Html);
    },

    RenderChapter(ChapterIndex: number, TargetHeaderName?: string, TargetPage?: number, ChapterTab?: "text" | "artwork"): void {
        const Chapter = this.ActiveBookData[ChapterIndex];
        if (!Chapter) {
            return;
        }

        const MediaList         = Array.isArray(Chapter.media ?? Chapter.Media) ? ((Chapter.media ?? Chapter.Media) as unknown[]) : [];
        const ResolvedTab       = (ChapterTab === "artwork" && MediaList.length > 0) ? "artwork" : "text";
        this.ViewMode           = "chapters";
        this.ActiveChapterTab   = ResolvedTab;
        this.ActiveChapterIndex = ChapterIndex;
        const BackBtn           = document.getElementById("MGT2EBookBackButton");
        const SidebarTitle      = document.getElementById("MGT2EBookSidebarTitle");
        const ListControls      = document.getElementById("MGT2EBookListControls");
        const HeaderRow         = document.getElementById("MGT2EBookListHeaderRow");
        if (BackBtn) {
            BackBtn.classList.remove("HiddenElement");
        }

        if (SidebarTitle) {
            SidebarTitle.textContent = "Table of Contents";
        }

        if (ListControls) {
            ListControls.classList.add("HiddenElement");
        }

        if (HeaderRow) {
            HeaderRow.classList.add("HiddenElement");
        }

        const BookMeta          = (this.BooksList ?? []).find((B: BookMetadata) => B.id === this.ActiveBookId);
        const BookTitle         = BookMeta?.name ?? this.ActiveBookId;
        const Breadcrumb        = document.getElementById("MGT2EBookBreadcrumb");
        const TabsRow           = document.getElementById("MGT2EBookChapterTabs");
        const Canvas            = document.getElementById("MGT2EBookReadingCanvas");
        if (Breadcrumb) {
            Breadcrumb.textContent = BookTitle;
        }

        if (TabsRow) {
            if (MediaList.length > 0) {
                const TextActive = (ResolvedTab === "text") ? " ActiveTab" : "";
                const ArtActive  = (ResolvedTab === "artwork") ? " ActiveTab" : "";
                HTMLSanitizer.SetHTML(
                    TabsRow,
                    `<button type="button" class="TabButton${TextActive}" data-chapter-tab="text">Text</button>` +
                    `<button type="button" class="TabButton${ArtActive}" data-chapter-tab="artwork">Artwork (${MediaList.length})</button>`
                );
            } else {
                HTMLSanitizer.SetHTML(TabsRow, "");
            }
        }

        if (Canvas) {
            let Html = MGT2ERenderer.RenderStatblockHeader(
                Chapter.name ?? "Chapter",
                `Chapter ${ChapterIndex + 1} of ${this.ActiveBookData.length}`,
                this.ActiveBookId,
                Chapter.page
            );
            if (ResolvedTab === "artwork") {
                Html += `<div class="MGT2EStatblockBody">${MGT2ERenderer.RenderArtworkGrid(MediaList)}</div>`;
                HTMLSanitizer.SetHTML(Canvas, Html);
                Canvas.scrollTop = 0;
                this.RenderTOC();
                return;
            }

            Html += `<div class="MGT2EStatblockBody">${MGT2ERenderer.RenderEntries(Chapter.entries ?? Chapter.Entries ?? [])}</div>`;
            HTMLSanitizer.SetHTML(Canvas, Html);
            Canvas.scrollTop = 0;

            let TargetElement: Element | null = null;
            const NumericPage                 = ((typeof TargetPage === "number") && Number.isFinite(TargetPage) && (TargetPage > 0)) ? TargetPage : null;
            const NormalizedHeader            = (TargetHeaderName ?? "").trim().toLowerCase();

            if (NormalizedHeader) {
                const Headers = Array.from(Canvas.querySelectorAll(".MGT2ESectionSubheader, .MGT2EInsetTitle"));
                if (NumericPage !== null) {
                    for (const H of Headers) {
                        const HPage = Number(H.getAttribute("data-page") ?? 0);
                        if ((HPage === NumericPage) && (H.textContent ?? "").toLowerCase().includes(NormalizedHeader)) {
                            TargetElement = H;
                            break;
                        }
                    }
                }

                if (!TargetElement) {
                    for (const H of Headers) {
                        if ((H.textContent ?? "").toLowerCase().includes(NormalizedHeader)) {
                            TargetElement = H;
                            break;
                        }
                    }
                }
            }

            if ((!TargetElement) && (NumericPage !== null) && (Number(Chapter.page ?? 0) !== NumericPage)) {
                const ExactMatches = Canvas.querySelectorAll(`[data-page="${NumericPage}"]`);
                if (ExactMatches.length > 0) {
                    TargetElement = ExactMatches[0] ?? null;
                } else {
                    const AllPaged = Array.from(Canvas.querySelectorAll("[data-page]"));
                    let BestPage   = -1;
                    for (const El of AllPaged) {
                        const ElPage = Number(El.getAttribute("data-page") ?? 0);
                        if (Number.isFinite(ElPage) && (ElPage <= NumericPage) && (ElPage >= BestPage)) {
                            BestPage      = ElPage;
                            TargetElement = El;
                        }
                    }
                }
            }

            if (TargetElement) {
                TargetElement.scrollIntoView({ behavior: "smooth", block: "start" });
                TargetElement.classList.add("MGT2ETargetPageHighlight");
                window.setTimeout(() => {
                    TargetElement?.classList.remove("MGT2ETargetPageHighlight");
                }, 2200);
            }
        }

        this.RenderTOC();
    },

    PreviousChapter(): void {
        if (this.ActiveChapterIndex > 0) {
            this.RenderChapter(this.ActiveChapterIndex - 1);
        }
    },

    NextChapter(): void {
        if (this.ActiveChapterIndex < (this.ActiveBookData.length - 1)) {
            this.RenderChapter(this.ActiveChapterIndex + 1);
        }
    }
};

window.MGT2EBookReader = MGT2EBookReader;
