type AnyRecord = Record<string, unknown>;

interface NamedDescEntry {
    Name?: string;
    name?: string;
    Description?: string;
    description?: string;
    Task?: string;
    Check?: string;
    Rank?: string | number;
    rank?: string | number;
    Title?: string;
    title?: string;
    Bonus?: string;
    bonus?: string;
    skillOrBonus?: string;
    Roll?: string | number;
    roll?: string | number;
    Effect?: string;
    effect?: string;
    Cash?: string;
    Benefit?: string;
    Survival?: string;
    survivalScore?: string;
    Advancement?: string;
    advancementScore?: string;
    Skills?: unknown[];
    specialistSkills?: unknown[];
    Ranks?: NamedDescEntry[];
    ranksAndTitles?: NamedDescEntry[];
    Damage?: string;
    damage?: string;
    Range?: string;
    range?: string;
    FireArc?: string;
    fireArc?: string;
    arc?: string;
    Magazine?: string | number;
    magazine?: string | number;
    MagazineCost?: string | number;
    magazineCost?: string | number;
    Cost?: string | number;
    cost?: string | number;
    Traits?: unknown;
    traits?: unknown;
    FireControl?: string | number;
    fireControl?: string | number;
}

interface StatblockEntryObject {
    type?: string;
    Type?: string;
    name?: string;
    Name?: string;
    page?: string | number;
    Page?: string | number;
    items?: unknown[];
    Items?: unknown[];
    caption?: string;
    Caption?: string;
    colLabels?: string[];
    ColLabels?: string[];
    rows?: unknown[][];
    Rows?: unknown[][];
    entries?: unknown[];
    Entries?: unknown[];
}

export interface StatblockTabSpec {
    Key: string;
    Label: string;
}

function AsArray(Val: unknown): unknown[] {
    return Array.isArray(Val) ? Val : [];
}

function AsRecord(Val: unknown): AnyRecord | null {
    return (Val && (typeof Val === "object") && (!Array.isArray(Val))) ? (Val as AnyRecord) : null;
}

function AsString(Val: unknown, Fallback = ""): string {
    if ((Val === null) || (Val === undefined)) {
        return Fallback;
    }

    return String(Val);
}

