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
                    { Key: "Name", Label: "Creature", Width: "42%" },
                    { Key: "Hits", Label: "Hits", Width: "16%" },
                    { Key: "Speed", Label: "Speed", Width: "26%" },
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

    _GetBestiaryHitsBand: function (Rec) {
        const HitsNum = parseInt(Rec.Hits, 10);
        if (Number.isNaN(HitsNum)) return "Unknown";
        if (HitsNum < 20) return "Under 20 Hits";
        if (HitsNum < 50) return "20 - 49 Hits";
        return "50+ Hits";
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
                return (Rec.Traits || []).map((T) => this._NormalizeTraitLabel(T)).filter(Boolean);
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
                return (Rec.Assignments || []).map((A) => A.Name).filter(Boolean);
            case "Behaviour":
                return (Rec.Behaviours || []).map((B) => String(B));
            case "HitsBand":
                return Rec.Hits ? [this._GetBestiaryHitsBand(Rec)] : [];
            case "CreatureTrait":
                return (Rec.Traits || []).map((T) => this._NormalizeTraitLabel(T)).filter(Boolean);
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
            default:
                return [];
        }
    },

    GetFilterSchemaForCategory: function (Category) {
        let BaseGroups = [];
        switch (Category) {
            case "Gear":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Category" },
                    { GroupKey: "Subcategory", GroupLabel: "Subcategory" },
                    { GroupKey: "VariantCategory", GroupLabel: "Variant Type", DefaultSelected: ["Basic", "Generic Variant"] },
                    { GroupKey: "TechLevel", GroupLabel: "Tech Level", NumericSort: true },
                    { GroupKey: "SkillRequired", GroupLabel: "Skill Required" },
                    { GroupKey: "ItemTrait", GroupLabel: "Traits" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Skills":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Skill Type" },
                    { GroupKey: "Characteristic", GroupLabel: "Characteristic" },
                    { GroupKey: "Specialties", GroupLabel: "Specialities" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Species":
                BaseGroups = [
                    { GroupKey: "Homeworld", GroupLabel: "Homeworld" },
                    { GroupKey: "SpeciesMods", GroupLabel: "Characteristic Modifiers" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Careers":
                BaseGroups = [
                    { GroupKey: "QualStat", GroupLabel: "Qualification Stat" },
                    { GroupKey: "Commission", GroupLabel: "Commission" },
                    { GroupKey: "Assignment", GroupLabel: "Assignments" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Bestiary":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Classification" },
                    { GroupKey: "Behaviour", GroupLabel: "Behaviour" },
                    { GroupKey: "HitsBand", GroupLabel: "Hits" },
                    { GroupKey: "CreatureTrait", GroupLabel: "Traits" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Vehicles":
                BaseGroups = [
                    { GroupKey: "SkillRequired", GroupLabel: "Skill" },
                    { GroupKey: "TechLevel", GroupLabel: "Tech Level", NumericSort: true },
                    { GroupKey: "Armed", GroupLabel: "Armament" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Spacecraft":
                BaseGroups = [
                    { GroupKey: "ShipClass", GroupLabel: "Class" },
                    { GroupKey: "JumpRating", GroupLabel: "Jump Rating" },
                    { GroupKey: "TechLevel", GroupLabel: "Tech Level", NumericSort: true },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Psionics":
                BaseGroups = [
                    { GroupKey: "Talent", GroupLabel: "Talent" },
                    { GroupKey: "Difficulty", GroupLabel: "Difficulty" },
                    { GroupKey: "Reach", GroupLabel: "Reach" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Tables":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Category" },
                    { GroupKey: "RollExpression", GroupLabel: "Dice Roll" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            case "Rules":
            case "Worlds":
            case "Robots":
                BaseGroups = [
                    { GroupKey: "Category", GroupLabel: "Category" },
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
            default:
                BaseGroups = [
                    { GroupKey: "Source", GroupLabel: "Source" }
                ];
                break;
        }
        BaseGroups.push({
            GroupKey: "ReprintStatus",
            GroupLabel: "Hide Reprint",
            DefaultSelected: ["Current"]
        });
        return BaseGroups;
    },

    GetDefaultFiltersForCategory: function (Category) {
        const Schema = this.GetFilterSchemaForCategory(Category);
        const Defaults = {};
        Schema.forEach((Def) => {
            if (Array.isArray(Def.DefaultSelected) && Def.DefaultSelected.length > 0) {
                Defaults[Def.GroupKey] = Def.DefaultSelected.slice();
            }
        });
        return Defaults;
    },

    ExtractFilterGroups: function (Category, Records) {
        if (!Records || Records.length === 0) {
            return [];
        }
        const Schema = this.GetFilterSchemaForCategory(Category);
        const Groups = [];

        Schema.forEach((Def) => {
            const CountsMap = new Map();
            Records.forEach((Rec) => {
                const Vals = this._GetValuesForGroup(Category, Def.GroupKey, Rec);
                const UniquePerRecord = new Set(Vals);
                UniquePerRecord.forEach((Val) => {
                    CountsMap.set(Val, (CountsMap.get(Val) || 0) + 1);
                });
            });
            if (CountsMap.size === 0) {
                return;
            }
            const Keys = Array.from(CountsMap.keys());
            if (Def.NumericSort) {
                Keys.sort((A, B) => {
                    const NumA = parseInt(A.replace(/\D+/g, ""), 10);
                    const NumB = parseInt(B.replace(/\D+/g, ""), 10);
                    if (!Number.isNaN(NumA) && !Number.isNaN(NumB)) return NumA - NumB;
                    return A.localeCompare(B);
                });
            } else {
                Keys.sort((A, B) => A.localeCompare(B));
            }
            Groups.push({
                GroupKey: Def.GroupKey,
                GroupLabel: Def.GroupLabel,
                Options: Keys.map((KeyVal) => ({
                    Value: KeyVal,
                    Count: CountsMap.get(KeyVal)
                }))
            });
        });

        return Groups;
    },

    FilterAndSort: function (Records, SearchQuery, ActiveFilters, SortKey, SortAsc, Category) {
        const Query = (SearchQuery || "").trim().toLowerCase();
        const ActiveEntries = (ActiveFilters && typeof ActiveFilters === "object")
            ? Object.entries(ActiveFilters).filter(([, SelectedList]) => Array.isArray(SelectedList) && SelectedList.length > 0)
            : [];

        const Filtered = (Records || []).filter((Rec) => {
            for (let I = 0; I < ActiveEntries.length; I += 1) {
                const [GroupKey, SelectedList] = ActiveEntries[I];
                const RecValues = this._GetValuesForGroup(Category, GroupKey, Rec);
                const HasMatch = SelectedList.some((SelectedVal) => RecValues.includes(SelectedVal));
                if (!HasMatch) {
                    return false;
                }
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
                ...(Rec.Behaviours || []),
                ...(Rec.Traits || [])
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
