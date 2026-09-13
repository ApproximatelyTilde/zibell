import { CompendiumCache } from "./CompendiumCacheManager.js";
import { ImageUploadOptimizer } from "./ImageUploadOptimizer.js";
export const DesktopApplication = {
    ContextMenuTargetWindow: null,
    PendingSystemAction: null,
    LastDesktopClickTimestamp: 0,
    PointerDownInsideScreen: false,
    PointerDownPositionX: 0,
    PointerDownPositionY: 0,
    ClassRulesDataCache: null,
    CantripsListCache: null,
    EquipmentRulesCache: null,
    NameCache: {},
    IsAdjustingNames: false,
    Initialize: function () {
        SystemDebugger.Log("DEBUG", "Desktop Application Initialized");
        window.DesktopApplication = this;
        this.BindStaticEventListeners();
        this.BindDelegatedEventListeners();
        WorkstationMotion.Initialize();
    },
    BindStaticEventListeners: function () {
        const RecordPointerDown = (EventObject) => {
            const PointerEventObject = EventObject;
            let TargetElement = EventObject.target instanceof Element ? EventObject.target : null;
            if (!TargetElement || !document.body.contains(TargetElement)) {
                TargetElement = document.elementFromPoint(PointerEventObject.clientX, PointerEventObject.clientY);
            }
            this.PointerDownInsideScreen = Boolean(TargetElement && TargetElement.closest("#DesktopScreenContainer, #DesktopScreenTubeBacking"));
            this.PointerDownPositionX = PointerEventObject.clientX;
            this.PointerDownPositionY = PointerEventObject.clientY;
        };
        document.addEventListener("pointerdown", RecordPointerDown, true);
        document.addEventListener("mousedown", RecordPointerDown, true);
        document.addEventListener("contextmenu", (EventObject) => {
            if (WindowManager.IsPlacementActive) {
                EventObject.preventDefault();
                return;
            }
            if (EventObject.target instanceof Element) {
                const IconBox = EventObject.target.closest(".DesktopIconBox");
                if (IconBox) {
                    EventObject.preventDefault();
                    EventObject.stopPropagation();
                    const WindowID = IconBox.getAttribute("data-window-id");
                    this.OpenContextMenu(EventObject.clientX, EventObject.clientY, WindowID);
                    return;
                }
                const DesktopWindow = EventObject.target.closest(".DesktopWindow");
                if (DesktopWindow) {
                    EventObject.preventDefault();
                    EventObject.stopPropagation();
                    const WindowID = DesktopWindow.getAttribute("id");
                    this.OpenContextMenu(EventObject.clientX, EventObject.clientY, WindowID, EventObject.target);
                    return;
                }
                if (EventObject.target.id === "DesktopContainer") {
                    EventObject.preventDefault();
                    this.OpenContextMenu(EventObject.clientX, EventObject.clientY, null);
                    return;
                }
            }
            EventObject.preventDefault();
        });
        document.addEventListener("click", (EventObject) => {
            this.OnViewportInteraction(EventObject);
            if (!(EventObject.target instanceof Element) || !EventObject.target.closest("#DesktopContextMenu")) {
                this.CloseContextMenu();
            }
            if (!(EventObject.target instanceof Element) || !EventObject.target.closest(".LauncherItemParent")) {
                this.CloseLaunchpadSubmenus();
            }
            if (EventObject.target instanceof Element && EventObject.target.closest("#SystemPanicButtonRestart")) {
                if (typeof SystemBoot !== "undefined" && SystemBoot?.RestartSystem) {
                    SystemBoot.RestartSystem();
                }
                else {
                    window.location.reload();
                }
                return;
            }
            if (EventObject.target instanceof Element && EventObject.target.id === "DesktopContainer") {
                if (typeof SystemBoot !== "undefined" && SystemBoot && !SystemBoot.IsDesktopUnlocked) {
                    return;
                }
                if (WindowManager.IsPlacementActive || WindowManager.JustFinishedPlacement) {
                    return;
                }
                const CurrentTimestamp = Date.now();
                const ElapsedMilliseconds = CurrentTimestamp - this.LastDesktopClickTimestamp;
                if (ElapsedMilliseconds <= 500) {
                    this.OpenApplicationLauncherWindow(EventObject.clientX, EventObject.clientY);
                    this.LastDesktopClickTimestamp = 0;
                }
                else {
                    this.LastDesktopClickTimestamp = CurrentTimestamp;
                }
            }
        });
        document.addEventListener("dblclick", (EventObject) => {
            if (typeof SystemBoot !== "undefined" && SystemBoot && !SystemBoot.IsDesktopUnlocked) {
                return;
            }
            if (WindowManager.IsPlacementActive || WindowManager.JustFinishedPlacement) {
                return;
            }
            if (EventObject.target instanceof Element && EventObject.target.id === "DesktopContainer") {
                this.OpenApplicationLauncherWindow(EventObject.clientX, EventObject.clientY);
                this.LastDesktopClickTimestamp = 0;
            }
        });
        document.addEventListener("keydown", (EventObject) => {
            if (EventObject.key === "Escape") {
                const ConfirmationModal = document.getElementById("SystemConfirmationModalContainer");
                if (ConfirmationModal && !ConfirmationModal.classList.contains("HiddenElement")) {
                    this.CloseSystemConfirmation();
                    return;
                }
                const ActiveLauncherSubmenu = document.querySelectorAll(".LauncherSubmenu:not(.HiddenElement)");
                if (ActiveLauncherSubmenu.length) {
                    this.CloseLaunchpadSubmenus();
                    return;
                }
                this.CloseContextMenu();
            }
        });
    },
    BindDelegatedEventListeners: function () {
        document.addEventListener("click", (EventObject) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }
            if (Target.closest("#ContextMenuButtonToggleIconManager")) {
                this.ToggleIconManager();
                return;
            }
            if (Target.closest("#ContextMenuButtonIconifyWindow")) {
                this.IconifyContextTargetWindow();
                return;
            }
            if (Target.closest("#ContextMenuButtonPinWindow")) {
                this.PinContextTargetWindow();
                return;
            }
            if (Target.closest("#ContextMenuButtonRaiseWindow")) {
                this.RaiseContextTargetWindow();
                return;
            }
            if (Target.closest("#ContextMenuButtonLowerWindow")) {
                this.LowerContextTargetWindow();
                return;
            }
            if (Target.closest("#ContextMenuButtonDeleteWindow")) {
                this.DeleteContextTargetWindow();
                return;
            }
            const ColToggle = Target.closest(".MGT2EContextColumnToggle");
            if (ColToggle) {
                EventObject.stopPropagation();
                const ColKey = ColToggle.getAttribute("data-col-key");
                if (ColKey && window.CompendiumManager && typeof window.CompendiumManager.ToggleColumnVisibility === "function") {
                    window.CompendiumManager.ToggleColumnVisibility(ColKey);
                    this.RefreshCompendiumColumnMenu();
                }
                return;
            }
            if (Target.closest("#SystemConfirmationButtonCancel")) {
                this.CloseSystemConfirmation();
                return;
            }
            if (Target.closest("#SystemConfirmationButtonJoin")) {
                this.OnJoinServerClick();
                return;
            }
            if (Target.closest("#SystemConfirmationButtonConfirm")) {
                this.ConfirmPendingSystemAction();
                return;
            }
            if (Target.closest("#LauncherButtonAccountCentre")) {
                DesktopApplication.OpenAccountCentreWindow();
                return;
            }
            if (Target.closest("#LauncherButtonMail")) {
                DesktopApplication.OpenMailWindow();
                return;
            }
            if (Target.closest("#MailComposeButton")) {
                DesktopApplication.OpenMailComposeWindow();
                return;
            }
            const MailFilterButton = Target.closest(".MailFilterButton");
            if (MailFilterButton) {
                document.querySelectorAll(".MailFilterButton").forEach((El) => El.classList.remove("ActiveMailFilter"));
                MailFilterButton.classList.add("ActiveMailFilter");
                return;
            }
            const MailEntryCard = Target.closest(".MailEntryCard");
            if (MailEntryCard) {
                const MessageID = MailEntryCard.getAttribute("data-message-id");
                if (MessageID) {
                    document.querySelectorAll(".MailEntryCard").forEach((El) => El.classList.remove("ActiveMailEntry"));
                    MailEntryCard.classList.add("ActiveMailEntry");
                    MailEntryCard.classList.remove("MailEntryUnread");
                    MailEntryCard.querySelectorAll(".MailUnreadPip").forEach((El) => El.remove());
                }
                return;
            }
            if (Target.closest("#LauncherButtonCompendium")) {
                DesktopApplication.CloseLaunchpadToolsSubmenu();
                DesktopApplication.OpenCompendiumWindow();
                return;
            }
            if (Target.closest("#LauncherButtonVehicleDesigner")) {
                DesktopApplication.CloseLaunchpadToolsSubmenu();
                DesktopApplication.OpenVehicleDesignerWindow();
                return;
            }
            if (Target.closest("#LauncherButtonContractGenerator")) {
                DesktopApplication.CloseLaunchpadToolsSubmenu();
                DesktopApplication.OpenContractGeneratorWindow();
                return;
            }
            if (Target.closest("#LauncherButtonDiceRoller")) {
                DesktopApplication.CloseLaunchpadToolsSubmenu();
                DesktopApplication.OpenDiceRollerWindow();
                return;
            }
            if (Target.closest("#LauncherButtonPersonaGenerator")) {
                DesktopApplication.CloseLaunchpadToolsSubmenu();
                if (!DesktopApplication.HasGameMasterRole()) {
                    DesktopApplication.ShowPermissionDeniedAlert("You do not have the Game Master role required to use the Persona Generator.");
                    return;
                }
                DesktopApplication.OpenPersonaGeneratorWindow();
                return;
            }
            if (Target.closest("#LauncherButtonClock")) {
                DesktopApplication.CloseLaunchpadToolsSubmenu();
                DesktopApplication.OpenClockWindow();
                return;
            }
            if (Target.closest("#LauncherButtonEditFeature")) {
                DesktopApplication.CloseLaunchpadToolsSubmenu();
                DesktopApplication.OpenEditFeatureWindow();
                return;
            }
            if (Target.closest("#LauncherButtonCharacterGenerator")) {
                DesktopApplication.CloseLaunchpadToolsSubmenu();
                DesktopApplication.OpenCharacterGeneratorWindow();
                return;
            }
            if (Target.closest("#LauncherButtonCalendar")) {
                DesktopApplication.OpenCalendarWindow();
                return;
            }
            if (Target.closest("#LauncherButtonStorage")) {
                DesktopApplication.OpenStorageWindow();
                return;
            }
            if (Target.closest("#LauncherButtonDeleteWindow")) {
                WindowManager.DeleteWindow?.();
                return;
            }
            const AccountTabButton = Target.closest(".AccountTabButton");
            if (AccountTabButton) {
                const TargetTab = AccountTabButton.getAttribute("data-target-tab");
                if (TargetTab) {
                    DesktopApplication.SwitchAccountTab(TargetTab, AccountTabButton);
                }
                return;
            }
            if (Target.closest("#AccountSearchButton")) {
                DesktopApplication.ToggleAccountSearch();
                return;
            }
            if (Target.closest("#ClearCharacterSearchButton")) {
                DesktopApplication.ClearCharacterSearch();
                return;
            }
            const CalendarTabButton = Target.closest(".CalendarTabButton");
            if (CalendarTabButton) {
                const TargetTab = CalendarTabButton.getAttribute("data-target-tab");
                if (TargetTab) {
                    DesktopApplication.SwitchCalendarTab(TargetTab, CalendarTabButton);
                }
                return;
            }
            const CharGenTabButton = Target.closest(".CharacterGeneratorTabButton");
            if (CharGenTabButton) {
                const TargetTab = CharGenTabButton.getAttribute("data-target-tab");
                if (TargetTab) {
                    DesktopApplication.SwitchCharacterGeneratorTab(TargetTab, CharGenTabButton);
                }
                return;
            }
            const EditCharacterButton = Target.closest(".EditCharacterButton");
            if (EditCharacterButton) {
                const CharacterID = EditCharacterButton.getAttribute("data-character-id");
                const GameSystem = EditCharacterButton.getAttribute("data-game-system") || "DND5E";
                if (CharacterID) {
                    DesktopApplication.OpenCharacterSheetWindow(GameSystem, CharacterID);
                }
                return;
            }
            if (Target.closest(".OpenCharacterGeneratorButton")) {
                DesktopApplication.OpenCharacterSheetWindow("DND5E");
                return;
            }
            const AccountEntityTypeTabButton = Target.closest(".AccountEntityTypeTabButton");
            if (AccountEntityTypeTabButton) {
                const EntityType = AccountEntityTypeTabButton.getAttribute("data-entity-type") || "All";
                document.querySelectorAll(".AccountEntityTypeTabButton").forEach((El) => El.classList.remove("ButtonActive"));
                AccountEntityTypeTabButton.classList.add("ButtonActive");
                const FilterInput = document.getElementById("AccountEntityTypeFilterInput");
                if (FilterInput) {
                    FilterInput.value = EntityType;
                }
                return;
            }
            const LinkedChildButton = Target.closest(".OpenLinkedChildSheetButton");
            if (LinkedChildButton) {
                const ChildID = LinkedChildButton.getAttribute("data-character-id");
                const GameSystem = LinkedChildButton.getAttribute("data-game-system") || "DND5E";
                if (ChildID) {
                    DesktopApplication.OpenCharacterSheetWindow(GameSystem, ChildID);
                }
                return;
            }
            const CreateLinkedButton = Target.closest(".CreateLinkedCompanionButton, .CreateLinkedVehicleButton");
            if (CreateLinkedButton) {
                const ParentID = CreateLinkedButton.getAttribute("data-parent-id");
                const GameSystem = CreateLinkedButton.getAttribute("data-game-system") || "DND5E";
                const EntityType = CreateLinkedButton.getAttribute("data-entity-type") || "Companion";
                DesktopApplication.OpenCharacterSheetWindow(GameSystem, null, EntityType, ParentID);
                return;
            }
            const CharSheetTabButton = Target.closest(".CharacterSheetTabButton");
            if (CharSheetTabButton) {
                const TargetTab = CharSheetTabButton.getAttribute("data-target-tab");
                if (TargetTab) {
                    DesktopApplication.SwitchCharacterSheetTab(TargetTab, CharSheetTabButton);
                }
                return;
            }
            if (Target.closest("#CharacterPortraitUploadTriggerButton, #CharacterPortraitBoxTrigger")) {
                DesktopApplication.OpenPortraitPicker();
                return;
            }
            if (Target.closest("#PortraitPickerUploadButton")) {
                if (!DesktopApplication.IsUserInGuild()) {
                    DesktopApplication.ShowGuildMembershipWarning("upload character portraits");
                    return;
                }
                const PickerFileInput = document.getElementById("PortraitPickerFileInput");
                if (PickerFileInput) {
                    PickerFileInput.click();
                }
            }
        });
        document.addEventListener("keydown", (EventObject) => {
            if (EventObject.target instanceof Element && EventObject.target.closest("#CharacterSearchInput")) {
                if (EventObject.key === "Enter") {
                    EventObject.preventDefault();
                    DesktopApplication.TriggerCharacterSearch();
                }
                else if (EventObject.key === "Escape") {
                    EventObject.preventDefault();
                    DesktopApplication.CloseAccountSearch();
                }
            }
        });
        document.addEventListener("change", (EventObject) => {
            if (EventObject.target instanceof Element && EventObject.target.closest("#CharacterSheetEntityTypeSelect")) {
                DesktopApplication.UpdateEntitySections();
                return;
            }
            if (EventObject.target instanceof HTMLInputElement && EventObject.target.id === "PortraitPickerFileInput") {
                const FileInput = EventObject.target;
                const SelectedFile = FileInput.files?.[0];
                if (!SelectedFile) {
                    return;
                }
                const UploadButton = document.getElementById("PortraitPickerUploadButton");
                const OriginalLabel = UploadButton ? (UploadButton.textContent ?? "Upload From Computer...") : "Upload From Computer...";
                if (UploadButton) {
                    UploadButton.disabled = true;
                    UploadButton.textContent = "Optimizing...";
                }
                void ImageUploadOptimizer.OptimizeImage(SelectedFile)
                    .then((OptimizedFile) => {
                    const Transfer = new DataTransfer();
                    Transfer.items.add(OptimizedFile);
                    FileInput.files = Transfer.files;
                    if ((typeof htmx !== "undefined") && htmx.trigger) {
                        htmx.trigger(FileInput, "optimizedPortraitReady");
                    }
                })
                    .catch((OptimizeError) => {
                    const ErrorMessage = OptimizeError instanceof Error ? OptimizeError.message : "Failed to optimize image before upload.";
                    if (typeof SystemDebugger !== "undefined") {
                        SystemDebugger.Log("ERROR", `Portrait Optimization Failed: ${ErrorMessage}`);
                    }
                })
                    .finally(() => {
                    if (UploadButton) {
                        UploadButton.disabled = false;
                        UploadButton.textContent = OriginalLabel;
                    }
                });
            }
        });
        const HandleFormInputOrChange = (EventObject) => {
            if (!(EventObject.target instanceof Element)) {
                return;
            }
            if (EventObject.target.closest("#CharacterSheetCreationForm")) {
                DesktopApplication.IsCharacterSheetDirty();
            }
            if (EventObject.target.matches("textarea")) {
                DesktopApplication.AutoResizeTextarea(EventObject.target);
            }
        };
        document.addEventListener("input", HandleFormInputOrChange);
        document.addEventListener("change", HandleFormInputOrChange);
        document.body.addEventListener("characterSaved", (EventObject) => {
            DesktopApplication.OnCharacterSaved(EventObject);
        });
        document.body.addEventListener("characterImportSuccess", (EventObject) => {
            DesktopApplication.OnCharacterImported(EventObject);
        });
        document.body.addEventListener("characterImportError", (EventObject) => {
            DesktopApplication.OnCharacterImportFailed(EventObject);
        });
        document.body.addEventListener("portraitSelected", () => {
            DesktopApplication.OnPortraitSelected();
        });
        document.body.addEventListener("ShowPermissionDeniedAlert", (EventObject) => {
            const CustomEvt = EventObject;
            const Detail = CustomEvt.detail;
            const AlertMessage = (Detail && typeof Detail === "object" && Detail.value)
                ? Detail.value
                : (typeof Detail === "string" ? Detail : "Permission denied.");
            DesktopApplication.ShowPermissionDeniedAlert(AlertMessage);
        });
        document.body.addEventListener("htmx:after:swap", (EventObject) => {
            const TargetEl = EventObject.target instanceof Element ? EventObject.target : null;
            DesktopApplication.UpdateMailTimestamps(TargetEl);
            if (TargetEl && TargetEl.closest("#WindowCharacterSheet")) {
                DesktopApplication.InitializeCharacterBaseline();
                DesktopApplication.InitializeAbilitiesTab(TargetEl);
                DesktopApplication.InitializeInventoryTab(TargetEl);
                DesktopApplication.IsCharacterSheetDirty();
                DesktopApplication.InitializeAutoResize(TargetEl);
                if (window.CharacterSheetFuzzySearch && CharacterSheetFuzzySearch?.InitializeAllTagContainers) {
                    CharacterSheetFuzzySearch.InitializeAllTagContainers(TargetEl);
                }
            }
        });
        document.body.addEventListener("htmx:after:settle", (EventObject) => {
            const TargetEl = EventObject.target instanceof Element ? EventObject.target : null;
            DesktopApplication.UpdateMailTimestamps(TargetEl);
        });
        document.addEventListener("click", (EventObject) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }
            if (Target.closest(".AddClassButton")) {
                DesktopApplication.AddClassContainer();
                return;
            }
            const StarButton = Target.closest(".ClassStarButton");
            if (StarButton) {
                const ContainerElement = StarButton.closest(".ClassContainer");
                if (ContainerElement) {
                    DesktopApplication.SetInitialClass(ContainerElement);
                }
                return;
            }
            const DeleteClassButton = Target.closest(".ClassDeleteButton");
            if (DeleteClassButton) {
                const ContainerElement = DeleteClassButton.closest(".ClassContainer");
                if (ContainerElement) {
                    DesktopApplication.DeleteClassContainer(ContainerElement);
                }
                return;
            }
            if (Target.closest(".CreateSpellListButton")) {
                DesktopApplication.OpenSpellListModal();
                return;
            }
            if (Target.closest("#ModalSpellListCancelButton")) {
                DesktopApplication.CloseSpellListModal();
                return;
            }
            if (Target.closest("#ModalSpellListConfirmButton")) {
                DesktopApplication.ConfirmSpellList();
                return;
            }
            const DeleteSpellListButton = Target.closest(".DeleteSpellListButton");
            if (DeleteSpellListButton) {
                const ListContainer = DeleteSpellListButton.closest(".SpellListContainer");
                if (ListContainer) {
                    DesktopApplication.DeleteSpellList(ListContainer, EventObject.shiftKey);
                }
                return;
            }
            if (Target.closest(".AddSpellButton")) {
                const NameInput = document.getElementById("NewSpellNameInput");
                const TargetSelect = document.getElementById("NewSpellTargetListSelect");
                if (NameInput && NameInput.value.trim()) {
                    const SpellName = NameInput.value.trim();
                    const TargetList = TargetSelect ? TargetSelect.value : "Spellbook";
                    DesktopApplication.AddSpellToList(SpellName, TargetList);
                    NameInput.value = "";
                }
                return;
            }
            const RemoveSpellButton = Target.closest(".RemoveSpellButton");
            if (RemoveSpellButton) {
                const SpellEntry = RemoveSpellButton.closest(".SpellListSpellEntry");
                if (SpellEntry) {
                    DesktopApplication.RemoveSpellFromList(SpellEntry);
                }
                return;
            }
            if (Target.closest("#CreateInventoryContainerButton")) {
                DesktopApplication.OpenContainerModal();
                return;
            }
            if (Target.closest("#ModalContainerCancelButton")) {
                DesktopApplication.CloseContainerModal();
                return;
            }
            if (Target.closest("#ModalContainerConfirmButton")) {
                DesktopApplication.ConfirmContainer();
                return;
            }
            const DeleteInvContainerButton = Target.closest(".DeleteInventoryContainerButton");
            if (DeleteInvContainerButton) {
                const Container = DeleteInvContainerButton.closest(".InventoryContainer");
                if (Container) {
                    DesktopApplication.DeleteContainer(Container, EventObject.shiftKey);
                }
                return;
            }
            if (Target.closest("#AddInventoryItemButton")) {
                DesktopApplication.OnAddInventoryItem();
                return;
            }
            const RemoveInvItemButton = Target.closest(".RemoveInventoryItemButton");
            if (RemoveInvItemButton) {
                const ItemEntry = RemoveInvItemButton.closest(".InventoryItemEntry");
                if (ItemEntry) {
                    DesktopApplication.RemoveInventoryItem(ItemEntry);
                }
                return;
            }
            const AttunementIcon = Target.closest("#CharacterSheetAttunementSlots .AttunementSlotIcon");
            if (AttunementIcon) {
                DesktopApplication.ToggleAttunementSlot(AttunementIcon);
                return;
            }
            const SpellSlotIcon = Target.closest(".SpellSlotIcon");
            if (SpellSlotIcon) {
                DesktopApplication.ToggleSpellSlot(SpellSlotIcon);
                return;
            }
            const SkillIcon = Target.closest(".SkillProficiencyIcon");
            if (SkillIcon) {
                const SkillName = SkillIcon.getAttribute("data-skill-name");
                let CurrentState = parseInt(SkillIcon.getAttribute("data-proficiency-state") || "0", 10);
                CurrentState = (CurrentState + 1) % 3;
                SkillIcon.setAttribute("data-proficiency-state", CurrentState.toString());
                const HiddenInput = document.querySelector('input[name="SkillProficiency' + (SkillName || "") + '"]');
                if (HiddenInput) {
                    HiddenInput.value = CurrentState.toString();
                }
                return;
            }
            if (Target.closest("#CharacterGeneratorRandomNameButton")) {
                void DesktopApplication.RandomizeCharacterName();
                return;
            }
            if (Target.closest("#StorageUploadTriggerButton")) {
                if (!DesktopApplication.IsUserInGuild()) {
                    DesktopApplication.ShowGuildMembershipWarning("upload files to storage");
                    return;
                }
                document.getElementById("StorageFileInput")?.click();
                return;
            }
            if (Target.closest("#LauncherButtonToggleCharacters")) {
                EventObject.stopPropagation();
                this.ToggleLaunchpadCharacters();
                return;
            }
            if (Target.closest("#LauncherButtonToggleCharactersNew")) {
                EventObject.stopPropagation();
                this.ToggleLaunchpadCharactersNew();
                return;
            }
            if (Target.closest("#LauncherButtonSearchCharacters")) {
                this.CloseLaunchpadSubmenus();
                this.OpenSearchCharactersWindow();
                return;
            }
            const SortToggleButton = Target.closest("#SearchCharactersSortToggleButton");
            if (SortToggleButton) {
                const CurrentOrder = SortToggleButton.getAttribute("data-sort-order") || "Ascending";
                const NewOrder = (CurrentOrder === "Ascending") ? "Descending" : "Ascending";
                SortToggleButton.setAttribute("data-sort-order", NewOrder);
                SortToggleButton.setAttribute("title", "Sort " + NewOrder);
                SortToggleButton.setAttribute("aria-label", "Sort " + NewOrder);
                if (NewOrder === "Descending") {
                    SortToggleButton.classList.add("ButtonActive");
                }
                else {
                    SortToggleButton.classList.remove("ButtonActive");
                }
                const ActiveSortOrderInput = document.getElementById("SearchCharactersActiveSortOrder");
                if (ActiveSortOrderInput) {
                    ActiveSortOrderInput.value = NewOrder;
                }
                DesktopApplication.RefreshCharacterSearchResults();
                return;
            }
            if (Target.closest("#SearchCharactersFilterModalTrigger")) {
                DesktopApplication.OpenCharacterSearchFilter();
                return;
            }
            if (Target.closest("#SearchCharactersSearchButton")) {
                DesktopApplication.RefreshCharacterSearchResults();
                return;
            }
            if (Target.closest("#SearchCharactersFilterCancelButton")) {
                DesktopApplication.CloseCharacterSearchFilter();
                return;
            }
            if (Target.closest("#SearchCharactersFilterResetButton")) {
                DesktopApplication.ResetCharacterSearchFilters();
                return;
            }
            if (Target.closest("#SearchCharactersFilterSaveButton")) {
                DesktopApplication.ApplyCharacterSearchFilters();
                return;
            }
            const SearchCard = Target.closest(".SearchCharacterCard");
            if (SearchCard) {
                if (Target.closest(".CharacterPinButton, .CharacterVisibilityButton, .CharacterCardActionRow button, .StoryJoinButton")) {
                    return;
                }
                const CharacterID = SearchCard.getAttribute("data-character-id");
                const GameSystem = SearchCard.getAttribute("data-game-system") || "DND5E";
                if (CharacterID) {
                    DesktopApplication.OpenCharacterSheetWindow(GameSystem, CharacterID);
                }
                return;
            }
            if (Target.closest("#LauncherButtonNewCharacterDND5E")) {
                this.CloseLaunchpadSubmenus();
                this.OpenCharacterSheetWindow("DND5E");
                return;
            }
            if (Target.closest("#LauncherButtonNewCharacterMGT2E")) {
                this.CloseLaunchpadSubmenus();
                this.OpenCharacterSheetWindow("MGT2E");
                return;
            }
            if (Target.closest("#LauncherButtonImportCharacter")) {
                this.CloseLaunchpadSubmenus();
                this.OpenCharacterImportWindow();
                return;
            }
            if (Target.closest("#CharacterImportResetButton")) {
                DesktopApplication.ResetCharacterImport();
                return;
            }
            if (Target.closest("#CharacterImportErrorOKButton")) {
                document.getElementById("CharacterImportErrorModal")?.classList.add("HiddenElement");
                return;
            }
            if (Target.closest("#CharacterImportErrorTryAgainButton")) {
                document.getElementById("CharacterImportErrorModal")?.classList.add("HiddenElement");
                const ImportForm = document.getElementById("CharacterImportForm");
                if (ImportForm && window.htmx && htmx?.trigger) {
                    htmx.trigger(ImportForm, "submit");
                }
                return;
            }
            if (Target.closest("#LauncherButtonToggleTools")) {
                EventObject.stopPropagation();
                this.ToggleLaunchpadTools();
                return;
            }
            if (Target.closest("#LauncherButtonToggleSystem")) {
                EventObject.stopPropagation();
                this.ToggleLaunchpadSystem();
                return;
            }
            if (Target.closest("#LauncherButtonRestartSystem")) {
                this.CloseLaunchpadSubmenus();
                this.ShowSystemConfirmation("Restart");
                return;
            }
            if (Target.closest("#LauncherButtonExitSystem")) {
                this.CloseLaunchpadSubmenus();
                this.ShowSystemConfirmation("Exit");
            }
        });
        const HandleDelegatedInputOrChange = (EventObject) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }
            if (Target.matches(".ClassInputLevel, .ClassInputExperience")) {
                DesktopApplication.OnClassFieldChanged(Target);
            }
            if (Target.matches(".ClassInputName, .ClassInputSubclass")) {
                DesktopApplication.UpdateSpellSlots();
                DesktopApplication.SynchronizeSpellcastingAbility();
            }
            if (Target.matches(".CharacterSheetAbilityInput, #CharacterSheetProficiencyBonusInput")) {
                if (!DesktopApplication.IsCalculationDisabled()) {
                    DesktopApplication.RecalculateAllSpellListStats();
                    DesktopApplication.RecalculateInventoryStats();
                    DesktopApplication.RecalculateEquipmentEffects();
                }
            }
            if (Target.matches("#CharacterImportURLInput")) {
                const InputTarget = Target;
                setTimeout(() => {
                    DesktopApplication.UpdateImportDetection(InputTarget.value);
                }, 10);
            }
        };
        document.addEventListener("input", HandleDelegatedInputOrChange);
        document.addEventListener("change", HandleDelegatedInputOrChange);
        document.addEventListener("input", (EventObject) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }
            if (Target.matches("#SearchCharactersDNDLevelMinInput, #SearchCharactersDNDLevelMaxInput")) {
                DesktopApplication.UpdateDualRangeSlider("DNDLevel", 1, 20, "Level");
                return;
            }
            if (Target.matches("#SearchCharactersTravellerTermsMinInput, #SearchCharactersTravellerTermsMaxInput")) {
                DesktopApplication.UpdateDualRangeSlider("TravellerTerms", 1, 10, "Terms");
            }
        });
        document.addEventListener("paste", (EventObject) => {
            const Target = EventObject.target;
            if (Target instanceof Element && Target.matches("#CharacterImportURLInput")) {
                const InputTarget = Target;
                setTimeout(() => {
                    DesktopApplication.UpdateImportDetection(InputTarget.value);
                }, 10);
            }
        });
        document.addEventListener("change", (EventObject) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }
            const SpellListAbilitySelect = Target.closest(".SpellListAbilitySelect");
            if (SpellListAbilitySelect) {
                const ListContainer = SpellListAbilitySelect.closest(".SpellListContainer");
                if (ListContainer) {
                    ListContainer.setAttribute("data-custom-list", "true");
                    DesktopApplication.RecalculateSpellListStats(ListContainer);
                }
                return;
            }
            if (Target.matches("#CharacterGeneratorSystemSelect")) {
                DesktopApplication.UpdateGeneratorControls();
                return;
            }
            if (Target.matches("#DiceSystemSelect")) {
                DesktopApplication.UpdateDiceControls();
                return;
            }
            if (Target.matches("#StorageFileInput")) {
                DesktopApplication.SubmitStorageUpload();
                return;
            }
            if (Target.matches("#SearchCharactersSortSelect")) {
                DesktopApplication.ResizeCharacterSortSelect();
                return;
            }
            if (Target.matches("#SearchCharactersSystemSelect")) {
                const SelectedSystem = Target.value;
                if (SelectedSystem === "MGT2E") {
                    document.getElementById("SearchCharactersDNDFiltersSection")?.classList.add("HiddenElement");
                    document.getElementById("SearchCharactersTravellerFiltersSection")?.classList.remove("HiddenElement");
                }
                else {
                    document.getElementById("SearchCharactersTravellerFiltersSection")?.classList.add("HiddenElement");
                    document.getElementById("SearchCharactersDNDFiltersSection")?.classList.remove("HiddenElement");
                }
            }
        });
        document.addEventListener("keydown", (EventObject) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }
            if (Target.matches("#ModalSpellListNameInput")) {
                if (EventObject.key === "Enter") {
                    EventObject.preventDefault();
                    DesktopApplication.ConfirmSpellList();
                }
                else if (EventObject.key === "Escape") {
                    EventObject.preventDefault();
                    DesktopApplication.CloseSpellListModal();
                }
                return;
            }
            if (Target.matches("#ModalContainerNameInput")) {
                if (EventObject.key === "Enter") {
                    EventObject.preventDefault();
                    DesktopApplication.ConfirmContainer();
                }
                else if (EventObject.key === "Escape") {
                    EventObject.preventDefault();
                    DesktopApplication.CloseContainerModal();
                }
                return;
            }
            if (Target.matches("#NewInventoryItemNameInput") && EventObject.key === "Enter") {
                EventObject.preventDefault();
                DesktopApplication.OnAddInventoryItem();
                return;
            }
            if (Target.matches("#SearchCharactersInput") && EventObject.key === "Enter") {
                EventObject.preventDefault();
                DesktopApplication.RefreshCharacterSearchResults();
            }
        });
        const LaunchpadPrefetchURLMap = {
            "LauncherButtonAccountCentre": "/Desktop/Windows/AccountCentre",
            "LauncherButtonMail": "/Desktop/Windows/Mail",
            "LauncherButtonStorage": "/Desktop/Windows/Storage",
            "LauncherButtonCalendar": "/Desktop/Windows/Calendar",
            "LauncherButtonSearchCharacters": "/Desktop/Windows/SearchCharacters",
            "LauncherButtonImportCharacter": "/Desktop/Windows/CharacterImport",
            "LauncherButtonCompendium": "/Desktop/Windows/Library",
            "LauncherButtonVehicleDesigner": "/Desktop/Windows/VehicleDesigner",
            "LauncherButtonContractGenerator": "/Desktop/Windows/ContractGenerator",
            "LauncherButtonDiceRoller": "/Desktop/Windows/DiceRoller",
            "LauncherButtonPersonaGenerator": "/Desktop/Windows/PersonaGenerator",
            "LauncherButtonClock": "/Desktop/Windows/Clock"
        };
        const PrefetchForLauncherTarget = (Target) => {
            if (!(Target instanceof Element) || (!Target.closest("#WindowApplicationLauncher")) || (!WindowManager.PrefetchWindowContent)) {
                return;
            }
            const ButtonElement = Target.closest("button");
            const MatchedURL = ButtonElement ? LaunchpadPrefetchURLMap[ButtonElement.id] : undefined;
            if (!MatchedURL) {
                return;
            }
            const ShouldCache = Boolean(WindowManager.IsCacheableWindowShell?.(MatchedURL));
            void WindowManager.PrefetchWindowContent(MatchedURL, ShouldCache);
        };
        document.addEventListener("pointerenter", (EventObject) => {
            PrefetchForLauncherTarget(EventObject.target);
        }, true);
        document.addEventListener("focusin", (EventObject) => {
            PrefetchForLauncherTarget(EventObject.target);
        }, true);
        document.addEventListener("mouseenter", (EventObject) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }
            if (Target.matches("#LauncherParentCharacters")) {
                if (this.IsLaunchpadActive()) {
                    this.OpenLaunchpadCharactersSubmenu();
                }
                return;
            }
            if (Target.matches("#LauncherParentCharactersNew")) {
                if (this.IsLaunchpadActive()) {
                    this.OpenLaunchpadCharactersNewSubmenu();
                }
                return;
            }
            if (Target.matches("#LauncherButtonImportCharacter")) {
                if (this.IsLaunchpadActive()) {
                    this.CloseLaunchpadCharactersNewSubmenu();
                }
                return;
            }
            if (Target.matches("#LauncherParentTools")) {
                if (this.IsLaunchpadActive()) {
                    this.OpenLaunchpadToolsSubmenu();
                }
                return;
            }
            if (Target.matches("#LauncherParentSystem")) {
                if (this.IsLaunchpadActive()) {
                    this.OpenLaunchpadSystemSubmenu();
                }
            }
        }, true);
        document.addEventListener("mouseleave", (EventObject) => {
            const Target = EventObject.target;
            if (!(Target instanceof Element)) {
                return;
            }
            if (Target.matches("#LauncherParentCharacters")) {
                this.CloseLaunchpadCharactersSubmenu();
                return;
            }
            if (Target.matches("#LauncherParentCharactersNew")) {
                this.CloseLaunchpadCharactersNewSubmenu();
                return;
            }
            if (Target.matches("#LauncherParentTools")) {
                this.CloseLaunchpadToolsSubmenu();
                return;
            }
            if (Target.matches("#LauncherParentSystem")) {
                this.CloseLaunchpadSystemSubmenu();
            }
        }, true);
        document.addEventListener("htmx:before:request", (EventObject) => {
            if (EventObject.target instanceof Element && EventObject.target.matches("#CharacterImportForm")) {
                const SubmitButton = document.getElementById("CharacterImportSubmitButton");
                if (SubmitButton) {
                    SubmitButton.disabled = true;
                    SubmitButton.textContent = "Importing...";
                }
            }
        });
        document.addEventListener("htmx:after:request", (EventObject) => {
            if (EventObject.target instanceof Element && EventObject.target.matches("#CharacterImportForm")) {
                const SubmitButton = document.getElementById("CharacterImportSubmitButton");
                if (SubmitButton) {
                    SubmitButton.disabled = false;
                    SubmitButton.textContent = "Import";
                }
            }
        });
        document.addEventListener("htmx:response:error", (EventObject) => {
            const CustomEvt = EventObject;
            const TargetElement = CustomEvt.detail ? CustomEvt.detail.elt : null;
            if (TargetElement instanceof Element && (TargetElement.matches("#CharacterImportForm") || TargetElement.closest("#CharacterImportForm"))) {
                const XHRError = (CustomEvt.detail && CustomEvt.detail.xhr) ? CustomEvt.detail.xhr.responseText : null;
                const ErrorMessage = XHRError || "Communication error during character import.";
                const ErrorMessageEl = document.getElementById("CharacterImportErrorMessage");
                if (ErrorMessageEl) {
                    ErrorMessageEl.textContent = ErrorMessage;
                }
                document.getElementById("CharacterImportErrorModal")?.classList.remove("HiddenElement");
                const SubmitButton = document.getElementById("CharacterImportSubmitButton");
                if (SubmitButton) {
                    SubmitButton.disabled = false;
                    SubmitButton.textContent = "Import";
                }
            }
        });
        if (window.htmx && htmx?.onLoad) {
            htmx.onLoad(() => {
                this.AdjustCharacterCardNames();
                this.UpdateMailTimestamps();
            });
        }
        document.addEventListener("htmx:after:swap", () => {
            this.AdjustCharacterCardNames();
            this.UpdateMailTimestamps();
        });
        document.addEventListener("htmx:after:settle", () => {
            this.AdjustCharacterCardNames();
            this.UpdateMailTimestamps();
        });
        document.addEventListener("htmx:load", () => {
            this.AdjustCharacterCardNames();
            this.UpdateMailTimestamps();
        });
        const CharacterObserver = new MutationObserver((Mutations) => {
            let HasNewCards = false;
            for (const Mutation of Mutations) {
                if (Mutation.type === "childList") {
                    for (const NodeItem of Array.from(Mutation.addedNodes)) {
                        if (NodeItem instanceof Element && (NodeItem.classList.contains("EntityCard") || NodeItem.classList.contains("SearchCharacterCard") || NodeItem.querySelector(".EntityCard, .SearchCharacterCard"))) {
                            HasNewCards = true;
                            break;
                        }
                    }
                }
                if (HasNewCards) {
                    break;
                }
            }
            if (HasNewCards) {
                this.AdjustCharacterCardNames();
            }
        });
        const DesktopRoot = document.getElementById("DesktopContainer") || document.body;
        if (DesktopRoot) {
            CharacterObserver.observe(DesktopRoot, {
                childList: true,
                subtree: true
            });
        }
        window.addEventListener("resize", () => {
            this.AdjustCharacterCardNames();
            if (typeof WindowManager !== "undefined" && WindowManager.OnDesktopResize) {
                WindowManager.OnDesktopResize();
            }
        });
        if (document.fonts && document.fonts.ready) {
            void document.fonts.ready.then(() => {
                this.AdjustCharacterCardNames();
            });
        }
    },
    RefreshCompendiumColumnMenu: function () {
        const DynamicSection = document.getElementById("ContextMenuDynamicSection");
        if (!DynamicSection || !window.CompendiumManager || !window.MGT2EListFilter?.GetColumnsForCategory || !window.CompendiumManager.GetVisibleColumnKeys) {
            return;
        }
        const Category = window.CompendiumManager.ActiveCategory || "";
        const AllCols = window.MGT2EListFilter.GetColumnsForCategory(Category);
        const VisibleKeys = window.CompendiumManager.GetVisibleColumnKeys(Category);
        let Html = '<div class="DesktopMenuHeader">Columns</div>';
        AllCols.forEach((Col) => {
            const Checked = VisibleKeys.includes(Col.Key) ? "[x]" : "[ ]";
            if (Col.Key === "Name") {
                Html += '<button type="button" class="DesktopMenuItemButton" disabled="disabled"><span class="DesktopMenuItemTitle">[x] ' + Col.Label + '</span></button>';
            }
            else {
                Html += '<button type="button" class="DesktopMenuItemButton MGT2EContextColumnToggle" data-col-key="' +
                    Col.Key + '"><span class="DesktopMenuItemTitle">' + Checked + ' ' + Col.Label + '</span></button>';
            }
        });
        Html += '<div class="DesktopMenuDivider"></div>';
        DynamicSection.innerHTML = Html;
        DynamicSection.classList.remove("HiddenElement");
    },
    OpenContextMenu: function (ClickX, ClickY, TargetWindowID, ContextTargetElement) {
        const ConfirmationModal = document.getElementById("SystemConfirmationModalContainer");
        if (ConfirmationModal && !ConfirmationModal.classList.contains("HiddenElement")) {
            return;
        }
        this.CloseLaunchpadSubmenus();
        this.ContextMenuTargetWindow = TargetWindowID || WindowManager.LastActiveClientWindow || null;
        const DynamicSection = document.getElementById("ContextMenuDynamicSection");
        if (DynamicSection) {
            DynamicSection.innerHTML = "";
            DynamicSection.classList.add("HiddenElement");
            if (ContextTargetElement instanceof Element && ContextTargetElement.closest("#MGT2EListHeaderRow")) {
                this.RefreshCompendiumColumnMenu();
            }
        }
        const TargetWindowElement = TargetWindowID ? document.getElementById(TargetWindowID) : null;
        const TitleIconify = document.getElementById("ContextMenuTitleIconifyWindow");
        if (TitleIconify) {
            TitleIconify.textContent = (TargetWindowElement && TargetWindowElement.classList.contains("MinimizedWindow")) ? "Restore Window" : "Iconify Window";
        }
        const IsTargetPinned = Boolean(TargetWindowElement && TargetWindowElement.classList.contains("PinnedWindow"));
        const TitlePin = document.getElementById("ContextMenuTitlePinWindow");
        if (TitlePin) {
            TitlePin.textContent = IsTargetPinned ? "Unpin Window" : "Pin Window";
        }
        const ButtonIconify = document.getElementById("ContextMenuButtonIconifyWindow");
        if (ButtonIconify) {
            ButtonIconify.disabled = IsTargetPinned && !(TargetWindowElement && TargetWindowElement.classList.contains("MinimizedWindow"));
        }
        const LauncherElement = document.getElementById("WindowApplicationLauncher");
        const IsLauncherOpen = Boolean(LauncherElement && LauncherElement.style.display !== "none" && !LauncherElement.classList.contains("MinimizedWindow"));
        const TitleToggleIconManager = document.getElementById("ContextMenuTitleToggleIconManager");
        if (TitleToggleIconManager) {
            TitleToggleIconManager.textContent = IsLauncherOpen ? "Hide Launchpad" : "Show Launchpad";
        }
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopRectangle = DesktopElement ? DesktopElement.getBoundingClientRect() : {
            left: 0,
            top: 0,
            width: 960,
            height: 720
        };
        const ScaleFactorX = DesktopElement ? DesktopElement.offsetWidth / (DesktopRectangle.width || 1) : 1;
        const ScaleFactorY = DesktopElement ? DesktopElement.offsetHeight / (DesktopRectangle.height || 1) : 1;
        let TargetLeft = (ClickX - DesktopRectangle.left) * ScaleFactorX;
        let TargetTop = (ClickY - DesktopRectangle.top) * ScaleFactorY;
        const DesktopWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const DesktopHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        TargetLeft = Math.max(0, Math.min(DesktopWidth - 200, TargetLeft));
        TargetTop = Math.max(0, Math.min(DesktopHeight - 220, TargetTop));
        TargetLeft = Math.round(TargetLeft / 4) * 4;
        TargetTop = Math.round(TargetTop / 4) * 4;
        const MenuElement = document.getElementById("DesktopContextMenu");
        if (MenuElement) {
            MenuElement.style.left = `${TargetLeft}px`;
            MenuElement.style.top = `${TargetTop}px`;
            MenuElement.classList.remove("HiddenElement");
        }
        SystemDebugger.Log("DEBUG", "Context Menu Opened: Target=\"" + (this.ContextMenuTargetWindow || "Desktop") + "\" (" + TargetLeft + "," + TargetTop + ")");
    },
    CloseContextMenu: function () {
        const ContextMenuElement = document.getElementById("DesktopContextMenu");
        if (ContextMenuElement && !ContextMenuElement.classList.contains("HiddenElement")) {
            SystemDebugger.Log("DEBUG", "Context Menu Closed");
            ContextMenuElement.classList.add("HiddenElement");
        }
    },
    ShowGuildMembershipWarning: function (ActionDescription) {
        SystemDebugger.Log("DEBUG", "Guild Membership Warning Displayed");
        this.PendingSystemAction = "GuildMembershipWarning";
        const TitleElement = document.getElementById("SystemConfirmationTitle");
        const MessageElement = document.getElementById("SystemConfirmationMessage");
        const ConfirmButtonLabel = document.getElementById("SystemConfirmationButtonConfirmLabel");
        const ConfirmButton = document.getElementById("SystemConfirmationButtonConfirm");
        const CancelButton = document.getElementById("SystemConfirmationButtonCancel");
        const JoinButton = document.getElementById("SystemConfirmationButtonJoin");
        if (TitleElement) {
            TitleElement.textContent = "Server Membership Required";
        }
        if (MessageElement) {
            MessageElement.innerHTML = "";
            if (this.IsUserAuthenticated()) {
                MessageElement.appendChild(document.createTextNode("You are authenticated, but you are not in the "));
                const ServerNameElement = document.createElement("span");
                ServerNameElement.className = "ConfirmationUnderlineText";
                ServerNameElement.textContent = "[18+] Analogue Fantasies";
                MessageElement.appendChild(ServerNameElement);
                MessageElement.appendChild(document.createTextNode(" server."));
            }
            else {
                const ActionText = ActionDescription ? ActionDescription : "perform this action";
                MessageElement.appendChild(document.createTextNode("Guests are not allowed to " + ActionText + ". Please join the "));
                const ServerNameElement = document.createElement("span");
                ServerNameElement.className = "ConfirmationUnderlineText";
                ServerNameElement.textContent = "[18+] Analogue Fantasies";
                MessageElement.appendChild(ServerNameElement);
                MessageElement.appendChild(document.createTextNode(" server to access this feature."));
            }
        }
        CancelButton?.classList.add("HiddenElement");
        JoinButton?.classList.remove("HiddenElement");
        ConfirmButton?.classList.remove("ButtonPrimary", "ButtonDanger");
        if (ConfirmButtonLabel) {
            ConfirmButtonLabel.textContent = "No, Thanks";
        }
        document.getElementById("SystemConfirmationModalContainer")?.classList.remove("HiddenElement");
        JoinButton?.focus();
    },
    OnJoinServerClick: function () {
        let DiscordInviteURL = "";
        if (typeof SystemBoot !== "undefined" && SystemBoot?.CurrentDiscordInviteURL) {
            DiscordInviteURL = SystemBoot.CurrentDiscordInviteURL;
        }
        else {
            DiscordInviteURL = sessionStorage.getItem("CurrentDiscordInviteURL") || "";
        }
        SystemDebugger.Log("DEBUG", "Join Server Invoked: URL=\"" + (DiscordInviteURL || "None") + "\"");
        if (DiscordInviteURL) {
            window.open(DiscordInviteURL, "_blank", "noopener,noreferrer");
        }
        this.CloseSystemConfirmation();
    },
    HasGameMasterRole: function () {
        let UserRole = null;
        let UserRoles = [];
        if (typeof SystemBoot !== "undefined" && SystemBoot?.CurrentAuthenticatedRole) {
            UserRole = SystemBoot.CurrentAuthenticatedRole;
            UserRoles = SystemBoot.CurrentAuthenticatedRoles || [];
        }
        else {
            UserRole = sessionStorage.getItem("CurrentAuthenticatedRole");
            const SerializedRoles = sessionStorage.getItem("CurrentAuthenticatedRoles");
            if (SerializedRoles) {
                try {
                    const Parsed = JSON.parse(SerializedRoles);
                    UserRoles = Array.isArray(Parsed) ? Parsed : [];
                }
                catch {
                    UserRoles = [];
                }
            }
        }
        if (UserRole === "Administrator" || UserRole === "GameMaster") {
            return true;
        }
        const PermittedRoles = ["Administrator", "GameMaster", "Story Manager"];
        if (Array.isArray(UserRoles)) {
            for (let Index = 0; Index < UserRoles.length; Index++) {
                const RoleName = UserRoles[Index];
                if (RoleName !== undefined && PermittedRoles.includes(RoleName)) {
                    return true;
                }
            }
        }
        return false;
    },
    IsUserInGuild: function () {
        if (typeof SystemBoot !== "undefined" && SystemBoot && typeof SystemBoot.CurrentAuthenticatedIsInGuild === "boolean") {
            return SystemBoot.CurrentAuthenticatedIsInGuild;
        }
        const GuildMembershipStored = sessionStorage.getItem("CurrentAuthenticatedIsInGuild");
        return GuildMembershipStored === "true";
    },
    IsUserAuthenticated: function () {
        if (typeof SystemBoot !== "undefined" && SystemBoot) {
            if ((typeof SystemBoot.CurrentAuthenticatedUsername === "string") && (SystemBoot.CurrentAuthenticatedUsername.length > 0)) {
                return true;
            }
            if (SystemBoot.CurrentAuthenticatedRole && (SystemBoot.CurrentAuthenticatedRole !== "Visitor")) {
                return true;
            }
        }
        const StoredUsername = sessionStorage.getItem("CurrentAuthenticatedUsername");
        if (StoredUsername && (StoredUsername.length > 0)) {
            return true;
        }
        const StoredRole = sessionStorage.getItem("CurrentAuthenticatedRole");
        if (StoredRole && (StoredRole !== "Visitor") && (StoredRole.length > 0)) {
            return true;
        }
        return false;
    },
    ShowPermissionDeniedAlert: function (Message) {
        if (Message && Message.includes("Server membership")) {
            this.ShowGuildMembershipWarning();
            return;
        }
        SystemDebugger.Log("DEBUG", "Permission Denied Displayed: Message=\"" + Message + "\"");
        this.PendingSystemAction = "PermissionDeniedAlert";
        const TitleElement = document.getElementById("SystemConfirmationTitle");
        const MessageElement = document.getElementById("SystemConfirmationMessage");
        const ConfirmButtonLabel = document.getElementById("SystemConfirmationButtonConfirmLabel");
        const ConfirmButton = document.getElementById("SystemConfirmationButtonConfirm");
        const CancelButton = document.getElementById("SystemConfirmationButtonCancel");
        document.getElementById("SystemConfirmationButtonJoin")?.classList.add("HiddenElement");
        if (TitleElement) {
            TitleElement.textContent = "Access Restricted";
        }
        if (MessageElement) {
            MessageElement.textContent = Message;
        }
        if (ConfirmButtonLabel) {
            ConfirmButtonLabel.textContent = "Acknowledge";
        }
        if (ConfirmButton) {
            ConfirmButton.classList.remove("ButtonDanger");
            ConfirmButton.classList.add("ButtonPrimary");
        }
        CancelButton?.classList.add("HiddenElement");
        document.getElementById("SystemConfirmationModalContainer")?.classList.remove("HiddenElement");
        ConfirmButton?.focus();
    },
    ShowSystemConfirmation: function (ActionType) {
        SystemDebugger.Log("DEBUG", "System Confirmation Displayed: Action=\"" + ActionType + "\"");
        this.PendingSystemAction = ActionType;
        const TitleElement = document.getElementById("SystemConfirmationTitle");
        const MessageElement = document.getElementById("SystemConfirmationMessage");
        const ConfirmButtonLabel = document.getElementById("SystemConfirmationButtonConfirmLabel");
        const ConfirmButton = document.getElementById("SystemConfirmationButtonConfirm");
        const CancelButton = document.getElementById("SystemConfirmationButtonCancel");
        document.getElementById("SystemConfirmationButtonJoin")?.classList.add("HiddenElement");
        CancelButton?.classList.remove("HiddenElement");
        if (ActionType === "Restart") {
            if (TitleElement) {
                TitleElement.textContent = "System Restart";
            }
            if (MessageElement) {
                MessageElement.textContent = "Restart zibell?\nAny unsaved data will be lost!";
            }
            if (ConfirmButtonLabel) {
                ConfirmButtonLabel.textContent = "Restart";
            }
            if (ConfirmButton) {
                ConfirmButton.classList.remove("ButtonDanger");
                ConfirmButton.classList.add("ButtonPrimary");
            }
        }
        else if (ActionType === "Exit") {
            if (TitleElement) {
                TitleElement.textContent = "Exit to Console";
            }
            if (MessageElement) {
                MessageElement.textContent = "Exit zibell?";
            }
            if (ConfirmButtonLabel) {
                ConfirmButtonLabel.textContent = "Exit";
            }
            if (ConfirmButton) {
                ConfirmButton.classList.remove("ButtonPrimary");
                ConfirmButton.classList.add("ButtonDanger");
            }
        }
        document.getElementById("SystemConfirmationModalContainer")?.classList.remove("HiddenElement");
        ConfirmButton?.focus();
    },
    CloseSystemConfirmation: function () {
        SystemDebugger.Log("DEBUG", "System Confirmation Closed: Action=\"" + (this.PendingSystemAction || "None") + "\"");
        if (this.PendingSystemAction === "GuildMembershipWarning") {
            sessionStorage.setItem("GuildMembershipWarningDismissed", "true");
        }
        this.PendingSystemAction = null;
        document.getElementById("SystemConfirmationButtonCancel")?.classList.remove("HiddenElement");
        document.getElementById("SystemConfirmationButtonJoin")?.classList.add("HiddenElement");
        document.getElementById("SystemConfirmationButtonConfirm")?.classList.remove("ButtonPrimary", "ButtonDanger");
        const ConfirmLabel = document.getElementById("SystemConfirmationButtonConfirmLabel");
        if (ConfirmLabel) {
            ConfirmLabel.textContent = "Confirm";
        }
        document.getElementById("SystemConfirmationModalContainer")?.classList.add("HiddenElement");
    },
    ConfirmPendingSystemAction: function () {
        SystemDebugger.Log("DEBUG", "System Action Confirmed: Action=\"" + (this.PendingSystemAction || "None") + "\"");
        const ActionToExecute = this.PendingSystemAction;
        this.CloseSystemConfirmation();
        if (ActionToExecute === "Restart") {
            SystemBoot?.RestartSystem?.();
        }
        else if (ActionToExecute === "Exit") {
            SystemBoot?.ExitToTeletype?.();
        }
    },
    ToggleIconManager: function () {
        this.CloseContextMenu();
        this.CloseLaunchpadSubmenus();
        const LauncherElement = document.getElementById("WindowApplicationLauncher");
        const IsLauncherOpen = Boolean(LauncherElement && LauncherElement.style.display !== "none" && !LauncherElement.classList.contains("MinimizedWindow"));
        SystemDebugger.Log("DEBUG", "Launchpad Toggled: Open=" + (!IsLauncherOpen));
        if (IsLauncherOpen) {
            WindowManager.CloseWindow?.("WindowApplicationLauncher");
        }
        else {
            this.OpenApplicationLauncherWindow();
        }
    },
    IconifyContextTargetWindow: function () {
        this.CloseContextMenu();
        const TargetID = this.ContextMenuTargetWindow || WindowManager.LastActiveClientWindow;
        SystemDebugger.Log("DEBUG", "Window Iconify Toggled: Target=\"" + (TargetID || "None") + "\"");
        if (TargetID) {
            const WindowElement = document.getElementById(TargetID);
            if (WindowElement && WindowElement.classList.contains("MinimizedWindow")) {
                WindowManager.RestoreWindow?.(TargetID);
            }
            else {
                WindowManager.MinimizeWindow?.(TargetID);
            }
        }
    },
    PinContextTargetWindow: function () {
        this.CloseContextMenu();
        const TargetID = this.ContextMenuTargetWindow || WindowManager.LastActiveClientWindow;
        SystemDebugger.Log("DEBUG", "Window Pin Toggled: Target=\"" + (TargetID || "None") + "\"");
        if (TargetID) {
            WindowManager.TogglePinWindow?.(TargetID);
        }
    },
    RaiseContextTargetWindow: function () {
        this.CloseContextMenu();
        const TargetID = this.ContextMenuTargetWindow || WindowManager.LastActiveClientWindow;
        SystemDebugger.Log("DEBUG", "Window Raised: Target=\"" + (TargetID || "None") + "\"");
        if (TargetID) {
            const WindowElement = document.getElementById(TargetID);
            if (WindowElement && WindowElement.classList.contains("MinimizedWindow")) {
                WindowManager.RestoreWindow?.(TargetID);
            }
            else {
                WindowManager.FocusWindow?.(TargetID);
            }
        }
    },
    LowerContextTargetWindow: function () {
        this.CloseContextMenu();
        const TargetID = this.ContextMenuTargetWindow || WindowManager.LastActiveClientWindow;
        SystemDebugger.Log("DEBUG", "Window Lowered: Target=\"" + (TargetID || "None") + "\"");
        if (TargetID) {
            WindowManager.LowerWindow?.(TargetID);
        }
    },
    DeleteContextTargetWindow: function () {
        this.CloseContextMenu();
        const TargetID = this.ContextMenuTargetWindow || WindowManager.LastActiveClientWindow;
        SystemDebugger.Log("DEBUG", "Window Deleted: Target=\"" + (TargetID || "Active") + "\"");
        if (TargetID) {
            WindowManager.CloseWindow?.(TargetID);
        }
        else {
            WindowManager.DeleteWindow?.();
        }
    },
    OpenApplicationLauncherWindow: function (ClickX, ClickY) {
        this.ZoomIntoScreen();
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopRectangle = DesktopElement ? DesktopElement.getBoundingClientRect() : {
            left: 0,
            top: 0,
            width: 960,
            height: 720
        };
        const ScaleFactorX = DesktopElement ? DesktopElement.offsetWidth / (DesktopRectangle.width || 1) : 1;
        const ScaleFactorY = DesktopElement ? DesktopElement.offsetHeight / (DesktopRectangle.height || 1) : 1;
        let TargetLeft = 24;
        let TargetTop = 24;
        if (ClickX !== undefined && ClickY !== undefined) {
            TargetLeft = (ClickX - DesktopRectangle.left) * ScaleFactorX;
            TargetTop = (ClickY - DesktopRectangle.top) * ScaleFactorY;
            const DesktopWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
            const DesktopHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
            TargetLeft = Math.max(0, Math.min(DesktopWidth - 200, TargetLeft));
            TargetTop = Math.max(0, Math.min(DesktopHeight - 252, TargetTop));
            TargetLeft = Math.round(TargetLeft / 4) * 4;
            TargetTop = Math.round(TargetTop / 4) * 4;
        }
        SystemDebugger.Log("DEBUG", "Application Launcher Opened: Pos=" + TargetLeft + "," + TargetTop);
        const LauncherElement = document.getElementById("WindowApplicationLauncher");
        if (LauncherElement) {
            if (ClickX !== undefined && ClickY !== undefined) {
                LauncherElement.style.left = `${TargetLeft}px`;
                LauncherElement.style.top = `${TargetTop}px`;
                LauncherElement.style.setProperty("--WindowLeft", `${TargetLeft}px`);
                LauncherElement.style.setProperty("--WindowTop", `${TargetTop}px`);
            }
            WindowManager.RestoreWindow?.("WindowApplicationLauncher");
            WindowManager.FocusWindow?.("WindowApplicationLauncher");
            return;
        }
        const Config = {
            ID: "WindowApplicationLauncher",
            Title: "Launchpad",
            Width: 200,
            Height: 252,
            MinWidth: 200,
            MinHeight: 252,
            Left: TargetLeft,
            Top: TargetTop,
            ContentURL: "/Desktop/Windows/ApplicationLauncher",
            BypassPlacement: true
        };
        WindowManager.OpenWindow(Config);
    },
    OpenContractGeneratorWindow: function () {
        this.ZoomIntoScreen();
        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        const Config = {
            ID: "WindowContractGenerator",
            Title: "Contract Generator",
            Width: Math.min(1120, AvailableWidth),
            Height: Math.min(720, AvailableHeight),
            MinWidth: 760,
            MinHeight: 480,
            Left: 64,
            Top: 48,
            ContentURL: "/Desktop/Windows/ContractGenerator"
        };
        WindowManager.OpenWindow(Config);
    },
    OpenCharacterGeneratorWindow: function () {
        SystemDebugger.Log("DEBUG", "Character Generator Window Opened");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowCharacterGenerator",
            Title: "Character Generator",
            Width: 400,
            Height: 320,
            MinWidth: 400,
            MinHeight: 320,
            Left: 200,
            Top: 80,
            ContentURL: "/Desktop/Windows/CharacterGenerator"
        };
        WindowManager.OpenWindow(Config);
    },
    IsLaunchpadActive: function () {
        if (typeof WindowManager === "undefined") {
            return false;
        }
        const LauncherWindow = document.getElementById("WindowApplicationLauncher");
        return (WindowManager.ActiveWindow === "WindowApplicationLauncher") && Boolean(LauncherWindow && LauncherWindow.classList.contains("ActiveWindow"));
    },
    AlignSubmenuDither: function (SubmenuElement) {
        const DesktopElement = document.getElementById("DesktopContainer");
        if (!DesktopElement || !SubmenuElement) {
            return;
        }
        const DesktopRectangle = DesktopElement.getBoundingClientRect();
        const SubmenuRectangle = SubmenuElement.getBoundingClientRect();
        const ScaleFactorX = DesktopElement.offsetWidth / (DesktopRectangle.width || 1);
        const ScaleFactorY = DesktopElement.offsetHeight / (DesktopRectangle.height || 1);
        const SubmenuLeft = Math.round((SubmenuRectangle.left - DesktopRectangle.left) * ScaleFactorX);
        const SubmenuTop = Math.round((SubmenuRectangle.top - DesktopRectangle.top) * ScaleFactorY);
        SubmenuElement.style.setProperty("--SubmenuLeft", `${SubmenuLeft}px`);
        SubmenuElement.style.setProperty("--SubmenuTop", `${SubmenuTop}px`);
    },
    OpenLaunchpadCharactersSubmenu: function () {
        if (!this.IsLaunchpadActive()) {
            return;
        }
        SystemDebugger.Log("DEBUG", "Launchpad Submenu Opened: Characters");
        this.CloseLaunchpadToolsSubmenu();
        this.CloseLaunchpadSystemSubmenu();
        const LauncherWindow = document.getElementById("WindowApplicationLauncher");
        const SubmenuElement = document.getElementById("LauncherCharactersSubmenu");
        if (!LauncherWindow || !SubmenuElement) {
            return;
        }
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopRectangle = DesktopElement ? DesktopElement.getBoundingClientRect() : { width: 960 };
        const DesktopWidth = DesktopElement ? DesktopElement.offsetWidth : DesktopRectangle.width;
        const WindowLeft = LauncherWindow.offsetLeft;
        const WindowWidth = LauncherWindow.offsetWidth || 200;
        const SubmenuWidth = 200;
        if (WindowLeft + WindowWidth + SubmenuWidth > DesktopWidth) {
            SubmenuElement.classList.add("LauncherSubmenuLeft");
        }
        else {
            SubmenuElement.classList.remove("LauncherSubmenuLeft");
        }
        SubmenuElement.classList.remove("HiddenElement");
        this.AlignSubmenuDither(SubmenuElement);
    },
    CloseLaunchpadCharactersSubmenu: function () {
        const SubmenuElement = document.getElementById("LauncherCharactersSubmenu");
        if (SubmenuElement && !SubmenuElement.classList.contains("HiddenElement")) {
            SystemDebugger.Log("DEBUG", "Launchpad Submenu Closed: Characters");
            SubmenuElement.classList.add("HiddenElement");
            this.CloseLaunchpadCharactersNewSubmenu();
        }
    },
    ToggleLaunchpadCharacters: function () {
        if (typeof WindowManager !== "undefined" && WindowManager.ActiveWindow !== "WindowApplicationLauncher") {
            WindowManager.FocusWindow?.("WindowApplicationLauncher");
        }
        const SubmenuElement = document.getElementById("LauncherCharactersSubmenu");
        if (SubmenuElement && SubmenuElement.classList.contains("HiddenElement")) {
            this.OpenLaunchpadCharactersSubmenu();
        }
        else {
            this.CloseLaunchpadCharactersSubmenu();
        }
    },
    OpenLaunchpadCharactersNewSubmenu: function () {
        if (!this.IsLaunchpadActive()) {
            return;
        }
        SystemDebugger.Log("DEBUG", "Launchpad Submenu Opened: CharactersNew");
        const ParentSubmenu = document.getElementById("LauncherCharactersSubmenu");
        const SubmenuElement = document.getElementById("LauncherCharactersNewSubmenu");
        if (!ParentSubmenu || !SubmenuElement) {
            return;
        }
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopRectangle = DesktopElement ? DesktopElement.getBoundingClientRect() : { left: 0, right: 960 };
        const ParentRectangle = ParentSubmenu.getBoundingClientRect();
        const SubmenuWidth = ParentRectangle.width || 200;
        if (ParentRectangle.right + SubmenuWidth > DesktopRectangle.right) {
            SubmenuElement.classList.add("LauncherSubmenuLeft");
        }
        else {
            SubmenuElement.classList.remove("LauncherSubmenuLeft");
        }
        SubmenuElement.classList.remove("HiddenElement");
        this.AlignSubmenuDither(SubmenuElement);
    },
    CloseLaunchpadCharactersNewSubmenu: function () {
        const SubmenuElement = document.getElementById("LauncherCharactersNewSubmenu");
        if (SubmenuElement && !SubmenuElement.classList.contains("HiddenElement")) {
            SystemDebugger.Log("DEBUG", "Launchpad Submenu Closed: CharactersNew");
            SubmenuElement.classList.add("HiddenElement");
        }
    },
    ToggleLaunchpadCharactersNew: function () {
        if (typeof WindowManager !== "undefined" && WindowManager.ActiveWindow !== "WindowApplicationLauncher") {
            WindowManager.FocusWindow?.("WindowApplicationLauncher");
        }
        const SubmenuElement = document.getElementById("LauncherCharactersNewSubmenu");
        if (SubmenuElement && SubmenuElement.classList.contains("HiddenElement")) {
            this.OpenLaunchpadCharactersNewSubmenu();
        }
        else {
            this.CloseLaunchpadCharactersNewSubmenu();
        }
    },
    OpenLaunchpadToolsSubmenu: function () {
        if (!this.IsLaunchpadActive()) {
            return;
        }
        SystemDebugger.Log("DEBUG", "Launchpad Submenu Opened: Tools");
        this.CloseLaunchpadCharactersSubmenu();
        this.CloseLaunchpadSystemSubmenu();
        const LauncherWindow = document.getElementById("WindowApplicationLauncher");
        const SubmenuElement = document.getElementById("LauncherToolsSubmenu");
        if (!LauncherWindow || !SubmenuElement) {
            return;
        }
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopRectangle = DesktopElement ? DesktopElement.getBoundingClientRect() : { width: 960 };
        const DesktopWidth = DesktopElement ? DesktopElement.offsetWidth : DesktopRectangle.width;
        const WindowLeft = LauncherWindow.offsetLeft;
        const WindowWidth = LauncherWindow.offsetWidth || 200;
        const SubmenuWidth = 200;
        if (WindowLeft + WindowWidth + SubmenuWidth > DesktopWidth) {
            SubmenuElement.classList.add("LauncherSubmenuLeft");
        }
        else {
            SubmenuElement.classList.remove("LauncherSubmenuLeft");
        }
        SubmenuElement.classList.remove("HiddenElement");
        this.AlignSubmenuDither(SubmenuElement);
    },
    CloseLaunchpadToolsSubmenu: function () {
        const SubmenuElement = document.getElementById("LauncherToolsSubmenu");
        if (SubmenuElement && !SubmenuElement.classList.contains("HiddenElement")) {
            SystemDebugger.Log("DEBUG", "Launchpad Submenu Closed: Tools");
            SubmenuElement.classList.add("HiddenElement");
        }
    },
    ToggleLaunchpadTools: function () {
        if (typeof WindowManager !== "undefined" && WindowManager.ActiveWindow !== "WindowApplicationLauncher") {
            WindowManager.FocusWindow?.("WindowApplicationLauncher");
        }
        const SubmenuElement = document.getElementById("LauncherToolsSubmenu");
        if (SubmenuElement && SubmenuElement.classList.contains("HiddenElement")) {
            this.OpenLaunchpadToolsSubmenu();
        }
        else {
            this.CloseLaunchpadToolsSubmenu();
        }
    },
    OpenLaunchpadSystemSubmenu: function () {
        if (!this.IsLaunchpadActive()) {
            return;
        }
        SystemDebugger.Log("DEBUG", "Launchpad Submenu Opened: System");
        this.CloseLaunchpadCharactersSubmenu();
        this.CloseLaunchpadToolsSubmenu();
        const LauncherWindow = document.getElementById("WindowApplicationLauncher");
        const SubmenuElement = document.getElementById("LauncherSystemSubmenu");
        if (!LauncherWindow || !SubmenuElement) {
            return;
        }
        const DesktopElement = document.getElementById("DesktopContainer");
        const DesktopRectangle = DesktopElement ? DesktopElement.getBoundingClientRect() : { width: 960 };
        const DesktopWidth = DesktopElement ? DesktopElement.offsetWidth : DesktopRectangle.width;
        const WindowLeft = LauncherWindow.offsetLeft;
        const WindowWidth = LauncherWindow.offsetWidth || 200;
        const SubmenuWidth = 200;
        if (WindowLeft + WindowWidth + SubmenuWidth > DesktopWidth) {
            SubmenuElement.classList.add("LauncherSubmenuLeft");
        }
        else {
            SubmenuElement.classList.remove("LauncherSubmenuLeft");
        }
        SubmenuElement.classList.remove("HiddenElement");
        this.AlignSubmenuDither(SubmenuElement);
    },
    CloseLaunchpadSystemSubmenu: function () {
        const SubmenuElement = document.getElementById("LauncherSystemSubmenu");
        if (SubmenuElement && !SubmenuElement.classList.contains("HiddenElement")) {
            SystemDebugger.Log("DEBUG", "Launchpad Submenu Closed: System");
            SubmenuElement.classList.add("HiddenElement");
        }
    },
    ToggleLaunchpadSystem: function () {
        if (typeof WindowManager !== "undefined" && WindowManager.ActiveWindow !== "WindowApplicationLauncher") {
            WindowManager.FocusWindow?.("WindowApplicationLauncher");
        }
        const SubmenuElement = document.getElementById("LauncherSystemSubmenu");
        if (SubmenuElement && SubmenuElement.classList.contains("HiddenElement")) {
            this.OpenLaunchpadSystemSubmenu();
        }
        else {
            this.CloseLaunchpadSystemSubmenu();
        }
    },
    CloseLaunchpadSubmenus: function () {
        const ToolsSubmenu = document.getElementById("LauncherToolsSubmenu");
        const SystemSubmenu = document.getElementById("LauncherSystemSubmenu");
        const CharactersSubmenu = document.getElementById("LauncherCharactersSubmenu");
        const ToolsSubmenuOpen = Boolean(ToolsSubmenu && !ToolsSubmenu.classList.contains("HiddenElement"));
        const SystemSubmenuOpen = Boolean(SystemSubmenu && !SystemSubmenu.classList.contains("HiddenElement"));
        const CharactersSubmenuOpen = Boolean(CharactersSubmenu && !CharactersSubmenu.classList.contains("HiddenElement"));
        if (ToolsSubmenuOpen || SystemSubmenuOpen || CharactersSubmenuOpen) {
            SystemDebugger.Log("DEBUG", "Launchpad Submenus Closed: All");
            this.CloseLaunchpadToolsSubmenu();
            this.CloseLaunchpadSystemSubmenu();
            this.CloseLaunchpadCharactersSubmenu();
        }
    },
    OpenAccountCentreWindow: function () {
        SystemDebugger.Log("DEBUG", "Account Centre Window Opened: Width=488, Height=324");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowAccountCentre",
            Title: "Account Centre",
            Width: 488,
            Height: 324,
            MinWidth: 488,
            MinHeight: 324,
            Left: 20,
            Top: 20,
            ContentURL: "/Desktop/Windows/AccountCentre"
        };
        WindowManager.OpenWindow(Config);
    },
    AdjustCharacterCardNames: function () {
        if (this.IsAdjustingNames) {
            return;
        }
        this.IsAdjustingNames = true;
        try {
            const NameElements = document.querySelectorAll(".CharacterCardName");
            SystemDebugger.Log("DEBUG", "Character Card Names Adjusted: Count=" + NameElements.length);
            NameElements.forEach((ElementItem) => {
                const FullName = ElementItem.getAttribute("data-full-name") || (ElementItem.textContent || "").trim();
                const FirstName = ElementItem.getAttribute("data-first-name") || FullName.split(" ")[0] || "";
                if (!FullName || !FirstName || FullName === FirstName) {
                    return;
                }
                ElementItem.textContent = FullName;
                if (ElementItem.scrollWidth > ElementItem.clientWidth) {
                    ElementItem.textContent = FirstName;
                }
            });
        }
        finally {
            this.IsAdjustingNames = false;
        }
    },
    EditCharacter: function (CharacterID) {
        SystemDebugger.Log("DEBUG", "Character Edit Invoked: Character=\"" + CharacterID + "\", System=\"DND5E\"");
        DesktopApplication.OpenCharacterSheetWindow("DND5E", CharacterID);
    },
    OpenCompendiumWindow: function () {
        this.ZoomIntoScreen();
        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        SystemDebugger.Log("DEBUG", "Compendium Window Opened: Width=" + AvailableWidth + ", Height=" + AvailableHeight);
        const Config = {
            ID: "WindowCompendium",
            Title: "Mongoose Traveller Library",
            Width: AvailableWidth,
            Height: AvailableHeight,
            MinWidth: AvailableWidth,
            MinHeight: AvailableHeight,
            Left: 0,
            Top: 0,
            IsFullscreenWindow: true,
            ContentURL: "/Desktop/Windows/Library"
        };
        WindowManager.OpenWindow(Config);
    },
    OpenVehicleDesignerWindow: function () {
        this.ZoomIntoScreen();
        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        const Config = {
            ID: "WindowVehicleDesigner",
            Title: "Vehicle Designer",
            Width: Math.min(1360, AvailableWidth),
            Height: Math.min(840, AvailableHeight),
            MinWidth: 920,
            MinHeight: 560,
            Left: 40,
            Top: 32,
            ContentURL: "/Desktop/Windows/VehicleDesigner"
        };
        WindowManager.OpenWindow(Config);
    },
    OpenDiceRollerWindow: function () {
        SystemDebugger.Log("DEBUG", "Dice Roller Window Opened: Width=400, Height=304");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowDiceRoller",
            Title: "Dice Roller",
            Width: 400,
            Height: 304,
            MinWidth: 400,
            MinHeight: 304,
            Left: 240,
            Top: 60,
            ContentURL: "/Desktop/Windows/DiceRoller"
        };
        WindowManager.OpenWindow(Config);
    },
    OpenEditFeatureWindow: function (FeatureName = "", _CharacterID = "") {
        SystemDebugger.Log("DEBUG", "Edit Feature Window Opened: Feature=\"" + FeatureName + "\"");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowEditFeature",
            Title: "Edit Feature",
            Width: 480,
            Height: 480,
            MinWidth: 420,
            MinHeight: 380,
            Left: 240,
            Top: 80,
            ContentURL: "/Desktop/Windows/EditFeature?FeatureName=" + encodeURIComponent(FeatureName)
        };
        WindowManager.OpenWindow(Config);
        if (window.FeatureEditor && FeatureEditor?.LoadFeature) {
            setTimeout(() => {
                FeatureEditor?.LoadFeature?.(FeatureName);
            }, 100);
        }
    },
    OpenPersonaGeneratorWindow: function () {
        if (!this.HasGameMasterRole()) {
            this.ShowPermissionDeniedAlert("You do not have the Game Master role required to use the Persona Generator.");
            return;
        }
        SystemDebugger.Log("DEBUG", "Persona Generator Window Opened: Width=324, Height=220");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowPersonaGenerator",
            Title: "Persona Generator",
            Width: 324,
            Height: 220,
            MinWidth: 324,
            MinHeight: 220,
            Left: 260,
            Top: 80,
            ContentURL: "/Desktop/Windows/PersonaGenerator"
        };
        WindowManager.OpenWindow(Config);
    },
    OpenClockWindow: function () {
        SystemDebugger.Log("DEBUG", "Clock Window Opened: Width=192, Height=220");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowClock",
            Title: "Clock",
            Width: 192,
            Height: 220,
            MinWidth: 192,
            MinHeight: 220,
            Left: 280,
            Top: 80,
            ContentURL: "/Desktop/Windows/Clock",
            IsResizable: false
        };
        WindowManager.OpenWindow(Config);
    },
    OpenCharacterSheetWindow: function (GameSystem, CharacterID, EntityType, ParentCharacterID) {
        if (!CharacterID && !this.IsUserInGuild()) {
            this.ShowGuildMembershipWarning("create a new character");
            return;
        }
        const SelectedGameSystem = GameSystem || "DND5E";
        this.ZoomIntoScreen();
        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        SystemDebugger.Log("DEBUG", "Character Sheet Window Opened: System=\"" + SelectedGameSystem + "\", " + AvailableWidth + "x" + AvailableHeight + (CharacterID ? (", Character=\"" + CharacterID + "\"") : ""));
        let SheetURL = "/Desktop/Windows/CharacterSheet?GameSystem=" + encodeURIComponent(SelectedGameSystem);
        if (CharacterID) {
            SheetURL += "&CharacterID=" + encodeURIComponent(CharacterID);
        }
        if (EntityType) {
            SheetURL += "&EntityType=" + encodeURIComponent(EntityType);
        }
        if (ParentCharacterID) {
            SheetURL += "&ParentCharacterID=" + encodeURIComponent(ParentCharacterID);
        }
        const Config = {
            ID: "WindowCharacterSheet",
            Title: "Character Sheet [ * ]",
            Width: AvailableWidth,
            Height: AvailableHeight,
            MinWidth: AvailableWidth,
            MinHeight: AvailableHeight,
            Left: 0,
            Top: 0,
            IsFullscreenWindow: true,
            ContentURL: SheetURL
        };
        if (document.getElementById("WindowCharacterSheet")) {
            if (WindowManager.Windows) {
                WindowManager.Windows["WindowCharacterSheet"] = Config;
            }
            WindowManager.SetWindowTitle?.("WindowCharacterSheet", Config.Title);
            WindowManager.LoadWindowContent?.("WindowCharacterSheet", SheetURL);
            WindowManager.RestoreWindow?.("WindowCharacterSheet");
            return;
        }
        WindowManager.OpenWindow(Config);
    },
    OpenSearchCharactersWindow: function () {
        this.ZoomIntoScreen();
        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        const MinimumWindowWidth = 348;
        const MinimumWindowHeight = 316;
        SystemDebugger.Log("DEBUG", "Search Characters Window Opened: " + MinimumWindowWidth + "x" + MinimumWindowHeight);
        const TargetLeft = Math.max(0, Math.floor((AvailableWidth - MinimumWindowWidth) / 2));
        const TargetTop = Math.max(0, Math.floor((AvailableHeight - MinimumWindowHeight) / 2));
        const Config = {
            ID: "WindowSearchCharacters",
            Title: "Search Characters",
            Width: MinimumWindowWidth,
            Height: MinimumWindowHeight,
            MinWidth: MinimumWindowWidth,
            MinHeight: MinimumWindowHeight,
            Left: TargetLeft,
            Top: TargetTop,
            ContentURL: "/Desktop/Windows/SearchCharacters"
        };
        WindowManager.OpenWindow(Config);
    },
    ResizeCharacterSortSelect: function () {
        const SelectElement = document.getElementById("SearchCharactersSortSelect");
        if (!SelectElement) {
            return;
        }
        const SelectedOption = SelectElement.options[SelectElement.selectedIndex];
        const OptionText = SelectedOption ? SelectedOption.text : "";
        const Canvas = document.createElement("canvas");
        const Context = Canvas.getContext("2d");
        if (!Context) {
            return;
        }
        const ComputedStyle = window.getComputedStyle(SelectElement);
        Context.font = (ComputedStyle.fontSize || "12px") + " " + (ComputedStyle.fontFamily || "JPN12");
        const TextMetrics = Context.measureText(OptionText);
        const ExtraPadding = 36;
        const CalculatedWidth = Math.ceil(TextMetrics.width) + ExtraPadding;
        SelectElement.style.width = CalculatedWidth + "px";
    },
    RefreshCharacterSearchResults: function () {
        const ResultsContainer = document.getElementById("SearchCharactersResultsContainer");
        if (ResultsContainer && window.htmx && htmx?.ajax) {
            htmx.ajax("GET", "/Characters/Search/Partial", {
                target: "#SearchCharactersResultsContainer",
                swap: "innerHTML",
                values: this.GetCharacterSearchParameters()
            });
        }
    },
    GetCharacterSearchParameters: function () {
        const GetVal = (ID, Fallback) => {
            const El = document.getElementById(ID);
            return (El && El.value) ? El.value : Fallback;
        };
        return {
            "SearchQuery": GetVal("SearchCharactersInput", ""),
            "SortBy": GetVal("SearchCharactersSortSelect", "Name"),
            "SortOrder": GetVal("SearchCharactersActiveSortOrder", "Ascending"),
            "GameSystem": GetVal("SearchCharactersActiveGameSystem", "DND5E"),
            "EntityType": GetVal("SearchCharactersActiveEntityType", "All"),
            "DNDClass": GetVal("SearchCharactersActiveDNDClass", ""),
            "DNDSpecies": GetVal("SearchCharactersActiveDNDSpecies", ""),
            "DNDLevelMin": GetVal("SearchCharactersActiveDNDLevelMin", 1),
            "DNDLevelMax": GetVal("SearchCharactersActiveDNDLevelMax", 20),
            "TravellerCareer": GetVal("SearchCharactersActiveTravellerCareer", ""),
            "TravellerHomeworld": GetVal("SearchCharactersActiveTravellerHomeworld", ""),
            "TravellerTermsMin": GetVal("SearchCharactersActiveTravellerTermsMin", 1),
            "TravellerTermsMax": GetVal("SearchCharactersActiveTravellerTermsMax", 10),
            "IncludePrivate": GetVal("SearchCharactersActiveIncludePrivate", "false"),
            "IncludeArchived": GetVal("SearchCharactersActiveIncludeArchived", "false")
        };
    },
    OpenCharacterSearchFilter: function () {
        const ModalElement = document.getElementById("SearchCharactersFilterModal");
        const DesktopContainer = document.getElementById("DesktopContainer");
        if (ModalElement && DesktopContainer && ModalElement.parentElement !== DesktopContainer) {
            DesktopContainer.appendChild(ModalElement);
        }
        const ActiveGameSystem = document.getElementById("SearchCharactersActiveGameSystem")?.value || "DND5E";
        const SystemSelect = document.getElementById("SearchCharactersSystemSelect");
        if (SystemSelect) {
            SystemSelect.value = ActiveGameSystem;
            SystemSelect.dispatchEvent(new Event("change", { bubbles: true }));
        }
        const ActiveEntityType = document.getElementById("SearchCharactersActiveEntityType")?.value || "All";
        const EntityTypeSelect = document.getElementById("SearchCharactersEntityTypeSelect");
        if (EntityTypeSelect) {
            EntityTypeSelect.value = ActiveEntityType;
        }
        ModalElement?.classList.remove("HiddenElement");
        this.UpdateDualRangeSlider("DNDLevel", 1, 20, "Level");
        this.UpdateDualRangeSlider("TravellerTerms", 1, 10, "Terms");
    },
    CloseCharacterSearchFilter: function () {
        document.getElementById("SearchCharactersFilterModal")?.classList.add("HiddenElement");
    },
    ResetCharacterSearchFilters: function () {
        const SetVal = (ID, Value) => {
            const El = document.getElementById(ID);
            if (El) {
                El.value = Value;
            }
        };
        const SystemSelect = document.getElementById("SearchCharactersSystemSelect");
        if (SystemSelect) {
            SystemSelect.value = "DND5E";
            SystemSelect.dispatchEvent(new Event("change", { bubbles: true }));
        }
        SetVal("SearchCharactersEntityTypeSelect", "All");
        const LevelOption = document.getElementById("SearchCharactersSortLevelOption");
        if (LevelOption) {
            LevelOption.textContent = "Level";
        }
        this.ResizeCharacterSortSelect();
        SetVal("SearchCharactersDNDClassSelect", "");
        SetVal("SearchCharactersDNDSpeciesSelect", "");
        SetVal("SearchCharactersDNDLevelMinInput", "1");
        SetVal("SearchCharactersDNDLevelMaxInput", "20");
        SetVal("SearchCharactersTravellerCareerSelect", "");
        SetVal("SearchCharactersTravellerHomeworldSelect", "");
        SetVal("SearchCharactersTravellerTermsMinInput", "1");
        SetVal("SearchCharactersTravellerTermsMaxInput", "10");
        const IncludePrivate = document.getElementById("SearchCharactersIncludePrivateCheckbox");
        if (IncludePrivate) {
            IncludePrivate.checked = false;
        }
        const IncludeArchived = document.getElementById("SearchCharactersIncludeArchivedCheckbox");
        if (IncludeArchived) {
            IncludeArchived.checked = false;
        }
        this.UpdateDualRangeSlider("DNDLevel", 1, 20, "Level");
        this.UpdateDualRangeSlider("TravellerTerms", 1, 10, "Terms");
    },
    ApplyCharacterSearchFilters: function () {
        const SetVal = (ID, Value) => {
            const El = document.getElementById(ID);
            if (El) {
                El.value = Value;
            }
        };
        const GetVal = (ID, Fallback = "") => {
            const El = document.getElementById(ID);
            return El ? El.value : Fallback;
        };
        const SelectedGameSystem = GetVal("SearchCharactersSystemSelect") || "DND5E";
        SetVal("SearchCharactersActiveGameSystem", SelectedGameSystem);
        const SelectedEntityType = GetVal("SearchCharactersEntityTypeSelect") || "All";
        SetVal("SearchCharactersActiveEntityType", SelectedEntityType);
        const LevelOption = document.getElementById("SearchCharactersSortLevelOption");
        if (LevelOption) {
            LevelOption.textContent = (SelectedGameSystem === "MGT2E") ? "Terms" : "Level";
        }
        this.ResizeCharacterSortSelect();
        SetVal("SearchCharactersActiveDNDClass", GetVal("SearchCharactersDNDClassSelect"));
        SetVal("SearchCharactersActiveDNDSpecies", GetVal("SearchCharactersDNDSpeciesSelect"));
        SetVal("SearchCharactersActiveDNDLevelMin", GetVal("SearchCharactersDNDLevelMinInput"));
        SetVal("SearchCharactersActiveDNDLevelMax", GetVal("SearchCharactersDNDLevelMaxInput"));
        SetVal("SearchCharactersActiveTravellerCareer", GetVal("SearchCharactersTravellerCareerSelect"));
        SetVal("SearchCharactersActiveTravellerHomeworld", GetVal("SearchCharactersTravellerHomeworldSelect"));
        SetVal("SearchCharactersActiveTravellerTermsMin", GetVal("SearchCharactersTravellerTermsMinInput"));
        SetVal("SearchCharactersActiveTravellerTermsMax", GetVal("SearchCharactersTravellerTermsMaxInput"));
        SetVal("SearchCharactersActiveIncludePrivate", document.getElementById("SearchCharactersIncludePrivateCheckbox")?.checked ? "true" : "false");
        SetVal("SearchCharactersActiveIncludeArchived", document.getElementById("SearchCharactersIncludeArchivedCheckbox")?.checked ? "true" : "false");
        this.CloseCharacterSearchFilter();
        this.RefreshCharacterSearchResults();
    },
    UpdateDualRangeSlider: function (Prefix, MinBound, MaxBound, UnitLabel) {
        const MinInput = document.getElementById("SearchCharacters" + Prefix + "MinInput");
        const MaxInput = document.getElementById("SearchCharacters" + Prefix + "MaxInput");
        const Readout = document.getElementById("SearchCharacters" + Prefix + "Readout");
        const ActiveBar = document.getElementById("SearchCharacters" + Prefix + "ActiveBar");
        if (!MinInput || !MaxInput || !Readout || !ActiveBar) {
            return;
        }
        let MinValue = parseInt(MinInput.value, 10);
        let MaxValue = parseInt(MaxInput.value, 10);
        if (MinValue > MaxValue) {
            const Temporary = MinValue;
            MinValue = MaxValue;
            MaxValue = Temporary;
            MinInput.value = String(MinValue);
            MaxInput.value = String(MaxValue);
        }
        Readout.textContent = UnitLabel + " " + MinValue + " - " + MaxValue;
        const TotalRange = MaxBound - MinBound;
        const LeftPercent = ((MinValue - MinBound) / TotalRange) * 100;
        const WidthPercent = ((MaxValue - MinValue) / TotalRange) * 100;
        ActiveBar.style.left = LeftPercent + "%";
        ActiveBar.style.width = WidthPercent + "%";
    },
    OpenPortraitPicker: function () {
        this.ZoomIntoScreen();
        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        const WindowWidth = 452;
        const WindowHeight = 324;
        SystemDebugger.Log("DEBUG", "Portrait Asset Picker Opened: " + WindowWidth + "x" + WindowHeight);
        const TargetLeft = Math.max(0, Math.floor((AvailableWidth - WindowWidth) / 2));
        const TargetTop = Math.max(0, Math.floor((AvailableHeight - WindowHeight) / 2));
        const Config = {
            ID: "WindowPortraitAssetPicker",
            Title: "Select Image",
            Width: WindowWidth,
            Height: WindowHeight,
            MinWidth: 452,
            MinHeight: 324,
            Left: TargetLeft,
            Top: TargetTop,
            ContentURL: "/Desktop/Windows/PortraitAssetPicker",
            BypassPlacement: true
        };
        WindowManager.OpenWindow(Config);
    },
    OpenCharacterImportWindow: function () {
        if (!this.IsUserAuthenticated() || !this.IsUserInGuild()) {
            this.ShowGuildMembershipWarning("import characters");
            return;
        }
        this.ZoomIntoScreen();
        const DesktopElement = document.getElementById("DesktopContainer");
        const AvailableWidth = DesktopElement ? DesktopElement.offsetWidth : 960;
        const AvailableHeight = DesktopElement ? DesktopElement.offsetHeight : 720;
        const WindowWidth = 340;
        const WindowHeight = 260;
        SystemDebugger.Log("DEBUG", "Character Import Window Opened: " + WindowWidth + "x" + WindowHeight);
        const TargetLeft = Math.max(0, Math.floor((AvailableWidth - WindowWidth) / 2));
        const TargetTop = Math.max(0, Math.floor((AvailableHeight - WindowHeight) / 2));
        const Config = {
            ID: "WindowCharacterImport",
            Title: "Import",
            Width: WindowWidth,
            Height: WindowHeight,
            MinWidth: 340,
            MinHeight: 260,
            Left: TargetLeft,
            Top: TargetTop,
            ContentURL: "/Desktop/Windows/CharacterImport"
        };
        WindowManager.OpenWindow(Config);
    },
    DetectImportSource: function (TargetURL) {
        if (!TargetURL || typeof TargetURL !== "string") {
            return { SourceType: null, CharacterID: null, UtilityName: "None", GameSystem: "None", StatusText: "" };
        }
        const CleanedURL = TargetURL.trim();
        if (!CleanedURL) {
            return { SourceType: null, CharacterID: null, UtilityName: "None", GameSystem: "None", StatusText: "" };
        }
        const DC1Match = CleanedURL.match(/^(?:https?:\/\/)?v1\.dicecloud\.com\/character\/([a-zA-Z0-9_-]+)(?:[\/?#].*)?$/i);
        if (DC1Match && DC1Match[1] && DC1Match[1].toLowerCase() !== "json") {
            return { SourceType: "DC1", CharacterID: DC1Match[1], UtilityName: "Dicecloud v1", GameSystem: "DND5E", StatusText: "" };
        }
        const DC2Match = CleanedURL.match(/^(?:https?:\/\/)?(?!v1\.)(?:(?:beta|app|www)\.)?dicecloud\.com\/character\/([a-zA-Z0-9_-]+)(?:[\/?#].*)?$/i);
        if (DC2Match && DC2Match[1]) {
            return { SourceType: "DC2", CharacterID: DC2Match[1], UtilityName: "Dicecloud v2", GameSystem: "DND5E", StatusText: "" };
        }
        const DDBCharactersMatch = CleanedURL.match(/^(?:https?:\/\/)?(?:www\.)?dndbeyond\.com\/(?:profile\/[^\/]+\/)?characters\/(\d+)(?:[\/?#].*)?$/i);
        if (DDBCharactersMatch && DDBCharactersMatch[1]) {
            return { SourceType: "DDB", CharacterID: DDBCharactersMatch[1], UtilityName: "D&D Beyond", GameSystem: "DND5E", StatusText: "" };
        }
        const DDBShortMatch = CleanedURL.match(/^(?:https?:\/\/)?ddb\.ac\/(?:characters\/)?(\d+)(?:[\/?#].*)?$/i);
        if (DDBShortMatch && DDBShortMatch[1]) {
            return { SourceType: "DDB", CharacterID: DDBShortMatch[1], UtilityName: "D&D Beyond", GameSystem: "DND5E", StatusText: "" };
        }
        const DDBPDFMatch = CleanedURL.match(/^(?:https?:\/\/)?(?:www\.)?dndbeyond\.com\/sheet-pdfs\/.*?[_-]?(\d+)\.pdf(?:[\/?#].*)?$/i);
        if (DDBPDFMatch && DDBPDFMatch[1]) {
            return { SourceType: "DDB", CharacterID: DDBPDFMatch[1], UtilityName: "D&D Beyond", GameSystem: "DND5E", StatusText: "" };
        }
        const DDBServiceMatch = CleanedURL.match(/^(?:https?:\/\/)?character-service\.dndbeyond\.com\/character\/v5\/character\/(\d+)(?:[\/?#].*)?$/i);
        if (DDBServiceMatch && DDBServiceMatch[1]) {
            return { SourceType: "DDB", CharacterID: DDBServiceMatch[1], UtilityName: "D&D Beyond", GameSystem: "DND5E", StatusText: "" };
        }
        return { SourceType: "Unknown", CharacterID: null, UtilityName: "Unrecognized", GameSystem: "Unknown", StatusText: "" };
    },
    UpdateImportDetection: function (TargetURL) {
        const Detection = this.DetectImportSource(TargetURL);
        const UtilityBadge = document.getElementById("CharacterImportUtilityBadge");
        const SystemBadge = document.getElementById("CharacterImportSystemBadge");
        const SubmitButton = document.getElementById("CharacterImportSubmitButton");
        if (!Detection.SourceType) {
            if (UtilityBadge) {
                UtilityBadge.textContent = "Awaiting URL";
                UtilityBadge.setAttribute("class", "Badge BadgeMuted");
            }
            SystemBadge?.classList.add("HiddenElement");
            if (SubmitButton) {
                SubmitButton.disabled = true;
            }
            return;
        }
        if (Detection.SourceType === "Unknown") {
            if (UtilityBadge) {
                UtilityBadge.textContent = "Unrecognized";
                UtilityBadge.setAttribute("class", "Badge BadgeDanger");
            }
            SystemBadge?.classList.add("HiddenElement");
            if (SubmitButton) {
                SubmitButton.disabled = true;
            }
            return;
        }
        if (UtilityBadge) {
            UtilityBadge.textContent = Detection.UtilityName;
            UtilityBadge.setAttribute("class", "Badge BadgePublic");
        }
        if (SystemBadge) {
            SystemBadge.textContent = Detection.GameSystem;
            SystemBadge.classList.remove("HiddenElement");
        }
        if (SubmitButton) {
            SubmitButton.disabled = false;
        }
    },
    ResetCharacterImport: function () {
        const URLInput = document.getElementById("CharacterImportURLInput");
        if (URLInput) {
            URLInput.value = "";
        }
        this.UpdateImportDetection("");
        const OverviewContainer = document.getElementById("CharacterImportOverviewContainer");
        if (OverviewContainer && typeof htmx !== "undefined" && htmx?.ajax) {
            htmx.ajax("GET", "/Characters/Import/Overview/Partial", {
                target: "#CharacterImportOverviewContainer",
                swap: "innerHTML"
            });
        }
    },
    SwitchCharacterSheetTab: function (TargetTab, ButtonElement) {
        SystemDebugger.Log("DEBUG", "Character Sheet Tab Switched: Tab=\"" + TargetTab + "\"");
        const ContainerElement = ButtonElement.closest(".WindowContainer");
        if (!ContainerElement) {
            return;
        }
        ContainerElement.querySelectorAll(".CharacterSheetTabButton").forEach((El) => El.classList.remove("ActiveTab"));
        ButtonElement.classList.add("ActiveTab");
        ContainerElement.querySelectorAll(".CharacterSheetTabContent").forEach((El) => El.classList.add("HiddenElement"));
        const TargetTabElement = ContainerElement.querySelector("#" + TargetTab);
        if (TargetTabElement) {
            TargetTabElement.classList.remove("HiddenElement");
            TargetTabElement.querySelectorAll("textarea").forEach((TextareaEl) => {
                DesktopApplication.AutoResizeTextarea(TextareaEl);
            });
        }
        const ActiveTabInput = (ContainerElement.querySelector("#CharacterSheetActiveTabHiddenInput") || document.getElementById("CharacterSheetActiveTabHiddenInput"));
        if (ActiveTabInput) {
            ActiveTabInput.value = TargetTab;
        }
        if (TargetTab === "CharacterSheetAbilitiesTab") {
            DesktopApplication.InitializeAbilitiesTab(ContainerElement);
        }
        if (TargetTab === "CharacterSheetInventoryTab") {
            DesktopApplication.InitializeInventoryTab(ContainerElement);
        }
    },
    AutoResizeTextarea: function (TextareaElement) {
        if (!TextareaElement) {
            return;
        }
        if (TextareaElement.classList.contains("MailReplyInput") || TextareaElement.classList.contains("NoAutoResize") || TextareaElement.classList.contains("MailComposeTextarea")) {
            return;
        }
        TextareaElement.style.height = "auto";
        const ScrollHeight = TextareaElement.scrollHeight;
        const MinimumHeight = 24;
        TextareaElement.style.height = Math.max(MinimumHeight, ScrollHeight) + "px";
    },
    InitializeAutoResize: function (RootContainer) {
        const Container = RootContainer || document;
        Container.querySelectorAll("textarea").forEach((TextareaEl) => {
            DesktopApplication.AutoResizeTextarea(TextareaEl);
        });
    },
    SerializeCharacterSheet: function (FormElement) {
        if (!FormElement) {
            return "";
        }
        const FormDataInstance = new FormData(FormElement);
        const FormEntries = [];
        for (const [Key, Value] of FormDataInstance.entries()) {
            if (Key !== "File") {
                FormEntries.push([Key, String(Value)]);
            }
        }
        FormEntries.sort((ItemA, ItemB) => {
            if (ItemA[0] === ItemB[0]) {
                return ItemA[1] > ItemB[1] ? 1 : -1;
            }
            return ItemA[0] > ItemB[0] ? 1 : -1;
        });
        return JSON.stringify(FormEntries);
    },
    InitializeCharacterBaseline: function (SavedName) {
        const FormElement = document.getElementById("CharacterSheetCreationForm");
        if (!FormElement) {
            return;
        }
        if (SavedName !== undefined) {
            FormElement._SavedCharacterName = SavedName;
            FormElement._BaselineFormData = this.SerializeCharacterSheet(FormElement);
        }
        else if (!FormElement._BaselineFormData) {
            const NameInput = document.getElementById("CharacterSheetNameInput");
            const InitialName = NameInput && NameInput.value ? NameInput.value.trim() : null;
            FormElement._SavedCharacterName = InitialName;
            FormElement._BaselineFormData = this.SerializeCharacterSheet(FormElement);
        }
    },
    IsCharacterSheetDirty: function () {
        const FormElement = document.getElementById("CharacterSheetCreationForm");
        if (!FormElement) {
            return;
        }
        if (!FormElement._BaselineFormData) {
            this.InitializeCharacterBaseline();
        }
        const NameInput = document.getElementById("CharacterSheetNameInput");
        const CurrentName = NameInput && NameInput.value ? NameInput.value.trim() : "";
        const CurrentSerializedState = this.SerializeCharacterSheet(FormElement);
        const SavedName = FormElement._SavedCharacterName;
        let TargetTitle = "Character Sheet [ * ]";
        if (SavedName) {
            if (CurrentSerializedState === FormElement._BaselineFormData) {
                TargetTitle = "Character Sheet [ " + SavedName + " ]";
            }
            else {
                const DisplayName = CurrentName || SavedName;
                TargetTitle = "Character Sheet [ " + DisplayName + " * ]";
            }
        }
        else {
            if (CurrentName) {
                TargetTitle = "Character Sheet [ " + CurrentName + " * ]";
            }
            else {
                TargetTitle = "Character Sheet [ * ]";
            }
        }
        WindowManager.SetWindowTitle?.("WindowCharacterSheet", TargetTitle);
    },
    OnCharacterSaved: function (EventObject) {
        const SavedName = EventObject && EventObject.detail && EventObject.detail.CharacterName ? EventObject.detail.CharacterName : null;
        const SavedCharacterID = EventObject && EventObject.detail && EventObject.detail.CharacterID ? EventObject.detail.CharacterID : null;
        SystemDebugger.Log("DEBUG", "Character Saved: Name=\"" + (SavedName || "Unknown") + "\", Payload=" + JSON.stringify(EventObject.detail));
        const FormElement = document.getElementById("CharacterSheetCreationForm");
        const CharacterIDInput = document.getElementById("CharacterSheetIDInput");
        if (CharacterIDInput && SavedCharacterID && !CharacterIDInput.value) {
            CharacterIDInput.value = SavedCharacterID;
        }
        if (FormElement && SavedName) {
            this.InitializeCharacterBaseline(SavedName);
            WindowManager.SetWindowTitle?.("WindowCharacterSheet", "Character Sheet [ " + SavedName + " ]");
            const SaveButton = document.getElementById("CharacterSheetSaveButton");
            if (SaveButton) {
                SaveButton.classList.add("ButtonSuccess");
                setTimeout(() => {
                    SaveButton.classList.remove("ButtonSuccess");
                }, 800);
            }
        }
    },
    OnCharacterImported: function (EventObject) {
        const EventData = (EventObject && EventObject.detail) ? EventObject.detail : {};
        const CharacterID = EventData.CharacterID;
        const GameSystem = EventData.GameSystem || "DND5E";
        SystemDebugger.Log("DEBUG", "Character Import Succeeded: ID=\"" + (CharacterID || "") + "\", System=\"" + GameSystem + "\"");
        WindowManager.CloseWindow?.("WindowCharacterImport");
        if (CharacterID) {
            this.OpenCharacterSheetWindow(GameSystem, CharacterID);
        }
    },
    OnCharacterImportFailed: function (EventObject) {
        const EventData = (EventObject && EventObject.detail) ? EventObject.detail : {};
        const ErrorMessage = EventData.ErrorMessage || "An unexpected error occurred during character import.";
        SystemDebugger.Log("DEBUG", "Character Import Failed: Error=\"" + ErrorMessage + "\"");
        const ErrorMessageEl = document.getElementById("CharacterImportErrorMessage");
        if (ErrorMessageEl) {
            ErrorMessageEl.textContent = ErrorMessage;
        }
        document.getElementById("CharacterImportErrorModal")?.classList.remove("HiddenElement");
        const SubmitButton = document.getElementById("CharacterImportSubmitButton");
        if (SubmitButton) {
            SubmitButton.disabled = false;
            SubmitButton.textContent = "Import";
        }
    },
    OnPortraitSelected: function () {
        SystemDebugger.Log("DEBUG", "Portrait Selected: WindowClosed=\"WindowPortraitAssetPicker\"");
        WindowManager.CloseWindow?.("WindowPortraitAssetPicker");
        if (document.getElementById("WindowCharacterSheet")) {
            WindowManager.FocusWindow?.("WindowCharacterSheet");
        }
        this.IsCharacterSheetDirty();
    },
    OpenCalendarWindow: function () {
        SystemDebugger.Log("DEBUG", "Calendar Window Opened: Width=480, Height=260");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowCalendar",
            Title: "Calendar",
            Width: 480,
            Height: 260,
            MinWidth: 480,
            MinHeight: 260,
            Left: 250,
            Top: 50,
            ContentURL: "/Desktop/Windows/Calendar"
        };
        WindowManager.OpenWindow(Config);
    },
    OpenStorageWindow: function () {
        SystemDebugger.Log("DEBUG", "Storage Window Opened: Width=420, Height=240");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowStorage",
            Title: "Files",
            Width: 420,
            Height: 240,
            MinWidth: 420,
            MinHeight: 240,
            Left: 230,
            Top: 40,
            ContentURL: "/Desktop/Windows/Storage"
        };
        WindowManager.OpenWindow(Config);
    },
    OpenMailWindow: function () {
        if ((!this.IsUserAuthenticated()) || (!this.IsUserInGuild())) {
            this.ShowGuildMembershipWarning("access mail");
            return;
        }
        SystemDebugger.Log("DEBUG", "Mail Window Opened: Width=892, Height=520");
        this.ZoomIntoScreen();
        const Config = {
            ID: "WindowMail",
            Title: "Mail",
            Width: 892,
            Height: 520,
            MinWidth: 892,
            MinHeight: 520,
            Left: 200,
            Top: 60,
            ContentURL: "/Desktop/Windows/Mail"
        };
        WindowManager.OpenWindow(Config);
    },
    OpenMailComposeWindow: function (Options) {
        if ((!this.IsUserAuthenticated()) || (!this.IsUserInGuild())) {
            this.ShowGuildMembershipWarning("compose mail");
            return;
        }
        SystemDebugger.Log("DEBUG", "Mail Compose Window Opened: Width=440, Height=416");
        this.ZoomIntoScreen();
        let ContentURL = "/Desktop/Windows/MailCompose";
        if (Options && Options.Recipient) {
            ContentURL += `?RecipientUsername=${encodeURIComponent(Options.Recipient)}`;
        }
        const Config = {
            ID: "WindowMailCompose",
            Title: "Compose",
            Width: 440,
            Height: 416,
            MinWidth: 440,
            MinHeight: 416,
            Left: 240,
            Top: 90,
            ContentURL: ContentURL,
            BypassPlacement: true
        };
        WindowManager.OpenWindow(Config);
    },
    OpenMailWindowWithTemplate: function (Recipient, Subject, BodyTemplate, Category, RelatedEntityType, RelatedEntityID) {
        DesktopApplication.OpenMailComposeWindow({
            Recipient,
            Subject,
            BodyTemplate,
            Category,
            RelatedEntityType,
            RelatedEntityID
        });
    },
    FormatSentTimestamp: function (ISOTimestamp) {
        if (!ISOTimestamp) {
            return "";
        }
        const DateObject = new Date(ISOTimestamp);
        if (isNaN(DateObject.getTime())) {
            return ISOTimestamp;
        }
        const TargetYear = DateObject.getFullYear() - 36;
        const YearString = String(TargetYear).padStart(4, "0");
        const MonthString = String(DateObject.getMonth() + 1).padStart(2, "0");
        const DayString = String(DateObject.getDate()).padStart(2, "0");
        const RawHours = DateObject.getHours();
        const Period = (RawHours >= 12) ? "PM" : "AM";
        const Hours12 = (RawHours % 12 === 0) ? 12 : (RawHours % 12);
        const HoursString = String(Hours12).padStart(2, "0");
        const MinutesString = String(DateObject.getMinutes()).padStart(2, "0");
        return `${DayString}/${MonthString}/${YearString} ${HoursString}:${MinutesString} ${Period}`;
    },
    FormatListTimestamp: function (ISOTimestamp) {
        if (!ISOTimestamp) {
            return "";
        }
        const DateObject = new Date(ISOTimestamp);
        if (isNaN(DateObject.getTime())) {
            return ISOTimestamp;
        }
        const RawHours = DateObject.getHours();
        const Period = (RawHours >= 12) ? "PM" : "AM";
        const Hours12 = (RawHours % 12 === 0) ? 12 : (RawHours % 12);
        const HoursString = String(Hours12).padStart(2, "0");
        const MinutesString = String(DateObject.getMinutes()).padStart(2, "0");
        return `${HoursString}:${MinutesString} ${Period}`;
    },
    UpdateMailTimestamps: function (RootContainer) {
        const Scope = RootContainer || document;
        Scope.querySelectorAll(".MailSentTimestamp[data-timestamp]").forEach((El) => {
            const RawTimestamp = El.getAttribute("data-timestamp");
            if (RawTimestamp) {
                const Formatted = DesktopApplication.FormatSentTimestamp(RawTimestamp);
                if (Formatted) {
                    El.textContent = Formatted;
                }
            }
        });
        Scope.querySelectorAll(".MailEntryTimestamp[data-timestamp]").forEach((El) => {
            const RawTimestamp = El.getAttribute("data-timestamp");
            if (RawTimestamp) {
                const Formatted = DesktopApplication.FormatListTimestamp(RawTimestamp);
                if (Formatted) {
                    El.textContent = Formatted;
                }
            }
        });
    },
    SwitchAccountTab: function (TabID, ButtonElement) {
        SystemDebugger.Log("DEBUG", "Account Tab Switched: Tab=\"" + TabID + "\"");
        document.querySelectorAll(".AccountTabContent").forEach((El) => El.classList.add("HiddenElement"));
        document.getElementById(TabID)?.classList.remove("HiddenElement");
        document.querySelectorAll(".AccountTabButton").forEach((El) => El.classList.remove("ActiveTab"));
        ButtonElement.classList.add("ActiveTab");
        if (TabID === "CharactersTab") {
            document.getElementById("AccountSearchContainer")?.classList.remove("HiddenElement");
        }
        else {
            document.getElementById("AccountSearchContainer")?.classList.add("HiddenElement");
        }
    },
    ToggleAccountSearch: function () {
        const Wrapper = document.getElementById("AccountSearchInputWrapper");
        const SearchInput = document.getElementById("CharacterSearchInput");
        if (Wrapper && Wrapper.classList.contains("HiddenElement")) {
            Wrapper.classList.remove("HiddenElement");
            SearchInput?.focus();
        }
        else {
            const CurrentQuery = (SearchInput && SearchInput.value) ? SearchInput.value.trim() : "";
            if (CurrentQuery.length > 0) {
                this.TriggerCharacterSearch();
            }
            else {
                Wrapper?.classList.add("HiddenElement");
            }
        }
    },
    CloseAccountSearch: function () {
        const SearchInput = document.getElementById("CharacterSearchInput");
        const HadValue = Boolean(SearchInput && SearchInput.value && (SearchInput.value.trim().length > 0));
        if (SearchInput) {
            SearchInput.value = "";
        }
        document.getElementById("AccountSearchInputWrapper")?.classList.add("HiddenElement");
        if (HadValue) {
            this.TriggerCharacterSearch();
        }
    },
    ClearCharacterSearch: function () {
        const SearchInput = document.getElementById("CharacterSearchInput");
        const CurrentQuery = (SearchInput && SearchInput.value) ? SearchInput.value.trim() : "";
        if (CurrentQuery.length > 0) {
            if (SearchInput) {
                SearchInput.value = "";
            }
            this.TriggerCharacterSearch();
            SearchInput?.focus();
        }
        else {
            document.getElementById("AccountSearchInputWrapper")?.classList.add("HiddenElement");
        }
    },
    TriggerCharacterSearch: function () {
        const SearchInputElement = document.getElementById("CharacterSearchInput");
        if (SearchInputElement && window.htmx && htmx?.trigger) {
            htmx.trigger(SearchInputElement, "search");
        }
    },
    SwitchCalendarTab: function (TabID, ButtonElement) {
        SystemDebugger.Log("DEBUG", "Calendar Tab Switched: Tab=\"" + TabID + "\"");
        document.querySelectorAll(".CalendarTabContent").forEach((El) => El.classList.add("HiddenElement"));
        document.getElementById(TabID)?.classList.remove("HiddenElement");
        document.querySelectorAll(".CalendarTabButton").forEach((El) => El.classList.remove("ActiveTab"));
        ButtonElement.classList.add("ActiveTab");
    },
    SwitchCharacterGeneratorTab: function (TabID, ButtonElement) {
        SystemDebugger.Log("DEBUG", "Character Generator Tab Switched: Tab=\"" + TabID + "\"");
        document.querySelectorAll(".CharacterGeneratorTabContent").forEach((El) => El.classList.add("HiddenElement"));
        document.getElementById(TabID)?.classList.remove("HiddenElement");
        document.querySelectorAll(".CharacterGeneratorTabButton").forEach((El) => El.classList.remove("ActiveTab"));
        ButtonElement.classList.add("ActiveTab");
    },
    UpdateGeneratorControls: function () {
        const SelectedSystem = document.getElementById("CharacterGeneratorSystemSelect")?.value;
        SystemDebugger.Log("DEBUG", "Character Generator Controls Updated: System=\"" + (SelectedSystem || "") + "\"");
        const ClassLabel = document.getElementById("CharacterGeneratorClassLabel");
        if (ClassLabel) {
            ClassLabel.textContent = (SelectedSystem === "MGT2E") ? "Career" : "Class";
        }
        document.getElementById("CharacterGeneratorClassInput")?.removeAttribute("placeholder");
    },
    FetchNameList: function (RaceName, NameType) {
        const AllowedRaces = ["dragonborn", "dwarf", "elf", "gnome", "halfling", "human", "orc", "tiefling"];
        const SafeRace = AllowedRaces.includes(RaceName) ? RaceName : "human";
        const CacheKey = `${SafeRace}_${NameType}`;
        const CachedEntry = this.NameCache[CacheKey];
        if (CachedEntry && (CachedEntry.Index < CachedEntry.Names.length)) {
            const NextName = CachedEntry.Names[CachedEntry.Index] ?? "";
            CachedEntry.Index += 1;
            return Promise.resolve(NextName);
        }
        const URL = `https://names.ironarachne.com/race/${encodeURIComponent(SafeRace)}/${encodeURIComponent(NameType)}/100`;
        const AppRef = this;
        return fetch(URL)
            .then((ResponseObject) => {
            if (!ResponseObject.ok) {
                return Promise.resolve({ names: [] });
            }
            return ResponseObject.json();
        })
            .then((Payload) => {
            const NamesList = (Payload && Array.isArray(Payload.names)) ? Payload.names : [];
            AppRef.NameCache[CacheKey] = {
                Names: NamesList,
                Index: 1
            };
            return NamesList[0] || "";
        })
            .catch((FetchError) => {
            const Message = FetchError instanceof Error ? FetchError.message : "Network error";
            SystemDebugger.Log("ERROR", "Failed to fetch name list: " + Message);
            return "";
        });
    },
    RandomizeCharacterName: function () {
        const SelectedSystem = document.getElementById("CharacterGeneratorSystemSelect")?.value;
        const AllowedRaces = ["dragonborn", "dwarf", "elf", "gnome", "halfling", "human", "orc", "tiefling"];
        const ChosenRace = (SelectedSystem === "MGT2E")
            ? "human"
            : (AllowedRaces[Math.floor(Math.random() * AllowedRaces.length)] ?? "human");
        const Genders = ["male", "female"];
        const ChosenGender = Genders[Math.floor(Math.random() * Genders.length)] ?? "male";
        return Promise.all([
            this.FetchNameList(ChosenRace, ChosenGender),
            this.FetchNameList(ChosenRace, "family")
        ]).then((Results) => {
            const FirstName = Results[0];
            const FamilyName = Results[1];
            const FullName = (FirstName && FamilyName) ? `${FirstName} ${FamilyName}` : (FirstName || FamilyName);
            if (FullName) {
                const NameInput = document.getElementById("CharacterGeneratorNameInput");
                if (NameInput) {
                    NameInput.value = FullName;
                }
                SystemDebugger.Log("DEBUG", "Character Name Randomized: System=\"" + (SelectedSystem || "") + "\", Name=\"" + FullName + "\"");
            }
            return FullName;
        });
    },
    UpdateDiceControls: function () {
        const SelectedSystem = document.getElementById("DiceSystemSelect")?.value;
        SystemDebugger.Log("DEBUG", "Dice Controls Updated: System=\"" + (SelectedSystem || "") + "\"");
        const IsMGT2E = (SelectedSystem === "MGT2E");
        document.querySelectorAll("#AdvantageCheckboxLabel, #DisadvantageCheckboxLabel, #DNDDiceInputsGroup").forEach((El) => {
            El.classList.toggle("HiddenElement", IsMGT2E);
        });
        document.querySelectorAll("#BoonCheckboxLabel, #BaneCheckboxLabel, #TravellerDiceInputsGroup").forEach((El) => {
            El.classList.toggle("HiddenElement", !IsMGT2E);
        });
        document.querySelectorAll("#DiceExpressionInput, #DiceDifficultyInput").forEach((El) => {
            El.disabled = IsMGT2E;
        });
        document.querySelectorAll("#DiceModifierInput, #DiceTargetDifficultyInput").forEach((El) => {
            El.disabled = !IsMGT2E;
        });
    },
    SubmitStorageUpload: function () {
        if (!this.IsUserInGuild()) {
            this.ShowGuildMembershipWarning("upload files to storage");
            return;
        }
        const FileInput = document.getElementById("StorageFileInput");
        const UploadFileName = (FileInput && FileInput.files && FileInput.files[0]) ? FileInput.files[0].name : "Unknown";
        SystemDebugger.Log("DEBUG", "Storage Upload Submitted: File=\"" + UploadFileName + "\"");
        if (window.htmx && htmx?.trigger) {
            htmx.trigger("#StorageUploadForm", "submit");
        }
    },
    OnViewportInteraction: function (EventObject) {
        let TargetElement = EventObject.target instanceof Element ? EventObject.target : null;
        if (!TargetElement || !document.body.contains(TargetElement)) {
            TargetElement = document.elementFromPoint(EventObject.clientX, EventObject.clientY);
        }
        if (!TargetElement || !document.body.contains(TargetElement)) {
            return;
        }
        if (WindowManager.IsPlacementActive || WindowManager.JustFinishedPlacement || WindowManager.IsDraggingWindow || WindowManager.JustFinishedDragging) {
            return;
        }
        const ClickedInsideScreen = Boolean(TargetElement.closest("#DesktopScreenContainer, #DesktopScreenTubeBacking"));
        const DragDistance = Math.hypot(EventObject.clientX - this.PointerDownPositionX, EventObject.clientY - this.PointerDownPositionY);
        if (DragDistance > 24) {
            return;
        }
        if (ClickedInsideScreen) {
            if (!this.PointerDownInsideScreen) {
                return;
            }
            this.ZoomIntoScreen();
        }
        else {
            if (this.PointerDownInsideScreen) {
                return;
            }
            this.ZoomOutOfScreen();
        }
    },
    ZoomIntoScreen: function () {
        if (!document.body.classList.contains("ZoomedIn")) {
            SystemDebugger.Log("DEBUG", "Screen Zoom Toggled: ZoomedIn=true");
            document.body.classList.add("ZoomedIn");
            WorkstationMotion.DisableMotion();
        }
    },
    ZoomOutOfScreen: function () {
        if (document.body.classList.contains("ZoomedIn")) {
            SystemDebugger.Log("DEBUG", "Screen Zoom Toggled: ZoomedIn=false");
            document.body.classList.remove("ZoomedIn");
            WorkstationMotion.EnableMotion();
        }
    },
    InitializeAbilitiesTab: function (RootElement) {
        const Scope = RootElement || document;
        const AbilitiesTab = Scope.querySelector("#CharacterSheetAbilitiesTab");
        if (!AbilitiesTab) {
            return;
        }
        const ContainerList = AbilitiesTab.querySelector("#CharacterSheetClassContainerList");
        if (ContainerList && ContainerList.children.length === 0) {
            this.AddClassContainer();
        }
        else if (ContainerList) {
            const InitialContainer = ContainerList.querySelector('.ClassContainer[data-initial-class="true"]') || ContainerList.children[0];
            if (InitialContainer) {
                this.SetInitialClass(InitialContainer);
            }
        }
        const SpellListContainer = AbilitiesTab.querySelector("#CharacterSheetSpellListContainer");
        if (SpellListContainer && SpellListContainer.children.length === 0) {
            this.CreateSpellList("Cantrips", "None", false);
            this.CreateSpellList("Prepared Spells", "None", false);
            this.CreateSpellList("Spellbook", "None", true);
        }
        this.UpdateAllClassSubclassStates();
        this.UpdateSpellSlots();
        this.SynchronizeSpellcastingAbility();
        this.RecalculateAllSpellListStats();
        this.RecalculateExperience();
        void this.LoadCantrips();
        const AppRef = this;
        void this.LoadClassRules().then(() => {
            AppRef.SynchronizeSpellcastingAbility();
            AppRef.UpdateSpellSlots();
        });
    },
    UpdateClassSubclassState: function (ContainerElement) {
        if (!ContainerElement) {
            return;
        }
        const LevelInput = ContainerElement.querySelector(".ClassInputLevel");
        const SubclassInput = ContainerElement.querySelector(".ClassInputSubclass");
        if (LevelInput && SubclassInput) {
            const Level = parseInt(LevelInput.value, 10) || 1;
            if (Level < 3) {
                SubclassInput.disabled = true;
                SubclassInput.classList.add("InputDisabled");
            }
            else {
                SubclassInput.disabled = false;
                SubclassInput.classList.remove("InputDisabled");
            }
        }
    },
    UpdateAllClassSubclassStates: function () {
        const ContainerList = document.getElementById("CharacterSheetClassContainerList");
        if (!ContainerList) {
            return;
        }
        const Containers = ContainerList.querySelectorAll(".ClassContainer");
        const AppRef = this;
        Containers.forEach((Container) => {
            AppRef.UpdateClassSubclassState(Container);
        });
    },
    AddClassContainer: function () {
        const ContainerList = document.getElementById("CharacterSheetClassContainerList");
        if (!ContainerList) {
            return;
        }
        const CurrentContainers = ContainerList.querySelectorAll(".ClassContainer");
        const NewIndex = CurrentContainers.length;
        const IsFirst = (NewIndex === 0);
        const ContainerDiv = document.createElement("div");
        ContainerDiv.className = "ClassContainer";
        ContainerDiv.setAttribute("data-class-index", NewIndex.toString());
        ContainerDiv.setAttribute("data-initial-class", IsFirst ? "true" : "false");
        ContainerDiv.innerHTML = `
            <input type="hidden" name="Classes[${NewIndex}].IsInitialClass" value="${IsFirst ? "true" : "false"}" class="ClassInitialInput" />
            <div class="ClassContainerFields">
                <div class="FormRow">
                    <div class="FormColumn">
                        <div class="FormGroup">
                            <label class="FormLabel">Class</label>
                            <input type="text" name="Classes[${NewIndex}].ClassName" class="ClassInputName" />
                        </div>
                    </div>
                    <div class="FormColumn">
                        <div class="FormGroup">
                            <label class="FormLabel">Subclass</label>
                            <input type="text" name="Classes[${NewIndex}].Subclass" class="ClassInputSubclass InputDisabled" disabled />
                        </div>
                    </div>
                </div>
                <div class="FormRow">
                    <div class="FormColumn">
                        <div class="FormGroup">
                            <label class="FormLabel">Level</label>
                            <input type="number" name="Classes[${NewIndex}].Level" class="ClassInputLevel" value="1" min="1" max="20" />
                        </div>
                    </div>
                    <div class="FormColumn">
                        <div class="FormGroup">
                            <label class="FormLabel">Experience Points</label>
                            <div class="ClassExperienceRow">
                                <input type="number" name="Classes[${NewIndex}].Experience" class="ClassInputExperience" value="0" min="0" />
                                <button type="button" class="Button ButtonSquare ButtonWarning ClassStarButton" title="${IsFirst ? "Initial Class" : "Set as Initial Class"}" aria-label="${IsFirst ? "Initial Class" : "Set as Initial Class"}"${IsFirst ? " disabled" : ""}>
                                    <span class="FunctionIcon FunctionIconStar" aria-hidden="true"></span>
                                </button>
                                <button type="button" class="Button ButtonSquare ButtonDanger ClassDeleteButton" title="Delete Class" aria-label="Delete Class"${IsFirst ? " disabled" : ""}>
                                    <span class="FunctionIcon FunctionIconDelete" aria-hidden="true"></span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        ContainerList.appendChild(ContainerDiv);
        this.ReindexClassContainers();
        this.UpdateClassSubclassState(ContainerDiv);
        this.RecalculateExperience();
        this.UpdateSpellSlots();
        this.SynchronizeSpellcastingAbility();
        this.IsCharacterSheetDirty();
    },
    DeleteClassContainer: function (ContainerElement) {
        if (!ContainerElement) {
            return;
        }
        if (ContainerElement.getAttribute("data-initial-class") === "true") {
            return;
        }
        const ContainerList = document.getElementById("CharacterSheetClassContainerList");
        if (!ContainerList) {
            return;
        }
        const AllContainers = ContainerList.querySelectorAll(".ClassContainer");
        if (AllContainers.length <= 1) {
            return;
        }
        ContainerElement.remove();
        this.ReindexClassContainers();
        this.RecalculateExperience();
        this.UpdateSpellSlots();
        this.SynchronizeSpellcastingAbility();
        this.IsCharacterSheetDirty();
    },
    SetInitialClass: function (ContainerElement) {
        if (!ContainerElement) {
            return;
        }
        const ContainerList = document.getElementById("CharacterSheetClassContainerList");
        if (!ContainerList) {
            return;
        }
        const AllContainers = ContainerList.querySelectorAll(".ClassContainer");
        AllContainers.forEach((Container) => {
            Container.setAttribute("data-initial-class", "false");
            const InitialInput = Container.querySelector(".ClassInitialInput");
            if (InitialInput) {
                InitialInput.value = "false";
            }
            const StarBtn = Container.querySelector(".ClassStarButton");
            if (StarBtn) {
                StarBtn.disabled = false;
                StarBtn.title = "Set as Initial Class";
                StarBtn.setAttribute("aria-label", "Set as Initial Class");
            }
            const DelBtn = Container.querySelector(".ClassDeleteButton");
            if (DelBtn) {
                DelBtn.disabled = false;
                DelBtn.title = "Delete Class";
                DelBtn.setAttribute("aria-label", "Delete Class");
            }
        });
        ContainerElement.setAttribute("data-initial-class", "true");
        const TargetInitialInput = ContainerElement.querySelector(".ClassInitialInput");
        if (TargetInitialInput) {
            TargetInitialInput.value = "true";
        }
        const TargetStarBtn = ContainerElement.querySelector(".ClassStarButton");
        if (TargetStarBtn) {
            TargetStarBtn.disabled = true;
            TargetStarBtn.title = "Initial Class";
            TargetStarBtn.setAttribute("aria-label", "Initial Class");
        }
        const TargetDelBtn = ContainerElement.querySelector(".ClassDeleteButton");
        if (TargetDelBtn) {
            TargetDelBtn.disabled = true;
            TargetDelBtn.title = "Delete Class";
            TargetDelBtn.setAttribute("aria-label", "Delete Class");
        }
        this.ReindexClassContainers();
        this.SynchronizeSpellcastingAbility();
        this.IsCharacterSheetDirty();
    },
    ReindexClassContainers: function () {
        const ContainerList = document.getElementById("CharacterSheetClassContainerList");
        if (!ContainerList) {
            return;
        }
        const Containers = ContainerList.querySelectorAll(".ClassContainer");
        let HasInitial = false;
        Containers.forEach((Container, Index) => {
            Container.setAttribute("data-class-index", Index.toString());
            const IsInitial = (Container.getAttribute("data-initial-class") === "true");
            if (IsInitial) {
                HasInitial = true;
            }
            const InitialInput = Container.querySelector(".ClassInitialInput");
            if (InitialInput) {
                InitialInput.name = "Classes[" + Index + "].IsInitialClass";
            }
            const NameInput = Container.querySelector(".ClassInputName");
            if (NameInput) {
                NameInput.name = "Classes[" + Index + "].ClassName";
            }
            const SubclassInput = Container.querySelector(".ClassInputSubclass");
            if (SubclassInput) {
                SubclassInput.name = "Classes[" + Index + "].Subclass";
            }
            const LevelInput = Container.querySelector(".ClassInputLevel");
            if (LevelInput) {
                LevelInput.name = "Classes[" + Index + "].Level";
            }
            const ExpInput = Container.querySelector(".ClassInputExperience");
            if (ExpInput) {
                ExpInput.name = "Classes[" + Index + "].Experience";
            }
        });
        const LastContainer = Containers[Containers.length - 1];
        if (!HasInitial && LastContainer) {
            this.SetInitialClass(LastContainer);
        }
    },
    LoadClassRules: function () {
        if (this.ClassRulesDataCache) {
            return Promise.resolve(this.ClassRulesDataCache);
        }
        const AppRef = this;
        return CompendiumCache.GetJSON("DND5E/Classes.json")
            .then((Data) => {
            if (Data) {
                AppRef.ClassRulesDataCache = Data;
            }
            return Data;
        })
            .catch(() => null);
    },
    LoadCantrips: function () {
        if (this.CantripsListCache) {
            return Promise.resolve(this.CantripsListCache);
        }
        const AppRef = this;
        return CompendiumCache.GetJSON("DND5E/Cantrips.json")
            .then((Data) => {
            AppRef.CantripsListCache = Array.isArray(Data) ? Data : [];
            return AppRef.CantripsListCache;
        })
            .catch(() => {
            AppRef.CantripsListCache = [];
            return AppRef.CantripsListCache;
        });
    },
    LoadEquipmentRules: function () {
        if (this.EquipmentRulesCache) {
            return Promise.resolve(this.EquipmentRulesCache);
        }
        const AppRef = this;
        return CompendiumCache.GetJSON("DND5E/EquipmentData.json")
            .then((Data) => {
            AppRef.EquipmentRulesCache = Data || { Weights: {}, Armors: {} };
            return AppRef.EquipmentRulesCache;
        })
            .catch(() => {
            AppRef.EquipmentRulesCache = { Weights: {}, Armors: {} };
            return AppRef.EquipmentRulesCache;
        });
    },
    GetClassSpellcastingAbility: function (ClassName, SubclassName) {
        if (!ClassName) {
            return "None";
        }
        const CleanClass = ClassName.trim().toLowerCase();
        const CleanSubclass = SubclassName ? SubclassName.trim().toLowerCase() : "";
        if (this.ClassRulesDataCache) {
            if (CleanSubclass && this.ClassRulesDataCache.Subclasses) {
                const Subclasses = this.ClassRulesDataCache.Subclasses;
                for (const Key in Subclasses) {
                    const LowerKey = Key.toLowerCase();
                    if (LowerKey.includes(CleanClass) && LowerKey.includes(CleanSubclass)) {
                        const SubAbility = Subclasses[Key]?.SpellcastingAbility;
                        if (SubAbility) {
                            return SubAbility;
                        }
                    }
                }
            }
            if (this.ClassRulesDataCache.Classes) {
                const Classes = this.ClassRulesDataCache.Classes;
                for (const Key in Classes) {
                    if (Key.toLowerCase() === CleanClass || CleanClass.includes(Key.toLowerCase())) {
                        const ClassAbility = Classes[Key]?.SpellcastingAbility;
                        if (ClassAbility) {
                            return ClassAbility;
                        }
                    }
                }
            }
        }
        return "None";
    },
    FetchClassSpellcastingAbility: function (ClassName, SubclassName, Callback) {
        const DirectResult = this.GetClassSpellcastingAbility(ClassName, SubclassName);
        if (DirectResult && DirectResult !== "None") {
            if (Callback) {
                Callback(DirectResult);
            }
            return;
        }
        const QueryParameters = new URLSearchParams({
            "ClassName": ClassName,
            "SubclassName": SubclassName || ""
        });
        NetworkClient.Fetch("/Characters/Rules/SpellcastingAbility?" + QueryParameters.toString())
            .then((ResponseObject) => {
            if (!ResponseObject.ok) {
                return Promise.resolve(null);
            }
            return ResponseObject.json();
        })
            .then((Data) => {
            const Ability = (Data && Data.SpellcastingAbility) ? Data.SpellcastingAbility : "None";
            if (Callback) {
                Callback(Ability);
            }
        })
            .catch(() => {
            if (Callback) {
                Callback("None");
            }
        });
    },
    SynchronizeSpellcastingAbility: function () {
        const ContainerList = document.getElementById("CharacterSheetClassContainerList");
        if (!ContainerList) {
            return;
        }
        const InitialContainer = ContainerList.querySelector('.ClassContainer[data-initial-class="true"]') || ContainerList.querySelector(".ClassContainer");
        if (!InitialContainer) {
            return;
        }
        const NameInput = InitialContainer.querySelector(".ClassInputName");
        const SubclassInput = InitialContainer.querySelector(".ClassInputSubclass");
        const ClassName = NameInput ? NameInput.value : "";
        const SubclassName = SubclassInput ? SubclassInput.value : "";
        const AppRef = this;
        const ApplyAbility = (Ability) => {
            if (!Ability || Ability === "None") {
                return;
            }
            const SpellListContainer = document.getElementById("CharacterSheetSpellListContainer");
            if (!SpellListContainer) {
                return;
            }
            const Containers = SpellListContainer.querySelectorAll(".SpellListContainer");
            Containers.forEach((Container) => {
                if (Container.getAttribute("data-custom-list") === "true") {
                    return;
                }
                const Select = Container.querySelector(".SpellListAbilitySelect");
                const Input = Container.querySelector(".SpellListAbilityInput");
                if (Select) {
                    Select.value = Ability;
                }
                if (Input) {
                    Input.value = Ability;
                }
                AppRef.RecalculateSpellListStats(Container);
            });
        };
        const DirectAbility = this.GetClassSpellcastingAbility(ClassName, SubclassName);
        if (DirectAbility && DirectAbility !== "None") {
            ApplyAbility(DirectAbility);
        }
        else if (ClassName) {
            this.FetchClassSpellcastingAbility(ClassName, SubclassName, ApplyAbility);
        }
    },
    OnClassFieldChanged: function (InputElement) {
        if (!InputElement) {
            return;
        }
        const Container = InputElement.closest(".ClassContainer");
        if (!Container) {
            return;
        }
        this.UpdateClassSubclassState(Container);
        const LevelRequirements = {
            1: 0, 2: 300, 3: 900, 4: 2700, 5: 6500,
            6: 14000, 7: 23000, 8: 34000, 9: 48000, 10: 64000,
            11: 85000, 12: 100000, 13: 120000, 14: 140000, 15: 165000,
            16: 195000, 17: 225000, 18: 265000, 19: 305000, 20: 355000
        };
        const LevelInput = Container.querySelector(".ClassInputLevel");
        const ExpInput = Container.querySelector(".ClassInputExperience");
        if (LevelInput && ExpInput) {
            let LevelVal = parseInt(LevelInput.value, 10) || 1;
            LevelVal = Math.max(1, Math.min(20, LevelVal));
            LevelInput.value = LevelVal.toString();
            const MinExp = LevelRequirements[LevelVal] ?? 0;
            let ExpVal = parseInt(ExpInput.value, 10) || 0;
            if (ExpVal < MinExp) {
                ExpVal = MinExp;
                ExpInput.value = ExpVal.toString();
            }
        }
        this.RecalculateExperience();
        this.UpdateSpellSlots();
        this.SynchronizeSpellcastingAbility();
        this.IsCharacterSheetDirty();
    },
    IsSheetOverridden: function () {
        const FormElement = document.getElementById("CharacterSheetCreationForm");
        return Boolean(FormElement && (FormElement.getAttribute("data-is-overridden") === "true"));
    },
    IsSheetProtected: function () {
        const FormElement = document.getElementById("CharacterSheetCreationForm");
        return Boolean(FormElement && (FormElement.getAttribute("data-is-protected") === "true"));
    },
    IsCalculationDisabled: function () {
        const FormElement = document.getElementById("CharacterSheetCreationForm");
        if (FormElement) {
            const GameSystem = FormElement.getAttribute("data-game-system") || "DND5E";
            const EntityType = FormElement.getAttribute("data-entity-type") || "Character";
            if ((GameSystem !== "DND5E") || (EntityType === "Vehicle")) {
                return true;
            }
        }
        return this.IsSheetOverridden() || this.IsSheetProtected();
    },
    UpdateEntitySections: function () {
        const FormElement = document.getElementById("CharacterSheetCreationForm");
        const EntitySelect = document.getElementById("CharacterSheetEntityTypeSelect");
        if (!FormElement || !EntitySelect) {
            return;
        }
        const SelectedType = EntitySelect.value || "Character";
        const GameSystem = FormElement.getAttribute("data-game-system") || "DND5E";
        FormElement.setAttribute("data-entity-type", SelectedType);
        const IsVehicle = (SelectedType === "Vehicle");
        const IsDND5E = (GameSystem === "DND5E");
        document.getElementById("CharacterSheetDND5EIdentityFields")?.classList.toggle("HiddenElement", !IsDND5E || IsVehicle);
        document.getElementById("CharacterSheetDND5ESection")?.classList.toggle("HiddenElement", !IsDND5E || IsVehicle);
        document.getElementById("CharacterSheetMGT2EIdentityFields")?.classList.toggle("HiddenElement", IsDND5E || IsVehicle);
        document.getElementById("CharacterSheetMGT2ESection")?.classList.toggle("HiddenElement", IsDND5E || IsVehicle);
        document.getElementById("CharacterSheetVehicleOverviewFields")?.classList.toggle("HiddenElement", !IsVehicle);
        document.getElementById("CharacterSheetVehicleSection")?.classList.toggle("HiddenElement", !IsVehicle);
        document.getElementById("CharacterSheetAbilitiesTabButton")?.classList.toggle("HiddenElement", !IsDND5E || IsVehicle);
        document.getElementById("CharacterSheetInventoryTabButton")?.classList.toggle("HiddenElement", !IsDND5E || IsVehicle);
        this.IsCharacterSheetDirty();
    },
    RecalculateExperience: function () {
        if (this.IsCalculationDisabled()) {
            return;
        }
        const ExpInputs = document.querySelectorAll(".ClassInputExperience");
        let TotalExp = 0;
        ExpInputs.forEach((Input) => {
            TotalExp += parseInt(Input.value, 10) || 0;
        });
        const TotalExpInput = document.getElementById("CharacterSheetExperienceInput");
        if (TotalExpInput) {
            TotalExpInput.value = TotalExp.toString();
        }
    },
    UpdateSpellSlots: function () {
        if (this.IsCalculationDisabled()) {
            return;
        }
        if (!this.ClassRulesDataCache) {
            const AppRef = this;
            void this.LoadClassRules().then(() => {
                AppRef.UpdateSpellSlots();
            });
            return;
        }
        const ContainerList = document.getElementById("CharacterSheetClassContainerList");
        if (!ContainerList) {
            return;
        }
        const Containers = ContainerList.querySelectorAll(".ClassContainer");
        const ClassEntries = [];
        Containers.forEach((Container) => {
            const NameInput = Container.querySelector(".ClassInputName");
            const SubclassInput = Container.querySelector(".ClassInputSubclass");
            const LevelInput = Container.querySelector(".ClassInputLevel");
            const ClassName = NameInput && NameInput.value ? NameInput.value.trim().toLowerCase() : "";
            const SubclassName = SubclassInput && SubclassInput.value ? SubclassInput.value.trim().toLowerCase() : "";
            const Level = LevelInput ? (parseInt(LevelInput.value, 10) || 1) : 1;
            if (ClassName) {
                ClassEntries.push({ ClassName, SubclassName, Level });
            }
        });
        const MulticlassSlotTable = {
            1: [2, 0, 0, 0, 0, 0, 0, 0, 0],
            2: [3, 0, 0, 0, 0, 0, 0, 0, 0],
            3: [4, 2, 0, 0, 0, 0, 0, 0, 0],
            4: [4, 3, 0, 0, 0, 0, 0, 0, 0],
            5: [4, 3, 2, 0, 0, 0, 0, 0, 0],
            6: [4, 3, 3, 0, 0, 0, 0, 0, 0],
            7: [4, 3, 3, 1, 0, 0, 0, 0, 0],
            8: [4, 3, 3, 2, 0, 0, 0, 0, 0],
            9: [4, 3, 3, 3, 1, 0, 0, 0, 0],
            10: [4, 3, 3, 3, 2, 0, 0, 0, 0],
            11: [4, 3, 3, 3, 2, 1, 0, 0, 0],
            12: [4, 3, 3, 3, 2, 1, 0, 0, 0],
            13: [4, 3, 3, 3, 2, 1, 1, 0, 0],
            14: [4, 3, 3, 3, 2, 1, 1, 0, 0],
            15: [4, 3, 3, 3, 2, 1, 1, 1, 0],
            16: [4, 3, 3, 3, 2, 1, 1, 1, 0],
            17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
            18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
            19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
            20: [4, 3, 3, 3, 3, 2, 2, 1, 1]
        };
        const ThirdCasterTable = {
            3: [2, 0, 0, 0, 0, 0, 0, 0, 0],
            4: [3, 0, 0, 0, 0, 0, 0, 0, 0],
            5: [3, 0, 0, 0, 0, 0, 0, 0, 0],
            6: [3, 0, 0, 0, 0, 0, 0, 0, 0],
            7: [4, 2, 0, 0, 0, 0, 0, 0, 0],
            8: [4, 2, 0, 0, 0, 0, 0, 0, 0],
            9: [4, 2, 0, 0, 0, 0, 0, 0, 0],
            10: [4, 3, 0, 0, 0, 0, 0, 0, 0],
            11: [4, 3, 0, 0, 0, 0, 0, 0, 0],
            12: [4, 3, 0, 0, 0, 0, 0, 0, 0],
            13: [4, 3, 2, 0, 0, 0, 0, 0, 0],
            14: [4, 3, 2, 0, 0, 0, 0, 0, 0],
            15: [4, 3, 2, 0, 0, 0, 0, 0, 0],
            16: [4, 3, 3, 0, 0, 0, 0, 0, 0],
            17: [4, 3, 3, 0, 0, 0, 0, 0, 0],
            18: [4, 3, 3, 0, 0, 0, 0, 0, 0],
            19: [4, 3, 3, 1, 0, 0, 0, 0, 0],
            20: [4, 3, 3, 1, 0, 0, 0, 0, 0]
        };
        const HalfCasterTable = {
            2: [2, 0, 0, 0, 0, 0, 0, 0, 0],
            3: [3, 0, 0, 0, 0, 0, 0, 0, 0],
            4: [3, 0, 0, 0, 0, 0, 0, 0, 0],
            5: [4, 2, 0, 0, 0, 0, 0, 0, 0],
            6: [4, 2, 0, 0, 0, 0, 0, 0, 0],
            7: [4, 3, 0, 0, 0, 0, 0, 0, 0],
            8: [4, 3, 0, 0, 0, 0, 0, 0, 0],
            9: [4, 3, 2, 0, 0, 0, 0, 0, 0],
            10: [4, 3, 2, 0, 0, 0, 0, 0, 0],
            11: [4, 3, 3, 0, 0, 0, 0, 0, 0],
            12: [4, 3, 3, 0, 0, 0, 0, 0, 0],
            13: [4, 3, 3, 1, 0, 0, 0, 0, 0],
            14: [4, 3, 3, 1, 0, 0, 0, 0, 0],
            15: [4, 3, 3, 2, 0, 0, 0, 0, 0],
            16: [4, 3, 3, 2, 0, 0, 0, 0, 0],
            17: [4, 3, 3, 3, 1, 0, 0, 0, 0],
            18: [4, 3, 3, 3, 1, 0, 0, 0, 0],
            19: [4, 3, 3, 3, 2, 0, 0, 0, 0],
            20: [4, 3, 3, 3, 2, 0, 0, 0, 0]
        };
        const PactCasterTable = {
            1: [1, 1], 2: [1, 2], 3: [2, 2], 4: [2, 2], 5: [3, 2],
            6: [3, 2], 7: [4, 2], 8: [4, 2], 9: [5, 2], 10: [5, 2],
            11: [5, 3], 12: [5, 3], 13: [5, 3], 14: [5, 3], 15: [5, 3],
            16: [5, 3], 17: [5, 4], 18: [5, 4], 19: [5, 4], 20: [5, 4]
        };
        let FinalSlots = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        let PactMagicLevel = 0;
        const CastingClassList = [];
        const AppRef = this;
        ClassEntries.forEach((Entry) => {
            let Progression;
            if (AppRef.ClassRulesDataCache) {
                if (Entry.SubclassName && AppRef.ClassRulesDataCache.Subclasses) {
                    const Subclasses = AppRef.ClassRulesDataCache.Subclasses;
                    for (const Key in Subclasses) {
                        const LowerKey = Key.toLowerCase();
                        if (LowerKey.includes(Entry.ClassName) && LowerKey.includes(Entry.SubclassName)) {
                            Progression = Subclasses[Key]?.CasterProgression;
                            if (Progression) {
                                break;
                            }
                        }
                    }
                }
                if (!Progression && AppRef.ClassRulesDataCache.Classes) {
                    const Classes = AppRef.ClassRulesDataCache.Classes;
                    for (const Key in Classes) {
                        if (Key.toLowerCase() === Entry.ClassName || Entry.ClassName.includes(Key.toLowerCase())) {
                            Progression = Classes[Key]?.CasterProgression;
                            if (Progression) {
                                break;
                            }
                        }
                    }
                }
            }
            if (Progression === "pact") {
                PactMagicLevel += Entry.Level;
            }
            else if (Progression === "full") {
                CastingClassList.push({ Type: "full", Level: Entry.Level });
            }
            else if (Progression === "1/2") {
                CastingClassList.push({ Type: "half", Level: Entry.Level });
            }
            else if (Progression === "artificer") {
                CastingClassList.push({ Type: "artificer", Level: Entry.Level });
            }
            else if (Progression === "1/3") {
                CastingClassList.push({ Type: "third", Level: Entry.Level });
            }
        });
        if (CastingClassList.length === 1) {
            const SingleCaster = CastingClassList[0];
            if (SingleCaster) {
                if (SingleCaster.Type === "full") {
                    FinalSlots = MulticlassSlotTable[Math.min(20, Math.max(1, SingleCaster.Level))] ?? FinalSlots;
                }
                else if (SingleCaster.Type === "third") {
                    FinalSlots = ThirdCasterTable[SingleCaster.Level] ?? FinalSlots;
                }
                else if (SingleCaster.Type === "half") {
                    FinalSlots = HalfCasterTable[SingleCaster.Level] ?? FinalSlots;
                }
                else if (SingleCaster.Type === "artificer") {
                    const EffectiveLevel = Math.max(1, Math.floor((SingleCaster.Level + 1) / 2));
                    FinalSlots = MulticlassSlotTable[EffectiveLevel] ?? FinalSlots;
                }
            }
        }
        else if (CastingClassList.length > 1) {
            let EffectiveLevel = 0;
            CastingClassList.forEach((Caster) => {
                if (Caster.Type === "full") {
                    EffectiveLevel += Caster.Level;
                }
                else if (Caster.Type === "half" || Caster.Type === "artificer") {
                    EffectiveLevel += Math.floor(Caster.Level / 2);
                }
                else if (Caster.Type === "third") {
                    EffectiveLevel += Math.floor(Caster.Level / 3);
                }
            });
            if (EffectiveLevel > 0) {
                FinalSlots = MulticlassSlotTable[Math.min(20, Math.max(1, EffectiveLevel))] ?? FinalSlots;
            }
        }
        let PactSlotLevel = 0;
        let PactTotalSlots = 0;
        if (PactMagicLevel > 0) {
            const ClampedPactLevel = Math.min(20, Math.max(1, PactMagicLevel));
            const PactInfo = PactCasterTable[ClampedPactLevel];
            if (PactInfo) {
                PactSlotLevel = PactInfo[0];
                PactTotalSlots = PactInfo[1];
            }
        }
        const HasSpellcastingSlots = FinalSlots.some((Count) => Count > 0);
        const HasPactMagicSlots = (PactTotalSlots > 0);
        const HasAnySlots = HasSpellcastingSlots || HasPactMagicSlots;
        const SpellSlotsSection = document.getElementById("CharacterSheetSpellSlotsSection");
        const SpellcastingColumn = document.getElementById("CharacterSheetSpellcastingSlotsColumn");
        const PactMagicColumn = document.getElementById("CharacterSheetPactMagicSlotsColumn");
        if (SpellSlotsSection) {
            SpellSlotsSection.classList.toggle("HiddenElement", !HasAnySlots);
        }
        if (SpellcastingColumn) {
            SpellcastingColumn.classList.toggle("HiddenElement", !HasSpellcastingSlots);
        }
        if (PactMagicColumn) {
            PactMagicColumn.classList.toggle("HiddenElement", !HasPactMagicSlots);
        }
        const SlotsGrid = document.getElementById("CharacterSheetSpellSlotsContainer");
        if (SlotsGrid) {
            for (let SlotLevel = 1; SlotLevel <= 9; SlotLevel++) {
                const Row = SlotsGrid.querySelector('.SpellSlotRow[data-slot-level="' + SlotLevel + '"]');
                if (!Row) {
                    continue;
                }
                const Count = HasSpellcastingSlots ? (FinalSlots[SlotLevel - 1] ?? 0) : 0;
                const IconsContainer = Row.querySelector(".SpellSlotIcons");
                const TotalInput = Row.querySelector(".SpellSlotTotalInput");
                const UsedInput = Row.querySelector(".SpellSlotUsedInput");
                Row.classList.toggle("HiddenElement", Count <= 0);
                if (TotalInput) {
                    TotalInput.value = Count.toString();
                }
                if (IconsContainer) {
                    const CurrentIcons = IconsContainer.querySelectorAll(".SpellSlotIcon");
                    const PreviousUsed = [];
                    CurrentIcons.forEach((Icon, IconIndex) => {
                        PreviousUsed[IconIndex] = Icon.getAttribute("data-slot-state") || "0";
                    });
                    IconsContainer.innerHTML = "";
                    let UsedCount = 0;
                    for (let SlotIndex = 0; SlotIndex < Count; SlotIndex++) {
                        const SlotState = (PreviousUsed[SlotIndex] === "1") ? "1" : "0";
                        if (SlotState === "1") {
                            UsedCount++;
                        }
                        const IconDiv = document.createElement("div");
                        IconDiv.className = "SpellSlotIcon";
                        IconDiv.setAttribute("data-slot-state", SlotState);
                        IconDiv.innerHTML = `
                            <div class="SpellSlotBackground"></div>
                            <div class="SpellSlotForeground"></div>
                        `;
                        IconsContainer.appendChild(IconDiv);
                    }
                    if (UsedInput) {
                        UsedInput.value = UsedCount.toString();
                    }
                }
            }
        }
        const PactGrid = document.getElementById("CharacterSheetPactMagicSlotsContainer");
        const PactSlotLevelInput = document.getElementById("CharacterSheetPactMagicSlotLevelInput");
        const PactTotalSlotsInput = document.getElementById("CharacterSheetPactMagicTotalSlotsInput");
        const PactUsedSlotsInput = document.getElementById("CharacterSheetPactMagicUsedSlotsInput");
        if (PactSlotLevelInput) {
            PactSlotLevelInput.value = PactSlotLevel.toString();
        }
        if (PactTotalSlotsInput) {
            PactTotalSlotsInput.value = PactTotalSlots.toString();
        }
        if (PactGrid) {
            let ActivePactUsedCount = 0;
            for (let SlotLevel = 1; SlotLevel <= 5; SlotLevel++) {
                const Row = PactGrid.querySelector('.SpellSlotRow[data-slot-level="' + SlotLevel + '"]');
                if (!Row) {
                    continue;
                }
                const IconsContainer = Row.querySelector(".SpellSlotIcons");
                if (HasPactMagicSlots && SlotLevel === PactSlotLevel) {
                    Row.classList.remove("HiddenElement");
                    if (IconsContainer) {
                        const CurrentIcons = IconsContainer.querySelectorAll(".SpellSlotIcon");
                        const PreviousUsed = [];
                        CurrentIcons.forEach((Icon, IconIndex) => {
                            PreviousUsed[IconIndex] = Icon.getAttribute("data-slot-state") || "0";
                        });
                        IconsContainer.innerHTML = "";
                        for (let SlotIndex = 0; SlotIndex < PactTotalSlots; SlotIndex++) {
                            const SlotState = (PreviousUsed[SlotIndex] === "1") ? "1" : "0";
                            if (SlotState === "1") {
                                ActivePactUsedCount++;
                            }
                            const IconDiv = document.createElement("div");
                            IconDiv.className = "SpellSlotIcon";
                            IconDiv.setAttribute("data-slot-type", "pact");
                            IconDiv.setAttribute("data-slot-state", SlotState);
                            IconDiv.innerHTML = `
                                <div class="SpellSlotBackground"></div>
                                <div class="SpellSlotForeground"></div>
                            `;
                            IconsContainer.appendChild(IconDiv);
                        }
                    }
                }
                else {
                    Row.classList.add("HiddenElement");
                    if (IconsContainer) {
                        IconsContainer.innerHTML = "";
                    }
                }
            }
            if (PactUsedSlotsInput) {
                PactUsedSlotsInput.value = ActivePactUsedCount.toString();
            }
        }
    },
    ToggleSpellSlot: function (SlotElement) {
        if (!SlotElement) {
            return;
        }
        let CurrentState = parseInt(SlotElement.getAttribute("data-slot-state") || "0", 10);
        CurrentState = (CurrentState + 1) % 2;
        SlotElement.setAttribute("data-slot-state", CurrentState.toString());
        const PactContainer = SlotElement.closest("#CharacterSheetPactMagicSlotsContainer");
        if (PactContainer) {
            const UsedSlots = PactContainer.querySelectorAll('.SpellSlotIcon[data-slot-state="1"]').length;
            const PactUsedInput = document.getElementById("CharacterSheetPactMagicUsedSlotsInput");
            if (PactUsedInput) {
                PactUsedInput.value = UsedSlots.toString();
            }
        }
        else {
            const Row = SlotElement.closest(".SpellSlotRow");
            if (Row) {
                const TotalSlots = Row.querySelectorAll(".SpellSlotIcon").length;
                const UsedSlots = Row.querySelectorAll('.SpellSlotIcon[data-slot-state="1"]').length;
                const TotalInput = Row.querySelector(".SpellSlotTotalInput");
                const UsedInput = Row.querySelector(".SpellSlotUsedInput");
                if (TotalInput) {
                    TotalInput.value = TotalSlots.toString();
                }
                if (UsedInput) {
                    UsedInput.value = UsedSlots.toString();
                }
            }
        }
        this.IsCharacterSheetDirty();
    },
    OpenSpellListModal: function () {
        const Modal = document.getElementById("CharacterSheetCreateSpellListModal");
        if (Modal) {
            const NameInput = document.getElementById("ModalSpellListNameInput");
            if (NameInput) {
                NameInput.value = "";
            }
            const AbilitySelect = document.getElementById("ModalSpellListAbilitySelect");
            if (AbilitySelect) {
                AbilitySelect.value = "None";
            }
            Modal.classList.remove("HiddenElement");
            NameInput?.focus();
        }
    },
    CloseSpellListModal: function () {
        document.getElementById("CharacterSheetCreateSpellListModal")?.classList.add("HiddenElement");
    },
    ConfirmSpellList: function () {
        const NameInput = document.getElementById("ModalSpellListNameInput");
        const AbilitySelect = document.getElementById("ModalSpellListAbilitySelect");
        if (NameInput && NameInput.value.trim()) {
            const ListName = NameInput.value.trim();
            const SelectedAbility = AbilitySelect ? AbilitySelect.value : "None";
            this.CreateSpellList(ListName, SelectedAbility, true, true);
            this.CloseSpellListModal();
            this.IsCharacterSheetDirty();
        }
    },
    CreateSpellList: function (ListName, AbilityName, IsDeletable, IsCustomList) {
        if (!ListName || !ListName.trim()) {
            return;
        }
        const CleanName = ListName.trim();
        const ListContainer = document.getElementById("CharacterSheetSpellListContainer");
        if (!ListContainer) {
            return;
        }
        const Existing = ListContainer.querySelector('.SpellListContainer[data-list-name="' + CleanName.toLowerCase() + '"]');
        if (Existing) {
            return;
        }
        const CurrentLists = ListContainer.querySelectorAll(".SpellListContainer");
        const Index = CurrentLists.length;
        let SelectedAbility = AbilityName || "None";
        if (!IsCustomList && SelectedAbility === "None") {
            const ContainerList = document.getElementById("CharacterSheetClassContainerList");
            if (ContainerList) {
                const InitialContainer = ContainerList.querySelector('.ClassContainer[data-initial-class="true"]') || ContainerList.querySelector(".ClassContainer");
                if (InitialContainer) {
                    const NameInput = InitialContainer.querySelector(".ClassInputName");
                    const SubclassInput = InitialContainer.querySelector(".ClassInputSubclass");
                    const ClassName = NameInput ? NameInput.value : "";
                    const SubclassName = SubclassInput ? SubclassInput.value : "";
                    const ComputedAbility = this.GetClassSpellcastingAbility(ClassName, SubclassName);
                    if (ComputedAbility && ComputedAbility !== "None") {
                        SelectedAbility = ComputedAbility;
                    }
                }
            }
        }
        const CanDelete = (IsDeletable !== undefined) ? IsDeletable : (CleanName !== "Cantrips" && CleanName !== "Prepared Spells");
        const ContainerDiv = document.createElement("div");
        ContainerDiv.className = "SpellListContainer";
        ContainerDiv.setAttribute("data-list-index", Index.toString());
        ContainerDiv.setAttribute("data-list-name", CleanName.toLowerCase());
        if (IsCustomList) {
            ContainerDiv.setAttribute("data-custom-list", "true");
        }
        const AbilityOptions = ["None", "Intelligence", "Wisdom", "Charisma", "Strength", "Dexterity", "Constitution"];
        let OptionsHTML = "";
        AbilityOptions.forEach((Opt) => {
            const SelectedAttr = (Opt === SelectedAbility) ? " selected" : "";
            OptionsHTML += `<option value="${Opt}"${SelectedAttr}>${Opt}</option>`;
        });
        ContainerDiv.innerHTML = `
            <div class="SpellListHeader">
                <div class="SpellListTitle">${CleanName}</div>
                <div class="SpellListControls">
                    <select class="SpellListAbilitySelect" title="Spellcasting Ability">
                        ${OptionsHTML}
                    </select>
                    ${CanDelete ? `
                    <button type="button" class="Button ButtonSquare ButtonDanger DeleteSpellListButton" title="Delete Spell List (Hold Shift to discard spells)" aria-label="Delete Spell List">
                        <span class="FunctionIcon FunctionIconDelete" aria-hidden="true"></span>
                    </button>
                    ` : ""}
                </div>
            </div>
            <div class="SpellListStats">
                <div class="SpellListStatItem">Mod: <span class="SpellListStatModifier SpellListStatValue">—</span></div>
                <div class="SpellListStatItem">Atk: <span class="SpellListStatAttack SpellListStatValue">—</span></div>
                <div class="SpellListStatItem">DC: <span class="SpellListStatSaveDC SpellListStatValue">—</span></div>
            </div>
            <div class="SpellListSpells"></div>
            <input type="hidden" name="SpellLists[${Index}].Name" value="${CleanName}" class="SpellListNameInput" />
            <input type="hidden" name="SpellLists[${Index}].Ability" value="${SelectedAbility}" class="SpellListAbilityInput" />
            <input type="hidden" name="SpellLists[${Index}].Spells" value="" class="SpellListSpellsInput" />
        `;
        ListContainer.appendChild(ContainerDiv);
        const TargetSelect = document.getElementById("NewSpellTargetListSelect");
        if (TargetSelect) {
            const OptionExists = Array.from(TargetSelect.options).some((OptionElement) => {
                return OptionElement.value.toLowerCase() === CleanName.toLowerCase();
            });
            if (!OptionExists) {
                const NewOption = document.createElement("option");
                NewOption.value = CleanName;
                NewOption.textContent = CleanName;
                TargetSelect.appendChild(NewOption);
            }
        }
        this.ReindexSpellLists();
        this.RecalculateSpellListStats(ContainerDiv);
        this.IsCharacterSheetDirty();
    },
    DeleteSpellList: function (ListContainerElement, ShiftHeld) {
        if (!ListContainerElement) {
            return;
        }
        const CleanName = ListContainerElement.getAttribute("data-list-name");
        if (CleanName === "cantrips" || CleanName === "prepared spells") {
            return;
        }
        const Spells = [];
        const SpellEntries = ListContainerElement.querySelectorAll(".SpellListSpellEntry");
        SpellEntries.forEach((Entry) => {
            const Label = Entry.querySelector("span");
            const Name = Label ? (Label.textContent || "").trim() : Entry.getAttribute("data-spell-name");
            if (Name) {
                Spells.push(Name);
            }
        });
        if (!ShiftHeld && Spells.length > 0) {
            const ListContainer = document.getElementById("CharacterSheetSpellListContainer");
            let SpellbookList = ListContainer ? ListContainer.querySelector('.SpellListContainer[data-list-name="spellbook"]') : null;
            if (!SpellbookList && ListContainer) {
                this.CreateSpellList("Spellbook", "None", true);
                SpellbookList = ListContainer.querySelector('.SpellListContainer[data-list-name="spellbook"]');
            }
            if (SpellbookList) {
                const ApplicationReference = this;
                Spells.forEach((SpellName) => {
                    ApplicationReference.AddSpellToList(SpellName, "Spellbook");
                });
            }
        }
        const TitleEl = ListContainerElement.querySelector(".SpellListTitle");
        const DisplayName = TitleEl ? (TitleEl.textContent || "").trim() : "";
        ListContainerElement.remove();
        const TargetSelect = document.getElementById("NewSpellTargetListSelect");
        if (TargetSelect && DisplayName) {
            for (let OptionIndex = 0; OptionIndex < TargetSelect.options.length; OptionIndex++) {
                const OptionItem = TargetSelect.options[OptionIndex];
                if (OptionItem && OptionItem.value.toLowerCase() === DisplayName.toLowerCase()) {
                    TargetSelect.remove(OptionIndex);
                    break;
                }
            }
        }
        this.ReindexSpellLists();
        this.IsCharacterSheetDirty();
    },
    ReindexSpellLists: function () {
        const ListContainer = document.getElementById("CharacterSheetSpellListContainer");
        if (!ListContainer) {
            return;
        }
        const Containers = ListContainer.querySelectorAll(".SpellListContainer");
        Containers.forEach((Container, Index) => {
            Container.setAttribute("data-list-index", Index.toString());
            const NameInput = Container.querySelector(".SpellListNameInput");
            if (NameInput) {
                NameInput.name = "SpellLists[" + Index + "].Name";
            }
            const AbilityInput = Container.querySelector(".SpellListAbilityInput");
            if (AbilityInput) {
                AbilityInput.name = "SpellLists[" + Index + "].Ability";
            }
            const SpellsInput = Container.querySelector(".SpellListSpellsInput");
            if (SpellsInput) {
                SpellsInput.name = "SpellLists[" + Index + "].Spells";
            }
        });
    },
    AddSpellToList: function (SpellName, TargetListName) {
        if (!SpellName || !SpellName.trim()) {
            return;
        }
        if (!this.CantripsListCache) {
            const AppRef = this;
            void this.LoadCantrips().then(() => {
                AppRef.AddSpellToList(SpellName, TargetListName);
            });
            return;
        }
        const CleanSpellName = SpellName.trim();
        let EffectiveListName = TargetListName || "Spellbook";
        const LowerName = CleanSpellName.toLowerCase();
        if (LowerName.includes("cantrip") || (this.CantripsListCache && this.CantripsListCache.includes(LowerName))) {
            EffectiveListName = "Cantrips";
        }
        const ListContainer = document.getElementById("CharacterSheetSpellListContainer");
        if (!ListContainer) {
            return;
        }
        let TargetContainer = ListContainer.querySelector('.SpellListContainer[data-list-name="' + EffectiveListName.toLowerCase() + '"]');
        if (!TargetContainer) {
            this.CreateSpellList(EffectiveListName);
            TargetContainer = ListContainer.querySelector('.SpellListContainer[data-list-name="' + EffectiveListName.toLowerCase() + '"]');
        }
        if (!TargetContainer) {
            return;
        }
        const SpellsWrapper = TargetContainer.querySelector(".SpellListSpells");
        if (!SpellsWrapper) {
            return;
        }
        const ExistingEntry = SpellsWrapper.querySelector('.SpellListSpellEntry[data-spell-name="' + LowerName + '"]');
        if (ExistingEntry) {
            return;
        }
        const EntryDiv = document.createElement("div");
        EntryDiv.className = "SpellListSpellEntry";
        EntryDiv.setAttribute("data-spell-name", LowerName);
        EntryDiv.innerHTML = `
            <span>${CleanSpellName}</span>
            <button type="button" class="Button ButtonSquare ButtonDanger RemoveSpellButton" title="Remove Spell" aria-label="Remove Spell">
                <span class="FunctionIcon FunctionIconDelete" aria-hidden="true"></span>
            </button>
        `;
        SpellsWrapper.appendChild(EntryDiv);
        this.UpdateSpellListInput(TargetContainer);
        const TargetSelect = document.getElementById("NewSpellTargetListSelect");
        if (TargetSelect && EffectiveListName !== "Cantrips") {
            TargetSelect.value = EffectiveListName;
        }
        this.IsCharacterSheetDirty();
    },
    RemoveSpellFromList: function (SpellEntryElement) {
        if (!SpellEntryElement) {
            return;
        }
        const TargetContainer = SpellEntryElement.closest(".SpellListContainer");
        SpellEntryElement.remove();
        if (TargetContainer) {
            this.UpdateSpellListInput(TargetContainer);
        }
        this.IsCharacterSheetDirty();
    },
    UpdateSpellListInput: function (ListContainerElement) {
        if (!ListContainerElement) {
            return;
        }
        const SpellEntries = ListContainerElement.querySelectorAll(".SpellListSpellEntry");
        const Names = [];
        SpellEntries.forEach((Entry) => {
            const Label = Entry.querySelector("span");
            if (Label && Label.textContent) {
                Names.push(Label.textContent.trim());
            }
        });
        const SpellsInput = ListContainerElement.querySelector(".SpellListSpellsInput");
        if (SpellsInput) {
            SpellsInput.value = Names.join(", ");
        }
    },
    RecalculateSpellListStats: function (ListContainerElement) {
        if (!ListContainerElement || this.IsCalculationDisabled()) {
            return;
        }
        const AbilitySelect = ListContainerElement.querySelector(".SpellListAbilitySelect");
        const AbilityInput = ListContainerElement.querySelector(".SpellListAbilityInput");
        const SelectedAbility = AbilitySelect ? AbilitySelect.value : "None";
        if (AbilityInput) {
            AbilityInput.value = SelectedAbility;
        }
        const ModifierElement = ListContainerElement.querySelector(".SpellListStatModifier");
        const AttackElement = ListContainerElement.querySelector(".SpellListStatAttack");
        const SaveElement = ListContainerElement.querySelector(".SpellListStatSaveDC");
        if (!SelectedAbility || SelectedAbility === "None") {
            if (ModifierElement) {
                ModifierElement.textContent = "—";
            }
            if (AttackElement) {
                AttackElement.textContent = "—";
            }
            if (SaveElement) {
                SaveElement.textContent = "—";
            }
            return;
        }
        const ScoreField = document.getElementById("CharacterSheet" + SelectedAbility + "Input");
        const ScoreVal = ScoreField ? (parseInt(ScoreField.value, 10) || 10) : 10;
        const AbilityModifier = Math.floor((ScoreVal - 10) / 2);
        const ProfBonusField = document.getElementById("CharacterSheetProficiencyBonusInput");
        const ProficiencyBonus = ProfBonusField ? (parseInt(ProfBonusField.value, 10) || 2) : 2;
        const AttackBonus = ProficiencyBonus + AbilityModifier;
        const SaveDC = 8 + ProficiencyBonus + AbilityModifier;
        if (ModifierElement) {
            ModifierElement.textContent = (AbilityModifier >= 0 ? "+" : "") + AbilityModifier;
        }
        if (AttackElement) {
            AttackElement.textContent = (AttackBonus >= 0 ? "+" : "") + AttackBonus;
        }
        if (SaveElement) {
            SaveElement.textContent = SaveDC.toString();
        }
    },
    RecalculateAllSpellListStats: function () {
        if (this.IsCalculationDisabled()) {
            return;
        }
        const ListContainer = document.getElementById("CharacterSheetSpellListContainer");
        if (!ListContainer) {
            return;
        }
        const Containers = ListContainer.querySelectorAll(".SpellListContainer");
        const AppRef = this;
        Containers.forEach((Container) => {
            AppRef.RecalculateSpellListStats(Container);
        });
    },
    InitializeInventoryTab: function (RootElement) {
        const Scope = RootElement || document;
        const InventoryTab = Scope.querySelector("#CharacterSheetInventoryTab");
        if (!InventoryTab) {
            return;
        }
        const ContainerList = InventoryTab.querySelector("#CharacterSheetInventoryContainerList");
        if (ContainerList && ContainerList.querySelectorAll(".InventoryContainer").length === 0) {
            this.CreateContainer("Equipment", false, false);
            this.CreateContainer("Carried", false, false);
        }
        const AppRef = this;
        void this.LoadEquipmentRules().then(() => {
            AppRef.RecalculateInventoryStats();
            AppRef.RecalculateEquipmentEffects();
        });
    },
    OpenContainerModal: function () {
        const Modal = document.getElementById("CharacterSheetCreateContainerModal");
        if (Modal) {
            const NameInput = document.getElementById("ModalContainerNameInput");
            if (NameInput) {
                NameInput.value = "";
            }
            Modal.classList.remove("HiddenElement");
            NameInput?.focus();
        }
    },
    CloseContainerModal: function () {
        document.getElementById("CharacterSheetCreateContainerModal")?.classList.add("HiddenElement");
    },
    ConfirmContainer: function () {
        const NameInput = document.getElementById("ModalContainerNameInput");
        if (NameInput && NameInput.value.trim()) {
            const ContainerName = NameInput.value.trim();
            this.CreateContainer(ContainerName, true, true);
            this.CloseContainerModal();
            this.IsCharacterSheetDirty();
        }
    },
    CreateContainer: function (ContainerName, IsDeletable, IsCustomContainer) {
        if (!ContainerName || !ContainerName.trim()) {
            return;
        }
        const CleanName = ContainerName.trim();
        const ListContainer = document.getElementById("CharacterSheetInventoryContainerList");
        if (!ListContainer) {
            return;
        }
        const Existing = ListContainer.querySelector('.InventoryContainer[data-container-name="' + CleanName.toLowerCase() + '"]');
        if (Existing) {
            return;
        }
        const CurrentContainers = ListContainer.querySelectorAll(".InventoryContainer");
        const Index = CurrentContainers.length;
        const CanDelete = (IsDeletable !== undefined) ? IsDeletable : (CleanName.toLowerCase() !== "equipment" && CleanName.toLowerCase() !== "carried");
        const ContainerDiv = document.createElement("div");
        ContainerDiv.className = "InventoryContainer";
        ContainerDiv.setAttribute("data-container-index", Index.toString());
        ContainerDiv.setAttribute("data-container-name", CleanName.toLowerCase());
        if (IsCustomContainer) {
            ContainerDiv.setAttribute("data-custom-container", "true");
        }
        ContainerDiv.innerHTML = `
            <div class="InventoryContainerHeader">
                <div class="InventoryContainerTitle">${CleanName}</div>
                <div class="InventoryContainerControls">
                    ${CanDelete ? `
                    <button type="button" class="Button ButtonSquare ButtonDanger DeleteInventoryContainerButton" title="Delete Container (Hold Shift to discard items)" aria-label="Delete Container">
                        <span class="FunctionIcon FunctionIconDelete" aria-hidden="true"></span>
                    </button>
                    ` : ""}
                </div>
            </div>
            <div class="InventoryContainerStats">
                <div class="InventoryContainerStatItem">Weight: <span class="InventoryContainerWeightValue">0</span> lbs</div>
                <div class="InventoryContainerStatItem">Items: <span class="InventoryContainerCountValue">0</span></div>
            </div>
            <div class="InventoryContainerItems"></div>
            <input type="hidden" name="Containers[${Index}].Name" value="${CleanName}" class="ContainerNameInput" />
            <input type="hidden" name="Containers[${Index}].ID" value="${CleanName.toLowerCase().replace(/\s+/g, "-")}" class="ContainerIDInput" />
        `;
        const TargetColumn = (CleanName.toLowerCase() === "equipment")
            ? (document.getElementById("CharacterSheetInventoryColumnLeft") || ListContainer)
            : (document.getElementById("CharacterSheetInventoryColumnRight") || ListContainer);
        TargetColumn.appendChild(ContainerDiv);
        const TargetSelect = document.getElementById("NewInventoryTargetContainerSelect");
        if (TargetSelect) {
            const OptionExists = Array.from(TargetSelect.options).some((OptionElement) => {
                return OptionElement.value.toLowerCase() === CleanName.toLowerCase();
            });
            if (!OptionExists) {
                const NewOption = document.createElement("option");
                NewOption.value = CleanName;
                NewOption.textContent = CleanName;
                TargetSelect.appendChild(NewOption);
            }
        }
        this.ReindexInventoryContainers();
        this.RecalculateInventoryStats();
        this.RecalculateEquipmentEffects();
        this.IsCharacterSheetDirty();
    },
    DeleteContainer: function (ContainerElement, ShiftHeld) {
        if (!ContainerElement) {
            return;
        }
        const CleanName = (ContainerElement.getAttribute("data-container-name") || "").toLowerCase();
        if (CleanName === "equipment" || CleanName === "carried") {
            return;
        }
        const ItemsList = ContainerElement.querySelectorAll(".InventoryItemEntry");
        if (!ShiftHeld && ItemsList.length > 0) {
            const ListContainer = document.getElementById("CharacterSheetInventoryContainerList");
            let CarriedContainer = ListContainer ? ListContainer.querySelector('.InventoryContainer[data-container-name="carried"]') : null;
            if (!CarriedContainer && ListContainer) {
                this.CreateContainer("Carried", false, false);
                CarriedContainer = ListContainer.querySelector('.InventoryContainer[data-container-name="carried"]');
            }
            if (CarriedContainer) {
                const CarriedItemsWrapper = CarriedContainer.querySelector(".InventoryContainerItems");
                if (CarriedItemsWrapper) {
                    ItemsList.forEach((ItemElement) => {
                        CarriedItemsWrapper.appendChild(ItemElement);
                    });
                }
            }
        }
        const TitleEl = ContainerElement.querySelector(".InventoryContainerTitle");
        const DisplayName = TitleEl ? (TitleEl.textContent || "").trim() : "";
        ContainerElement.remove();
        const TargetSelect = document.getElementById("NewInventoryTargetContainerSelect");
        if (TargetSelect && DisplayName) {
            for (let OptionIndex = 0; OptionIndex < TargetSelect.options.length; OptionIndex++) {
                const OptionItem = TargetSelect.options[OptionIndex];
                if (OptionItem && OptionItem.value.toLowerCase() === DisplayName.toLowerCase()) {
                    TargetSelect.remove(OptionIndex);
                    break;
                }
            }
        }
        this.ReindexInventoryContainers();
        this.RecalculateInventoryStats();
        this.RecalculateEquipmentEffects();
        this.IsCharacterSheetDirty();
    },
    OnAddInventoryItem: function () {
        const NameInput = document.getElementById("NewInventoryItemNameInput");
        const TargetSelect = document.getElementById("NewInventoryTargetContainerSelect");
        if (!NameInput || !NameInput.value.trim()) {
            return;
        }
        const ItemName = NameInput.value.trim();
        const TargetContainer = TargetSelect ? TargetSelect.value : "Equipment";
        this.AddInventoryItem(ItemName, TargetContainer);
        NameInput.value = "";
    },
    AddInventoryItem: function (ItemName, TargetContainerName) {
        if (!ItemName || !ItemName.trim()) {
            return;
        }
        if (!this.EquipmentRulesCache) {
            const AppRef = this;
            void this.LoadEquipmentRules().then(() => {
                AppRef.AddInventoryItem(ItemName, TargetContainerName);
            });
            return;
        }
        const CleanItemName = ItemName.trim();
        const ListContainer = document.getElementById("CharacterSheetInventoryContainerList");
        if (!ListContainer) {
            return;
        }
        const EffectiveContainerName = (TargetContainerName || "Equipment").toLowerCase();
        let TargetContainer = ListContainer.querySelector('.InventoryContainer[data-container-name="' + EffectiveContainerName + '"]');
        if (!TargetContainer) {
            this.CreateContainer(TargetContainerName || "Equipment");
            TargetContainer = ListContainer.querySelector('.InventoryContainer[data-container-name="' + EffectiveContainerName + '"]');
        }
        if (!TargetContainer) {
            return;
        }
        const ItemsWrapper = TargetContainer.querySelector(".InventoryContainerItems");
        if (!ItemsWrapper) {
            return;
        }
        const LowerName = CleanItemName.toLowerCase();
        let ComputedWeight = 1.0;
        if (this.EquipmentRulesCache && this.EquipmentRulesCache.Weights) {
            const Weights = this.EquipmentRulesCache.Weights;
            if (Weights[LowerName] !== undefined) {
                ComputedWeight = Weights[LowerName];
            }
            else {
                for (const [Key, WeightVal] of Object.entries(Weights)) {
                    if (LowerName.includes(Key)) {
                        ComputedWeight = WeightVal;
                        break;
                    }
                }
            }
        }
        const EntryDiv = document.createElement("div");
        EntryDiv.className = "InventoryItemEntry";
        EntryDiv.setAttribute("data-item-name", LowerName);
        EntryDiv.setAttribute("data-item-weight", ComputedWeight.toString());
        EntryDiv.setAttribute("data-item-quantity", "1");
        EntryDiv.innerHTML = `
            <span class="InventoryItemName">${CleanItemName}</span>
            <button type="button" class="Button ButtonSquare ButtonDanger RemoveInventoryItemButton" title="Remove Item" aria-label="Remove Item">
                <span class="FunctionIcon FunctionIconDelete" aria-hidden="true"></span>
            </button>
            <input type="hidden" class="ItemNameInput" value="${CleanItemName}" />
            <input type="hidden" class="ItemWeightInput" value="${ComputedWeight}" />
            <input type="hidden" class="ItemQuantityInput" value="1" />
            <input type="hidden" class="ItemContainerInput" value="${EffectiveContainerName}" />
            <input type="hidden" class="ItemEquippedInput" value="${EffectiveContainerName === "equipment" ? "true" : "false"}" />
        `;
        ItemsWrapper.appendChild(EntryDiv);
        this.ReindexInventoryContainers();
        this.RecalculateInventoryStats();
        this.RecalculateEquipmentEffects();
        this.IsCharacterSheetDirty();
    },
    RemoveInventoryItem: function (ItemEntryElement) {
        if (!ItemEntryElement) {
            return;
        }
        ItemEntryElement.remove();
        this.ReindexInventoryContainers();
        this.RecalculateInventoryStats();
        this.RecalculateEquipmentEffects();
        this.IsCharacterSheetDirty();
    },
    ToggleAttunementSlot: function (SlotElement) {
        if (!SlotElement) {
            return;
        }
        const CurrentlyAttuned = SlotElement.getAttribute("data-attuned") === "true";
        const NextState = !CurrentlyAttuned;
        SlotElement.setAttribute("data-attuned", NextState ? "true" : "false");
        const SlotsContainer = document.getElementById("CharacterSheetAttunementSlots");
        if (SlotsContainer) {
            const ActiveCount = SlotsContainer.querySelectorAll('.AttunementSlotIcon[data-attuned="true"]').length;
            const UsedSlotsInput = document.getElementById("CharacterSheetAttunementUsedSlotsInput");
            if (UsedSlotsInput) {
                UsedSlotsInput.value = ActiveCount.toString();
            }
        }
        this.IsCharacterSheetDirty();
    },
    SetAttunementSlotsTotal: function (TotalCount) {
        const TotalInput = document.getElementById("CharacterSheetAttunementTotalSlotsInput");
        if (TotalInput) {
            TotalInput.value = Math.max(1, parseInt(String(TotalCount), 10) || 3).toString();
        }
        this.RecalculateInventoryStats();
    },
    ReindexInventoryContainers: function () {
        const ListContainer = document.getElementById("CharacterSheetInventoryContainerList");
        if (!ListContainer) {
            return;
        }
        const Containers = ListContainer.querySelectorAll(".InventoryContainer");
        let GlobalItemIndex = 0;
        Containers.forEach((Container, ContainerIndex) => {
            Container.setAttribute("data-container-index", ContainerIndex.toString());
            const CleanName = Container.getAttribute("data-container-name") || "carried";
            const IsEquipment = CleanName === "equipment";
            const NameInput = Container.querySelector(".ContainerNameInput");
            if (NameInput) {
                NameInput.name = "Containers[" + ContainerIndex + "].Name";
            }
            const IDInput = Container.querySelector(".ContainerIDInput");
            if (IDInput) {
                IDInput.name = "Containers[" + ContainerIndex + "].ID";
            }
            const Items = Container.querySelectorAll(".InventoryItemEntry");
            Items.forEach((ItemElement) => {
                const ItemNameInput = ItemElement.querySelector(".ItemNameInput");
                if (ItemNameInput) {
                    ItemNameInput.name = "Inventory[" + GlobalItemIndex + "].Name";
                }
                const ItemWeightInput = ItemElement.querySelector(".ItemWeightInput");
                if (ItemWeightInput) {
                    ItemWeightInput.name = "Inventory[" + GlobalItemIndex + "].WeightPounds";
                }
                const ItemQuantityInput = ItemElement.querySelector(".ItemQuantityInput");
                if (ItemQuantityInput) {
                    ItemQuantityInput.name = "Inventory[" + GlobalItemIndex + "].Quantity";
                }
                const ItemContainerInput = ItemElement.querySelector(".ItemContainerInput");
                if (ItemContainerInput) {
                    ItemContainerInput.name = "Inventory[" + GlobalItemIndex + "].ContainerID";
                    ItemContainerInput.value = CleanName;
                }
                const ItemEquippedInput = ItemElement.querySelector(".ItemEquippedInput");
                if (ItemEquippedInput) {
                    ItemEquippedInput.name = "Inventory[" + GlobalItemIndex + "].IsEquipped";
                    ItemEquippedInput.value = IsEquipment ? "true" : "false";
                }
                GlobalItemIndex++;
            });
        });
    },
    RecalculateInventoryStats: function () {
        if (this.IsCalculationDisabled()) {
            return;
        }
        const ListContainer = document.getElementById("CharacterSheetInventoryContainerList");
        if (!ListContainer) {
            return;
        }
        const StrengthField = document.getElementById("CharacterSheetStrengthInput");
        const StrengthScore = StrengthField ? (parseInt(StrengthField.value, 10) || 10) : 10;
        const CarryingCapacity = StrengthScore * 15;
        let TotalWeightPounds = 0;
        const Containers = ListContainer.querySelectorAll(".InventoryContainer");
        Containers.forEach((Container) => {
            let ContainerWeight = 0;
            let ContainerItemCount = 0;
            const Items = Container.querySelectorAll(".InventoryItemEntry");
            Items.forEach((ItemElement) => {
                const Weight = parseFloat(ItemElement.getAttribute("data-item-weight") || "0") || 0;
                const Quantity = parseInt(ItemElement.getAttribute("data-item-quantity") || "1", 10) || 1;
                ContainerWeight += (Weight * Quantity);
                ContainerItemCount += Quantity;
            });
            TotalWeightPounds += ContainerWeight;
            const WeightSpan = Container.querySelector(".InventoryContainerWeightValue");
            if (WeightSpan) {
                WeightSpan.textContent = (Math.round(ContainerWeight * 10) / 10).toString();
            }
            const CountSpan = Container.querySelector(".InventoryContainerCountValue");
            if (CountSpan) {
                CountSpan.textContent = ContainerItemCount.toString();
            }
        });
        const WeightDisplay = document.getElementById("CharacterSheetCarryingWeightValue");
        if (WeightDisplay) {
            WeightDisplay.textContent = (Math.round(TotalWeightPounds * 10) / 10).toString();
            WeightDisplay.classList.toggle("TextDanger", TotalWeightPounds > CarryingCapacity);
        }
        const CapacityDisplay = document.getElementById("CharacterSheetCarryingCapacityValue");
        if (CapacityDisplay) {
            CapacityDisplay.textContent = CarryingCapacity.toString();
        }
        const BarFill = document.getElementById("CharacterSheetCarryingCapacityBarFill");
        if (BarFill) {
            const Percentage = CarryingCapacity > 0 ? Math.min(100, Math.max(0, (TotalWeightPounds / CarryingCapacity) * 100)) : 0;
            BarFill.style.width = Percentage + "%";
            BarFill.classList.toggle("BarDanger", TotalWeightPounds > CarryingCapacity);
        }
        const TotalSlotsInput = document.getElementById("CharacterSheetAttunementTotalSlotsInput");
        const TotalSlots = TotalSlotsInput ? (parseInt(TotalSlotsInput.value, 10) || 3) : 3;
        const SlotsContainer = document.getElementById("CharacterSheetAttunementSlots");
        if (SlotsContainer) {
            const CurrentIcons = SlotsContainer.querySelectorAll(".AttunementSlotIcon");
            const PreviousStates = [];
            CurrentIcons.forEach((Icon, IconIndex) => {
                PreviousStates[IconIndex] = Icon.getAttribute("data-attuned") === "true";
            });
            SlotsContainer.innerHTML = "";
            let ActiveAttunedCount = 0;
            for (let SlotIndex = 0; SlotIndex < TotalSlots; SlotIndex++) {
                const IsSlotAttuned = PreviousStates[SlotIndex] || false;
                if (IsSlotAttuned) {
                    ActiveAttunedCount++;
                }
                const SlotDiv = document.createElement("div");
                SlotDiv.className = "AttunementSlotIcon";
                SlotDiv.setAttribute("data-slot-index", SlotIndex.toString());
                SlotDiv.setAttribute("data-attuned", IsSlotAttuned ? "true" : "false");
                SlotDiv.innerHTML = `
                    <div class="AttunementSlotBackground"></div>
                    <div class="AttunementSlotForeground"></div>
                `;
                SlotsContainer.appendChild(SlotDiv);
            }
            const UsedSlotsInput = document.getElementById("CharacterSheetAttunementUsedSlotsInput");
            if (UsedSlotsInput) {
                UsedSlotsInput.value = ActiveAttunedCount.toString();
            }
        }
    },
    RecalculateEquipmentEffects: function () {
        if (this.IsCalculationDisabled()) {
            return;
        }
        if (!this.EquipmentRulesCache) {
            const AppRef = this;
            void this.LoadEquipmentRules().then(() => {
                AppRef.RecalculateEquipmentEffects();
            });
            return;
        }
        const ListContainer = document.getElementById("CharacterSheetInventoryContainerList");
        if (!ListContainer) {
            return;
        }
        const EquipmentContainer = ListContainer.querySelector('.InventoryContainer[data-container-name="equipment"]');
        const DexterityField = document.getElementById("CharacterSheetDexterityInput");
        const DexterityScore = DexterityField ? (parseInt(DexterityField.value, 10) || 10) : 10;
        const DexterityModifier = Math.floor((DexterityScore - 10) / 2);
        let EquippedArmorBase = 10;
        let HasEquippedArmor = false;
        let ArmorTypeString = "unarmored";
        let ShieldBonus = 0;
        if (EquipmentContainer) {
            const Items = EquipmentContainer.querySelectorAll(".InventoryItemEntry");
            const ArmorsData = (this.EquipmentRulesCache && this.EquipmentRulesCache.Armors) ? this.EquipmentRulesCache.Armors : {};
            Items.forEach((ItemElement) => {
                const ItemName = (ItemElement.getAttribute("data-item-name") || "").toLowerCase().trim();
                const ItemType = (ItemElement.getAttribute("data-item-type") || "").toLowerCase().trim();
                let ArmorMatch = null;
                if (ArmorsData[ItemName]) {
                    ArmorMatch = ArmorsData[ItemName] ?? null;
                }
                else {
                    for (const ArmorKey in ArmorsData) {
                        if (ItemName.includes(ArmorKey) || ArmorKey.includes(ItemName)) {
                            ArmorMatch = ArmorsData[ArmorKey] ?? null;
                            break;
                        }
                    }
                }
                if (ArmorMatch) {
                    if (ArmorMatch.ArmorType === "shield") {
                        ShieldBonus += ArmorMatch.BaseAC || 2;
                    }
                    else {
                        EquippedArmorBase = ArmorMatch.BaseAC;
                        ArmorTypeString = ArmorMatch.ArmorType;
                        HasEquippedArmor = true;
                    }
                }
                else if (ItemType === "shield" || ItemName.includes("shield")) {
                    ShieldBonus += 2;
                }
            });
        }
        let EffectiveDexterityBonus = DexterityModifier;
        if (ArmorTypeString === "heavy") {
            EffectiveDexterityBonus = 0;
        }
        else if (ArmorTypeString === "medium") {
            EffectiveDexterityBonus = Math.min(2, Math.max(0, DexterityModifier));
        }
        let UnarmoredAbilityBonus = 0;
        let FlatACBonusSum = 0;
        const FeaturesDataInput = document.getElementById("CharacterSheetFeaturesDataInput");
        if (FeaturesDataInput && FeaturesDataInput.value) {
            try {
                const FeaturesList = JSON.parse(FeaturesDataInput.value);
                for (let FeatureIndex = 0; FeatureIndex < FeaturesList.length; FeatureIndex += 1) {
                    const FeatureEntry = FeaturesList[FeatureIndex];
                    if (!FeatureEntry || FeatureEntry.IsEnabled === false) {
                        continue;
                    }
                    const Modifiers = FeatureEntry.Modifiers || [];
                    for (let ModIndex = 0; ModIndex < Modifiers.length; ModIndex += 1) {
                        const ModifierItem = Modifiers[ModIndex];
                        if (!ModifierItem || ModifierItem.IsActive === false) {
                            continue;
                        }
                        const SubTypeString = (ModifierItem.ModifierSubType || "").toLowerCase();
                        const TypeString = (ModifierItem.ModifierType || "").toLowerCase();
                        const StringValueText = (ModifierItem.StringValue || "").toLowerCase();
                        if (!HasEquippedArmor && (SubTypeString.includes("unarmored") || TypeString.includes("unarmored")) && StringValueText) {
                            const AbilityCapitalized = StringValueText.charAt(0).toUpperCase() + StringValueText.slice(1);
                            const AbilityField = document.getElementById(`CharacterSheet${AbilityCapitalized}Input`);
                            if (AbilityField) {
                                const AbilityScore = parseInt(AbilityField.value, 10) || 10;
                                UnarmoredAbilityBonus += Math.floor((AbilityScore - 10) / 2);
                            }
                        }
                        else if ((SubTypeString === "armor-class" || SubTypeString === "ac") && TypeString === "bonus" && ModifierItem.Value) {
                            FlatACBonusSum += ModifierItem.Value;
                        }
                    }
                }
            }
            catch {
                void 0;
            }
        }
        const CalculatedArmorClass = EquippedArmorBase + EffectiveDexterityBonus + ShieldBonus + UnarmoredAbilityBonus + FlatACBonusSum;
        const ArmorClassDisplay = document.getElementById("CharacterSheetArmorClassInput");
        if (ArmorClassDisplay) {
            ArmorClassDisplay.value = CalculatedArmorClass.toString();
        }
        const ArmorClassHidden = document.getElementById("CharacterSheetArmorClassHiddenInput");
        if (ArmorClassHidden) {
            ArmorClassHidden.value = CalculatedArmorClass.toString();
        }
    },
    TriggerSystemPanic: function (PanicMessage, ErrorCode) {
        SystemDebugger.Log("DEBUG", "System Panic Triggered: ErrorCode=" + (ErrorCode || "") + ", Message=" + (PanicMessage || ""));
        if (PanicMessage) {
            const PanicMessageEl = document.getElementById("SystemPanicMessage");
            if (PanicMessageEl) {
                PanicMessageEl.textContent = PanicMessage;
            }
        }
        if (ErrorCode) {
            const PanicCodeEl = document.getElementById("SystemPanicCodeValue");
            if (PanicCodeEl) {
                PanicCodeEl.textContent = ErrorCode;
            }
        }
        document.getElementById("SystemPanicModalContainer")?.classList.remove("HiddenElement");
        const DesktopContainer = document.getElementById("DesktopContainer");
        if (DesktopContainer) {
            DesktopContainer.style.pointerEvents = "none";
        }
        if (typeof SystemAudioFeedback !== "undefined") {
            SystemAudioFeedback.PlaySystemBell(440, 0.4);
        }
    }
};
window.DesktopApplication = DesktopApplication;
document.addEventListener("DOMContentLoaded", function () {
    DesktopApplication.Initialize();
});
//# sourceMappingURL=DesktopApplication.js.map