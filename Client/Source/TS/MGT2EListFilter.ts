export interface MGT2EColumnSpec {
    Key: string;
    Label: string;
    Width: string;
}

export interface MGT2EFilterGroupDef {
    GroupKey: string;
    GroupLabel: string;
    FilterType: "Pill" | "Range";
    Step?: number;
    Prefix?: string;
    Suffix?: string;
    IsSource?: boolean;
    NestGroupKey?: string;
    DefaultSelected?: string[];
}

export interface MGT2EGroupFilterState {
    States: Record<string, 1 | 2>;
    CombineInclude: "or" | "and" | "xor";
    CombineExclude: "or" | "and" | "xor";
    CombineGroupAs: "and" | "or";
    Min: number | null;
    Max: number | null;
}

export interface MGT2EFilterState {
    CombineMode: "and" | "or" | "custom";
    Groups: Record<string, MGT2EGroupFilterState>;
    CollapsedGroups: Record<string, boolean>;
    CollapsedNests: Record<string, boolean>;
    HiddenMiniGroups: Record<string, boolean>;
}

export interface MGT2ERangeBounds {
    BoundsMin: number;
    BoundsMax: number;
    ValidCount: number;
}

export interface MGT2EFilterOption {
    Value: string;
    DisplayLabel: string;
    Count: number;
    FilteredCount: number;
    NestKey: string | null;
}

export interface MGT2EExtractedFilterGroup {
    GroupKey: string;
    GroupLabel: string;
    FilterType: "Pill" | "Range";
    BoundsMin?: number;
    BoundsMax?: number;
    Step?: number;
    Prefix?: string;
    Suffix?: string;
    IsSource?: boolean;
    NestGroupKey?: string | null;
    Nests?: string[];
    DefaultSelected?: string[];
    Options?: MGT2EFilterOption[];
}

type FilterableRecord = Record<string, unknown>;

