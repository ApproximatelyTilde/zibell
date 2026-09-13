const MGT2EListFilter = {
    GetColumnsForCategory: function (Category) {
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

    _GetCharacteristicsList: function (Rec) {
        if (!Rec.Characteristic) return [];
        return String(Rec.Characteristic)
            .split(/[,/]|\bor\b/i)
            .map((S) => S.trim())
            .filter(Boolean);
    },

    _GetSpeciesModifiers: function (Rec) {
        if (!Rec.Characteristics || typeof Rec.Characteristics !== "object") return [];
        const Mods = Object.entries(Rec.Characteristics)
            .filter(([, V]) => String(V).trim() !== "+0" && String(V).trim() !== "0")
            .map(([K, V]) => K + " " + V);
        return Mods.length > 0 ? Mods : ["Baseline (+0)"];
    },

    _GetCareerQualStat: function (Rec) {
        const Qual = String(Rec.Qualification || "Automatic");
        const Match = Qual.match(/\b(STR|DEX|END|INT|EDU|SOC)\b/i);
        return Match ? Match[1].toUpperCase() : "Automatic";
    },

    _GetSpacecraftJumpGroup: function (Rec) {
        const JDrive = String(Rec.JDrive || "").trim();
        if (!JDrive || JDrive === "—" || /^none$/i.test(JDrive)) {
            return "No J-Drive";
        }
        const Match = JDrive.match(/Jump[-\s]?(\d+)/i) || JDrive.match(/(\d+)/);
        return Match ? "Jump-" + Match[1] : JDrive;
    },

    _NormalizeTraitLabel: function (RawTrait) {
        return String(RawTrait || "").replace(/\s*\([^)]*\)\s*/g, "").trim();
    },

    _ToArray: function (Value) {
        if (Array.isArray(Value)) {
            return Value;
        }
        if (typeof Value === "string") {
            return Value.split(",").map((Entry) => Entry.trim()).filter(Boolean);
        }
        return [];
    },

    _GetNumericValue: function (Category, GroupKey, Rec) {
        let RawVal = null;
        switch (GroupKey) {
            case "TechLevel":
                RawVal = Rec.TechLevel;
                break;
            case "CostCredits":
                RawVal = Rec.CostCredits;
                break;
            case "PurchaseCostMCr":
                RawVal = Rec.PurchaseCostMCr;
                break;
            case "Tonnage":
                RawVal = Rec.Tonnage;
                break;
            case "MassKilograms":
                RawVal = Rec.MassKilograms;
                break;
            case "ArmorRating":
                RawVal = Rec.ArmorRating;
                break;
            case "Hits":
                RawVal = Rec.Hits;
                break;
            case "PsiCost":
                RawVal = Rec.PsiCost;
                break;
            default:
                RawVal = Rec[GroupKey];
                break;
        }
        if (RawVal === null || RawVal === undefined || RawVal === "" || RawVal === "—") {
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

    _GetValuesForGroup: function (Category, GroupKey, Rec) {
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
                return this._ToArray(Rec.Traits).map((T) => this._NormalizeTraitLabel(T)).filter(Boolean);
            case "Source":
                return Rec.Source ? [String(Rec.Source)] : [];
            case "TechLevel":
                return (Rec.TechLevel !== null && Rec.TechLevel !== undefined) ? ["TL " + Rec.TechLevel] : [];
            case "SkillRequired":
                return Rec.SkillRequired ? [String(Rec.SkillRequired)] : [];
            case "Characteristic":
                return this._GetCharacteristicsList(Rec);
            case "Specialties":
                return [(Rec.Specialties && Rec.Specialties.length > 0) ? "Has Specialities" : "No Specialities"];
            case "Homeworld":
                return Rec.Homeworld ? [String(Rec.Homeworld)] : [];
            case "SpeciesMods":
                return this._GetSpeciesModifiers(Rec);
            case "QualStat":
                return [this._GetCareerQualStat(Rec)];
            case "Commission":
                return [Rec.Commission ? "Has Commission" : "No Commission"];
            case "Assignment":
                return this._ToArray(Rec.Assignments).map((A) => A.Name).filter(Boolean);
            case "Behaviour":
                return this._ToArray(Rec.Behaviours).map((B) => String(B));
            case "CreatureTrait":
                return this._ToArray(Rec.Traits).map((T) => this._NormalizeTraitLabel(T)).filter(Boolean);
            case "Armed":
                return [(Rec.Weapons && Rec.Weapons.length > 0) ? "Armed" : "Unarmed"];
            case "ShipClass":
                return Rec.ShipClass ? [String(Rec.ShipClass)] : [];
            case "JumpRating":
                return [this._GetSpacecraftJumpGroup(Rec)];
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

    GetFilterSchemaForCategory: function (Category) {
        let BaseGroups = [];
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
            GroupKey: "ReprintStatus",
            GroupLabel: "Hide Reprint",
            FilterType: "Pill",
            DefaultSelected: ["Current"]
        });
        return BaseGroups;
    },

    CreateEmptyFilterState: function () {
        return {
            CombineMode: "and",
            Groups: {},
            CollapsedGroups: {},
            CollapsedNests: {},
            HiddenMiniGroups: {}
        };
    },

    CreateDefaultGroupState: function () {
        return {
            States: {},
            CombineInclude: "or",
            CombineExclude: "or",
            CombineGroupAs: "and",
            Min: null,
            Max: null
        };
    },

    NormalizeFilterState: function (RawState) {
        const Normalized = this.CreateEmptyFilterState();
        if (!RawState || typeof RawState !== "object") {
            return Normalized;
        }
        if (RawState.CombineMode === "or" || RawState.CombineMode === "custom" || RawState.CombineMode === "and") {
            Normalized.CombineMode = RawState.CombineMode;
        }
        if (RawState.CollapsedGroups && typeof RawState.CollapsedGroups === "object") {
            Object.entries(RawState.CollapsedGroups).forEach(([Key, Val]) => {
                if (Val) Normalized.CollapsedGroups[Key] = true;
            });
        }
        if (RawState.CollapsedNests && typeof RawState.CollapsedNests === "object") {
            Object.entries(RawState.CollapsedNests).forEach(([Key, Val]) => {
                if (Val) Normalized.CollapsedNests[Key] = true;
            });
        }
        if (RawState.HiddenMiniGroups && typeof RawState.HiddenMiniGroups === "object") {
            Object.entries(RawState.HiddenMiniGroups).forEach(([Key, Val]) => {
                if (Val) Normalized.HiddenMiniGroups[Key] = true;
            });
        }
        const RawGroups = (RawState.Groups && typeof RawState.Groups === "object") ? RawState.Groups : RawState;
        Object.entries(RawGroups).forEach(([GroupKey, GroupVal]) => {
            if (GroupKey === "CombineMode" || GroupKey === "Groups" || GroupKey === "CollapsedGroups" || GroupKey === "CollapsedNests" || GroupKey === "HiddenMiniGroups") {
                return;
            }
            const Target = this.CreateDefaultGroupState();
            if (Array.isArray(GroupVal)) {
                GroupVal.forEach((Item) => {
                    if (Item) Target.States[String(Item)] = 1;
                });
            } else if (GroupVal && typeof GroupVal === "object") {
                if (GroupVal.States && typeof GroupVal.States === "object") {
                    Object.entries(GroupVal.States).forEach(([OptKey, PillState]) => {
                        if (PillState === 1 || PillState === 2) {
                            Target.States[OptKey] = PillState;
                        }
                    });
                }
                if (GroupVal.CombineInclude === "and" || GroupVal.CombineInclude === "xor" || GroupVal.CombineInclude === "or") {
                    Target.CombineInclude = GroupVal.CombineInclude;
                }
                if (GroupVal.CombineExclude === "and" || GroupVal.CombineExclude === "xor" || GroupVal.CombineExclude === "or") {
                    Target.CombineExclude = GroupVal.CombineExclude;
                }
                if (GroupVal.CombineGroupAs === "or" || GroupVal.CombineGroupAs === "and") {
                    Target.CombineGroupAs = GroupVal.CombineGroupAs;
                }
                if (typeof GroupVal.Min === "number" && Number.isFinite(GroupVal.Min)) {
                    Target.Min = GroupVal.Min;
                }
                if (typeof GroupVal.Max === "number" && Number.isFinite(GroupVal.Max)) {
                    Target.Max = GroupVal.Max;
                }
            }
            Normalized.Groups[GroupKey] = Target;
        });
        return Normalized;
    },

    CloneFilterState: function (State) {
        return this.NormalizeFilterState(JSON.parse(JSON.stringify(State || this.CreateEmptyFilterState())));
    },

    GetDefaultFiltersForCategory: function (Category) {
        const Schema = this.GetFilterSchemaForCategory(Category);
        const Defaults = this.CreateEmptyFilterState();
        Schema.forEach((Def) => {
            if (Array.isArray(Def.DefaultSelected) && Def.DefaultSelected.length > 0) {
                const GroupState = this.CreateDefaultGroupState();
                Def.DefaultSelected.forEach((Val) => {
                    GroupState.States[Val] = 1;
                });
                Defaults.Groups[Def.GroupKey] = GroupState;
            }
        });
        return Defaults;
    },

    ComputeRangeBounds: function (Category, Records) {
        const Schema = this.GetFilterSchemaForCategory(Category);
        const BoundsByGroup = {};
        Schema.forEach((Def) => {
            if (Def.FilterType !== "Range") return;
            let MinVal = Infinity;
            let MaxVal = -Infinity;
            let ValidCount = 0;
            (Records || []).forEach((Rec) => {
                const Num = this._GetNumericValue(Category, Def.GroupKey, Rec);
                if (Num !== null) {
                    if (Num < MinVal) MinVal = Num;
                    if (Num > MaxVal) MaxVal = Num;
                    ValidCount += 1;
                }
            });
            if (ValidCount > 0) {
                BoundsByGroup[Def.GroupKey] = {
                    BoundsMin: MinVal,
                    BoundsMax: MaxVal,
                    ValidCount: ValidCount
                };
            }
        });
        return BoundsByGroup;
    },

    CountGroupStates: function (GroupState) {
        let IncludeCount = 0;
        let ExcludeCount = 0;
        if (GroupState && GroupState.States) {
            Object.values(GroupState.States).forEach((Val) => {
                if (Val === 1) IncludeCount += 1;
                else if (Val === 2) ExcludeCount += 1;
            });
        }
        return { IncludeCount, ExcludeCount };
    },

    IsGroupActive: function (GroupDef, GroupState, Bounds) {
        if (!GroupState) return false;
        if (GroupDef.FilterType === "Range") {
            if (!Bounds) return false;
            const HasMin = GroupState.Min !== null && GroupState.Min > Bounds.BoundsMin;
            const HasMax = GroupState.Max !== null && GroupState.Max < Bounds.BoundsMax;
            return HasMin || HasMax;
        }
        const Counts = this.CountGroupStates(GroupState);
        return Counts.IncludeCount > 0 || Counts.ExcludeCount > 0;
    },

    _CheckCombineMatch: function (TargetVals, RecVals, Mode) {
        if (TargetVals.length === 0) return true;
        if (Mode === "and") {
            return TargetVals.every((Val) => RecVals.includes(Val));
        }
        if (Mode === "xor") {
            let Matches = 0;
            for (let I = 0; I < TargetVals.length; I += 1) {
                if (RecVals.includes(TargetVals[I])) {
                    Matches += 1;
                    if (Matches > 1) return false;
                }
            }
            return Matches === 1;
        }
        return TargetVals.some((Val) => RecVals.includes(Val));
    },

    EvaluateGroupMatch: function (Category, GroupDef, GroupState, Rec, Bounds) {
        if (GroupDef.FilterType === "Range") {
            if (!Bounds) return true;
            const HasMin = GroupState && GroupState.Min !== null && GroupState.Min > Bounds.BoundsMin;
            const HasMax = GroupState && GroupState.Max !== null && GroupState.Max < Bounds.BoundsMax;
            if (!HasMin && !HasMax) return true;
            const Num = this._GetNumericValue(Category, GroupDef.GroupKey, Rec);
            if (Num === null) return false;
            const EffMin = HasMin ? GroupState.Min : Bounds.BoundsMin;
            const EffMax = HasMax ? GroupState.Max : Bounds.BoundsMax;
            return Num >= EffMin && Num <= EffMax;
        }
        const States = (GroupState && GroupState.States) ? GroupState.States : {};
        const IncludeVals = [];
        const ExcludeVals = [];
        Object.entries(States).forEach(([Key, StateVal]) => {
            if (StateVal === 1) IncludeVals.push(Key);
            else if (StateVal === 2) ExcludeVals.push(Key);
        });
        if (IncludeVals.length === 0 && ExcludeVals.length === 0) {
            return true;
        }
        const RecVals = this._GetValuesForGroup(Category, GroupDef.GroupKey, Rec);
        const IncludePass = IncludeVals.length === 0
            ? true
            : this._CheckCombineMatch(IncludeVals, RecVals, (GroupState && GroupState.CombineInclude) || "or");
        if (!IncludePass) return false;
        if (ExcludeVals.length === 0) return true;
        const ExcludeHit = this._CheckCombineMatch(ExcludeVals, RecVals, (GroupState && GroupState.CombineExclude) || "or");
        return !ExcludeHit;
    },

    EvaluateRecord: function (Category, Schema, FilterState, Rec, BoundsByGroup, IgnoreGroupKey) {
        const NormState = FilterState || this.CreateEmptyFilterState();
        const GroupsMap = NormState.Groups || {};
        const CombineMode = NormState.CombineMode || "and";
        const ActiveResults = [];

        for (let I = 0; I < Schema.length; I += 1) {
            const Def = Schema[I];
            if (IgnoreGroupKey && Def.GroupKey === IgnoreGroupKey) continue;
            const GroupState = GroupsMap[Def.GroupKey];
            const Bounds = BoundsByGroup[Def.GroupKey];
            if (!this.IsGroupActive(Def, GroupState, Bounds)) continue;
            const Passed = this.EvaluateGroupMatch(Category, Def, GroupState, Rec, Bounds);
            ActiveResults.push({
                Passed: Passed,
                CombineGroupAs: (GroupState && GroupState.CombineGroupAs) || "and"
            });
        }

        if (ActiveResults.length === 0) return true;
        if (CombineMode === "or") {
            return ActiveResults.some((Item) => Item.Passed);
        }
        if (CombineMode === "custom") {
            const AndItems = ActiveResults.filter((Item) => Item.CombineGroupAs !== "or");
            const OrItems = ActiveResults.filter((Item) => Item.CombineGroupAs === "or");
            const AndOk = AndItems.every((Item) => Item.Passed);
            const OrOk = OrItems.length === 0 ? true : OrItems.some((Item) => Item.Passed);
            return AndOk && OrOk;
        }
        return ActiveResults.every((Item) => Item.Passed);
    },

    FormatRangeValue: function (GroupDef, Value) {
        if (Value === null || Value === undefined) return "";
        const Prefix = GroupDef.Prefix || "";
        const Suffix = GroupDef.Suffix || "";
        return Prefix + String(Value) + Suffix;
    },

    ExtractFilterGroups: function (Category, Records, FilterState, SourceNameMap) {
        if (!Records || Records.length === 0) {
            return [];
        }
        const Schema = this.GetFilterSchemaForCategory(Category);
        const NormState = this.NormalizeFilterState(FilterState);
        const BoundsByGroup = this.ComputeRangeBounds(Category, Records);
        const Groups = [];

        Schema.forEach((Def) => {
            if (Def.FilterType === "Range") {
                const Bounds = BoundsByGroup[Def.GroupKey];
                if (!Bounds) return;
                Groups.push({
                    GroupKey: Def.GroupKey,
                    GroupLabel: Def.GroupLabel,
                    FilterType: "Range",
                    BoundsMin: Bounds.BoundsMin,
                    BoundsMax: Bounds.BoundsMax,
                    Step: Def.Step || 1,
                    Prefix: Def.Prefix || "",
                    Suffix: Def.Suffix || ""
                });
                return;
            }

            const CountsMap = new Map();
            const FilteredCountsMap = new Map();
            const NestKeyByValue = new Map();

            Records.forEach((Rec) => {
                const Vals = this._GetValuesForGroup(Category, Def.GroupKey, Rec);
                const UniquePerRecord = new Set(Vals);
                const PassesOthers = this.EvaluateRecord(Category, Schema, NormState, Rec, BoundsByGroup, Def.GroupKey);
                const NestVal = Def.NestGroupKey ? (this._GetValuesForGroup(Category, Def.NestGroupKey, Rec)[0] || "Other") : null;

                UniquePerRecord.forEach((Val) => {
                    CountsMap.set(Val, (CountsMap.get(Val) || 0) + 1);
                    if (PassesOthers) {
                        FilteredCountsMap.set(Val, (FilteredCountsMap.get(Val) || 0) + 1);
                    }
                    if (NestVal && !NestKeyByValue.has(Val)) {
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

            const NestsSet = new Set();
            const Options = Keys.map((KeyVal) => {
                const NestKey = Def.NestGroupKey ? (NestKeyByValue.get(KeyVal) || "Other") : null;
                if (NestKey) NestsSet.add(NestKey);
                const DisplayLabel = (Def.IsSource && SourceNameMap && SourceNameMap[KeyVal])
                    ? (SourceNameMap[KeyVal] + " (" + KeyVal + ")")
                    : KeyVal;
                return {
                    Value: KeyVal,
                    DisplayLabel: DisplayLabel,
                    Count: CountsMap.get(KeyVal),
                    FilteredCount: FilteredCountsMap.get(KeyVal) || 0,
                    NestKey: NestKey
                };
            });

            Groups.push({
                GroupKey: Def.GroupKey,
                GroupLabel: Def.GroupLabel,
                FilterType: "Pill",
                IsSource: Boolean(Def.IsSource),
                NestGroupKey: Def.NestGroupKey || null,
                Nests: Array.from(NestsSet).sort((A, B) => A.localeCompare(B)),
                DefaultSelected: Def.DefaultSelected || [],
                Options: Options
            });
        });

        return Groups;
    },

    FilterAndSort: function (Records, SearchQuery, ActiveFilters, SortKey, SortAsc, Category) {
        const Query = (SearchQuery || "").trim().toLowerCase();
        const Schema = this.GetFilterSchemaForCategory(Category);
        const NormState = this.NormalizeFilterState(ActiveFilters);
        const BoundsByGroup = this.ComputeRangeBounds(Category, Records);

        const Filtered = (Records || []).filter((Rec) => {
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
                ...this._ToArray(Rec.Behaviours),
                ...this._ToArray(Rec.Traits)
            ].filter(Boolean).join(" ").toLowerCase();
            return Haystack.includes(Query);
        });

        const EffectiveSortKey = SortKey || "Name";
        Filtered.sort((A, B) => {
            const ValA = A[EffectiveSortKey] ?? "";
            const ValB = B[EffectiveSortKey] ?? "";
            const NumA = Number(ValA);
            const NumB = Number(ValB);
            let Comp = 0;
            if (!Number.isNaN(NumA) && !Number.isNaN(NumB) && ValA !== "" && ValB !== "") {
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
