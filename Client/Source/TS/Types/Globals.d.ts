interface HTMXRequestObject {
    action: string;
    credentials?: RequestCredentials;
    mode?: RequestMode;
}

interface HTMXConfigRequestDetail {
    ctx?: {
        request?: HTMXRequestObject;
    };
}

interface HTMXConfig {
    mode?: RequestMode;
}

interface HTMXNamespace {
    config?: HTMXConfig;
    onLoad?: (Callback: () => void) => void;
    process?: (Target: Element) => void;
    trigger?: (Target: Element | string, EventName: string, Detail?: Record<string, unknown>) => void;
    ajax?: (Method: string, URL: string, Options?: Record<string, unknown>) => void;
}

interface WindowOpenConfig {
    ID: string;
    Title: string;
    Width?: number;
    Height?: number;
    MinWidth?: number;
    MinHeight?: number;
    Left?: number;
    Top?: number;
    ContentHTML?: string;
    ContentURL?: string | null;
    BypassPlacement?: boolean;
    ExactPlacement?: boolean;
    IsResizable?: boolean;
    IsFullscreenWindow?: boolean;
    SizePercent?: number;
    IsModal?: boolean;
    KillOnClose?: boolean;
}

interface WindowManagerAPI {
    OpenWindow: (Config: WindowOpenConfig) => void;
    CloseWindow?: (WindowID: string) => void;
    ResetWindowManager?: () => void;
    RestoreWindow?: (WindowID: string) => void;
    MinimizeWindow?: (WindowID: string) => void;
    TogglePinWindow?: (WindowID: string) => void;
    FocusWindow?: (WindowID: string) => void;
    LowerWindow?: (WindowID: string) => void;
    DeleteWindow?: () => void;
    SetWindowTitle?: (WindowID: string, Title: string) => void;
    LoadWindowContent?: (WindowID: string, ContentURL: string) => void;
    PrefetchWindowContent?: (URLString: string, CacheResult?: boolean) => Promise<string | null>;
    PrefetchWindowShells?: (URLs: string[]) => Promise<void>;
    ClearWindowShellCache?: () => void;
    IsCacheableWindowShell?: (URLString: string) => boolean;
    StaticWindowShellURLs?: string[];
    OnDesktopResize?: () => void;
    IsPlacementActive?: boolean;
    JustFinishedPlacement?: boolean;
    IsDraggingWindow?: boolean;
    JustFinishedDragging?: boolean;
    LastActiveClientWindow?: string | null;
    ActiveWindow?: string | null;
    Windows?: Record<string, WindowOpenConfig>;
}

interface VanillaTiltSettings {
    reverse?: boolean;
    max?: number;
    perspective?: number;
    speed?: number;
    easing?: string;
    scale?: number;
    "full-page-listening"?: boolean;
    reset?: boolean;
}

interface VanillaTiltValues {
    tiltX: string;
    tiltY: string;
    percentageX: number;
    percentageY: number;
}

declare class VanillaTilt {
    protected element: HTMLElement;
    protected settings: VanillaTiltSettings;
    protected event: Event | null;
    constructor(Element: HTMLElement, Settings?: VanillaTiltSettings);
    protected getValues(): VanillaTiltValues;
    protected updateElementPosition(): void;
    protected onDeviceOrientation(EventObject: DeviceOrientationEvent): void;
    protected setTransition(): void;
    protected update(): void;
    protected onMouseMove(EventObject: MouseEvent): void;
    protected onMouseEnter(EventObject: MouseEvent): void;
    protected onMouseLeave(): void;
    public destroy(): void;
}

interface SanitizerConfig {
    elements?: string[];
    removeElements?: string[];
    replaceWithChildrenElements?: string[];
    attributes?: string[];
    removeAttributes?: string[];
}

declare class Sanitizer {
    constructor(Configuration?: SanitizerConfig);
}

interface SetHTMLOptions {
    sanitizer?: Sanitizer | SanitizerConfig;
}

interface Element {
    setHTML?: (HTMLString: string, Options?: SetHTMLOptions) => void;
}

interface SystemDebuggerAPI {
    Log: (Level: string, Message: string) => void;
}

interface NetworkClientAPI {
    GetBaseURL: () => string;
    IsExternalURL: (TargetURL: string) => boolean;
    IsCrossOrigin: () => boolean;
    BuildURL: (Path: string) => string;
    Fetch: (Path: string, Options?: RequestInit) => Promise<Response>;
    Initialize: () => void;
}