export const MGT2EListFilter = {
    GetColumnsForCategory(Category: string): MGT2EColumnSpec[] {
        switch (Category) {
            case "Gear":
                return [
                    { Key: "Name", Label: "Name", Width: "36%" },
                    { Key: "Category", Label: "Type", Width: "24%" },
                    { Key: "TechLevel", Label: "TL", Width: "10%" },
                    { Key: "CostDisplay", Label: "Cost", Width: "14%" },
                    { Key: "Source", Label: "Source", Width: "16%" }
                ];
            case "Vehicles":
                return [
                    { Key: "Name", Label: "Name", Width: "36%" },
                    { Key: "SkillRequired", Label: "Skill", Width: "20%" },
                    { Key: "TechLevel", Label: "TL", Width: "10%" },
                    { Key: "CostDisplay", Label: "Cost", Width: "18%" },
                    { Key: "Source", Label: "Source", Width: "16%" }
                ];
            case "Spacecraft":
                return [
                    { Key: "Name", Label: "Name", Width: "36%" },
                    { Key: "Tonnage", Label: "Tonnage", Width: "16%" },
                    { Key: "TechLevel", Label: "TL", Width: "10%" },
                    { Key: "PurchaseCostMCr", Label: "MCr", Width: "22%" },
                    { Key: "Source", Label: "Source", Width: "16%" }
                ];
            case "Robots":
                return [
                    { Key: "Name", Label: "Name", Width: "36%" },
                    { Key: "Chassis", Label: "Chassis", Width: "24%" },
                    { Key: "TechLevel", Label: "TL", Width: "10%" },
                    { Key: "CostDisplay", Label: "Cost", Width: "14%" },
                    { Key: "Source", Label: "Source", Width: "16%" }
                ];
            case "Psionics":
                return [
                    { Key: "Name", Label: "Power", Width: "40%" },
                    { Key: "Talent", Label: "Talent", Width: "26%" },
                    { Key: "PsiCost", Label: "PSI", Width: "18%" },
                    { Key: "Source", Label: "Source", Width: "16%" }
                ];
            case "Skills":
                return [
                    { Key: "Name", Label: "Skill", Width: "52%" },
                    { Key: "Characteristic", Label: "Characteristic", Width: "28%" },
                    { Key: "Source", Label: "Source", Width: "20%" }
                ];
            case "Species":
                return [
                    { Key: "Name", Label: "Species", Width: "45%" },
                    { Key: "Homeworld", Label: "Homeworld", Width: "35%" },
                    { Key: "Source", Label: "Source", Width: "20%" }
                ];
            case "Bestiary":
                return [
                    { Key: "Name", Label: "Creature / NPC", Width: "42%" },
                    { Key: "Category", Label: "Type", Width: "22%" },
                    { Key: "Hits", Label: "Hits", Width: "20%" },
                    { Key: "Source", Label: "Source", Width: "16%" }
                ];
            case "Careers":
                return [
                    { Key: "Name", Label: "Career", Width: "48%" },
                    { Key: "Qualification", Label: "Qualification", Width: "32%" },
                    { Key: "Source", Label: "Source", Width: "20%" }
                ];
            case "Tables":
                return [
                    { Key: "Name", Label: "Table", Width: "48%" },
                    { Key: "RollExpression", Label: "Roll", Width: "14%" },
                    { Key: "Category", Label: "Category", Width: "22%" },
                    { Key: "Source", Label: "Source", Width: "16%" }
                ];
            case "Rules":
            case "Worlds":
                return [
                    { Key: "Name", Label: "Name", Width: "52%" },
                    { Key: "Category", Label: "Category", Width: "32%" },
                    { Key: "Source", Label: "Source", Width: "16%" }
                ];
            default:
                return [
                    { Key: "Name", Label: "Name", Width: "75%" },
                    { Key: "Source", Label: "Source", Width: "25%" }
                ];
        }
    },

    GetCharacteristics(Rec: FilterableRecord): string[] {
        if (!Rec.Characteristic) {
            return [];
        }

        return String(Rec.Characteristic).split(/[,/]|\bor\b/i).map((S) => S.trim()).filter(Boolean);
    },

    GetSpeciesModifiers(Rec: FilterableRecord): string[] {
        if ((!Rec.Characteristics) || (typeof Rec.Characteristics !== "object")) {
            return [];
        }

        const Mods = Object.entries(Rec.Characteristics as Record<string, unknown>)
            .filter(([, V]) => (String(V).trim() !== "+0") && (String(V).trim() !== "0"))
            .map(([K, V]) => `${K} ${String(V)}`);
        return (Mods.length > 0) ? Mods : ["Baseline (+0)"];
    },

    GetCareerQualifyingStat(Rec: FilterableRecord): string {
        const Qual  = String(Rec.Qualification ?? "Automatic");
        const Match = Qual.match(/\b(STR|DEX|END|INT|EDU|SOC)\b/i);
        return (Match && Match[1]) ? Match[1].toUpperCase() : "Automatic";
    },

    GetSpacecraftJumpGroup(Rec: FilterableRecord): string {
        const JDrive = String(Rec.JDrive ?? "").trim();
        if ((!JDrive) || (JDrive === "—") || (/^none$/i).test(JDrive)) {
            return "No J-Drive";
        }

        const Match = JDrive.match(/Jump[-\s]?(\d+)/i) ?? JDrive.match(/(\d+)/);
        return (Match && Match[1]) ? `Jump-${Match[1]}` : JDrive;
    },

    NormalizeTraitLabel(RawTrait: unknown): string {
        return String(RawTrait ?? "").replace(/\s*\([^)]*\)\s*/g, "").trim();
    },

    ToArray(Value: unknown): unknown[] {
        if (Array.isArray(Value)) {
            return Value;
        }

        if (typeof Value === "string") {
            return Value.split(",").map((Entry) => Entry.trim()).filter(Boolean);
        }

        return [];
    },

    GetNumericValue(_Category: string, GroupKey: string, Rec: FilterableRecord): number | null {
        let RawVal: unknown = Rec[GroupKey];
        if ((GroupKey === "TechLevel") || (GroupKey === "CostCredits") || (GroupKey === "PurchaseCostMCr") || (GroupKey === "Tonnage") || (GroupKey === "MassKilograms") || (GroupKey === "ArmorRating") || (GroupKey === "Hits") || (GroupKey === "PsiCost")) {
            RawVal = Rec[GroupKey];
        }

        if ((RawVal === null) || (RawVal === undefined) || (RawVal === "") || (RawVal === "—")) {
            return null;
        }

        if (typeof RawVal === "number") {
            return Number.isFinite(RawVal) ? RawVal : null;
        }

        const Match = String(RawVal).replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
        if (!Match) {
            return null;
        }

        const Parsed = Number(Match[0]);
        return Number.isFinite(Parsed) ? Parsed : null;
    },

    GetGroupValues(_Category: string, GroupKey: string, Rec: FilterableRecord): string[] {
        switch (GroupKey) {
            case "Category":
                return Rec.Category ? [String(Rec.Category)] : [];
            case "Subcategory":
                return Rec.Subcategory ? [String(Rec.Subcategory)] : [];
            case "VariantCategory":
                return [Rec.VariantCategory ? String(Rec.VariantCategory) : "Basic"];
            case "ReprintStatus":
                return [Rec.IsReprinted ? "Reprinted" : "Current"];
            case "ItemTrait":
                return this.ToArray(Rec.Traits).map((T) => this.NormalizeTraitLabel(T)).filter(Boolean);
            case "Source":
                return Rec.Source ? [String(Rec.Source)] : [];
            case "TechLevel":
                return ((Rec.TechLevel !== null) && (Rec.TechLevel !== undefined)) ? [`TL ${String(Rec.TechLevel)}`] : [];
            case "SkillRequired":
                return Rec.SkillRequired ? [String(Rec.SkillRequired)] : [];
            case "Characteristic":
                return this.GetCharacteristics(Rec);
            case "Specialties":
                return [(Array.isArray(Rec.Specialties) && (Rec.Specialties.length > 0)) ? "Has Specialities" : "No Specialities"];
            case "Homeworld":
                return Rec.Homeworld ? [String(Rec.Homeworld)] : [];
            case "SpeciesMods":
                return this.GetSpeciesModifiers(Rec);
            case "QualStat":
                return [this.GetCareerQualifyingStat(Rec)];
            case "Commission":
                return [Rec.Commission ? "Has Commission" : "No Commission"];
            case "Assignment":
                return this.ToArray(Rec.Assignments).map((A) => String((A as Record<string, unknown>)?.Name ?? "")).filter(Boolean);
            case "Behaviour":
                return this.ToArray(Rec.Behaviours).map((B) => String(B));
            case "CreatureTrait":
                return this.ToArray(Rec.Traits).map((T) => this.NormalizeTraitLabel(T)).filter(Boolean);
            case "Armed":
                return [(Array.isArray(Rec.Weapons) && (Rec.Weapons.length > 0)) ? "Armed" : "Unarmed"];
            case "ShipClass":
                return Rec.ShipClass ? [String(Rec.ShipClass)] : [];
            case "JumpRating":
                return [this.GetSpacecraftJumpGroup(Rec)];
            case "Talent":
                return Rec.Talent ? [String(Rec.Talent)] : [];
            case "Difficulty":
                return Rec.Difficulty ? [String(Rec.Difficulty)] : [];
            case "Reach":
                return Rec.Reach ? [String(Rec.Reach)] : [];
            case "RollExpression":
                return Rec.RollExpression ? [String(Rec.RollExpression)] : [];
            case "Species":
                return Rec.Species ? [String(Rec.Species)] : [];
            case "Chassis":
                return Rec.Chassis ? [String(Rec.Chassis)] : [];
            default:
                return [];
        }
    },

    GetFilterSchema(Category: string): MGT2EFilterGroupDef[] {
        let BaseGroups: MGT2EFilterGroupDef[] = [];
        switch (Category) {
            case "Gear":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Category", FilterType: "Pill" },
                    { GroupKey: "Subcategory", GroupLabel: "Subcategory", FilterType: "Pill", NestGroupKey: "Category" },
                    { GroupKey: "VariantCategory", GroupLabel: "Variant Type", FilterType: "Pill", DefaultSelected: ["Basic", "Generic Variant"] },
                    { GroupKey: "TechLevel", GroupLabel: "Tech Level", FilterType: "Range", Step: 1, Prefix: "TL " },
                    { GroupKey: "CostCredits", GroupLabel: "Cost (Cr)", FilterType: "Range", Step: 10, Prefix: "Cr" },
                    { GroupKey: "MassKilograms", GroupLabel: "Mass (kg)", FilterType: "Range", Step: 0.5, Suffix: " kg" },
                    { GroupKey: "ArmorRating", GroupLabel: "Armour", FilterType: "Range", Step: 1 },
                    { GroupKey: "SkillRequired", GroupLabel: "Skill Required", FilterType: "Pill" },
                    { GroupKey: "ItemTrait", GroupLabel: "Traits", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Skills":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Skill Type", FilterType: "Pill" },
                    { GroupKey: "Characteristic", GroupLabel: "Characteristic", FilterType: "Pill" },
                    { GroupKey: "Specialties", GroupLabel: "Specialities", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Species":
                BaseGroups = [
                    { GroupKey: "Homeworld", GroupLabel: "Homeworld", FilterType: "Pill" },
                    { GroupKey: "SpeciesMods", GroupLabel: "Characteristic Modifiers", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Careers":
                BaseGroups = [
                    { GroupKey: "QualStat", GroupLabel: "Qualification Stat", FilterType: "Pill" },
                    { GroupKey: "Commission", GroupLabel: "Commission", FilterType: "Pill" },
                    { GroupKey: "Assignment", GroupLabel: "Assignments", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Bestiary":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Classification", FilterType: "Pill" },
                    { GroupKey: "Species", GroupLabel: "Species", FilterType: "Pill" },
                    { GroupKey: "Behaviour", GroupLabel: "Behaviour", FilterType: "Pill" },
                    { GroupKey: "Hits", GroupLabel: "Hits", FilterType: "Range", Step: 1 },
                    { GroupKey: "CreatureTrait", GroupLabel: "Traits", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Vehicles":
                BaseGroups = [
                    { GroupKey: "SkillRequired", GroupLabel: "Skill", FilterType: "Pill" },
                    { GroupKey: "TechLevel", GroupLabel: "Tech Level", FilterType: "Range", Step: 1, Prefix: "TL " },
                    { GroupKey: "CostCredits", GroupLabel: "Cost (Cr)", FilterType: "Range", Step: 1000, Prefix: "Cr" },
                    { GroupKey: "Armed", GroupLabel: "Armament", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Spacecraft":
                BaseGroups = [
                    { GroupKey: "ShipClass", GroupLabel: "Class", FilterType: "Pill" },
                    { GroupKey: "JumpRating", GroupLabel: "Jump Rating", FilterType: "Pill" },
                    { GroupKey: "Tonnage", GroupLabel: "Tonnage", FilterType: "Range", Step: 10, Suffix: " t" },
                    { GroupKey: "PurchaseCostMCr", GroupLabel: "Cost (MCr)", FilterType: "Range", Step: 1, Prefix: "MCr" },
                    { GroupKey: "TechLevel", GroupLabel: "Tech Level", FilterType: "Range", Step: 1, Prefix: "TL " },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Psionics":
                BaseGroups = [
                    { GroupKey: "Talent", GroupLabel: "Talent", FilterType: "Pill" },
                    { GroupKey: "PsiCost", GroupLabel: "PSI Cost", FilterType: "Range", Step: 1, Suffix: " PSI" },
                    { GroupKey: "Difficulty", GroupLabel: "Difficulty", FilterType: "Pill" },
                    { GroupKey: "Reach", GroupLabel: "Reach", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Tables":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Category", FilterType: "Pill" },
                    { GroupKey: "RollExpression", GroupLabel: "Dice Roll", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Robots":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Category", FilterType: "Pill" },
                    { GroupKey: "Chassis", GroupLabel: "Chassis", FilterType: "Pill" },
                    { GroupKey: "TechLevel", GroupLabel: "Tech Level", FilterType: "Range", Step: 1, Prefix: "TL " },
                    { GroupKey: "CostCredits", GroupLabel: "Cost (Cr)", FilterType: "Range", Step: 100, Prefix: "Cr" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            case "Rules":
            case "Worlds":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Category", FilterType: "Pill" },
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
            default:
                BaseGroups = [
                    { GroupKey: "Source", GroupLabel: "Source", FilterType: "Pill", IsSource: true }
                ];
                break;
        }

        BaseGroups.push({
            GroupKey       : "ReprintStatus",
            GroupLabel     : "Hide Reprint",
            FilterType     : "Pill",
            DefaultSelected: ["Current"]
        });
        return BaseGroups;
    },

    CreateEmptyFilterState(): MGT2EFilterState {
        return {
            CombineMode     : "and",
            Groups          : {},
            CollapsedGroups : {},
            CollapsedNests  : {},
            HiddenMiniGroups: {}
        };
    },

    CreateDefaultGroupState(): MGT2EGroupFilterState {
        return {
            States        : {},
            CombineInclude: "or",
            CombineExclude: "or",
            CombineGroupAs: "and",
            Min           : null,
            Max           : null
        };
    },

    NormalizeFilterState(RawState: unknown): MGT2EFilterState {
        const Normalized = this.CreateEmptyFilterState();
        if ((!RawState) || (typeof RawState !== "object")) {
            return Normalized;
        }

        const RawRecord = RawState as Record<string, unknown>;
        if ((RawRecord.CombineMode === "or") || (RawRecord.CombineMode === "custom") || (RawRecord.CombineMode === "and")) {
            Normalized.CombineMode = RawRecord.CombineMode;
        }

        if (RawRecord.CollapsedGroups && (typeof RawRecord.CollapsedGroups === "object")) {
            Object.entries(RawRecord.CollapsedGroups as Record<string, unknown>).forEach(([Key, Val]) => {
                if (Val) {
                    Normalized.CollapsedGroups[Key] = true;
                }
            });
        }

        if (RawRecord.CollapsedNests && (typeof RawRecord.CollapsedNests === "object")) {
            Object.entries(RawRecord.CollapsedNests as Record<string, unknown>).forEach(([Key, Val]) => {
                if (Val) {
                    Normalized.CollapsedNests[Key] = true;
                }
            });
        }

        if (RawRecord.HiddenMiniGroups && (typeof RawRecord.HiddenMiniGroups === "object")) {
            Object.entries(RawRecord.HiddenMiniGroups as Record<string, unknown>).forEach(([Key, Val]) => {
                if (Val) {
                    Normalized.HiddenMiniGroups[Key] = true;
                }
            });
        }

        const RawGroups = (RawRecord.Groups && (typeof RawRecord.Groups === "object")) ? (RawRecord.Groups as Record<string, unknown>) : RawRecord;
        Object.entries(RawGroups).forEach(([GroupKey, GroupVal]) => {
            if ((GroupKey === "CombineMode") || (GroupKey === "Groups") || (GroupKey === "CollapsedGroups") || (GroupKey === "CollapsedNests") || (GroupKey === "HiddenMiniGroups")) {
                return;
            }

            const Target = this.CreateDefaultGroupState();
            if (Array.isArray(GroupVal)) {
                GroupVal.forEach((Item) => {
                    if (Item) {
                        Target.States[String(Item)] = 1;
                    }
                });
            } else if (GroupVal && (typeof GroupVal === "object")) {
                const GV = GroupVal as Record<string, unknown>;
                if (GV.States && (typeof GV.States === "object")) {
                    Object.entries(GV.States as Record<string, unknown>).forEach(([OptKey, PillState]) => {
                        if ((PillState === 1) || (PillState === 2)) {
                            Target.States[OptKey] = PillState;
                        }
                    });
                }

                if ((GV.CombineInclude === "and") || (GV.CombineInclude === "xor") || (GV.CombineInclude === "or")) {
                    Target.CombineInclude = GV.CombineInclude;
                }

                if ((GV.CombineExclude === "and") || (GV.CombineExclude === "xor") || (GV.CombineExclude === "or")) {
                    Target.CombineExclude = GV.CombineExclude;
                }

                if ((GV.CombineGroupAs === "or") || (GV.CombineGroupAs === "and")) {
                    Target.CombineGroupAs = GV.CombineGroupAs;
                }

                if ((typeof GV.Min === "number") && Number.isFinite(GV.Min)) {
                    Target.Min = GV.Min;
                }

                if ((typeof GV.Max === "number") && Number.isFinite(GV.Max)) {
                    Target.Max = GV.Max;
                }
            }

            Normalized.Groups[GroupKey] = Target;
        });
        return Normalized;
    },

    CloneFilterState(State: MGT2EFilterState | null | undefined): MGT2EFilterState {
        return this.NormalizeFilterState(JSON.parse(JSON.stringify(State ?? this.CreateEmptyFilterState())) as unknown);
    },

    GetDefaultFilters(Category: string): MGT2EFilterState {
        const Schema   = this.GetFilterSchema(Category);
        const Defaults = this.CreateEmptyFilterState();
        Schema.forEach((Def) => {
            if (Array.isArray(Def.DefaultSelected) && (Def.DefaultSelected.length > 0)) {
                const GroupState = this.CreateDefaultGroupState();
                Def.DefaultSelected.forEach((Val) => {
                    GroupState.States[Val] = 1;
                });
                Defaults.Groups[Def.GroupKey] = GroupState;
            }
        });
        return Defaults;
    },

    ComputeRangeBounds(Category: string, Records: FilterableRecord[]): Record<string, MGT2ERangeBounds> {
        const Schema                                        = this.GetFilterSchema(Category);
        const BoundsByGroup: Record<string, MGT2ERangeBounds> = {};
        Schema.forEach((Def) => {
            if (Def.FilterType !== "Range") {
                return;
            }

            let MinVal     = Infinity;
            let MaxVal     = -Infinity;
            let ValidCount = 0;
            (Records ?? []).forEach((Rec) => {
                const Num = this.GetNumericValue(Category, Def.GroupKey, Rec);
                if (Num !== null) {
                    if (Num < MinVal) {
                        MinVal = Num;
                    }

                    if (Num > MaxVal) {
                        MaxVal = Num;
                    }

                    ValidCount += 1;
                }
            });
            if (ValidCount > 0) {
                BoundsByGroup[Def.GroupKey] = { BoundsMin: MinVal, BoundsMax: MaxVal, ValidCount };
            }
        });
        return BoundsByGroup;
    },

    CountGroupStates(GroupState: MGT2EGroupFilterState | undefined): { IncludeCount: number; ExcludeCount: number } {
        let IncludeCount = 0;
        let ExcludeCount = 0;
        if (GroupState && GroupState.States) {
            Object.values(GroupState.States).forEach((Val) => {
                if (Val === 1) {
                    IncludeCount += 1;
                } else if (Val === 2) {
                    ExcludeCount += 1;
                }
            });
        }

        return { IncludeCount, ExcludeCount };
    },

    IsGroupActive(GroupDef: MGT2EFilterGroupDef, GroupState: MGT2EGroupFilterState | undefined, Bounds: MGT2ERangeBounds | undefined): boolean {
        if (!GroupState) {
            return false;
        }

        if (GroupDef.FilterType === "Range") {
            if (!Bounds) {
                return false;
            }

            const HasMin = (GroupState.Min !== null) && (GroupState.Min > Bounds.BoundsMin);
            const HasMax = (GroupState.Max !== null) && (GroupState.Max < Bounds.BoundsMax);
            return HasMin || HasMax;
        }

        const Counts = this.CountGroupStates(GroupState);
        return (Counts.IncludeCount > 0) || (Counts.ExcludeCount > 0);
    },

    CheckCombineMatch(TargetVals: string[], RecVals: string[], Mode: "or" | "and" | "xor"): boolean {
        if (TargetVals.length === 0) {
            return true;
        }

        if (Mode === "and") {
            return TargetVals.every((Val) => RecVals.includes(Val));
        }

        if (Mode === "xor") {
            let Matches = 0;
            for (const TargetVal of TargetVals) {
                if (RecVals.includes(TargetVal)) {
                    Matches += 1;
                    if (Matches > 1) {
                        return false;
                    }
                }
            }

            return Matches === 1;
        }

        return TargetVals.some((Val) => RecVals.includes(Val));
    },

    EvaluateGroupMatch(Category: string, GroupDef: MGT2EFilterGroupDef, GroupState: MGT2EGroupFilterState | undefined, Rec: FilterableRecord, Bounds: MGT2ERangeBounds | undefined): boolean {
        if (GroupDef.FilterType === "Range") {
            if (!Bounds) {
                return true;
            }

            const HasMin = Boolean(GroupState && (GroupState.Min !== null) && (GroupState.Min > Bounds.BoundsMin));
            const HasMax = Boolean(GroupState && (GroupState.Max !== null) && (GroupState.Max < Bounds.BoundsMax));
            if ((!HasMin) && (!HasMax)) {
                return true;
            }

            const Num = this.GetNumericValue(Category, GroupDef.GroupKey, Rec);
            if (Num === null) {
                return false;
            }

            const EffMin = (HasMin && GroupState && (GroupState.Min !== null)) ? GroupState.Min : Bounds.BoundsMin;
            const EffMax = (HasMax && GroupState && (GroupState.Max !== null)) ? GroupState.Max : Bounds.BoundsMax;
            return (Num >= EffMin) && (Num <= EffMax);
        }

        const States      = (GroupState && GroupState.States) ? GroupState.States : {};
        const IncludeVals: string[] = [];
        const ExcludeVals: string[] = [];
        Object.entries(States).forEach(([Key, StateVal]) => {
            if (StateVal === 1) {
                IncludeVals.push(Key);
            } else if (StateVal === 2) {
                ExcludeVals.push(Key);
            }
        });
        if ((IncludeVals.length === 0) && (ExcludeVals.length === 0)) {
            return true;
        }

        const RecVals     = this.GetGroupValues(Category, GroupDef.GroupKey, Rec);
        const IncludePass = (IncludeVals.length === 0) ? true : this.CheckCombineMatch(IncludeVals, RecVals, GroupState?.CombineInclude ?? "or");
        if (!IncludePass) {
            return false;
        }

        if (ExcludeVals.length === 0) {
            return true;
        }

        const ExcludeHit = this.CheckCombineMatch(ExcludeVals, RecVals, GroupState?.CombineExclude ?? "or");
        return !ExcludeHit;
    },

    EvaluateRecord(Category: string, Schema: MGT2EFilterGroupDef[], FilterState: MGT2EFilterState | null, Rec: FilterableRecord, BoundsByGroup: Record<string, MGT2ERangeBounds>, IgnoreGroupKey: string | null): boolean {
        const NormState     = FilterState ?? this.CreateEmptyFilterState();
        const GroupsMap     = NormState.Groups ?? {};
        const CombineMode   = NormState.CombineMode ?? "and";
        const ActiveResults: { Passed: boolean; CombineGroupAs: "and" | "or" }[] = [];

        for (const Def of Schema) {
            if (IgnoreGroupKey && (Def.GroupKey === IgnoreGroupKey)) {
                continue;
            }

            const GroupState = GroupsMap[Def.GroupKey];
            const Bounds     = BoundsByGroup[Def.GroupKey];
            if (!this.IsGroupActive(Def, GroupState, Bounds)) {
                continue;
            }

            const Passed = this.EvaluateGroupMatch(Category, Def, GroupState, Rec, Bounds);
            ActiveResults.push({
                Passed        : Passed,
                CombineGroupAs: GroupState?.CombineGroupAs ?? "and"
            });
        }

        if (ActiveResults.length === 0) {
            return true;
        }

        if (CombineMode === "or") {
            return ActiveResults.some((Item) => Item.Passed);
        }

        if (CombineMode === "custom") {
            const AndItems = ActiveResults.filter((Item) => Item.CombineGroupAs !== "or");
            const OrItems  = ActiveResults.filter((Item) => Item.CombineGroupAs === "or");
            const AndOk    = AndItems.every((Item) => Item.Passed);
            const OrOk     = (OrItems.length === 0) ? true : OrItems.some((Item) => Item.Passed);
            return AndOk && OrOk;
        }

        return ActiveResults.every((Item) => Item.Passed);
    },

    FormatRangeValue(GroupDef: MGT2EFilterGroupDef, Value: number | null | undefined): string {
        if ((Value === null) || (Value === undefined)) {
            return "";
        }

        return `${GroupDef.Prefix ?? ""}${String(Value)}${GroupDef.Suffix ?? ""}`;
    },

    ExtractFilterGroups(Category: string, Records: FilterableRecord[], FilterState: unknown, SourceNameMap?: Record<string, string>): MGT2EExtractedFilterGroup[] {
        if ((!Records) || (Records.length === 0)) {
            return [];
        }

        const Schema        = this.GetFilterSchema(Category);
        const NormState     = this.NormalizeFilterState(FilterState);
        const BoundsByGroup = this.ComputeRangeBounds(Category, Records);
        const Groups: MGT2EExtractedFilterGroup[] = [];

        Schema.forEach((Def) => {
            if (Def.FilterType === "Range") {
                const Bounds = BoundsByGroup[Def.GroupKey];
                if (!Bounds) {
                    return;
                }

                Groups.push({
                    GroupKey  : Def.GroupKey,
                    GroupLabel: Def.GroupLabel,
                    FilterType: "Range",
                    BoundsMin : Bounds.BoundsMin,
                    BoundsMax : Bounds.BoundsMax,
                    Step      : Def.Step ?? 1,
                    Prefix    : Def.Prefix ?? "",
                    Suffix    : Def.Suffix ?? ""
                });
                return;
            }

            const CountsMap         = new Map<string, number>();
            const FilteredCountsMap = new Map<string, number>();
            const NestKeyByValue    = new Map<string, string>();

            Records.forEach((Rec) => {
                const Vals            = this.GetGroupValues(Category, Def.GroupKey, Rec);
                const UniquePerRecord = new Set(Vals);
                const PassesOthers    = this.EvaluateRecord(Category, Schema, NormState, Rec, BoundsByGroup, Def.GroupKey);
                const NestVal         = Def.NestGroupKey ? (this.GetGroupValues(Category, Def.NestGroupKey, Rec)[0] ?? "Other") : null;

                UniquePerRecord.forEach((Val) => {
                    CountsMap.set(Val, (CountsMap.get(Val) ?? 0) + 1);
                    if (PassesOthers) {
                        FilteredCountsMap.set(Val, (FilteredCountsMap.get(Val) ?? 0) + 1);
                    }

                    if (NestVal && (!NestKeyByValue.has(Val))) {
                        NestKeyByValue.set(Val, NestVal);
                    }
                });
            });

            if (CountsMap.size === 0) {
                return;
            }

            const Keys = Array.from(CountsMap.keys());
            Keys.sort((A, B) => {
                const LabelA = (Def.IsSource && SourceNameMap && SourceNameMap[A]) ? SourceNameMap[A] : A;
                const LabelB = (Def.IsSource && SourceNameMap && SourceNameMap[B]) ? SourceNameMap[B] : B;
                return String(LabelA).localeCompare(String(LabelB));
            });

            const NestsSet = new Set<string>();
            const Options: MGT2EFilterOption[] = Keys.map((KeyVal) => {
                const NestKey = Def.NestGroupKey ? (NestKeyByValue.get(KeyVal) ?? "Other") : null;
                if (NestKey) {
                    NestsSet.add(NestKey);
                }

                const DisplayLabel = (Def.IsSource && SourceNameMap && SourceNameMap[KeyVal]) ? `${SourceNameMap[KeyVal]} (${KeyVal})` : KeyVal;
                return {
                    Value        : KeyVal,
                    DisplayLabel : DisplayLabel,
                    Count        : CountsMap.get(KeyVal) ?? 0,
                    FilteredCount: FilteredCountsMap.get(KeyVal) ?? 0,
                    NestKey      : NestKey
                };
            });

            Groups.push({
                GroupKey       : Def.GroupKey,
                GroupLabel     : Def.GroupLabel,
                FilterType     : "Pill",
                IsSource       : Boolean(Def.IsSource),
                NestGroupKey   : Def.NestGroupKey ?? null,
                Nests          : Array.from(NestsSet).sort((A, B) => A.localeCompare(B)),
                DefaultSelected: Def.DefaultSelected ?? [],
                Options        : Options
            });
        });

        return Groups;
    },

    FilterAndSort(Records: FilterableRecord[], SearchQuery: string, ActiveFilters: unknown, SortKey: string | undefined, SortAsc: boolean, Category: string): FilterableRecord[] {
        const Query         = (SearchQuery || "").trim().toLowerCase();
        const Schema        = this.GetFilterSchema(Category);
        const NormState     = this.NormalizeFilterState(ActiveFilters);
        const BoundsByGroup = this.ComputeRangeBounds(Category, Records);

        const Filtered = (Records ?? []).filter((Rec) => {
            if (!this.EvaluateRecord(Category, Schema, NormState, Rec, BoundsByGroup, null)) {
                return false;
            }

            if (!Query) {
                return true;
            }

            const Haystack = [
                Rec.Name,
                Rec.Category,
                Rec.Subcategory,
                Rec.Characteristic,
                Rec.Qualification,
                Rec.Talent,
                Rec.ShipClass,
                Rec.SkillRequired,
                Rec.Homeworld,
                Rec.Description,
                Rec.Code,
                Rec.Species,
                ...this.ToArray(Rec.Behaviours),
                ...this.ToArray(Rec.Traits)
            ].filter(Boolean).join(" ").toLowerCase();
            return Haystack.includes(Query);
        });

        const EffectiveSortKey = SortKey || "Name";
        Filtered.sort((A, B) => {
            const ValA = A[EffectiveSortKey] ?? "";
            const ValB = B[EffectiveSortKey] ?? "";
            const NumA = Number(ValA);
            const NumB = Number(ValB);
            let Comp   = 0;
            if ((!Number.isNaN(NumA)) && (!Number.isNaN(NumB)) && (ValA !== "") && (ValB !== "")) {
                Comp = NumA - NumB;
            } else {
                Comp = String(ValA).localeCompare(String(ValB));
            }

            return SortAsc ? Comp : -Comp;
        });

        return Filtered;
    }
};

window.MGT2EListFilter = MGT2EListFilter;
