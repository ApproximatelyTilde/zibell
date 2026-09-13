const MGT2EBookReader = {
    BooksList: [],
    BooksDataCache: {},
    ActiveBookId: "CRB",
    ActiveBookData: [],
    ActiveChapterIndex: 0,
    ViewMode: "library",
    FilterQuery: "",
    SortKey: "Name",
    SortAsc: true,

    EnsureBooksListLoaded: async function () {
        if (this.BooksList.length > 0) {
            return this.BooksList;
        }
        try {
            const Response = await NetworkClient.Fetch("/Library/MGT2E/Books");
            if (Response.ok) {
                const Payload = await Response.json();
                this.BooksList = Array.isArray(Payload) ? Payload : [];
            }
        } catch (ErrorValue) {
            this.BooksList = [];
        }
        return this.BooksList;
    },

    ShowLibrary: async function () {
        this.ViewMode = "library";
        await this.EnsureBooksListLoaded();
        const BackBtn = document.getElementById("MGT2EBookBackButton");
        const SidebarTitle = document.getElementById("MGT2EBookSidebarTitle");
        const ListControls = document.getElementById("MGT2EBookListControls");
        const HeaderRow = document.getElementById("MGT2EBookListHeaderRow");
        const Breadcrumb = document.getElementById("MGT2EBookBreadcrumb");
        const Canvas = document.getElementById("MGT2EBookReadingCanvas");
        if (BackBtn) BackBtn.classList.add("HiddenElement");
        if (SidebarTitle) SidebarTitle.textContent = "Books";
        if (ListControls) ListControls.classList.remove("HiddenElement");
        if (HeaderRow) HeaderRow.classList.remove("HiddenElement");
        if (Breadcrumb) Breadcrumb.textContent = "Books";
        this.RenderBooksList();
        if (Canvas) {
            Canvas.innerHTML = '<div class="MGT2EEmptyState">Select a book from the list to read its chapters.</div>';
        }
    },

    ToggleSort: function (Key) {
        if (!Key) return;
        if (this.SortKey === Key) {
            this.SortAsc = !this.SortAsc;
        } else {
            this.SortKey = Key;
            this.SortAsc = true;
        }
        this.RenderBooksList();
    },

    FilterBooks: function (Query) {
        this.FilterQuery = String(Query || "");
        if (this.ViewMode === "library") {
            this.RenderBooksList();
        }
    },

    RenderBooksList: function () {
        const HeaderRow = document.getElementById("MGT2EBookListHeaderRow");
        if (HeaderRow) {
            const NameArrow = this.SortKey === "Name" ? (this.SortAsc ? " ▲" : " ▼") : "";
            const SourceArrow = this.SortKey === "Source" ? (this.SortAsc ? " ▲" : " ▼") : "";
            HeaderRow.innerHTML =
                '<button type="button" class="MGT2EListSortCol MGT2EColumnWidth75" data-sort-key="Name">Name' + NameArrow + '</button>' +
                '<button type="button" class="MGT2EListSortCol MGT2ESourceCol MGT2EColumnWidth25" data-sort-key="Source">Source' + SourceArrow + '</button>';
        }

        const TableOfContentsScroll = document.getElementById("MGT2EBookTocScroll");
        if (!TableOfContentsScroll) return;
        const Query = (this.FilterQuery || "").trim().toLowerCase();
        const Filtered = (this.BooksList || []).filter((Book) => {
            if (!Query) return true;
            const Haystack = [Book.id, Book.name, Book.author, Book.published].filter(Boolean).join(" ").toLowerCase();
            return Haystack.includes(Query);
        });
        Filtered.sort((FirstBook, SecondBook) => {
            const FirstValue = this.SortKey === "Source" ? String(FirstBook.id || "") : String(FirstBook.name || FirstBook.id || "");
            const SecondValue = this.SortKey === "Source" ? String(SecondBook.id || "") : String(SecondBook.name || SecondBook.id || "");
            const Comparison = FirstValue.localeCompare(SecondValue);
            return this.SortAsc ? Comparison : -Comparison;
        });
        if (Filtered.length === 0) {
            TableOfContentsScroll.innerHTML = '<div class="MGT2EEmptyListMessage">No books match the current filter.</div>';
            return;
        }
        TableOfContentsScroll.innerHTML = Filtered.map((Book) => {
            const EscapedBookID = MGT2ERenderer.EscapeHtml(Book.id);
            return '<div class="MGT2EListRow MGT2EBookListEntry" data-book-id="' + EscapedBookID + '">' +
                '<span class="MGT2EListCell MGT2EColumnWidth75">' + MGT2ERenderer.EscapeHtml(Book.name || Book.id) + '</span>' +
                '<span class="MGT2EListCell MGT2ESourceCell MGT2EColumnWidth25"><span class="MGT2EListSourceBadge" data-source="' + EscapedBookID + '">' + EscapedBookID + '</span></span>' +
                '</div>';
        }).join("");

        MGT2ERenderer.SyncSourceBadgeWidths(TableOfContentsScroll);
    },

    LoadBook: async function (BookId, TargetChapterIndex, TargetHeaderName) {
        this.ActiveBookId = BookId || "CRB";
        this.ViewMode = "chapters";
        await this.EnsureBooksListLoaded();
        const TocScroll = document.getElementById("MGT2EBookTocScroll");
        const Canvas = document.getElementById("MGT2EBookReadingCanvas");
        const BackBtn = document.getElementById("MGT2EBookBackButton");
        const SidebarTitle = document.getElementById("MGT2EBookSidebarTitle");
        const ListControls = document.getElementById("MGT2EBookListControls");
        const HeaderRow = document.getElementById("MGT2EBookListHeaderRow");
        if (BackBtn) BackBtn.classList.remove("HiddenElement");
        if (SidebarTitle) SidebarTitle.textContent = "Table of Contents";
        if (ListControls) ListControls.classList.add("HiddenElement");
        if (HeaderRow) HeaderRow.classList.add("HiddenElement");
        if (!TocScroll || !Canvas) {
            return;
        }

        if (this.BooksDataCache[this.ActiveBookId]) {
            this.ActiveBookData = this.BooksDataCache[this.ActiveBookId];
        } else {
            Canvas.innerHTML = '<div class="MGT2EEmptyState">Loading ' + MGT2ERenderer.EscapeHtml(this.ActiveBookId) + '...</div>';
            try {
                const Response = await NetworkClient.Fetch("/Library/MGT2E/Books/" + encodeURIComponent(this.ActiveBookId));
                if (Response.ok) {
                    const Payload = await Response.json();
                    this.ActiveBookData = Payload.data || Payload.Data || [];
                    this.BooksDataCache[this.ActiveBookId] = this.ActiveBookData;
                }
            } catch (ErrorValue) {
                Canvas.innerHTML = '<div class="MGT2EEmptyState">Failed to load book data.</div>';
                return;
            }
        }

        this.RenderToc();
        const Index = typeof TargetChapterIndex === "number" && TargetChapterIndex >= 0 && TargetChapterIndex < this.ActiveBookData.length
            ? TargetChapterIndex
            : 0;
        this.RenderChapter(Index, TargetHeaderName);
    },

    RenderToc: function () {
        const TocScroll = document.getElementById("MGT2EBookTocScroll");
        if (!TocScroll) return;
        let Html = "";
        this.ActiveBookData.forEach((Chapter, Index) => {
            const ActiveClass = Index === this.ActiveChapterIndex ? " ActiveRow" : "";
            Html += '<button type="button" class="MGT2EBookTocChapter' + ActiveClass + '" data-chapter-index="' + Index + '">' +
                '<span class="MGT2EBookTocNum">' + (Index + 1) + '.</span> ' +
                '<span>' + MGT2ERenderer.EscapeHtml(Chapter.name || Chapter.Name || "Chapter") + '</span>' +
                (Chapter.page ? '<span class="MGT2EPageBadge">p.' + Chapter.page + '</span>' : '') +
                '</button>';
        });
        TocScroll.innerHTML = Html;
    },

    RenderChapter: function (ChapterIndex, TargetHeaderName) {
        if (ChapterIndex < 0 || ChapterIndex >= this.ActiveBookData.length) {
            return;
        }
        this.ActiveChapterIndex = ChapterIndex;
        const Chapter = this.ActiveBookData[ChapterIndex];
        const BookMeta = (this.BooksList || []).find((B) => B.id === this.ActiveBookId);
        const BookTitle = BookMeta ? BookMeta.name : this.ActiveBookId;
        const Breadcrumb = document.getElementById("MGT2EBookBreadcrumb");
        const Canvas = document.getElementById("MGT2EBookReadingCanvas");
        if (Breadcrumb) {
            Breadcrumb.textContent = BookTitle + " > Ch. " + (ChapterIndex + 1) + ": " + (Chapter.name || "");
        }
        if (Canvas) {
            let Html = MGT2ERenderer.RenderStatblockHeader(
                Chapter.name || "Chapter",
                "Chapter " + (ChapterIndex + 1) + " of " + this.ActiveBookData.length,
                this.ActiveBookId,
                Chapter.page
            );
            Html += '<div class="MGT2EStatblockBody">' + MGT2ERenderer.RenderEntries(Chapter.entries || Chapter.Entries || []) + '</div>';
            Canvas.innerHTML = Html;
            Canvas.scrollTop = 0;

            if (TargetHeaderName) {
                const Headers = Canvas.querySelectorAll(".MGT2ESectionSubheader");
                for (const H of Headers) {
                    if (H.textContent.toLowerCase().includes(TargetHeaderName.toLowerCase())) {
                        H.scrollIntoView({ behavior: "smooth", block: "start" });
                        break;
                    }
                }
            }
        }
        this.RenderToc();
    },

    PrevChapter: function () {
        if (this.ActiveChapterIndex > 0) {
            this.RenderChapter(this.ActiveChapterIndex - 1);
        }
    },

    NextChapter: function () {
        if (this.ActiveChapterIndex < this.ActiveBookData.length - 1) {
            this.RenderChapter(this.ActiveChapterIndex + 1);
        }
    }
};

window.MGT2EBookReader = MGT2EBookReader;