interface HTMLSanitizerAPI {
    ContentSanitizer: Sanitizer | null;
    GetSanitizer: () => Sanitizer | null;
    SetHTML: (TargetElement: Element | null, HTMLString: string) => void;
}

interface SystemAudioFeedbackAPI {
    AudioContextInstance: AudioContext | null;
    FloppySeekIntervalID: number | null;
    Initialize: () => void;
    GetAudioContext: () => AudioContext | null;
    PlaySystemBell: (Frequency?: number, Duration?: number) => void;
    PlayMechanicalClick: () => void;
    PlayFloppySeek: () => void;
    StopFloppySeek: () => void;
}

interface WorkstationTiltManagerAPI {
    TiltInstance: VanillaTilt | null;
    Initialize: () => void;
    DisableMotion: () => void;
    EnableMotion: () => void;
}

interface ImageViewerManagerAPI {
    ViewImage: (FileID: string, FileName: string) => void;
    ViewDirectURL: (ImageURL: string, TitleText: string) => void;
}

interface MediaPlayerManagerAPI {
    PlayFile: (FileID: string, FileName: string) => void;
    PlayAudioFile: (FileID: string, FileName: string) => void;
    OpenAudioPlayer: (FileName: string, StreamURL: string, FileID: string) => void;
    PlayVideoFile: (FileID: string, FileName: string) => void;
    OpenVideoPlayer: (FileName: string, StreamURL: string, FileID: string) => void;
}

interface FileSharedEventDetail {
    FileID: string;
    FileName?: string;
}

interface TemporalPlainDate {
    subtract(DurationLike: { years?: number; months?: number; days?: number }): TemporalPlainDate;
    toLocaleString(Locales?: string, Options?: Intl.DateTimeFormatOptions): string;
}

interface TemporalZonedDateTime {
    readonly hour: number;
    readonly minute: number;
    toPlainDate(): TemporalPlainDate;
}

interface TemporalNamespace {
    PlainDate: {
        new(...Args: never[]): TemporalPlainDate;
        prototype: TemporalPlainDate;
    };
    Now: {
        zonedDateTimeISO(TimeZone?: string): TemporalZonedDateTime;
    };
}

declare var Temporal: TemporalNamespace | undefined;

interface DesktopApplicationSubset {
    OpenMailWindow?: () => void;
    OpenEditFeatureWindow?: (FeatureName: string) => void;
    OpenApplicationLauncherWindow?: () => void;
    OpenCharacterSheetWindow?: (CharacterName: string | null, CharacterID: string) => void;
    ShowGuildMembershipWarning?: () => void;
    CloseSystemConfirmation?: () => void;
    ContextMenuTargetWindow?: HTMLElement | null;
    PendingSystemAction?: string | null;
    RecalculateArmorClass?: () => void;
    IsCharacterSheetDirty?: () => void;
    CloseLaunchpadSubmenus?: () => void;
    ZoomIntoScreen?: () => void;
    InitializeAutoResize?: (Container: HTMLElement) => void;
    InitializeAbilitiesTab?: (Container: HTMLElement) => void;
    InitializeInventoryTab?: (Container: HTMLElement) => void;
    InitializeCharacterBaseline?: () => void;
    ResizeCharacterSortSelect?: () => void;
}

interface CharacterSheetFuzzySearchSubset {
    AddTagToContainer: (Container: Element, Category: string, Name: string, SourceType: string | null, SourceName: string, LevelRequirement: number | null, IsManual: boolean) => void;
}

interface CompendiumManagerSubset {
    ActiveCategory?: string;
    MatchesRollRange: (RollValue: number, RangeString: string) => boolean;
    OpenEntity?: (Category: string, Name: string, Source?: string) => void;
    SwitchCategory?: (Category: string, SkipHistory?: boolean) => Promise<void>;
    RollTableElement?: (TableEl: Element, RollExpr: string, DiceHeader: Element) => void;
    RollDiceButton?: (DiceBtn: Element) => void;
    GetVisibleColumnKeys?: (Category: string) => string[];
    ToggleColumnVisibility?: (ColumnKey: string) => void;
}

interface MGT2ERendererSubset {
    EscapeHTML: (Value: unknown) => string;
    NormalizeRecord: (Record: Record<string, unknown>) => Record<string, unknown>;
    RenderVehicleStatblock: (Record: Record<string, unknown>) => string;
    SyncSourceBadgeWidths: (Container: HTMLElement | null) => void;
    RenderStatblockHeader: (Title: string, Subtitle: string, Source: string, Page?: number | string) => string;
    RenderEntries: (Entries: unknown[]) => string;
    RenderArtworkGrid: (MediaList: unknown[]) => string;
    RenderStatblock: (Category: string, Record: Record<string, unknown> | null, ActiveTab: string | null) => string;
    GetTabsForRecord: (Category: string, Record: Record<string, unknown> | null) => { Key: string; Label: string }[];
    GenerateRandomUwp: () => string;
    DecodeUwpString: (RawInput: string) => string;
}

