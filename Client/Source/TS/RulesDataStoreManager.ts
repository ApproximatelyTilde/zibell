import { CompendiumCache } from "./CompendiumCacheManager.js";

interface RulesDataStorePayload {
    Features?: string[];
    SpeciesFeaturesMap?: Record<string, string[]>;
    BackgroundFeaturesMap?: Record<string, string[]>;
    ClassSubclassesMap?: Record<string, string[]>;
    ClassFeaturesMap?: Record<string, Record<string, string[]>>;
    SubclassFeaturesMap?: Record<string, Record<string, string[]>>;
    [CategoryName: string]: unknown;
}

interface ScoredMatchEntry {
    Candidate: string;
    Score: number;
}

export const RulesDataStore = {
    DataStore                  : null as RulesDataStorePayload | null,
    IsLoading                  : false,
    LoadPromise                : null as Promise<RulesDataStorePayload | null> | null,
    CacheExpirationMilliseconds: 604800000,
    CacheDataKey               : "RulesDataStoreDND5E_v2",
    CacheTimestampKey          : "RulesDataStoreDND5ETimestamp_v2",

    Initialize(): void {
        window.RulesDataStore = this;
        const IsHardReload           = Boolean(document.querySelector('meta[name="ClientHardReload"]'));
        if (IsHardReload) {
            this.ClearCache();
        }
    },

    ClearCache(): void {
        try {
            localStorage.removeItem(this.CacheDataKey);
            localStorage.removeItem(this.CacheTimestampKey);
        } catch {
        }

        void CompendiumCache.ClearCache();
        this.DataStore   = null;
        this.LoadPromise = null;
    },

    Preload(): Promise<RulesDataStorePayload | null> {
        if (this.DataStore) {
            return Promise.resolve(this.DataStore);
        }

        if (this.LoadPromise) {
            return this.LoadPromise;
        }

        this.IsLoading   = true;
        this.LoadPromise = CompendiumCache.GetJSON<RulesDataStorePayload>("DND5E/RulesDataStore.json")
            .then((LoadedDataStore: RulesDataStorePayload | null) => {
                this.IsLoading = false;
                if (!LoadedDataStore) {
                    this.LoadPromise = null;
                    return null;
                }

                this.DataStore = LoadedDataStore;
                if (typeof SystemDebugger !== "undefined") {
                    SystemDebugger.Log("DEBUG", "Rules Data Store Loaded via Compendium Cache");
                }

                return this.DataStore;
            })
            .catch((FetchError: Error) => {
                this.IsLoading   = false;
                this.LoadPromise = null;
                if (typeof SystemDebugger !== "undefined") {
                    SystemDebugger.Log("DEBUG", `Rules Data Store Fetch Failed: ${FetchError.message}`);
                }

                return null;
            });

        return this.LoadPromise;
    },

    GetCategoryCandidates(CategoryName: string): string[] {
        if (!this.DataStore) {
            return [];
        }

        const CategoryCandidates = this.DataStore[CategoryName];
        if (Array.isArray(CategoryCandidates)) {
            return CategoryCandidates as string[];
        }

        return [];
    },

    GetSpeciesTraits(SpeciesName: string): string[] {
        if ((!this.DataStore) || (!SpeciesName)) {
            return [];
        }

        const CleanKey   = SpeciesName.trim().toLowerCase();
        const SpeciesMap = this.DataStore.SpeciesFeaturesMap ?? {};
        return SpeciesMap[CleanKey] ?? [];
    },

    GetBackgroundFeatures(BackgroundName: string): string[] {
        if ((!this.DataStore) || (!BackgroundName)) {
            return [];
        }

        const CleanKey      = BackgroundName.trim().toLowerCase();
        const BackgroundMap = this.DataStore.BackgroundFeaturesMap ?? {};
        return BackgroundMap[CleanKey] ?? [];
    },

    GetSubclassesForClass(ClassName: string): string[] {
        if ((!this.DataStore) || (!ClassName)) {
            return [];
        }

        const CleanKey      = ClassName.trim().toLowerCase();
        const SubclassesMap = this.DataStore.ClassSubclassesMap ?? {};
        return SubclassesMap[CleanKey] ?? [];
    },

    IsGenericProgressionFeature(FeatureName: string): boolean {
        if (!FeatureName) {
            return false;
        }

        const CleanName               = FeatureName.trim().toLowerCase();
        const GenericProgressionNames = [
            "ability score improvement",
            "ability score increase",
            "epic boon",
            "epic boon feat",
            "subclass feature"
        ];
        if (GenericProgressionNames.includes(CleanName)) {
            return true;
        }

        if (CleanName.endsWith("subclass")) {
            return true;
        }

        if (CleanName.endsWith("feature") && (CleanName.includes("subclass") || CleanName.includes("tradition") || CleanName.includes("archetype") || CleanName.includes("domain") || CleanName.includes("college") || CleanName.includes("circle") || CleanName.includes("oath") || CleanName.includes("origin") || CleanName.includes("patron") || CleanName.includes("path"))) {
            return true;
        }

        if (CleanName.includes("improvement") || CleanName.includes("improvements")) {
            return true;
        }

        return false;
    },

    GetClassFeatures(ClassName: string, ClassLevel: string | number, SubclassName?: string): string[] {
        if ((!this.DataStore) || (!ClassName)) {
            return [];
        }

        const CleanClassKey    = ClassName.trim().toLowerCase();
        const LevelNumber      = parseInt(String(ClassLevel), 10) || 1;
        const ClassFeaturesMap = this.DataStore.ClassFeaturesMap ?? {};
        const LevelMap         = ClassFeaturesMap[CleanClassKey] ?? {};
        const ResultFeatures: string[] = [];

        for (let LevelIndex = 1; LevelIndex <= LevelNumber; LevelIndex += 1) {
            const LevelKey         = LevelIndex.toString();
            const FeaturesForLevel = LevelMap[LevelKey] ?? [];
            for (const FeatureName of FeaturesForLevel) {
                if ((!this.IsGenericProgressionFeature(FeatureName)) && (!ResultFeatures.includes(FeatureName))) {
                    ResultFeatures.push(FeatureName);
                }
            }
        }

        if (SubclassName) {
            const CleanSubclassKey    = SubclassName.trim().toLowerCase();
            const SubclassFeaturesMap = this.DataStore.SubclassFeaturesMap ?? {};
            let TargetSubclassMap     = SubclassFeaturesMap[`${CleanClassKey}:${CleanSubclassKey}`];
            if (!TargetSubclassMap) {
                const AllSubclasses = this.GetSubclassesForClass(ClassName);
                for (const CandidateName of AllSubclasses) {
                    if (CandidateName.toLowerCase() === CleanSubclassKey) {
                        TargetSubclassMap = SubclassFeaturesMap[`${CleanClassKey}:${CandidateName.toLowerCase()}`];
                        break;
                    }
                }
            }

            if (TargetSubclassMap) {
                for (let LevelIndex = 1; LevelIndex <= LevelNumber; LevelIndex += 1) {
                    const LevelKey                 = LevelIndex.toString();
                    const SubclassFeaturesForLevel = TargetSubclassMap[LevelKey] ?? [];
                    for (const FeatureName of SubclassFeaturesForLevel) {
                        if ((!this.IsGenericProgressionFeature(FeatureName)) && (!ResultFeatures.includes(FeatureName))) {
                            ResultFeatures.push(FeatureName);
                        }
                    }
                }
            }
        }

        return ResultFeatures;
    },

    Is5EToolsFeature(FeatureName: string): boolean {
        if ((!this.DataStore) || (!FeatureName)) {
            return false;
        }

        const CleanName   = FeatureName.trim().toLowerCase();
        const AllFeatures = this.DataStore.Features ?? [];
        return AllFeatures.some((Candidate: string) => Candidate.toLowerCase() === CleanName);
    },

    FindCanonicalMatch(CategoryNameOrCandidates: string | string[], QueryString: string): string | null {
        if (!QueryString) {
            return null;
        }

        const CleanQuery = QueryString.trim().toLowerCase();
        if (!CleanQuery) {
            return null;
        }

        const Candidates = Array.isArray(CategoryNameOrCandidates) ? CategoryNameOrCandidates : this.GetCategoryCandidates(CategoryNameOrCandidates);
        for (const Candidate of Candidates) {
            if (Candidate.toLowerCase() === CleanQuery) {
                return Candidate;
            }
        }

        return null;
    },

    CalculateLevenshteinDistance(FirstString: string, SecondString: string): number {
        const FirstLength  = FirstString.length;
        const SecondLength = SecondString.length;
        if (FirstLength === 0) {
            return SecondLength;
        }

        if (SecondLength === 0) {
            return FirstLength;
        }

        const Matrix: number[][] = [];
        for (let RowIndex = 0; RowIndex <= FirstLength; RowIndex += 1) {
            Matrix[RowIndex] = [RowIndex];
        }

        const FirstRow = Matrix[0];
        if (FirstRow) {
            for (let ColumnIndex = 0; ColumnIndex <= SecondLength; ColumnIndex += 1) {
                FirstRow[ColumnIndex] = ColumnIndex;
            }
        }

        for (let RowIndex = 1; RowIndex <= FirstLength; RowIndex += 1) {
            const CurrentRow  = Matrix[RowIndex];
            const PreviousRow = Matrix[RowIndex - 1];
            if ((!CurrentRow) || (!PreviousRow)) {
                continue;
            }

            for (let ColumnIndex = 1; ColumnIndex <= SecondLength; ColumnIndex += 1) {
                const Cost              = (FirstString[RowIndex - 1] === SecondString[ColumnIndex - 1]) ? 0 : 1;
                const DeleteCost        = (PreviousRow[ColumnIndex] ?? 0) + 1;
                const InsertCost        = (CurrentRow[ColumnIndex - 1] ?? 0) + 1;
                const ReplaceCost       = (PreviousRow[ColumnIndex - 1] ?? 0) + Cost;
                CurrentRow[ColumnIndex] = Math.min(DeleteCost, InsertCost, ReplaceCost);
            }
        }

        return Matrix[FirstLength]?.[SecondLength] ?? Math.max(FirstLength, SecondLength);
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
            return 0.8;
        }

        const MaximumLength = Math.max(NormalizedQuery.length, NormalizedCandidate.length);
        if (MaximumLength === 0) {
            return 1.0;
        }

        const EditDistance = this.CalculateLevenshteinDistance(NormalizedQuery, NormalizedCandidate);
        return 1.0 - (EditDistance / MaximumLength);
    },

    FindSuggestions(CategoryNameOrCandidates: string | string[], QueryString: string, MaximumResults = 3): string[] {
        if (!QueryString) {
            return [];
        }

        const CleanQuery = QueryString.trim();
        if (CleanQuery.length < 2) {
            return [];
        }

        const ExactMatch = this.FindCanonicalMatch(CategoryNameOrCandidates, CleanQuery);
        if (ExactMatch && (ExactMatch === CleanQuery)) {
            return [];
        }

        const Candidates = Array.isArray(CategoryNameOrCandidates) ? CategoryNameOrCandidates : this.GetCategoryCandidates(CategoryNameOrCandidates);
        const ScoredMatches: ScoredMatchEntry[] = [];
        for (const Candidate of Candidates) {
            const Score = this.CalculateSimilarityScore(CleanQuery, Candidate);
            if (Score >= 0.6) {
                ScoredMatches.push({ Candidate, Score });
            }
        }

        ScoredMatches.sort((FirstMatch: ScoredMatchEntry, SecondMatch: ScoredMatchEntry) => SecondMatch.Score - FirstMatch.Score);
        return ScoredMatches.slice(0, MaximumResults).map((Entry: ScoredMatchEntry) => Entry.Candidate);
    }
};

document.addEventListener("DOMContentLoaded", () => {
    RulesDataStore.Initialize();
});
