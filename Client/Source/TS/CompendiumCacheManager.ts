interface CompendiumManifestPayload {
    GeneratedAt?: number;
    Files?: Record<string, string>;
}

interface CompendiumCacheEntry {
    Key: string;
    Hash: string;
    Data: unknown;
    Timestamp: number;
}

const COMPENDIUM_DATABASE_NAME: string = "ZibellCompendiumCache";
const COMPENDIUM_DATABASE_VERSION: number = 1;
const COMPENDIUM_STORE_NAME: string = "Entries";
const COMPENDIUM_BASE_URL: string = "/CompendiumData";

export const CompendiumCache = {
    DatabasePromise: null as Promise<IDBDatabase | null> | null,
    Manifest: null as CompendiumManifestPayload | null,
    ManifestPromise: null as Promise<CompendiumManifestPayload | null> | null,
    MemoryFallback: new Map<string, CompendiumCacheEntry>(),

    Initialize(): void {
        (window as unknown as Record<string, unknown>).CompendiumCache = this;
        const IsHardReload = Boolean(document.querySelector('meta[name="ClientHardReload"]'));
        if (IsHardReload) {
            void this.ClearCache();
        }
    },

    OpenDatabase(): Promise<IDBDatabase | null> {
        if (this.DatabasePromise) {
            return this.DatabasePromise;
        }

        if (typeof indexedDB === "undefined") {
            this.DatabasePromise = Promise.resolve(null);
            return this.DatabasePromise;
        }

        this.DatabasePromise = new Promise<IDBDatabase | null>((Resolve) => {
            try {
                const OpenRequest = indexedDB.open(COMPENDIUM_DATABASE_NAME, COMPENDIUM_DATABASE_VERSION);
                OpenRequest.onupgradeneeded = (): void => {
                    const Database = OpenRequest.result;
                    if (!Database.objectStoreNames.contains(COMPENDIUM_STORE_NAME)) {
                        Database.createObjectStore(COMPENDIUM_STORE_NAME, { keyPath: "Key" });
                    }
                };
                OpenRequest.onsuccess = (): void => {
                    Resolve(OpenRequest.result);
                };
                OpenRequest.onerror = (): void => {
                    Resolve(null);
                };
            } catch {
                Resolve(null);
            }
        });

        return this.DatabasePromise;
    },

    async ReadEntry(CacheKey: string): Promise<CompendiumCacheEntry | null> {
        const MemoryEntry = this.MemoryFallback.get(CacheKey);
        if (MemoryEntry) {
            return MemoryEntry;
        }

        const Database = await this.OpenDatabase();
        if (!Database) {
            return null;
        }

        return new Promise<CompendiumCacheEntry | null>((Resolve) => {
            try {
                const Transaction = Database.transaction(COMPENDIUM_STORE_NAME, "readonly");
                const ObjectStore = Transaction.objectStore(COMPENDIUM_STORE_NAME);
                const GetRequest = ObjectStore.get(CacheKey);
                GetRequest.onsuccess = (): void => {
                    const Result = GetRequest.result as CompendiumCacheEntry | undefined;
                    Resolve(Result ?? null);
                };
                GetRequest.onerror = (): void => {
                    Resolve(null);
                };
            } catch {
                Resolve(null);
            }
        });
    },

    async WriteEntry(Entry: CompendiumCacheEntry): Promise<void> {
        this.MemoryFallback.set(Entry.Key, Entry);
        const Database = await this.OpenDatabase();
        if (!Database) {
            return;
        }

        await new Promise<void>((Resolve) => {
            try {
                const Transaction = Database.transaction(COMPENDIUM_STORE_NAME, "readwrite");
                const ObjectStore = Transaction.objectStore(COMPENDIUM_STORE_NAME);
                const PutRequest = ObjectStore.put(Entry);
                PutRequest.onsuccess = (): void => {
                    Resolve();
                };
                PutRequest.onerror = (): void => {
                    Resolve();
                };
            } catch {
                Resolve();
            }
        });
    },

    async ClearCache(): Promise<void> {
        this.MemoryFallback.clear();
        this.Manifest = null;
        this.ManifestPromise = null;
        const Database = await this.OpenDatabase();
        if (!Database) {
            return;
        }

        await new Promise<void>((Resolve) => {
            try {
                const Transaction = Database.transaction(COMPENDIUM_STORE_NAME, "readwrite");
                const ObjectStore = Transaction.objectStore(COMPENDIUM_STORE_NAME);
                const ClearRequest = ObjectStore.clear();
                ClearRequest.onsuccess = (): void => {
                    Resolve();
                };
                ClearRequest.onerror = (): void => {
                    Resolve();
                };
            } catch {
                Resolve();
            }
        });
    },

    async LoadManifest(ForceRefresh: boolean = false): Promise<CompendiumManifestPayload | null> {
        if ((!ForceRefresh) && this.Manifest) {
            return this.Manifest;
        }

        if ((!ForceRefresh) && this.ManifestPromise) {
            return this.ManifestPromise;
        }

        this.ManifestPromise = window.fetch(`${COMPENDIUM_BASE_URL}/Manifest.json`, {
            credentials: "include",
            cache: ForceRefresh ? "reload" : "no-cache"
        })
            .then(async (ResponseObject): Promise<CompendiumManifestPayload | null> => {
                if (!ResponseObject.ok) {
                    return null;
                }

                const Payload = (await ResponseObject.json()) as CompendiumManifestPayload;
                this.Manifest = Payload;
                return Payload;
            })
            .catch((): null => {
                this.ManifestPromise = null;
                return null;
            });

        return this.ManifestPromise;
    },

    ResolveCategoryName(Category: string): string {
        const AliasMap: Record<string, string> = {
            gear      : "Items",
            items     : "Items",
            careers   : "Careers",
            skills    : "Skills",
            spacecraft: "Starships",
            starships : "Starships",
            ships     : "Starships",
            vehicles  : "Vehicles",
            robots    : "Robots",
            species   : "Species",
            rules     : "Rules",
            psionics  : "Psionics",
            bestiary  : "Bestiary",
            tables    : "Tables",
            worlds    : "Worlds"
        };
        const Key = Category.trim().toLowerCase();
        return AliasMap[Key] ?? Category.trim();
    },

    async GetJSON<T>(RelativePath: string): Promise<T | null> {
        const CleanedPath = RelativePath.replace(/^\/+/, "");
        const Manifest = await this.LoadManifest(false);
        const ExpectedHash = Manifest?.Files?.[CleanedPath] ?? "";
        if (ExpectedHash) {
            const CachedEntry = await this.ReadEntry(CleanedPath);
            if (CachedEntry && (CachedEntry.Hash === ExpectedHash)) {
                return CachedEntry.Data as T;
            }
        }

        const VersionSuffix = ExpectedHash ? `?v=${encodeURIComponent(ExpectedHash)}` : "";
        const FetchURL = `${COMPENDIUM_BASE_URL}/${CleanedPath}${VersionSuffix}`;
        try {
            const ResponseObject = await window.fetch(FetchURL, {
                credentials: "include"
            });
            if (!ResponseObject.ok) {
                return null;
            }

            const ParsedData = (await ResponseObject.json()) as T;
            if (ExpectedHash) {
                await this.WriteEntry({
                    Key: CleanedPath,
                    Hash: ExpectedHash,
                    Data: ParsedData,
                    Timestamp: Date.now()
                });
            }

            return ParsedData;
        } catch {
            return null;
        }
    }
};

document.addEventListener("DOMContentLoaded", () => {
    CompendiumCache.Initialize();
});