interface RulesDataStoreManagerSubset {
    DataStore: Record<string, unknown> | null;
    ClearCache?: () => void;
    Preload?: () => Promise<unknown>;
    Is5EToolsFeature: (FeatureName: string) => boolean;
    FindCanonicalMatch: (CategoryOrCandidates: string | string[], Query: string) => string | null;
    FindSuggestions: (CategoryOrCandidates: string | string[], Query: string, Limit?: number) => string[];
    GetSubclassesForClass: (ClassName: string) => string[];
    GetSpeciesTraits: (SpeciesName: string) => string[];
    GetBackgroundFeatures: (BackgroundName: string) => string[];
    GetClassFeatures: (ClassName: string, ClassLevel: string | number, SubclassName?: string) => string[];
}

interface Window {
    htmx?: HTMXNamespace;
    webkitAudioContext?: typeof AudioContext;
    SystemDebugger?: SystemDebuggerAPI;
    NetworkClient?: NetworkClientAPI;
    HTMLSanitizer?: HTMLSanitizerAPI;
    SystemAudioFeedback?: SystemAudioFeedbackAPI;
    WorkstationMotion?: WorkstationTiltManagerAPI;
    ImageViewer?: ImageViewerManagerAPI;
    MediaPlayer?: MediaPlayerManagerAPI;
    WindowManager?: WindowManagerAPI & { CloseWindow?: (WindowID: string) => void };
    DesktopMonitor?: unknown;
    SystemBoot?: unknown;
    RulesDataStore?: RulesDataStoreManagerSubset;
    FeatureEditor?: unknown;
    ContractGenerator?: unknown;
    MailComposer?: unknown;
    VehicleDesigner?: unknown;
    MGT2EBookReader?: unknown;
    MGT2EHover?: unknown;
    MGT2EListFilter?: { GetColumnsForCategory?: (Category: string) => { Key: string; Label: string }[] };
    DesktopApplication?: DesktopApplicationSubset;
    CharacterSheetFuzzySearch?: CharacterSheetFuzzySearchSubset;
    CompendiumManager?: CompendiumManagerSubset;
    MGT2ERenderer?: MGT2ERendererSubset;
}

declare var htmx: HTMXNamespace | undefined;
declare var SystemDebugger: SystemDebuggerAPI;
declare var NetworkClient: NetworkClientAPI;
declare var HTMLSanitizer: HTMLSanitizerAPI;
declare var SystemAudioFeedback: SystemAudioFeedbackAPI;
declare var WindowManager: WindowManagerAPI & { CloseWindow?: (WindowID: string) => void };
declare var DesktopApplication: DesktopApplicationSubset | undefined;
declare var DesktopMonitor: { UpdateClockHands?: () => void } | undefined;
declare var SystemBoot: {
    IsDesktopUnlocked?: boolean;
    CurrentAuthenticatedUsername?: string | null;
    CurrentAuthenticatedRole?: string | null;
    CurrentAuthenticatedRoles?: string[];
    CurrentAuthenticatedIsInGuild?: boolean;
    CurrentDiscordInviteURL?: string | null;
    RestartSystem?: () => void;
    ExitToTeletype?: () => void;
} | undefined;
declare var WorkstationMotion: WorkstationTiltManagerAPI;
declare var FeatureEditor: { LoadFeature?: (FeatureName: string) => void } | undefined;
declare var VehicleDesigner: { Initialize?: (Container: HTMLElement) => void } | undefined;
declare var ContractGenerator: { Initialize?: (Container: HTMLElement) => void; MountInlineWidget?: (Host: Element | null) => Promise<void> } | undefined;
declare var RulesDataStore: RulesDataStoreManagerSubset | undefined;
declare var CharacterSheetFuzzySearch: (CharacterSheetFuzzySearchSubset & { InitializeAllTagContainers?: (Container: HTMLElement) => void }) | undefined;
declare var CompendiumManager: (CompendiumManagerSubset & { Initialize?: (Container: HTMLElement) => void }) | undefined;
declare var MGT2ERenderer: MGT2ERendererSubset;