export const MGT2ERenderer = {
    NormalizeRecord(Raw: AnyRecord): AnyRecord {
        if ((!Raw) || (typeof Raw !== "object")) {
            return Raw;
        }

        const Pick = (Pascal: string, Camel: string, Fallback?: unknown): unknown => {
            if (Raw[Pascal] !== undefined) {
                return Raw[Pascal];
            }

            if (Raw[Camel] !== undefined) {
                return Raw[Camel];
            }

            return Fallback;
        };

        const Norm: AnyRecord = Object.assign({}, Raw);
        Norm.Name              = Pick("Name", "name", "");
        Norm.Source            = Pick("Source", "source", "CRB");
        Norm.Page              = Pick("Page", "page", null);
        Norm.Category          = Pick("Category", "category", Pick("SkillType", "skillType", undefined));
        Norm.Subcategory       = Pick("Subcategory", "subcategory", undefined);
        Norm.VariantCategory   = Pick("VariantCategory", "variantCategory", "Basic");
        Norm.GenericVariant    = Pick("GenericVariant", "genericVariant", undefined);
        Norm.Variants          = Pick("Variants", "variants", undefined);
        Norm.IsReprinted       = Boolean(Pick("IsReprinted", "isReprinted", false));
        Norm.ReprintedInSource = Pick("ReprintedInSource", "reprintedInSource", undefined);
        Norm.TechLevel         = Pick("TechLevel", "techLevel", undefined);
        Norm.CostCredits       = Pick("CostCredits", "costCredits", undefined);
        Norm.CostDisplay       = Pick("CostDisplay", "costDisplay", ((Norm.CostCredits !== undefined) && (Norm.CostCredits !== null)) ? `Cr${String(Norm.CostCredits)}` : undefined);
        Norm.MassKilograms     = Pick("MassKilograms", "massKilograms", undefined);
        Norm.MassDisplay       = Pick("MassDisplay", "massDisplay", undefined);
        Norm.SkillRequired     = Pick("SkillRequired", "skill", undefined);
        Norm.Damage            = Pick("Damage", "damage", undefined);
        Norm.DamageType        = Pick("DamageType", "damageType", undefined);
        Norm.WeaponRange       = Pick("WeaponRange", "range", undefined);
        Norm.MagazineCapacity  = Pick("MagazineCapacity", "magazine", undefined);
        Norm.AmmoCostCredits   = Pick("AmmoCostCredits", "magazineCost", undefined);
        Norm.ArmorRating       = Pick("ArmorRating", "armor", undefined);
        Norm.RadiationProtection = Pick("RadiationProtection", "rad", undefined);
        Norm.StrengthBonus     = Pick("StrengthBonus", "strengthBonus", undefined);
        Norm.DexterityBonus    = Pick("DexterityBonus", "dexterityBonus", undefined);
        Norm.Slots             = Pick("Slots", "slots", undefined);
        Norm.Bandwidth         = Pick("Bandwidth", "bandwidth", undefined);
        Norm.IntrusionDifficulty = Pick("IntrusionDifficulty", "intrusionDifficulty", undefined);
        Norm.RangeModifier     = Pick("RangeModifier", "rangeModifier", undefined);
        Norm.DamageModifier    = Pick("DamageModifier", "damageModifier", undefined);
        Norm.CostMultiplier    = Pick("CostMultiplier", "costMultiplier", undefined);
        Norm.CompatibleWeapons = Pick("CompatibleWeapons", "compatibleWeapons", undefined);
        Norm.Quickdraw         = Pick("Quickdraw", "quickdraw", undefined);
        Norm.Spaces            = Pick("Spaces", "spaces", undefined);

        const RawTraits = Pick("Traits", "traits", undefined);
        Norm.Traits = Array.isArray(RawTraits)
            ? RawTraits
            : ((typeof RawTraits === "string") ? RawTraits.split(",").map((T) => T.trim()).filter(Boolean) : undefined);

        Norm.Entries       = Pick("Entries", "entries", undefined);
        Norm.Characteristic = Pick("Characteristic", "characteristic", undefined);
        Norm.Specialties   = Pick("Specialties", "specialties", undefined);
        Norm.Description   = Pick("Description", "description", undefined);
        Norm.CommonChecks  = Pick("CommonChecks", "commonChecks", undefined);
        Norm.Qualification = Pick("Qualification", "qualification", undefined);
        Norm.BasicTraining = Pick("BasicTraining", "basicTraining", undefined);
        Norm.Commission    = Pick("Commission", "commission", undefined);
        Norm.Assignments   = (AsArray(Pick("Assignments", "assignments", [])) as NamedDescEntry[]).map((Asg) => ({
            Name       : Asg.Name ?? Asg.name ?? "",
            Description: Asg.Description ?? Asg.description ?? "",
            Survival   : Asg.Survival ?? Asg.survivalScore ?? "—",
            Advancement: Asg.Advancement ?? Asg.advancementScore ?? "—",
            Skills     : Asg.Skills ?? Asg.specialistSkills ?? [],
            Ranks      : (Asg.Ranks ?? Asg.ranksAndTitles ?? []).map((R) => ({
                Rank : (R.Rank !== undefined) ? R.Rank : ((R.rank !== undefined) ? R.rank : ""),
                Title: R.Title ?? R.title ?? "—",
                Bonus: R.Bonus ?? R.bonus ?? R.skillOrBonus ?? "—"
            }))
        }));

        let SynthesizedSkillTables = AsRecord(Pick("SkillTables", "skillTables", null));
        if (!SynthesizedSkillTables) {
            SynthesizedSkillTables = {};
            if (Array.isArray(Raw.personalDevelopment) && (Raw.personalDevelopment.length > 0)) {
                SynthesizedSkillTables["Personal Development"] = Raw.personalDevelopment;
            }

            if (Array.isArray(Raw.serviceSkills) && (Raw.serviceSkills.length > 0)) {
                SynthesizedSkillTables["Service Skills"] = Raw.serviceSkills;
            }

            if (Array.isArray(Raw.advancedEducation) && (Raw.advancedEducation.length > 0)) {
                const AdvLabel = Raw.advancedEducationRequirement ? `Advanced Education (${String(Raw.advancedEducationRequirement)})` : "Advanced Education";
                SynthesizedSkillTables[AdvLabel] = Raw.advancedEducation;
            }

            if (Array.isArray(Raw.officer) && (Raw.officer.length > 0)) {
                SynthesizedSkillTables.Officer = Raw.officer;
            }
        }

        Norm.SkillTables = SynthesizedSkillTables;
        Norm.Mishaps     = Pick("Mishaps", "mishaps", undefined);
        Norm.Events      = Pick("Events", "events", undefined);

        let SynthesizedBenefits = Pick("Benefits", "benefits", null);
        if ((!SynthesizedBenefits) && (Array.isArray(Raw.musteringOutCash) || Array.isArray(Raw.musteringOutBenefits))) {
            const CashList    = AsArray(Raw.musteringOutCash);
            const BenefitList = AsArray(Raw.musteringOutBenefits);
            const RowCount    = Math.max(CashList.length, BenefitList.length);
            const Built: { Roll: number; Cash: string; Benefit: unknown }[] = [];
            for (let Idx = 0; Idx < RowCount; Idx += 1) {
                const RawCash  = CashList[Idx];
                const CashText = (typeof RawCash === "number")
                    ? `Cr${RawCash.toLocaleString()}`
                    : (((RawCash !== undefined) && (RawCash !== null)) ? String(RawCash) : "—");
                Built.push({
                    Roll   : Idx + 1,
                    Cash   : CashText,
                    Benefit: (BenefitList[Idx] !== undefined) ? BenefitList[Idx] : "—"
                });
            }

            SynthesizedBenefits = Built;
        }

        Norm.Benefits    = SynthesizedBenefits;
        Norm.Tonnage     = Pick("Tonnage", "hullTonnage", undefined);
        Norm.ShipClass   = Pick("ShipClass", "shipClass", undefined);
        Norm.HullPoints  = Pick("HullPoints", "hullPoints", undefined);
        Norm.HullConfig  = Pick("HullConfig", "hullConfig", undefined);
        if ((Raw.armorFront !== undefined) || (Raw.armorRear !== undefined) || (Raw.armorSides !== undefined)) {
            Norm.Armor = { Front: Raw.armorFront ?? 0, Rear: Raw.armorRear ?? 0, Sides: Raw.armorSides ?? 0 };
        } else {
            Norm.Armor = Pick("Armor", "armor", undefined);
        }

        Norm.MDrive            = Pick("MDrive", "mDrive", Pick("MDrive", "maneuverDrive", undefined));
        Norm.JDrive            = Pick("JDrive", "jDrive", Pick("JDrive", "jumpDrive", undefined));
        Norm.PowerPlant        = Pick("PowerPlant", "powerPlant", undefined);
        Norm.FuelTons          = Pick("FuelTons", "fuelTons", Pick("FuelTons", "fuelTonnage", undefined));
        Norm.FuelNote          = Pick("FuelNote", "fuelNote", undefined);
        Norm.Crew              = Pick("Crew", "crew", Pick("Crew", "crewRequirement", undefined));
        Norm.PurchaseCostMCr   = Pick("PurchaseCostMCr", "costMegaCredits", undefined);
        Norm.MaintenanceCostCr = Pick("MaintenanceCostCr", "maintenanceCostCredits", Pick("MaintenanceCostCr", "runningCostCredits", undefined));
        Norm.Systems           = Pick("Systems", "systems", undefined);
        Norm.Software          = Pick("Software", "software", undefined);
        Norm.Weapons           = Pick("Weapons", "weapons", Pick("Weapons", "armament", undefined));
        Norm.PowerRequirements = Pick("PowerRequirements", "powerRequirements", undefined);
        Norm.Bridge            = Pick("Bridge", "bridge", undefined);
        Norm.Electronics       = Pick("Electronics", "electronics", undefined);
        Norm.Sensors           = Pick("Sensors", "sensors", undefined);
        Norm.Staterooms        = Pick("Staterooms", "staterooms", undefined);
        Norm.CommonAreas       = Pick("CommonAreas", "commonAreas", undefined);
        Norm.Deckplan          = Pick("Deckplan", "deckplan", undefined);
        Norm.Talent            = Pick("Talent", "talent", undefined);
        Norm.PsiCost           = Pick("PsiCost", "psiCost", undefined);
        Norm.Reach             = Pick("Reach", "reach", undefined);
        Norm.Difficulty        = Pick("Difficulty", "difficulty", undefined);
        Norm.Homeworld         = Pick("Homeworld", "homeworld", undefined);
        Norm.Characteristics   = Pick("Characteristics", "characteristics", undefined);
        Norm.Size              = Pick("Size", "size", undefined);
        Norm.Hits              = Pick("Hits", "hits", undefined);
        Norm.Speed             = Pick("Speed", "speed", undefined);
        Norm.Skills            = Pick("Skills", "skills", undefined);
        Norm.Attacks           = Pick("Attacks", "attacks", undefined);
        Norm.Behaviours        = Pick("Behaviours", "behaviours", undefined);
        Norm.RollExpression    = Pick("RollExpression", "rollExpression", undefined);
        Norm.Columns           = Pick("Columns", "columns", undefined);
        Norm.Rows              = Pick("Rows", "rows", undefined);
        Norm.Code              = Pick("Code", "code", undefined);
        Norm.Agility           = Pick("Agility", "agility", undefined);
        Norm.SpeedBand         = Pick("SpeedBand", "speed", Pick("SpeedBand", "speedMaximum", undefined));
        Norm.CruiseSpeed       = Pick("CruiseSpeed", "cruiseSpeed", Pick("CruiseSpeed", "speedCruising", undefined));
        Norm.RangeKm           = Pick("RangeKm", "rangeDisplay", Pick("RangeKm", "range", Pick("RangeKm", "rangeKilometers", undefined)));
        Norm.CruiseRangeKm     = Pick("CruiseRangeKm", "cruiseRange", undefined);
        Norm.Passengers        = Pick("Passengers", "passengers", undefined);
        Norm.CargoTons         = Pick("CargoTons", "cargoDisplay", Pick("CargoTons", "cargoTons", Pick("CargoTons", "cargo", Pick("CargoTons", "cargoTonnage", undefined))));
        Norm.Hull              = Pick("Hull", "hull", Pick("Hull", "hullPoints", undefined));
        Norm.Structure         = Pick("Structure", "structure", undefined);
        Norm.HitDM             = Pick("HitDM", "hitDm", undefined);
        Norm.ComfortLevel      = Pick("ComfortLevel", "comfortLevel", undefined);
        Norm.ArmourFacings     = Pick("ArmourFacings", "armourFacings", undefined);
        Norm.ReactiveArmour    = Pick("ReactiveArmour", "reactiveArmour", undefined);
        Norm.ShippingTons      = Pick("ShippingTons", "shippingTons", Pick("ShippingTons", "shippingTonnage", undefined));
        Norm.StealthAndSensors = Pick("StealthAndSensors", "stealthAndSensors", undefined);
        Norm.Equipment         = Pick("Equipment", "equipment", undefined);
        Norm.Chassis           = Pick("Chassis", "chassis", undefined);
        Norm.Brain             = Pick("Brain", "brain", undefined);
        Norm.Locomotion        = Pick("Locomotion", "locomotion", undefined);
        Norm.Manipulators      = Pick("Manipulators", "manipulators", undefined);
        Norm.Endurance         = Pick("Endurance", "endurance", undefined);
        Norm.Programming       = Pick("Programming", "programming", undefined);
        Norm.Options           = Pick("Options", "options", undefined);
        Norm.Species           = Pick("Species", "species", undefined);
        Norm.Gender            = Pick("Gender", "gender", undefined);
        Norm.Age               = Pick("Age", "age", undefined);
        Norm.Media             = Pick("Media", "media", []);
        return Norm;
    },

    EscapeHTML(TextValue: unknown): string {
        if ((TextValue === null) || (TextValue === undefined)) {
            return "";
        }

        return String(TextValue)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    SyncSourceBadgeWidths(ContainerElement: HTMLElement | null): void {
        if (!ContainerElement) {
            return;
        }

        ContainerElement.style.removeProperty("--MGT2ESourceBadgeWidth");
        const BadgeElements = ContainerElement.querySelectorAll(".MGT2EListSourceBadge");
        if (BadgeElements.length === 0) {
            return;
        }

        let MaxWidth = 0;
        BadgeElements.forEach((BadgeElement) => {
            const MeasuredWidth = Math.ceil(BadgeElement.getBoundingClientRect().width);
            if (MeasuredWidth > MaxWidth) {
                MaxWidth = MeasuredWidth;
            }
        });
        if (MaxWidth > 0) {
            ContainerElement.style.setProperty("--MGT2ESourceBadgeWidth", `${MaxWidth}px`);
        }
    },

    LinkPlainDice(PlainText: string): string {
        if (!PlainText) {
            return "";
        }

        const DicePattern = /\b(D66|D106|D3|D6|[1-9]\d*D(?:3|6|10|20|100)?(?:\s*[+\-–−]\s*\d+)?)\b/g;
        let Html          = "";
        let LastIdx       = 0;
        let Match: RegExpExecArray | null;
        while ((Match = DicePattern.exec(PlainText)) !== null) {
            if (Match.index > LastIdx) {
                Html += this.EscapeHTML(PlainText.slice(LastIdx, Match.index));
            }

            LastIdx        = Match.index + Match[0].length;
            const RawExpr  = Match[1] ?? Match[0];
            const NormExpr = RawExpr.replace(/[–−]/g, "-").replace(/\s+/g, "").toUpperCase();
            Html          += `<button type="button" class="MGT2EDiceLink" data-dice="${this.EscapeHTML(NormExpr)}" title="Roll ${this.EscapeHTML(NormExpr)}">${this.EscapeHTML(RawExpr)}</button>`;
        }

        if (LastIdx < PlainText.length) {
            Html += this.EscapeHTML(PlainText.slice(LastIdx));
        }

        return Html;
    },

    RenderTableCellText(RawText: unknown): string {
        return this.RenderInlineText(RawText, true);
    },

    RenderDiceHeaderCell(LabelText: unknown, RollExpr: string | null): string {
        const LabelStr   = String(LabelText ?? "");
        const HasDmInput = Boolean(RollExpr && (!this.ExtractTableDiceExpr(LabelStr)));
        if (HasDmInput && RollExpr) {
            return `<th class="MGT2EDiceHeader" data-roll-expr="${this.EscapeHTML(RollExpr)}" title="Click to roll ${this.EscapeHTML(RollExpr)}">` +
                '<div class="MGT2EDiceHeaderWrap">' +
                `<span class="MGT2EDiceHeaderLabel">${this.EscapeHTML(LabelStr)}</span>` +
                '<input type="number" class="MGT2ETableDmInput" value="0" step="1" title="Dice Modifier (DM)" aria-label="Dice Modifier" />' +
                "</div></th>";
        }

        return `<th class="MGT2EDiceHeader" data-roll-expr="${this.EscapeHTML(RollExpr ?? "")}" title="Click to roll ${this.EscapeHTML(RollExpr ?? "")}">${this.EscapeHTML(LabelStr)}</th>`;
    },

    RenderInlineText(RawText: unknown, AutoLinkDice = false): string {
        if ((RawText === null) || (RawText === undefined)) {
            return "";
        }

        const SourceText = String(RawText);
        const Pattern    = /\{@(\w+)\s+([^}]+)\}/g;
        let ResultHtml   = "";
        let LastIndex    = 0;
        let Match: RegExpExecArray | null;

        while ((Match = Pattern.exec(SourceText)) !== null) {
            if (Match.index > LastIndex) {
                const PlainSlice = SourceText.slice(LastIndex, Match.index);
                ResultHtml      += AutoLinkDice ? this.LinkPlainDice(PlainSlice) : this.EscapeHTML(PlainSlice);
            }

            LastIndex         = Match.index + Match[0].length;
            const TagType     = Match[1] ?? "";
            const TagPayload  = Match[2] ?? "";
            const Parts       = TagPayload.split("|");
            const TargetName  = (Parts[0] ?? "").trim();
            const DisplayText = (Parts[Parts.length - 1] ?? TargetName).trim();
            const LowerTag    = TagType.toLowerCase();

            if ((LowerTag === "dice") || (LowerTag === "damage")) {
                ResultHtml += `<button type="button" class="MGT2EDiceLink" data-dice="${this.EscapeHTML(TargetName)}" title="Roll ${this.EscapeHTML(TargetName)}">${this.EscapeHTML(DisplayText)}</button>`;
            } else if (LowerTag === "book") {
                const BookId     = TargetName || "CRB";
                const ChapterRef = (Parts[1] ?? "").trim();
                const HeaderRef  = (Parts[2] ?? "").trim();
                ResultHtml      += `<a href="javascript:void(0)" class="MGT2EBookLink" data-book-id="${this.EscapeHTML(BookId)}" data-chapter="${this.EscapeHTML(ChapterRef)}" data-header="${this.EscapeHTML(HeaderRef)}">${this.EscapeHTML(DisplayText)}</a>`;
            } else {
                const CategoryMap: Record<string, string> = {
                    skill: "Skills", career: "Careers", item: "Gear", gear: "Gear",
                    vehicle: "Vehicles", spacecraft: "Spacecraft", ship: "Spacecraft", starship: "Spacecraft",
                    psionic: "Psionics", species: "Species", bestiary: "Bestiary", creature: "Bestiary",
                    robot: "Robots", table: "Tables", rule: "Rules", world: "Worlds"
                };
                const MappedCategory = CategoryMap[LowerTag] ?? "Rules";
                ResultHtml          += `<a href="javascript:void(0)" class="MGT2ERefLink" data-hover-category="${MappedCategory}" data-hover-name="${this.EscapeHTML(TargetName)}">${this.EscapeHTML(DisplayText)}</a>`;
            }
        }

        if (LastIndex < SourceText.length) {
            const TailSlice = SourceText.slice(LastIndex);
            ResultHtml     += AutoLinkDice ? this.LinkPlainDice(TailSlice) : this.EscapeHTML(TailSlice);
        }

        return ResultHtml;
    },

    ExtractTableDiceExpr(HeaderLabel: unknown): string | null {
        const Clean = String(HeaderLabel ?? "").trim();
        if ((/^(?:D2|D3|D6|D10|D66|D106|\d+D\d*(?:\s*[+-]\s*\d+)?)$/i).test(Clean)) {
            return Clean.toUpperCase();
        }

        return null;
    },

    RenderEntries(EntriesList: unknown): string {
        if ((!EntriesList) || (!Array.isArray(EntriesList))) {
            return "";
        }

        return EntriesList.map((Entry) => this.RenderSingleEntry(Entry)).join("");
    },

    RenderSingleEntry(Entry: unknown): string {
        if ((Entry === null) || (Entry === undefined)) {
            return "";
        }

        if (typeof Entry === "string") {
            return `<p class="MGT2EEntryParagraph">${this.RenderInlineText(Entry)}</p>`;
        }

        if (typeof Entry !== "object") {
            return `<p class="MGT2EEntryParagraph">${this.EscapeHTML(String(Entry))}</p>`;
        }

        const EntryObj  = Entry as StatblockEntryObject;
        const EntryType = (EntryObj.type ?? EntryObj.Type ?? "entries").toLowerCase();

        if (EntryType === "list") {
            const Items = EntryObj.items ?? EntryObj.Items ?? [];
            return `<ul class="MGT2EEntryList">${Items.map((Item) => `<li>${this.RenderInlineText(Item)}</li>`).join("")}</ul>`;
        }

        if (EntryType === "table") {
            const Caption       = EntryObj.caption ?? EntryObj.Caption ?? "";
            const ColLabels     = EntryObj.colLabels ?? EntryObj.ColLabels ?? [];
            const Rows          = EntryObj.rows ?? EntryObj.Rows ?? [];
            const DiceExpr      = (ColLabels.length > 0) ? this.ExtractTableDiceExpr(ColLabels[0]) : null;
            const TablePage     = EntryObj.page ?? EntryObj.Page;
            const TablePageAttr = TablePage ? ` data-page="${this.EscapeHTML(String(TablePage))}"` : "";
            let Html            = `<div class="MGT2ETableWrapper"${TablePageAttr}>`;
            if (Caption) {
                Html += `<div class="MGT2ETableCaption">${this.EscapeHTML(Caption)}</div>`;
            }

            Html += `<table class="MGT2EDataTable${DiceExpr ? " MGT2ERollableTable" : ""}">`;
            if (ColLabels.length > 0) {
                Html += `<thead><tr>${ColLabels.map((Col, ColIdx) => ((ColIdx === 0) && DiceExpr) ? this.RenderDiceHeaderCell(Col, DiceExpr) : `<th>${this.EscapeHTML(Col)}</th>`).join("")}</tr></thead>`;
            }

            Html += "<tbody>";
            Rows.forEach((Row) => {
                if (Array.isArray(Row)) {
                    const RollAttr = DiceExpr ? ` data-roll-range="${this.EscapeHTML(String(Row[0] ?? ""))}"` : "";
                    Html          += `<tr${RollAttr}>${Row.map((Cell, CellIdx) => ((CellIdx === 0) && DiceExpr) ? `<td>${this.RenderInlineText(Cell)}</td>` : `<td>${this.RenderTableCellText(Cell)}</td>`).join("")}</tr>`;
                }
            });
            Html += "</tbody></table></div>";
            return Html;
        }

        if (EntryType === "inset") {
            const Title     = EntryObj.name ?? EntryObj.Name ?? "Note";
            const Page      = EntryObj.page ?? EntryObj.Page;
            const PageAttr  = Page ? ` data-page="${this.EscapeHTML(String(Page))}"` : "";
            const PageBadge = Page ? `<span class="MGT2EPageBadge">p.${this.EscapeHTML(String(Page))}</span>` : "";
            const Inner     = this.RenderEntries(EntryObj.entries ?? EntryObj.Entries ?? []);
            return `<div class="MGT2EInsetBox"${PageAttr}><div class="MGT2EInsetTitle"${PageAttr}><span>${this.EscapeHTML(Title)}</span>${PageBadge}</div><div class="MGT2EInsetBody">${Inner}</div></div>`;
        }

        if ((EntryType === "section") || (EntryType === "entries")) {
            const Title    = EntryObj.name ?? EntryObj.Name ?? "";
            const Page     = EntryObj.page ?? EntryObj.Page;
            const PageAttr = Page ? ` data-page="${this.EscapeHTML(String(Page))}"` : "";
            const Inner    = this.RenderEntries(EntryObj.entries ?? EntryObj.Entries ?? []);
            const HeaderHtml = Title
                ? `<div class="MGT2ESectionSubheader"${PageAttr}><span>${this.EscapeHTML(Title)}</span>${Page ? `<span class="MGT2EPageBadge">p.${this.EscapeHTML(String(Page))}</span>` : ""}</div>`
                : "";
            return `<div class="MGT2ESectionBlock"${PageAttr}>${HeaderHtml}${Inner}</div>`;
        }

        return "";
    },

    RenderStatblockHeader(Title: unknown, Subtitle: string, Source: unknown, Page?: unknown): string {
        const SourceValue    = AsString(Source, "CRB") || "CRB";
        const EscapedSource  = this.EscapeHTML(SourceValue);
        const NumericPage    = Number(Page);
        const HasNumericPage = (Page !== null) && (Page !== undefined) && (Page !== "") && Number.isFinite(NumericPage) && (NumericPage > 0);
        const SourceTagHtml  = HasNumericPage
            ? `<button type="button" class="MGT2ESourceTag MGT2EBookLink" data-book-id="${EscapedSource}" data-page="${this.EscapeHTML(String(NumericPage))}" data-header="${this.EscapeHTML(Title ?? "")}" title="Open ${EscapedSource} p.${this.EscapeHTML(String(NumericPage))}"><span class="MGT2EListSourceBadge" data-source="${EscapedSource}">${EscapedSource}</span> p.${this.EscapeHTML(String(NumericPage))}</button>`
            : `<span class="MGT2ESourceTag"><span class="MGT2EListSourceBadge" data-source="${EscapedSource}">${EscapedSource}</span>${Page ? ` p.${this.EscapeHTML(String(Page))}` : ""}</span>`;
        return '<div class="MGT2EStatblockHeader">' +
            '<div class="MGT2EStatblockTitleRow">' +
            `<span class="MGT2EStatblockTitle">${this.EscapeHTML(Title)}</span>` +
            SourceTagHtml +
            "</div>" +
            (Subtitle ? `<div class="MGT2EStatblockSubtitle">${this.EscapeHTML(Subtitle)}</div>` : "") +
            "</div>";
    },

    RenderArtworkGalleryTab(Record: AnyRecord): string {
        const MediaList = AsArray(Record.Media ?? Record.media);
        const Subtitle  = `${MediaList.length} artwork item${MediaList.length === 1 ? "" : "s"}`;
        let Html        = this.RenderStatblockHeader(Record.Name ?? "Artwork", Subtitle, Record.Source, Record.Page);
        Html           += '<div class="MGT2EStatblockBody">';
        Html           += this.RenderArtworkGrid(MediaList);
        Html           += "</div>";
        return Html;
    },

    RenderArtworkGrid(MediaList: unknown[]): string {
        if ((!Array.isArray(MediaList)) || (MediaList.length === 0)) {
            return '<div class="MGT2EEmptyState">No artwork available for this entry.</div>';
        }

        const Cards = MediaList.map((RawItem) => {
            const Item = AsRecord(RawItem);
            if (!Item) {
                return "";
            }

            const RelPath  = AsString(Item.path ?? Item.Path, "").replace(/^\/+/, "");
            if (!RelPath) {
                return "";
            }

            const ImageURL = `/CompendiumData/${RelPath}`;
            const Caption  = AsString(Item.caption ?? Item.Caption, "");
            const Category = AsString(Item.category ?? Item.Category, "Illustration");
            const PageVal  = Item.page ?? Item.Page;
            const AltText  = AsString(Item.alt ?? Item.Alt, Caption || `${Category} p.${AsString(PageVal, "")}`);
            const Width    = AsString(Item.width ?? Item.Width, "");
            const Height   = AsString(Item.height ?? Item.Height, "");
            const DimLabel = (Width && Height) ? `${Width}x${Height}` : "";
            const TitleVal = Caption || `${Category}${PageVal ? ` (p.${String(PageVal)})` : ""}`;
            return '<figure class="MGT2EArtworkCard">' +
                `<button type="button" class="MGT2EArtworkButton" data-image-url="${this.EscapeHTML(ImageURL)}" data-image-title="${this.EscapeHTML(TitleVal)}" title="Open ${this.EscapeHTML(TitleVal)}">` +
                `<img class="MGT2EArtworkImage" src="${this.EscapeHTML(ImageURL)}" alt="${this.EscapeHTML(AltText)}" loading="lazy" />` +
                "</button>" +
                `<figcaption class="MGT2EArtworkMeta">${this.EscapeHTML(TitleVal)}</figcaption>` +
                `<div class="MGT2EArtworkSubmeta">${this.EscapeHTML([Category, PageVal ? `p.${String(PageVal)}` : "", DimLabel].filter(Boolean).join(" | "))}</div>` +
                "</figure>";
        }).join("");
        return `<div class="MGT2EArtworkGrid">${Cards}</div>`;
    },

    RenderStatblock(Category: string, Record: AnyRecord | null, ActiveTabKey: string | null): string {
        if (!Record) {
            return '<div class="MGT2EEmptyState">Select an entry from the list to inspect its details.</div>';
        }

        if (ActiveTabKey === "artwork") {
            return this.RenderArtworkGalleryTab(Record);
        }

        switch (Category) {
            case "Skills":
                return this.RenderSkillStatblock(Record);
            case "Careers":
                return this.RenderCareerStatblock(Record, ActiveTabKey);
            case "Gear":
                return this.RenderGearStatblock(Record);
            case "Vehicles":
                return this.RenderVehicleStatblock(Record);
            case "Spacecraft":
                return this.RenderSpacecraftStatblock(Record, ActiveTabKey);
            case "Psionics":
                return this.RenderPsionicStatblock(Record);
            case "Species":
                return this.RenderSpeciesStatblock(Record);
            case "Bestiary":
                return this.RenderBestiaryStatblock(Record);
            case "Robots":
                return this.RenderRobotStatblock(Record);
            case "Tables":
                return this.RenderTableStatblock(Record);
            case "Worlds":
                return this.RenderWorldStatblock(Record);
            case "Rules":
            default:
                return this.RenderRuleStatblock(Record);
        }
    },

    GetTabsForRecord(Category: string, Record: AnyRecord | null): StatblockTabSpec[] {
        if (!Record) {
            return [];
        }

        let Tabs: StatblockTabSpec[] = [];
        if (Category === "Careers") {
            Tabs = [
                { Key: "overview", Label: "Overview" },
                { Key: "assignments", Label: "Assignments" },
                { Key: "events", Label: "Mishaps & Events" },
                { Key: "benefits", Label: "Mustering Out" }
            ];
        } else if (Category === "Spacecraft") {
            Tabs = [
                { Key: "specs", Label: "Specifications" },
                { Key: "systems", Label: "Systems & Power" }
            ];
        }

        const MediaList = AsArray(Record.Media ?? Record.media);
        if (MediaList.length > 0) {
            if (Tabs.length === 0) {
                Tabs = [{ Key: "details", Label: "Details" }];
            }

            Tabs.push({ Key: "artwork", Label: `Artwork (${MediaList.length})` });
        }

        return Tabs;
    },

    RenderSkillStatblock(Record: AnyRecord): string {
        const Subtitle = `${AsString(Record.Category, "Skill")}${Record.Characteristic ? ` | Characteristic: ${String(Record.Characteristic)}` : ""}`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody">';
        if (Record.Description) {
            Html += `<p class="MGT2EEntryParagraph">${this.RenderInlineText(Record.Description)}</p>`;
        }

        const Specialties = AsArray(Record.Specialties);
        if (Specialties.length > 0) {
            Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Specialities</div><ul class="MGT2EEntryList">';
            Specialties.forEach((Spec) => {
                if (typeof Spec === "string") {
                    Html += `<li>${this.RenderInlineText(Spec)}</li>`;
                } else {
                    const S = Spec as NamedDescEntry;
                    Html   += `<li><strong>${this.EscapeHTML(S.Name ?? "")}:</strong> ${this.RenderInlineText(S.Description ?? "")}</li>`;
                }
            });
            Html += "</ul></div>";
        }

        const CommonChecks = AsArray(Record.CommonChecks);
        if (CommonChecks.length > 0) {
            Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Common Checks</div><ul class="MGT2EEntryList">';
            CommonChecks.forEach((Chk) => {
                if (typeof Chk === "string") {
                    Html += `<li>${this.RenderInlineText(Chk)}</li>`;
                } else {
                    const C = Chk as NamedDescEntry;
                    Html   += `<li><strong>${this.EscapeHTML(C.Task ?? C.Name ?? "")}:</strong> ${this.RenderInlineText(C.Check ?? C.Description ?? "")}</li>`;
                }
            });
            Html += "</ul></div>";
        }

        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    AnnotateCharacteristicTerms(EscapedHtml: string): string {
        return String(EscapedHtml || "")
            .replace(/\bTER\b/g, '<span class="MGT2ECharacteristicNote" data-note-title="TER &mdash; Territory (Aslan)" data-note-body="Male Aslan Travellers use Territory (TER) as an additional characteristic measuring landholdings and personal standing in Hierate society, starting at 0.">TER</span>')
            .replace(/\bCHA\b/g, '<span class="MGT2ECharacteristicNote" data-note-title="CHA &mdash; Charisma (Vargr)" data-note-body="Vargr Travellers use Charisma (CHA, starting 1D+2) instead of Social Standing (SOC) to measure pack dominance, influence, and leadership.">CHA</span>');
    },

    RenderCareerStatblock(Record: AnyRecord, ActiveTabKey: string | null): string {
        const Tab      = ActiveTabKey ?? "overview";
        const Subtitle = `Career | Qualification: ${this.AnnotateCharacteristicTerms(this.EscapeHTML(Record.Qualification ?? "Automatic"))}${Record.Commission ? ` | Commission: ${this.EscapeHTML(Record.Commission)}` : ""}`;
        const Src      = AsString(Record.Source, "CRB") || "CRB";
        let Html       = '<div class="MGT2EStatblockHeader">' +
            '<div class="MGT2EStatblockTitleRow">' +
            `<h2 class="MGT2EStatblockTitle">${this.EscapeHTML(Record.Name)}</h2>` +
            `<span class="MGT2ESourceTag"><span class="MGT2EListSourceBadge" data-source="${this.EscapeHTML(Src)}">${this.EscapeHTML(Src)}</span>${Record.Page ? ` p.${String(Record.Page)}` : ""}</span>` +
            "</div>" +
            `<div class="MGT2EStatblockSubtitle">${Subtitle}</div>` +
            "</div>";
        Html += '<div class="MGT2EStatblockBody">';

        if (Tab === "overview") {
            if (Record.Description) {
                Html += `<p class="MGT2EEntryParagraph">${this.RenderInlineText(Record.Description)}</p>`;
            }

            if (Record.BasicTraining) {
                Html += `<div class="MGT2EPropertyLine"><strong>Basic Training:</strong> ${this.RenderInlineText(Record.BasicTraining)}</div>`;
            }

            const SkillTables = AsRecord(Record.SkillTables) ?? {};
            const TableNames  = Object.keys(SkillTables);
            if (TableNames.length > 0) {
                Html += '<div class="MGT2ETableCaption">Skills &amp; Training Tables (1D)</div><div class="MGT2ECareerTablesGrid">';
                TableNames.forEach((TableKey) => {
                    const Rows = AsArray(SkillTables[TableKey]);
                    Html      += `<table class="MGT2EDataTable MGT2ECompactTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="1D" title="Click to roll 1D">1D</th><th>${this.EscapeHTML(TableKey)}</th></tr></thead><tbody>`;
                    Rows.forEach((Val, Idx) => {
                        Html += `<tr data-roll-range="${Idx + 1}"><td class="MGT2EDiceCol">${Idx + 1}</td><td>${this.RenderTableCellText(Val)}</td></tr>`;
                    });
                    Html += "</tbody></table>";
                });
                Html += "</div>";
            }
        } else if (Tab === "assignments") {
            (AsArray(Record.Assignments) as NamedDescEntry[]).forEach((Asg) => {
                Html += `<div class="MGT2ESectionBlock"><div class="MGT2ESectionSubheader"><span>${this.EscapeHTML(Asg.Name)}</span><span class="MGT2EPageBadge">Surv: ${this.EscapeHTML(Asg.Survival ?? "—")} | Adv: ${this.EscapeHTML(Asg.Advancement ?? "—")}</span></div>`;
                if (Asg.Description) {
                    Html += `<p class="MGT2EEntryParagraph">${this.RenderInlineText(Asg.Description)}</p>`;
                }

                const Skills = AsArray(Asg.Skills);
                if (Skills.length > 0) {
                    Html += '<table class="MGT2EDataTable MGT2ECompactTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="1D" title="Click to roll 1D">1D</th><th>Assignment Skills</th></tr></thead><tbody>';
                    Skills.forEach((S, I) => {
                        Html += `<tr data-roll-range="${I + 1}"><td class="MGT2EDiceCol">${I + 1}</td><td>${this.RenderTableCellText(S)}</td></tr>`;
                    });
                    Html += "</tbody></table>";
                }

                const Ranks = AsArray(Asg.Ranks) as NamedDescEntry[];
                if (Ranks.length > 0) {
                    Html += '<table class="MGT2EDataTable MGT2ECompactTable"><thead><tr><th>Rank</th><th>Title</th><th>Skill or Bonus</th></tr></thead><tbody>';
                    Ranks.forEach((R) => {
                        Html += `<tr><td>${this.EscapeHTML(R.Rank)}</td><td>${this.EscapeHTML(R.Title ?? "—")}</td><td>${this.RenderInlineText(R.Bonus ?? "—")}</td></tr>`;
                    });
                    Html += "</tbody></table>";
                }

                Html += "</div>";
            });
        } else if (Tab === "events") {
            const Mishaps = AsArray(Record.Mishaps);
            if (Mishaps.length > 0) {
                Html += '<div class="MGT2ETableCaption">Mishaps (1D)</div><table class="MGT2EDataTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="1D" title="Click to roll 1D">1D</th><th>Mishap</th></tr></thead><tbody>';
                Mishaps.forEach((M, Idx) => {
                    const Obj     = AsRecord(M) as NamedDescEntry | null;
                    const RollVal = Obj ? (Obj.Roll ?? Obj.roll ?? (Idx + 1)) : (Idx + 1);
                    const DescVal = Obj ? (Obj.Description ?? Obj.description ?? Obj.Effect ?? Obj.effect ?? "") : M;
                    Html         += `<tr data-roll-range="${this.EscapeHTML(RollVal)}"><td class="MGT2EDiceCol">${this.EscapeHTML(RollVal)}</td><td>${this.RenderTableCellText(DescVal)}</td></tr>`;
                });
                Html += "</tbody></table>";
            }

            const Events = AsArray(Record.Events);
            if (Events.length > 0) {
                Html += '<div class="MGT2ETableCaption">Events (2D)</div><table class="MGT2EDataTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="2D" title="Click to roll 2D">2D</th><th>Event</th></tr></thead><tbody>';
                Events.forEach((Ev, Idx) => {
                    const Obj     = AsRecord(Ev) as NamedDescEntry | null;
                    const RollVal = Obj ? (Obj.Roll ?? Obj.roll ?? (Idx + 2)) : (Idx + 2);
                    const DescVal = Obj ? (Obj.Description ?? Obj.description ?? Obj.Effect ?? Obj.effect ?? "") : Ev;
                    Html         += `<tr data-roll-range="${this.EscapeHTML(RollVal)}"><td class="MGT2EDiceCol">${this.EscapeHTML(RollVal)}</td><td>${this.RenderTableCellText(DescVal)}</td></tr>`;
                });
                Html += "</tbody></table>";
            }
        } else if (Tab === "benefits") {
            const Benefits = AsArray(Record.Benefits) as NamedDescEntry[];
            if (Benefits.length > 0) {
                Html += '<div class="MGT2ETableCaption">Mustering Out Benefits (1D)</div><table class="MGT2EDataTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="1D" title="Click to roll 1D">1D</th><th>Cash</th><th>Benefits</th></tr></thead><tbody>';
                Benefits.forEach((B, Idx) => {
                    const RollVal = B.Roll ?? B.roll ?? (Idx + 1);
                    Html         += `<tr data-roll-range="${this.EscapeHTML(RollVal)}"><td class="MGT2EDiceCol">${this.EscapeHTML(RollVal)}</td><td>${this.EscapeHTML(B.Cash ?? "—")}</td><td>${this.RenderTableCellText(B.Benefit ?? "—")}</td></tr>`;
                });
                Html += "</tbody></table>";
            }
        }

        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    RenderGearStatblock(Record: AnyRecord): string {
        const Subtitle = `${AsString(Record.Category, "Equipment")}${Record.Subcategory ? ` (${String(Record.Subcategory)})` : ""}${((Record.TechLevel !== null) && (Record.TechLevel !== undefined)) ? ` | TL ${String(Record.TechLevel)}` : ""}`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody">';
        if (Record.IsReprinted) {
            Html += `<div class="MGT2EPropertyLine"><strong>Edition Notice:</strong> Reprinted in ${this.EscapeHTML(Record.ReprintedInSource ?? "a newer source")}</div>`;
        }

        if (Record.GenericVariant) {
            const GV = String(Record.GenericVariant);
            Html    += `<div class="MGT2EPropertyLine"><strong>Base Item:</strong> ${this.RenderInlineText(`{@item ${GV}|${AsString(Record.Source, "CSC")}|${GV}}`)}</div>`;
        }

        Html          += '<div class="MGT2EStatGrid">';
        const CostText = Record.CostDisplay ?? (((Record.CostCredits !== null) && (Record.CostCredits !== undefined)) ? `Cr${String(Record.CostCredits)}` : "—");
        const MassText = Record.MassDisplay ?? (((Record.MassKilograms !== null) && (Record.MassKilograms !== undefined)) ? `${String(Record.MassKilograms)} kg` : "—");
        Html          += `<div class="MGT2EStatCell"><strong>Cost:</strong> ${this.EscapeHTML(CostText)}</div>`;
        Html          += `<div class="MGT2EStatCell"><strong>Mass:</strong> ${this.EscapeHTML(MassText)}</div>`;
        if (Record.SkillRequired) Html += `<div class="MGT2EStatCell"><strong>Skill:</strong> ${this.EscapeHTML(Record.SkillRequired)}</div>`;
        if (Record.Damage) Html += `<div class="MGT2EStatCell"><strong>Damage:</strong> ${this.EscapeHTML(Record.Damage)}${Record.DamageType ? ` (${this.EscapeHTML(Record.DamageType)})` : ""}</div>`;
        if (Record.WeaponRange) Html += `<div class="MGT2EStatCell"><strong>Range:</strong> ${this.EscapeHTML(Record.WeaponRange)}</div>`;
        if ((Record.MagazineCapacity !== null) && (Record.MagazineCapacity !== undefined)) {
            const AmmoCostText = ((Record.AmmoCostCredits !== null) && (Record.AmmoCostCredits !== undefined)) ? ` (Cr${String(Record.AmmoCostCredits)})` : "";
            Html              += `<div class="MGT2EStatCell"><strong>Magazine:</strong> ${this.EscapeHTML(Record.MagazineCapacity)}${this.EscapeHTML(AmmoCostText)}</div>`;
        }

        if ((Record.ArmorRating !== null) && (Record.ArmorRating !== undefined)) Html += `<div class="MGT2EStatCell"><strong>Protection:</strong> +${this.EscapeHTML(Record.ArmorRating)}</div>`;
        if ((Record.RadiationProtection !== null) && (Record.RadiationProtection !== undefined)) Html += `<div class="MGT2EStatCell"><strong>Rad Protection:</strong> ${this.EscapeHTML(Record.RadiationProtection)}</div>`;
        if ((Record.StrengthBonus !== null) && (Record.StrengthBonus !== undefined)) Html += `<div class="MGT2EStatCell"><strong>STR Bonus:</strong> ${this.EscapeHTML(Record.StrengthBonus)}</div>`;
        if ((Record.DexterityBonus !== null) && (Record.DexterityBonus !== undefined)) Html += `<div class="MGT2EStatCell"><strong>DEX Bonus:</strong> ${this.EscapeHTML(Record.DexterityBonus)}</div>`;
        if ((Record.Slots !== null) && (Record.Slots !== undefined)) Html += `<div class="MGT2EStatCell"><strong>Slots:</strong> ${this.EscapeHTML(Record.Slots)}</div>`;
        if ((Record.Bandwidth !== null) && (Record.Bandwidth !== undefined)) Html += `<div class="MGT2EStatCell"><strong>Bandwidth:</strong> ${this.EscapeHTML(Record.Bandwidth)}</div>`;
        if (Record.IntrusionDifficulty) Html += `<div class="MGT2EStatCell"><strong>Intrusion:</strong> ${this.EscapeHTML(Record.IntrusionDifficulty)}</div>`;
        if (Record.RangeModifier) Html += `<div class="MGT2EStatCell"><strong>Range Mod:</strong> ${this.EscapeHTML(Record.RangeModifier)}</div>`;
        if (Record.DamageModifier) Html += `<div class="MGT2EStatCell"><strong>Damage Mod:</strong> ${this.EscapeHTML(Record.DamageModifier)}</div>`;
        if (Record.CostMultiplier) Html += `<div class="MGT2EStatCell"><strong>Cost Mult:</strong> ${this.EscapeHTML(Record.CostMultiplier)}</div>`;
        if ((Record.Quickdraw !== null) && (Record.Quickdraw !== undefined)) Html += `<div class="MGT2EStatCell"><strong>Quickdraw:</strong> ${this.EscapeHTML(Record.Quickdraw)}</div>`;
        if ((Record.Spaces !== null) && (Record.Spaces !== undefined)) Html += `<div class="MGT2EStatCell"><strong>Spaces:</strong> ${this.EscapeHTML(Record.Spaces)}</div>`;
        Html += "</div>";

        const Compat = AsArray(Record.CompatibleWeapons);
        if (Compat.length > 0) {
            Html += `<div class="MGT2EPropertyLine"><strong>Compatible Weapons:</strong> ${Compat.map((W) => this.EscapeHTML(W)).join(", ")}</div>`;
        }

        const Traits = AsArray(Record.Traits);
        if (Traits.length > 0) {
            Html += `<div class="MGT2EPropertyLine"><strong>Traits:</strong> ${Traits.map((T) => this.EscapeHTML(T)).join(", ")}</div>`;
        }

        Html += this.RenderEntries(Record.Entries);
        const Variants = AsArray(Record.Variants);
        if (Variants.length > 0) {
            Html += '<div class="MGT2ESectionBlock"><div class="MGT2ESectionSubheader"><span>Specific Variants</span></div><ul class="MGT2EEntryList">';
            Variants.forEach((VName) => {
                const V = String(VName);
                Html   += `<li>${this.RenderInlineText(`{@item ${V}|${AsString(Record.Source, "CSC")}|${V}}`)}</li>`;
            });
            Html += "</ul></div>";
        }

        Html += "</div>";
        return Html;
    },

    RenderVehicleStatblock(Record: AnyRecord): string {
        const SubtitleParts = [AsString(Record.Category, "Vehicle"), `TL ${AsString(Record.TechLevel, "—")}`, `Skill: ${AsString(Record.SkillRequired, "Drive")}`];
        if ((Record.Spaces !== null) && (Record.Spaces !== undefined)) {
            const HitNum  = Number(Record.HitDM);
            const HitText = ((Record.HitDM !== null) && (Record.HitDM !== undefined)) ? ` (DM${HitNum >= 0 ? "+" : ""}${HitNum} to hit)` : "";
            SubtitleParts.push(`${String(Record.Spaces)} Spaces${HitText}`);
        }

        let Html = this.RenderStatblockHeader(Record.Name, SubtitleParts.join(" | "), Record.Source, Record.Page);
        Html    += '<div class="MGT2EStatblockBody"><div class="MGT2EStatGrid">';
        Html    += `<div class="MGT2EStatCell"><strong>Agility:</strong> ${this.EscapeHTML(Record.Agility ?? 0)}</div>`;
        Html    += `<div class="MGT2EStatCell"><strong>Speed (Cruise):</strong> ${this.EscapeHTML(Record.SpeedBand ?? "—")}${Record.CruiseSpeed ? ` (${this.EscapeHTML(Record.CruiseSpeed)})` : ""}</div>`;
        Html    += `<div class="MGT2EStatCell"><strong>Range (Cruise):</strong> ${this.EscapeHTML(Record.RangeKm ?? "—")}${Record.CruiseRangeKm ? ` (${this.EscapeHTML(Record.CruiseRangeKm)})` : ""}</div>`;
        Html    += `<div class="MGT2EStatCell"><strong>Crew / Pass:</strong> ${this.EscapeHTML(Record.Crew ?? 1)} / ${this.EscapeHTML(Record.Passengers ?? 0)}</div>`;
        if (Record.ComfortLevel && (Record.ComfortLevel !== "—")) {
            Html += `<div class="MGT2EStatCell"><strong>Comfort:</strong> ${this.EscapeHTML(Record.ComfortLevel)}</div>`;
        }

        const FormatTonnage = (Val: unknown): string => {
            if ((Val === null) || (Val === undefined) || (Val === "")) {
                return "—";
            }

            const Str = String(Val).trim();
            return (/\btons?\b/i).test(Str) ? Str : `${Str} tons`;
        };
        Html += `<div class="MGT2EStatCell"><strong>Cargo:</strong> ${this.EscapeHTML(FormatTonnage(Record.CargoTons ?? 0))}</div>`;
        if ((Record.Structure !== null) && (Record.Structure !== undefined)) {
            Html += `<div class="MGT2EStatCell"><strong>Structure:</strong> ${this.EscapeHTML(Record.Structure)}</div>`;
        } else {
            Html += `<div class="MGT2EStatCell"><strong>Hull:</strong> ${this.EscapeHTML(Record.Hull ?? "—")}</div>`;
        }

        Html += `<div class="MGT2EStatCell"><strong>Shipping:</strong> ${this.EscapeHTML(FormatTonnage(Record.ShippingTons))}</div>`;
        Html += `<div class="MGT2EStatCell"><strong>Cost:</strong> ${this.EscapeHTML(Record.CostDisplay ?? "—")}</div>`;
        Html += "</div>";

        const ArmourFacings = AsRecord(Record.ArmourFacings);
        const ArmorObj      = AsRecord(Record.Armor);
        if (ArmourFacings && (Object.keys(ArmourFacings).length > 0)) {
            const FacingOrder = ["forward", "port", "dorsal", "aft", "starboard", "ventral"];
            const FacingParts = FacingOrder
                .filter((F) => (ArmourFacings[F] !== undefined) && (ArmourFacings[F] !== ""))
                .map((F) => `${F.charAt(0).toUpperCase()}${F.slice(1)} ${String(ArmourFacings[F])}`);
            if (FacingParts.length > 0) {
                Html += `<div class="MGT2EPropertyLine"><strong>Armour:</strong> ${this.EscapeHTML(FacingParts.join(" | "))}${Record.ReactiveArmour ? ` (${this.EscapeHTML(Record.ReactiveArmour)})` : ""}</div>`;
            }
        } else if (ArmorObj) {
            Html += `<div class="MGT2EPropertyLine"><strong>Armour:</strong> Front ${this.EscapeHTML(ArmorObj.Front ?? 0)} | Rear ${this.EscapeHTML(ArmorObj.Rear ?? 0)} | Sides ${this.EscapeHTML(ArmorObj.Sides ?? 0)}</div>`;
        }

        const Traits = AsArray(Record.Traits);
        if (Traits.length > 0) {
            Html += `<div class="MGT2EPropertyLine"><strong>Traits:</strong> ${Traits.map((T) => this.EscapeHTML(T)).join(", ")}</div>`;
        }

        const StealthAndSensors = AsRecord(Record.StealthAndSensors);
        if (StealthAndSensors && (Object.keys(StealthAndSensors).length > 0)) {
            Html += '<div class="MGT2ETableCaption">Systems &amp; Signatures</div><table class="MGT2EDataTable MGT2ECompactTable"><thead><tr><th>System</th><th>Rating / DM</th></tr></thead><tbody>';
            Object.entries(StealthAndSensors).forEach(([SysName, SysVal]) => {
                Html += `<tr><td>${this.EscapeHTML(SysName)}</td><td>${this.EscapeHTML(SysVal)}</td></tr>`;
            });
            Html += "</tbody></table>";
        }

        const Equip = AsArray(Record.Equipment);
        if (Equip.length > 0) {
            Html += `<div class="MGT2EPropertyLine"><strong>Equipment:</strong> ${Equip.map((E) => this.RenderInlineText(E)).join(", ")}</div>`;
        }

        const Weapons = AsArray(Record.Weapons);
        if (Weapons.length > 0) {
            const HasExtendedCols = Weapons.some((W) => {
                const Obj = AsRecord(W) as NamedDescEntry | null;
                return Boolean(Obj && ((Obj.Magazine !== undefined) || (Obj.magazine !== undefined) || (Obj.FireControl !== undefined) || (Obj.fireControl !== undefined)));
            });
            Html += `<div class="MGT2ETableCaption">Mounted Weapons</div><table class="MGT2EDataTable"><thead><tr><th>Weapon</th><th>Range</th>${HasExtendedCols ? "" : "<th>Fire Arc</th>"}<th>Damage</th>${HasExtendedCols ? "<th>Magazine</th><th>Mag Cost</th>" : ""}<th>Traits</th>${HasExtendedCols ? "<th>Fire Control</th>" : ""}</tr></thead><tbody>`;
            Weapons.forEach((W) => {
                if (typeof W === "string") {
                    Html += `<tr><td colspan="${HasExtendedCols ? 7 : 5}">${this.RenderInlineText(W)}</td></tr>`;
                } else {
                    const Obj       = W as NamedDescEntry;
                    const WTraits   = Obj.Traits ?? Obj.traits ?? [];
                    const TraitsStr = Array.isArray(WTraits) ? (WTraits.join(", ") || "—") : String(WTraits);
                    if (HasExtendedCols) {
                        Html += `<tr><td>${this.RenderInlineText(Obj.Name ?? Obj.name ?? "")}</td><td>${this.EscapeHTML(Obj.Range ?? Obj.range ?? "—")}</td><td>${this.EscapeHTML(Obj.Damage ?? Obj.damage ?? "—")}</td><td>${this.EscapeHTML(Obj.Magazine ?? Obj.magazine ?? "—")}</td><td>${this.EscapeHTML(Obj.MagazineCost ?? Obj.magazineCost ?? Obj.Cost ?? Obj.cost ?? "—")}</td><td>${this.EscapeHTML(TraitsStr)}</td><td>${this.EscapeHTML(Obj.FireControl ?? Obj.fireControl ?? "—")}</td></tr>`;
                    } else {
                        Html += `<tr><td>${this.RenderInlineText(Obj.Name ?? Obj.name ?? "")}</td><td>${this.EscapeHTML(Obj.Range ?? Obj.range ?? "—")}</td><td>${this.EscapeHTML(Obj.FireArc ?? Obj.fireArc ?? Obj.arc ?? "—")}</td><td>${this.EscapeHTML(Obj.Damage ?? Obj.damage ?? "—")}</td><td>${this.EscapeHTML(TraitsStr)}</td></tr>`;
                    }
                }
            });
            Html += "</tbody></table>";
        }

        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    RenderSpacecraftStatblock(Record: AnyRecord, ActiveTabKey: string | null): string {
        const Tab      = ActiveTabKey ?? "specs";
        const Subtitle = `${AsString(Record.ShipClass, "Spacecraft")} | TL ${AsString(Record.TechLevel, "—")} | ${AsString(Record.Tonnage, "—")} tons (${AsString(Record.HullConfig, "Standard")})`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody">';

        if (Tab === "specs") {
            Html += '<div class="MGT2EStatGrid">';
            Html += `<div class="MGT2EStatCell"><strong>Hull:</strong> ${this.EscapeHTML(Record.HullPoints ?? "—")}</div>`;
            Html += `<div class="MGT2EStatCell"><strong>Armour:</strong> ${this.EscapeHTML(Record.Armor ?? "0")}</div>`;
            Html += `<div class="MGT2EStatCell"><strong>M-Drive:</strong> ${this.EscapeHTML(Record.MDrive ?? "—")}</div>`;
            Html += `<div class="MGT2EStatCell"><strong>J-Drive:</strong> ${this.EscapeHTML(Record.JDrive ?? "—")}</div>`;
            Html += `<div class="MGT2EStatCell"><strong>Power Plant:</strong> ${this.EscapeHTML(Record.PowerPlant ?? "—")}</div>`;
            Html += `<div class="MGT2EStatCell"><strong>Fuel:</strong> ${this.EscapeHTML(Record.FuelTons ?? 0)} tons${Record.FuelNote ? ` (${this.EscapeHTML(Record.FuelNote)})` : ""}</div>`;
            Html += `<div class="MGT2EStatCell"><strong>Cargo:</strong> ${this.EscapeHTML(Record.CargoTons ?? 0)} tons</div>`;
            Html += `<div class="MGT2EStatCell"><strong>Purchase Cost:</strong> MCr${this.EscapeHTML(Record.PurchaseCostMCr ?? "—")}</div>`;
            Html += `<div class="MGT2EStatCell"><strong>Maintenance:</strong> Cr${this.EscapeHTML(Record.MaintenanceCostCr ?? "—")}/mo</div>`;
            Html += "</div>";
            if (Record.Crew) Html += `<div class="MGT2EPropertyLine"><strong>Crew:</strong> ${this.EscapeHTML(Record.Crew)}</div>`;
            if (Record.Staterooms) Html += `<div class="MGT2EPropertyLine"><strong>Staterooms:</strong> ${this.EscapeHTML(Record.Staterooms)}</div>`;
            if (Record.CommonAreas) Html += `<div class="MGT2EPropertyLine"><strong>Common Areas:</strong> ${this.EscapeHTML(Record.CommonAreas)}</div>`;
            if (Record.Bridge) Html += `<div class="MGT2EPropertyLine"><strong>Bridge:</strong> ${this.EscapeHTML(Record.Bridge)}</div>`;
            if (Record.Electronics) Html += `<div class="MGT2EPropertyLine"><strong>Computer:</strong> ${this.EscapeHTML(Record.Electronics)}</div>`;
            if (Record.Sensors) Html += `<div class="MGT2EPropertyLine"><strong>Sensors:</strong> ${this.EscapeHTML(Record.Sensors)}</div>`;
            const Weapons = AsArray(Record.Weapons);
            if (Weapons.length > 0) {
                Html += `<div class="MGT2EPropertyLine"><strong>Armament:</strong> ${Weapons.map((W) => this.RenderInlineText((typeof W === "string") ? W : ((W as NamedDescEntry).Name ?? (W as NamedDescEntry).name ?? JSON.stringify(W)))).join("; ")}</div>`;
            }

            if (Record.Deckplan) {
                const DeckplanText = Array.isArray(Record.Deckplan) ? Record.Deckplan.join(", ") : Record.Deckplan;
                Html              += `<div class="MGT2EPropertyLine"><strong>Deckplan Notes:</strong> ${this.RenderInlineText(DeckplanText)}</div>`;
            }
        } else {
            const PowerReqs = AsArray(Record.PowerRequirements);
            if (PowerReqs.length > 0) {
                Html += `<div class="MGT2EPropertyLine"><strong>Power Requirements:</strong> ${PowerReqs.map((P) => this.EscapeHTML(P)).join(" | ")}</div>`;
            }

            const Software = AsArray(Record.Software);
            if (Software.length > 0) {
                Html += `<div class="MGT2EPropertyLine"><strong>Software:</strong> ${Software.map((S) => this.RenderInlineText(S)).join(", ")}</div>`;
            }

            const Systems = AsArray(Record.Systems);
            if (Systems.length > 0) {
                Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Ship Systems &amp; Accommodations</div><ul class="MGT2EEntryList">';
                Systems.forEach((Sys) => {
                    Html += `<li>${this.RenderInlineText((typeof Sys === "string") ? Sys : ((Sys as NamedDescEntry).Name ?? (Sys as NamedDescEntry).name ?? JSON.stringify(Sys)))}</li>`;
                });
                Html += "</ul></div>";
            }
        }

        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    RenderPsionicStatblock(Record: AnyRecord): string {
        const Subtitle = `${AsString(Record.Talent, "Psionic")} Power | Characteristic: ${AsString(Record.Characteristic, "PSI")}`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody"><div class="MGT2EStatGrid">';
        Html          += `<div class="MGT2EStatCell"><strong>Check:</strong> ${this.EscapeHTML(Record.Difficulty ?? "Average (8+)")}</div>`;
        Html          += `<div class="MGT2EStatCell"><strong>Reach:</strong> ${this.EscapeHTML(Record.Reach ?? "Self")}</div>`;
        Html          += `<div class="MGT2EStatCell"><strong>PSI Cost:</strong> ${this.EscapeHTML(Record.PsiCost ?? "0")}</div>`;
        Html          += "</div>";
        Html          += this.RenderEntries(Record.Entries);
        Html          += "</div>";
        return Html;
    },

    RenderSpeciesStatblock(Record: AnyRecord): string {
        const Subtitle = `Playable Species${Record.Homeworld ? ` | Homeworld: ${String(Record.Homeworld)}` : ""}`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody">';
        const Chars    = AsRecord(Record.Characteristics);
        if (Chars && (Object.keys(Chars).length > 0)) {
            const Entries = Object.entries(Chars);
            const AllZero = Entries.every(([, V]) => (String(V).trim() === "+0") || (String(V).trim() === "0"));
            const ModText = AllZero ? "+0" : this.AnnotateCharacteristicTerms(Entries.map(([K, V]) => this.EscapeHTML(`${K} ${String(V)}`)).join(", "));
            Html         += `<div class="MGT2EPropertyLine"><strong>Characteristic Modifiers:</strong> ${ModText}</div>`;
        }

        const Traits = AsArray(Record.Traits);
        if (Traits.length > 0) {
            Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Species Traits</div><ul class="MGT2EEntryList">';
            Traits.forEach((T) => {
                Html += `<li>${this.RenderInlineText(T)}</li>`;
            });
            Html += "</ul></div>";
        }

        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    RenderBestiaryStatblock(Record: AnyRecord): string {
        const Chars = AsRecord(Record.Characteristics);
        const IsNpc = Boolean(Record.Species || Record.Gender || Record.Age || (Chars && (Object.keys(Chars).length > 0)) || (Record.Category && (/scoundrel|contact|adversary|character|npc/i).test(String(Record.Category))));
        if (IsNpc) {
            const SubtitleParts = [AsString(Record.Category, "NPC")];
            if (Record.Species && (Record.Species !== "—")) SubtitleParts.push(String(Record.Species));
            if (Record.Gender && (Record.Gender !== "—")) SubtitleParts.push(String(Record.Gender));
            if (Record.Age && (Record.Age !== "—")) SubtitleParts.push(`Age ${String(Record.Age)}`);
            let Html = this.RenderStatblockHeader(Record.Name, SubtitleParts.join(" | "), Record.Source, Record.Page);
            Html    += '<div class="MGT2EStatblockBody">';
            if (Chars && (Object.keys(Chars).length > 0)) {
                Html += '<div class="MGT2ENpcCharsGrid">';
                ["STR", "DEX", "END", "INT", "EDU", "SOC", "REP", "PSI", "TER"].forEach((StatKey) => {
                    if ((Chars[StatKey] !== undefined) && (Chars[StatKey] !== null) && (Chars[StatKey] !== "")) {
                        Html += `<div class="MGT2ENpcCharCell"><span class="MGT2ENpcCharLabel">${StatKey}</span><span class="MGT2ENpcCharVal">${this.EscapeHTML(Chars[StatKey])}</span></div>`;
                    }
                });
                Html += "</div>";
            }

            const Traits = AsArray(Record.Traits);
            if (Traits.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Traits:</strong> ${Traits.map((T) => this.EscapeHTML(T)).join(", ")}</div>`;
            const Skills = AsArray(Record.Skills);
            if (Skills.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Skills:</strong> ${Skills.map((S) => this.EscapeHTML(S)).join(", ")}</div>`;
            const EquipRec = AsRecord(Record.Equipment);
            if (EquipRec) {
                const EquipKeys = Object.keys(EquipRec);
                if (EquipKeys.length > 0) {
                    Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Equipment</div>';
                    EquipKeys.forEach((EqKey) => {
                        const EqVal  = EquipRec[EqKey];
                        const EqText = Array.isArray(EqVal) ? EqVal.join(", ") : AsString(EqVal, "—");
                        Html        += `<div class="MGT2EPropertyLine"><strong>${this.EscapeHTML(EqKey)}:</strong> ${this.RenderInlineText(EqText)}</div>`;
                    });
                    Html += "</div>";
                }
            } else if (Array.isArray(Record.Equipment) && (Record.Equipment.length > 0)) {
                Html += `<div class="MGT2EPropertyLine"><strong>Equipment:</strong> ${Record.Equipment.map((E) => this.RenderInlineText(E)).join(", ")}</div>`;
            }

            Html += this.RenderEntries(Record.Entries);
            Html += "</div>";
            return Html;
        }

        const Subtitle = `${AsString(Record.Category, "Animal")}${Record.Size ? ` | ${String(Record.Size)}` : ""}`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody"><div class="MGT2EStatGrid">';
        Html          += `<div class="MGT2EStatCell"><strong>Hits:</strong> ${this.EscapeHTML(Record.Hits ?? "—")}</div>`;
        Html          += `<div class="MGT2EStatCell"><strong>Speed:</strong> ${this.EscapeHTML(Record.Speed ?? "—")}</div>`;
        Html          += `<div class="MGT2EStatCell"><strong>Armour:</strong> ${this.EscapeHTML(Record.Armor ?? "0")}</div>`;
        Html          += "</div>";
        const Skills   = AsArray(Record.Skills);
        if (Skills.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Skills:</strong> ${Skills.map((S) => this.EscapeHTML(S)).join(", ")}</div>`;
        const Attacks  = AsArray(Record.Attacks);
        if (Attacks.length > 0) {
            Html += `<div class="MGT2EPropertyLine"><strong>Attacks:</strong> ${Attacks.map((A) => {
                if (typeof A === "string") return this.EscapeHTML(A);
                const Obj          = A as NamedDescEntry;
                const AttackName   = Obj.Name ?? Obj.name ?? "";
                const AttackDamage = Obj.Damage ?? Obj.damage ?? "";
                return this.EscapeHTML(AttackName + (AttackDamage ? ` (${AttackDamage})` : ""));
            }).filter(Boolean).join(", ")}</div>`;
        }

        const Traits = AsArray(Record.Traits);
        if (Traits.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Traits:</strong> ${Traits.map((T) => this.EscapeHTML(T)).join(", ")}</div>`;
        const Behaviours = AsArray(Record.Behaviours);
        if (Behaviours.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Behaviour:</strong> ${Behaviours.map((B) => this.EscapeHTML(B)).join(", ")}</div>`;
        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    RenderRobotStatblock(Record: AnyRecord): string {
        const Subtitle = `${AsString(Record.Chassis, "Robot")} | TL ${AsString(Record.TechLevel, "—")}`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody"><div class="MGT2EStatGrid">';
        if ((Record.Hits !== null) && (Record.Hits !== undefined)) Html += `<div class="MGT2EStatCell"><strong>Hits:</strong> ${this.EscapeHTML(Record.Hits)}</div>`;
        if (Record.Locomotion) Html += `<div class="MGT2EStatCell"><strong>Locomotion:</strong> ${this.EscapeHTML(Record.Locomotion)}</div>`;
        if (Record.Speed) Html += `<div class="MGT2EStatCell"><strong>Speed:</strong> ${this.EscapeHTML(Record.Speed)}</div>`;
        if (Record.Endurance) Html += `<div class="MGT2EStatCell"><strong>Endurance:</strong> ${this.EscapeHTML(Record.Endurance)}</div>`;
        if (Record.CostDisplay || Record.CostCredits) {
            Html += `<div class="MGT2EStatCell"><strong>Cost:</strong> ${this.EscapeHTML(Record.CostDisplay ?? `Cr${String(Record.CostCredits)}`)}</div>`;
        }

        Html += "</div>";
        if (Record.Programming || Record.Brain) Html += `<div class="MGT2EPropertyLine"><strong>Programming:</strong> ${this.EscapeHTML(Record.Programming ?? Record.Brain)}</div>`;
        const Skills = AsArray(Record.Skills);
        if (Skills.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Skills:</strong> ${Skills.map((S) => this.EscapeHTML(S)).join(", ")}</div>`;
        const Attacks = AsArray(Record.Attacks);
        if (Attacks.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Attacks:</strong> ${Attacks.map((A) => this.EscapeHTML((typeof A === "string") ? A : ((A as NamedDescEntry).Name ?? (A as NamedDescEntry).name ?? ""))).filter(Boolean).join(", ")}</div>`;
        if (Record.Manipulators) Html += `<div class="MGT2EPropertyLine"><strong>Manipulators:</strong> ${this.EscapeHTML(Record.Manipulators)}</div>`;
        const Traits = AsArray(Record.Traits);
        if (Traits.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Traits:</strong> ${Traits.map((T) => this.EscapeHTML(T)).join(", ")}</div>`;
        const Options = AsArray(Record.Options);
        if (Options.length > 0) Html += `<div class="MGT2EPropertyLine"><strong>Options:</strong> ${Options.map((O) => this.RenderInlineText(O)).join(", ")}</div>`;
        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    RenderTableStatblock(Record: AnyRecord): string {
        const Subtitle = `${AsString(Record.Category, "Table")}${Record.RollExpression ? ` | Roll: ${String(Record.RollExpression)}` : ""}`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody">';
        const Columns  = AsArray(Record.Columns);
        const Rows     = AsArray(Record.Rows);
        const RollExpr = Record.RollExpression ? String(Record.RollExpression) : ((Columns.length > 0) ? this.ExtractTableDiceExpr(Columns[0]) : null);
        if (Rows.length > 0) {
            Html += '<table class="MGT2EDataTable MGT2ERollableTable">';
            if (Columns.length > 0) {
                Html += `<thead><tr>${Columns.map((C, ColIdx) => ((ColIdx === 0) && RollExpr) ? this.RenderDiceHeaderCell(C, RollExpr) : `<th>${this.EscapeHTML(C)}</th>`).join("")}</tr></thead>`;
            }

            Html += "<tbody>";
            Rows.forEach((RawRow, Index) => {
                if (!Array.isArray(RawRow)) {
                    return;
                }

                const RollCell = String(RawRow[0] ?? "");
                Html          += `<tr data-row-index="${Index}" data-roll-range="${this.EscapeHTML(RollCell)}">${RawRow.map((Cell, CellIdx) => ((CellIdx === 0) && RollExpr) ? `<td>${this.RenderInlineText(Cell)}</td>` : `<td>${this.RenderTableCellText(Cell)}</td>`).join("")}</tr>`;
            });
            Html += "</tbody></table>";
        }

        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    RenderWorldStatblock(Record: AnyRecord): string {
        const Subtitle = `${AsString(Record.Category, "World Creation")}${Record.Code ? ` | Code: ${String(Record.Code)}` : ""}`;
        let Html       = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html          += '<div class="MGT2EStatblockBody">' +
            '<div class="MGT2EUwpDecoderBox">' +
            '<div class="MGT2EUwpDecoderTitle">UWP Decoder</div>' +
            '<div class="MGT2EUwpInputRow">' +
            '<button type="button" id="MGT2EUwpRandomiseButton" class="Button MGT2ESmallButton" title="Randomise a UWP using CRB Ch. 14 rules">Randomise</button>' +
            '<input type="text" id="MGT2EUwpInput" class="MGT2EListSearchInput" placeholder="e.g. Cogri 0101 CA6A643-9 N Ri Wa A or A867974-C" value="CA6A643-9" />' +
            '<button type="button" id="MGT2EUwpDecodeButton" class="Button MGT2ESmallButton">Decode</button>' +
            "</div>" +
            '<div id="MGT2EUwpOutput" class="MGT2EUwpOutput"></div>' +
            "</div>";
        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    RenderRuleStatblock(Record: AnyRecord): string {
        let Html = this.RenderStatblockHeader(Record.Name, AsString(Record.Category, "Rule"), Record.Source, Record.Page);
        Html    += '<div class="MGT2EStatblockBody">';
        if ((Record.Source === "BH") && (/contract generator/i).test(AsString(Record.Name))) {
            Html += '<div id="MGT2ELibraryContractGeneratorHost" class="MGT2EContractGeneratorBox"></div>';
        }

        Html += this.RenderEntries(Record.Entries);
        Html += "</div>";
        return Html;
    },

    GenerateRandomUwp(): string {
        const Roll1D = (): number => Math.floor(Math.random() * 6) + 1;
        const Roll2D = (): number => Roll1D() + Roll1D();
        const Clamp  = (Val: number, Min: number, Max: number): number => Math.max(Min, Math.min(Max, Val));
        const ToHex  = (Val: number): string => {
            const Digits = "0123456789ABCDEFGH";
            return Digits[Clamp(Val, 0, (Digits.length - 1))] ?? "0";
        };

        const Size       = Roll2D() - 2;
        const Atmosphere = Clamp(Roll2D() - 7 + Size, 0, 15);
        let Hydrographics = 0;
        if (Size > 1) {
            let HydDm = Atmosphere;
            if ((Atmosphere <= 1) || (Atmosphere >= 10)) {
                HydDm -= 4;
            }

            Hydrographics = Clamp(Roll2D() - 7 + HydDm, 0, 10);
        }

        const Population = Roll2D() - 2;
        let StarportDm   = 0;
        if (Population >= 10) StarportDm = 2;
        else if (Population >= 8) StarportDm = 1;
        else if (Population <= 2) StarportDm = -2;
        else if (Population <= 4) StarportDm = -1;
        const StarportRoll = Roll2D() + StarportDm;
        let Starport       = "X";
        if (StarportRoll >= 11) Starport = "A";
        else if (StarportRoll >= 9) Starport = "B";
        else if (StarportRoll >= 7) Starport = "C";
        else if (StarportRoll >= 5) Starport = "D";
        else if (StarportRoll >= 3) Starport = "E";

        const Government = (Population === 0) ? 0 : Clamp(Roll2D() - 7 + Population, 0, 15);
        const LawLevel   = (Population === 0) ? 0 : Clamp(Roll2D() - 7 + Government, 0, 15);
        let TechDm       = 0;
        if (Starport === "A") TechDm += 6;
        else if (Starport === "B") TechDm += 4;
        else if (Starport === "C") TechDm += 2;
        else if (Starport === "X") TechDm -= 4;
        if (Size <= 1) TechDm += 2;
        else if (Size <= 4) TechDm += 1;
        if ((Atmosphere <= 3) || (Atmosphere >= 10)) TechDm += 1;
        if ((Hydrographics === 0) || (Hydrographics === 9)) TechDm += 1;
        else if (Hydrographics === 10) TechDm += 2;
        if (((Population >= 1) && (Population <= 5)) || (Population === 8)) TechDm += 1;
        else if (Population === 9) TechDm += 2;
        else if (Population >= 10) TechDm += 4;
        if ((Government === 0) || (Government === 5)) TechDm += 1;
        else if (Government === 7) TechDm += 2;
        else if ((Government === 13) || (Government === 14)) TechDm -= 2;

        const TechLevel = Clamp(Roll1D() + TechDm, 0, 16);
        return `${Starport}${ToHex(Size)}${ToHex(Atmosphere)}${ToHex(Hydrographics)}${ToHex(Population)}${ToHex(Government)}${ToHex(LawLevel)}-${ToHex(TechLevel)}`;
    },

    DecodeUwpString(RawInput: string): string {
        const Cleaned = (RawInput || "").trim();
        if (!Cleaned) {
            return "Enter a UWP string such as CA6A643-9.";
        }

        const Match = Cleaned.match(/([A-EX])([0-9A-F])([0-9A-F])([0-9A-F])([0-9A-F])([0-9A-F])([0-9A-F])-([0-9A-G])/i);
        if (!Match) {
            return "Could not find a valid 7-digit+TL UWP pattern (e.g. CA6A643-9).";
        }

        const HexVal      = (Ch: string): number => parseInt(Ch.toUpperCase(), 17);
        const StarportMap: Record<string, string> = { A: "A (Excellent)", B: "B (Good)", C: "C (Routine)", D: "D (Poor)", E: "E (Frontier)", X: "X (No Starport)" };
        const SizeMap    : Record<string, string> = { 0: "<1,000 km (Negligible G)", 1: "1,600 km (0.05G)", 2: "3,200 km (0.15G)", 3: "4,800 km (0.25G)", 4: "6,400 km (0.35G)", 5: "8,000 km (0.45G)", 6: "9,600 km (0.7G)", 7: "11,200 km (0.9G)", 8: "12,800 km (1.0G)", 9: "14,400 km (1.25G)", A: "16,000 km (1.4G)" };
        const AtmoMap    : Record<string, string> = { 0: "None", 1: "Trace", 2: "Very Thin, Tainted", 3: "Very Thin", 4: "Thin, Tainted", 5: "Thin", 6: "Standard", 7: "Standard, Tainted", 8: "Dense", 9: "Dense, Tainted", A: "Exotic", B: "Corrosive", C: "Insidious", D: "Very Dense", E: "Low", F: "Unusual" };

        const Upper = Match.map((M) => M.toUpperCase());
        const Sp    = Upper[1] ?? "X";
        const Sz    = Upper[2] ?? "0";
        const At    = Upper[3] ?? "0";
        const Hy    = Upper[4] ?? "0";
        const Po    = Upper[5] ?? "0";
        const Gv    = Upper[6] ?? "0";
        const Lw    = Upper[7] ?? "0";
        const Tl    = Upper[8] ?? "0";
        return '<div class="MGT2EStatGrid">' +
            `<div class="MGT2EStatCell"><strong>Starport:</strong> ${StarportMap[Sp] ?? Sp}</div>` +
            `<div class="MGT2EStatCell"><strong>Size:</strong> ${Sz} (${SizeMap[Sz] ?? "Custom"})</div>` +
            `<div class="MGT2EStatCell"><strong>Atmosphere:</strong> ${At} (${AtmoMap[At] ?? "Custom"})</div>` +
            `<div class="MGT2EStatCell"><strong>Hydrographics:</strong> ${Hy} (${HexVal(Hy) * 10}%)</div>` +
            `<div class="MGT2EStatCell"><strong>Population:</strong> ${Po} (~10^${HexVal(Po)})</div>` +
            `<div class="MGT2EStatCell"><strong>Government:</strong> ${Gv}</div>` +
            `<div class="MGT2EStatCell"><strong>Law Level:</strong> ${Lw}</div>` +
            `<div class="MGT2EStatCell"><strong>Tech Level:</strong> ${HexVal(Tl)}</div>` +
            "</div>";
    }
};

window.MGT2ERenderer = MGT2ERenderer;
