const MGT2ERenderer = {
    NormalizeRecord: function (Raw) {
        if (!Raw || typeof Raw !== "object") {
            return Raw;
        }
        const Pick = (Pascal, Camel, Fallback) => {
            if (Raw[Pascal] !== undefined) return Raw[Pascal];
            if (Raw[Camel] !== undefined) return Raw[Camel];
            return Fallback;
        };
        const Norm = Object.assign({}, Raw);
        Norm.Name = Pick("Name", "name", "");
        Norm.Source = Pick("Source", "source", "CRB");
        Norm.Page = Pick("Page", "page", null);
        Norm.Category = Pick("Category", "category", Pick("SkillType", "skillType", undefined));
        Norm.Subcategory = Pick("Subcategory", "subcategory", undefined);
        Norm.VariantCategory = Pick("VariantCategory", "variantCategory", "Basic");
        Norm.GenericVariant = Pick("GenericVariant", "genericVariant", undefined);
        Norm.Variants = Pick("Variants", "variants", undefined);
        Norm.IsReprinted = Boolean(Pick("IsReprinted", "isReprinted", false));
        Norm.ReprintedInSource = Pick("ReprintedInSource", "reprintedInSource", undefined);
        Norm.TechLevel = Pick("TechLevel", "techLevel", undefined);
        Norm.CostCredits = Pick("CostCredits", "costCredits", undefined);
        Norm.CostDisplay = Pick("CostDisplay", "costDisplay", Norm.CostCredits !== undefined && Norm.CostCredits !== null ? "Cr" + Norm.CostCredits : undefined);
        Norm.MassKilograms = Pick("MassKilograms", "massKilograms", undefined);
        Norm.MassDisplay = Pick("MassDisplay", "massDisplay", undefined);
        Norm.SkillRequired = Pick("SkillRequired", "skill", undefined);
        Norm.Damage = Pick("Damage", "damage", undefined);
        Norm.DamageType = Pick("DamageType", "damageType", undefined);
        Norm.WeaponRange = Pick("WeaponRange", "range", undefined);
        Norm.MagazineCapacity = Pick("MagazineCapacity", "magazine", undefined);
        Norm.AmmoCostCredits = Pick("AmmoCostCredits", "magazineCost", undefined);
        Norm.ArmorRating = Pick("ArmorRating", "armor", undefined);
        Norm.RadiationProtection = Pick("RadiationProtection", "rad", undefined);
        Norm.StrengthBonus = Pick("StrengthBonus", "strengthBonus", undefined);
        Norm.DexterityBonus = Pick("DexterityBonus", "dexterityBonus", undefined);
        Norm.Slots = Pick("Slots", "slots", undefined);
        Norm.Bandwidth = Pick("Bandwidth", "bandwidth", undefined);
        Norm.IntrusionDifficulty = Pick("IntrusionDifficulty", "intrusionDifficulty", undefined);
        Norm.RangeModifier = Pick("RangeModifier", "rangeModifier", undefined);
        Norm.DamageModifier = Pick("DamageModifier", "damageModifier", undefined);
        Norm.CostMultiplier = Pick("CostMultiplier", "costMultiplier", undefined);
        Norm.CompatibleWeapons = Pick("CompatibleWeapons", "compatibleWeapons", undefined);
        Norm.Quickdraw = Pick("Quickdraw", "quickdraw", undefined);
        Norm.Spaces = Pick("Spaces", "spaces", undefined);
        const RawTraits = Pick("Traits", "traits", undefined);
        Norm.Traits = Array.isArray(RawTraits)
            ? RawTraits
            : (typeof RawTraits === "string"
                ? RawTraits.split(",").map((TraitItem) => TraitItem.trim()).filter(Boolean)
                : undefined);
        Norm.Entries = Pick("Entries", "entries", undefined);
        Norm.Characteristic = Pick("Characteristic", "characteristic", undefined);
        Norm.Specialties = Pick("Specialties", "specialties", undefined);
        Norm.Description = Pick("Description", "description", undefined);
        Norm.CommonChecks = Pick("CommonChecks", "commonChecks", undefined);
        Norm.Qualification = Pick("Qualification", "qualification", undefined);
        Norm.BasicTraining = Pick("BasicTraining", "basicTraining", undefined);
        Norm.Commission = Pick("Commission", "commission", undefined);
        Norm.Assignments = (Pick("Assignments", "assignments", []) || []).map((Asg) => ({
            Name: Asg.Name || Asg.name || "",
            Description: Asg.Description || Asg.description || "",
            Survival: Asg.Survival || Asg.survivalScore || "—",
            Advancement: Asg.Advancement || Asg.advancementScore || "—",
            Skills: Asg.Skills || Asg.specialistSkills || [],
            Ranks: (Asg.Ranks || Asg.ranksAndTitles || []).map((R) => ({
                Rank: R.Rank !== undefined ? R.Rank : (R.rank !== undefined ? R.rank : ""),
                Title: R.Title || R.title || "—",
                Bonus: R.Bonus || R.bonus || R.skillOrBonus || "—"
            }))
        }));

        let SynthesizedSkillTables = Pick("SkillTables", "skillTables", null);
        if (!SynthesizedSkillTables) {
            SynthesizedSkillTables = {};
            if (Array.isArray(Raw.personalDevelopment) && Raw.personalDevelopment.length > 0) {
                SynthesizedSkillTables["Personal Development"] = Raw.personalDevelopment;
            }
            if (Array.isArray(Raw.serviceSkills) && Raw.serviceSkills.length > 0) {
                SynthesizedSkillTables["Service Skills"] = Raw.serviceSkills;
            }
            if (Array.isArray(Raw.advancedEducation) && Raw.advancedEducation.length > 0) {
                const AdvLabel = Raw.advancedEducationRequirement
                    ? "Advanced Education (" + Raw.advancedEducationRequirement + ")"
                    : "Advanced Education";
                SynthesizedSkillTables[AdvLabel] = Raw.advancedEducation;
            }
            if (Array.isArray(Raw.officer) && Raw.officer.length > 0) {
                SynthesizedSkillTables["Officer"] = Raw.officer;
            }
        }
        Norm.SkillTables = SynthesizedSkillTables;

        Norm.Mishaps = Pick("Mishaps", "mishaps", undefined);
        Norm.Events = Pick("Events", "events", undefined);

        let SynthesizedBenefits = Pick("Benefits", "benefits", null);
        if (!SynthesizedBenefits && (Array.isArray(Raw.musteringOutCash) || Array.isArray(Raw.musteringOutBenefits))) {
            const CashList = Array.isArray(Raw.musteringOutCash) ? Raw.musteringOutCash : [];
            const BenefitList = Array.isArray(Raw.musteringOutBenefits) ? Raw.musteringOutBenefits : [];
            const RowCount = Math.max(CashList.length, BenefitList.length);
            SynthesizedBenefits = [];
            for (let Idx = 0; Idx < RowCount; Idx++) {
                const RawCash = CashList[Idx];
                const CashText = typeof RawCash === "number"
                    ? "Cr" + RawCash.toLocaleString()
                    : (RawCash !== undefined && RawCash !== null ? String(RawCash) : "—");
                SynthesizedBenefits.push({
                    Roll: Idx + 1,
                    Cash: CashText,
                    Benefit: BenefitList[Idx] !== undefined ? BenefitList[Idx] : "—"
                });
            }
        }
        Norm.Benefits = SynthesizedBenefits;

        Norm.Tonnage = Pick("Tonnage", "hullTonnage", undefined);
        Norm.ShipClass = Pick("ShipClass", "shipClass", undefined);
        Norm.HullPoints = Pick("HullPoints", "hullPoints", undefined);
        Norm.HullConfig = Pick("HullConfig", "hullConfig", undefined);
        if (Raw.armorFront !== undefined || Raw.armorRear !== undefined || Raw.armorSides !== undefined) {
            Norm.Armor = {
                Front: Raw.armorFront ?? 0,
                Rear: Raw.armorRear ?? 0,
                Sides: Raw.armorSides ?? 0
            };
        } else {
            Norm.Armor = Pick("Armor", "armor", undefined);
        }
        Norm.MDrive = Pick("MDrive", "mDrive", Pick("MDrive", "maneuverDrive", undefined));
        Norm.JDrive = Pick("JDrive", "jDrive", Pick("JDrive", "jumpDrive", undefined));
        Norm.PowerPlant = Pick("PowerPlant", "powerPlant", undefined);
        Norm.FuelTons = Pick("FuelTons", "fuelTons", Pick("FuelTons", "fuelTonnage", undefined));
        Norm.FuelNote = Pick("FuelNote", "fuelNote", undefined);
        Norm.Crew = Pick("Crew", "crew", Pick("Crew", "crewRequirement", undefined));
        Norm.PurchaseCostMCr = Pick("PurchaseCostMCr", "costMegaCredits", undefined);
        Norm.MaintenanceCostCr = Pick("MaintenanceCostCr", "maintenanceCostCredits", Pick("MaintenanceCostCr", "runningCostCredits", undefined));
        Norm.Systems = Pick("Systems", "systems", undefined);
        Norm.Software = Pick("Software", "software", undefined);
        Norm.Weapons = Pick("Weapons", "weapons", Pick("Weapons", "armament", undefined));
        Norm.PowerRequirements = Pick("PowerRequirements", "powerRequirements", undefined);
        Norm.Bridge = Pick("Bridge", "bridge", undefined);
        Norm.Electronics = Pick("Electronics", "electronics", undefined);
        Norm.Sensors = Pick("Sensors", "sensors", undefined);
        Norm.Staterooms = Pick("Staterooms", "staterooms", undefined);
        Norm.CommonAreas = Pick("CommonAreas", "commonAreas", undefined);
        Norm.Deckplan = Pick("Deckplan", "deckplan", undefined);
        Norm.Talent = Pick("Talent", "talent", undefined);
        Norm.PsiCost = Pick("PsiCost", "psiCost", undefined);
        Norm.Reach = Pick("Reach", "reach", undefined);
        Norm.Difficulty = Pick("Difficulty", "difficulty", undefined);
        Norm.Homeworld = Pick("Homeworld", "homeworld", undefined);
        Norm.Characteristics = Pick("Characteristics", "characteristics", undefined);
        Norm.Size = Pick("Size", "size", undefined);
        Norm.Hits = Pick("Hits", "hits", undefined);
        Norm.Speed = Pick("Speed", "speed", undefined);
        Norm.Skills = Pick("Skills", "skills", undefined);
        Norm.Attacks = Pick("Attacks", "attacks", undefined);
        Norm.Behaviours = Pick("Behaviours", "behaviours", undefined);
        Norm.RollExpression = Pick("RollExpression", "rollExpression", undefined);
        Norm.Columns = Pick("Columns", "columns", undefined);
        Norm.Rows = Pick("Rows", "rows", undefined);
        Norm.Code = Pick("Code", "code", undefined);
        Norm.Agility = Pick("Agility", "agility", undefined);
        Norm.SpeedBand = Pick("SpeedBand", "speed", Pick("SpeedBand", "speedMaximum", undefined));
        Norm.CruiseSpeed = Pick("CruiseSpeed", "cruiseSpeed", Pick("CruiseSpeed", "speedCruising", undefined));
        Norm.RangeKm = Pick("RangeKm", "rangeDisplay", Pick("RangeKm", "range", Pick("RangeKm", "rangeKilometers", undefined)));
        Norm.CruiseRangeKm = Pick("CruiseRangeKm", "cruiseRange", undefined);
        Norm.Passengers = Pick("Passengers", "passengers", undefined);
        Norm.CargoTons = Pick("CargoTons", "cargoDisplay", Pick("CargoTons", "cargoTons", Pick("CargoTons", "cargo", Pick("CargoTons", "cargoTonnage", undefined))));
        Norm.Hull = Pick("Hull", "hull", Pick("Hull", "hullPoints", undefined));
        Norm.Structure = Pick("Structure", "structure", undefined);
        Norm.HitDM = Pick("HitDM", "hitDm", undefined);
        Norm.ComfortLevel = Pick("ComfortLevel", "comfortLevel", undefined);
        Norm.ArmourFacings = Pick("ArmourFacings", "armourFacings", undefined);
        Norm.ReactiveArmour = Pick("ReactiveArmour", "reactiveArmour", undefined);
        Norm.ShippingTons = Pick("ShippingTons", "shippingTons", Pick("ShippingTons", "shippingTonnage", undefined));
        Norm.StealthAndSensors = Pick("StealthAndSensors", "stealthAndSensors", undefined);
        Norm.Equipment = Pick("Equipment", "equipment", undefined);
        Norm.Chassis = Pick("Chassis", "chassis", undefined);
        Norm.Brain = Pick("Brain", "brain", undefined);
        Norm.Locomotion = Pick("Locomotion", "locomotion", undefined);
        Norm.Manipulators = Pick("Manipulators", "manipulators", undefined);
        Norm.Endurance = Pick("Endurance", "endurance", undefined);
        Norm.Programming = Pick("Programming", "programming", undefined);
        Norm.Options = Pick("Options", "options", undefined);
        Norm.Species = Pick("Species", "species", undefined);
        Norm.Gender = Pick("Gender", "gender", undefined);
        Norm.Age = Pick("Age", "age", undefined);
        return Norm;
    },

    EscapeHtml: function (TextValue) {
        if (TextValue === null || TextValue === undefined) {
            return "";
        }
        return String(TextValue)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    SyncSourceBadgeWidths: function (ContainerElement) {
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
            ContainerElement.style.setProperty("--MGT2ESourceBadgeWidth", MaxWidth + "px");
        }
    },

    LinkPlainDice: function (PlainText) {
        if (!PlainText) {
            return "";
        }
        const DicePattern = /\b(D66|D106|D3|D6|[1-9]\d*D(?:3|6|10|20|100)?(?:\s*[+\-–−]\s*\d+)?)\b/g;
        let Html = "";
        let LastIdx = 0;
        let Match;
        while ((Match = DicePattern.exec(PlainText)) !== null) {
            if (Match.index > LastIdx) {
                Html += this.EscapeHtml(PlainText.slice(LastIdx, Match.index));
            }
            LastIdx = Match.index + Match[0].length;
            const RawExpr = Match[1];
            const NormExpr = RawExpr.replace(/[–−]/g, "-").replace(/\s+/g, "").toUpperCase();
            Html += '<button type="button" class="MGT2EDiceLink" data-dice="' + this.EscapeHtml(NormExpr) + '" title="Roll ' + this.EscapeHtml(NormExpr) + '">' + this.EscapeHtml(RawExpr) + '</button>';
        }
        if (LastIdx < PlainText.length) {
            Html += this.EscapeHtml(PlainText.slice(LastIdx));
        }
        return Html;
    },

    RenderTableCellText: function (RawText) {
        return this.RenderInlineText(RawText, true);
    },

    RenderDiceHeaderCell: function (LabelText, RollExpr) {
        const LabelStr = String(LabelText ?? "");
        const HasDmInput = Boolean(RollExpr && !this.ExtractTableDiceExpr(LabelStr));
        if (HasDmInput) {
            return '<th class="MGT2EDiceHeader" data-roll-expr="' + this.EscapeHtml(RollExpr) + '" title="Click to roll ' + this.EscapeHtml(RollExpr) + '">' +
                '<div class="MGT2EDiceHeaderWrap">' +
                '<span class="MGT2EDiceHeaderLabel">' + this.EscapeHtml(LabelStr) + '</span>' +
                '<input type="number" class="MGT2ETableDmInput" value="0" step="1" title="Dice Modifier (DM)" aria-label="Dice Modifier" />' +
                '</div></th>';
        }
        return '<th class="MGT2EDiceHeader" data-roll-expr="' + this.EscapeHtml(RollExpr) + '" title="Click to roll ' + this.EscapeHtml(RollExpr) + '">' + this.EscapeHtml(LabelStr) + '</th>';
    },

    RenderInlineText: function (RawText, AutoLinkDice) {
        if (RawText === null || RawText === undefined) {
            return "";
        }
        const SourceText = String(RawText);
        const Pattern = /\{@(\w+)\s+([^}]+)\}/g;
        let ResultHtml = "";
        let LastIndex = 0;
        let Match;

        while ((Match = Pattern.exec(SourceText)) !== null) {
            if (Match.index > LastIndex) {
                const PlainSlice = SourceText.slice(LastIndex, Match.index);
                ResultHtml += AutoLinkDice ? this.LinkPlainDice(PlainSlice) : this.EscapeHtml(PlainSlice);
            }
            LastIndex = Match.index + Match[0].length;

            const TagType = Match[1];
            const TagPayload = Match[2];
            const Parts = TagPayload.split("|");
            const TargetName = (Parts[0] || "").trim();
            const DisplayText = (Parts[Parts.length - 1] || TargetName).trim();
            const LowerTag = TagType.toLowerCase();

            if (LowerTag === "dice" || LowerTag === "damage") {
                ResultHtml += '<button type="button" class="MGT2EDiceLink" data-dice="' + this.EscapeHtml(TargetName) + '" title="Roll ' + this.EscapeHtml(TargetName) + '">' + this.EscapeHtml(DisplayText) + '</button>';
            } else if (LowerTag === "book") {
                const BookId = TargetName || "CRB";
                const ChapterRef = (Parts[1] || "").trim();
                const HeaderRef = (Parts[2] || "").trim();
                ResultHtml += '<a href="javascript:void(0)" class="MGT2EBookLink" data-book-id="' + this.EscapeHtml(BookId) + '" data-chapter="' + this.EscapeHtml(ChapterRef) + '" data-header="' + this.EscapeHtml(HeaderRef) + '">' + this.EscapeHtml(DisplayText) + '</a>';
            } else {
                const CategoryMap = {
                    skill: "Skills",
                    career: "Careers",
                    item: "Gear",
                    gear: "Gear",
                    vehicle: "Vehicles",
                    spacecraft: "Spacecraft",
                    ship: "Spacecraft",
                    starship: "Spacecraft",
                    psionic: "Psionics",
                    species: "Species",
                    bestiary: "Bestiary",
                    creature: "Bestiary",
                    robot: "Robots",
                    table: "Tables",
                    rule: "Rules",
                    world: "Worlds"
                };

                const MappedCategory = CategoryMap[LowerTag] || "Rules";
                ResultHtml += '<a href="javascript:void(0)" class="MGT2ERefLink" data-hover-category="' + MappedCategory + '" data-hover-name="' + this.EscapeHtml(TargetName) + '">' + this.EscapeHtml(DisplayText) + '</a>';
            }
        }

        if (LastIndex < SourceText.length) {
            const TailSlice = SourceText.slice(LastIndex);
            ResultHtml += AutoLinkDice ? this.LinkPlainDice(TailSlice) : this.EscapeHtml(TailSlice);
        }

        return ResultHtml;
    },

    ExtractTableDiceExpr: function (HeaderLabel) {
        const Clean = String(HeaderLabel || "").trim();
        if (/^(?:D2|D3|D6|D10|D66|D106|\d+D\d*(?:\s*[+-]\s*\d+)?)$/i.test(Clean)) {
            return Clean.toUpperCase();
        }
        return null;
    },

    RenderEntries: function (EntriesList) {
        if (!EntriesList || !Array.isArray(EntriesList)) {
            return "";
        }
        return EntriesList.map((Entry) => this.RenderSingleEntry(Entry)).join("");
    },

    RenderSingleEntry: function (Entry) {
        if (Entry === null || Entry === undefined) {
            return "";
        }
        if (typeof Entry === "string") {
            return '<p class="MGT2EEntryParagraph">' + this.RenderInlineText(Entry) + '</p>';
        }
        if (typeof Entry !== "object") {
            return '<p class="MGT2EEntryParagraph">' + this.EscapeHtml(String(Entry)) + '</p>';
        }

        const EntryType = (Entry.type || Entry.Type || "entries").toLowerCase();

        if (EntryType === "list") {
            const Items = Entry.items || Entry.Items || [];
            return '<ul class="MGT2EEntryList">' + Items.map((Item) => '<li>' + this.RenderInlineText(Item) + '</li>').join("") + '</ul>';
        }

        if (EntryType === "table") {
            const Caption = Entry.caption || Entry.Caption || "";
            const ColLabels = Entry.colLabels || Entry.ColLabels || [];
            const Rows = Entry.rows || Entry.Rows || [];
            const DiceExpr = ColLabels.length > 0 ? this.ExtractTableDiceExpr(ColLabels[0]) : null;
            let Html = '<div class="MGT2ETableWrapper">';
            if (Caption) {
                Html += '<div class="MGT2ETableCaption">' + this.EscapeHtml(Caption) + '</div>';
            }
            Html += '<table class="MGT2EDataTable' + (DiceExpr ? ' MGT2ERollableTable' : '') + '">';
            if (ColLabels.length > 0) {
                Html += '<thead><tr>' + ColLabels.map((Col, ColIdx) => {
                    if (ColIdx === 0 && DiceExpr) {
                        return this.RenderDiceHeaderCell(Col, DiceExpr);
                    }
                    return '<th>' + this.EscapeHtml(Col) + '</th>';
                }).join("") + '</tr></thead>';
            }
            Html += '<tbody>';
            Rows.forEach((Row) => {
                if (Array.isArray(Row)) {
                    const RollAttr = DiceExpr ? ' data-roll-range="' + this.EscapeHtml(String(Row[0] ?? "")) + '"' : '';
                    Html += '<tr' + RollAttr + '>' + Row.map((Cell, CellIdx) => {
                        if (CellIdx === 0 && DiceExpr) {
                            return '<td>' + this.RenderInlineText(Cell) + '</td>';
                        }
                        return '<td>' + this.RenderTableCellText(Cell) + '</td>';
                    }).join("") + '</tr>';
                }
            });
            Html += '</tbody></table></div>';
            return Html;
        }

        if (EntryType === "inset") {
            const Title = Entry.name || Entry.Name || "Note";
            const Inner = this.RenderEntries(Entry.entries || Entry.Entries || []);
            return '<div class="MGT2EInsetBox"><div class="MGT2EInsetTitle">' + this.EscapeHtml(Title) + '</div><div class="MGT2EInsetBody">' + Inner + '</div></div>';
        }

        if (EntryType === "section" || EntryType === "entries") {
            const Title = Entry.name || Entry.Name || "";
            const Page = Entry.page || Entry.Page;
            const Inner = this.RenderEntries(Entry.entries || Entry.Entries || []);
            let HeaderHtml = "";
            if (Title) {
                HeaderHtml = '<div class="MGT2ESectionSubheader"><span>' + this.EscapeHtml(Title) + '</span>' + (Page ? '<span class="MGT2EPageBadge">p.' + Page + '</span>' : '') + '</div>';
            }
            return '<div class="MGT2ESectionBlock">' + HeaderHtml + Inner + '</div>';
        }

        return "";
    },

    RenderStatblockHeader: function (Title, Subtitle, Source, Page) {
        const EscapedSource = this.EscapeHtml(Source || "CRB");
        return '<div class="MGT2EStatblockHeader">' +
            '<div class="MGT2EStatblockTitleRow">' +
            '<span class="MGT2EStatblockTitle">' + this.EscapeHtml(Title) + '</span>' +
            '<span class="MGT2ESourceTag"><span class="MGT2EListSourceBadge" data-source="' + EscapedSource + '">' + EscapedSource + '</span>' + (Page ? ' p.' + Page : '') + '</span>' +
            '</div>' +
            (Subtitle ? '<div class="MGT2EStatblockSubtitle">' + this.EscapeHtml(Subtitle) + '</div>' : '') +
            '</div>';
    },

    RenderStatblock: function (Category, Record, ActiveTabKey) {
        if (!Record) {
            return '<div class="MGT2EEmptyState">Select an entry from the list to inspect its details.</div>';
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

    GetTabsForRecord: function (Category, Record) {
        if (!Record) {
            return [];
        }
        if (Category === "Careers") {
            return [
                { Key: "overview", Label: "Overview" },
                { Key: "assignments", Label: "Assignments" },
                { Key: "events", Label: "Mishaps & Events" },
                { Key: "benefits", Label: "Mustering Out" }
            ];
        }
        if (Category === "Spacecraft") {
            return [
                { Key: "specs", Label: "Specifications" },
                { Key: "systems", Label: "Systems & Power" }
            ];
        }
        return [];
    },

    RenderSkillStatblock: function (Record) {
        const Subtitle = (Record.Category || "Skill") + (Record.Characteristic ? " | Characteristic: " + Record.Characteristic : "");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody">';
        if (Record.Description) {
            Html += '<p class="MGT2EEntryParagraph">' + this.RenderInlineText(Record.Description) + '</p>';
        }
        if (Record.Specialties && Record.Specialties.length > 0) {
            Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Specialities</div><ul class="MGT2EEntryList">';
            Record.Specialties.forEach((Spec) => {
                if (typeof Spec === "string") {
                    Html += '<li>' + this.RenderInlineText(Spec) + '</li>';
                } else {
                    Html += '<li><strong>' + this.EscapeHtml(Spec.Name || "") + ':</strong> ' + this.RenderInlineText(Spec.Description || "") + '</li>';
                }
            });
            Html += '</ul></div>';
        }
        if (Record.CommonChecks && Record.CommonChecks.length > 0) {
            Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Common Checks</div><ul class="MGT2EEntryList">';
            Record.CommonChecks.forEach((Chk) => {
                if (typeof Chk === "string") {
                    Html += '<li>' + this.RenderInlineText(Chk) + '</li>';
                } else {
                    Html += '<li><strong>' + this.EscapeHtml(Chk.Task || Chk.Name || "") + ':</strong> ' + this.RenderInlineText(Chk.Check || Chk.Description || "") + '</li>';
                }
            });
            Html += '</ul></div>';
        }
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    AnnotateCharacteristicTerms: function (EscapedHtml) {
        return String(EscapedHtml || "")
            .replace(/\bTER\b/g, '<span class="MGT2ECharacteristicNote" data-note-title="TER &mdash; Territory (Aslan)" data-note-body="Male Aslan Travellers use Territory (TER) as an additional characteristic measuring landholdings and personal standing in Hierate society, starting at 0.">TER</span>')
            .replace(/\bCHA\b/g, '<span class="MGT2ECharacteristicNote" data-note-title="CHA &mdash; Charisma (Vargr)" data-note-body="Vargr Travellers use Charisma (CHA, starting 1D+2) instead of Social Standing (SOC) to measure pack dominance, influence, and leadership.">CHA</span>');
    },

    RenderCareerStatblock: function (Record, ActiveTabKey) {
        const Tab = ActiveTabKey || "overview";
        const Subtitle = "Career | Qualification: " + this.AnnotateCharacteristicTerms(this.EscapeHtml(Record.Qualification || "Automatic")) + (Record.Commission ? " | Commission: " + this.EscapeHtml(Record.Commission) : "");
        let Html = '<div class="MGT2EStatblockHeader">' +
            '<div class="MGT2EStatblockTitleRow">' +
            '<h2 class="MGT2EStatblockTitle">' + this.EscapeHtml(Record.Name) + '</h2>' +
            '<span class="MGT2ESourceTag"><span class="MGT2EListSourceBadge" data-source="' + this.EscapeHtml(Record.Source || "CRB") + '">' + this.EscapeHtml(Record.Source || "CRB") + '</span>' + (Record.Page ? ' p.' + Record.Page : '') + '</span>' +
            '</div>' +
            '<div class="MGT2EStatblockSubtitle">' + Subtitle + '</div>' +
            '</div>';
        Html += '<div class="MGT2EStatblockBody">';

        if (Tab === "overview") {
            if (Record.Description) {
                Html += '<p class="MGT2EEntryParagraph">' + this.RenderInlineText(Record.Description) + '</p>';
            }
            if (Record.BasicTraining) {
                Html += '<div class="MGT2EPropertyLine"><strong>Basic Training:</strong> ' + this.RenderInlineText(Record.BasicTraining) + '</div>';
            }
            const SkillTables = Record.SkillTables || {};
            const TableNames = Object.keys(SkillTables);
            if (TableNames.length > 0) {
                Html += '<div class="MGT2ETableCaption">Skills &amp; Training Tables (1D)</div>';
                Html += '<div class="MGT2ECareerTablesGrid">';
                TableNames.forEach((TableKey) => {
                    const Rows = SkillTables[TableKey] || [];
                    Html += '<table class="MGT2EDataTable MGT2ECompactTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="1D" title="Click to roll 1D">1D</th><th>' + this.EscapeHtml(TableKey) + '</th></tr></thead><tbody>';
                    Rows.forEach((Val, Idx) => {
                        Html += '<tr data-roll-range="' + (Idx + 1) + '"><td class="MGT2EDiceCol">' + (Idx + 1) + '</td><td>' + this.RenderTableCellText(Val) + '</td></tr>';
                    });
                    Html += '</tbody></table>';
                });
                Html += '</div>';
            }
        } else if (Tab === "assignments") {
            const Assignments = Record.Assignments || [];
            Assignments.forEach((Asg) => {
                Html += '<div class="MGT2ESectionBlock">';
                Html += '<div class="MGT2ESectionSubheader"><span>' + this.EscapeHtml(Asg.Name) + '</span><span class="MGT2EPageBadge">Surv: ' + this.EscapeHtml(Asg.Survival || "—") + ' | Adv: ' + this.EscapeHtml(Asg.Advancement || "—") + '</span></div>';
                if (Asg.Description) {
                    Html += '<p class="MGT2EEntryParagraph">' + this.RenderInlineText(Asg.Description) + '</p>';
                }
                if (Asg.Skills && Asg.Skills.length > 0) {
                    Html += '<table class="MGT2EDataTable MGT2ECompactTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="1D" title="Click to roll 1D">1D</th><th>Assignment Skills</th></tr></thead><tbody>';
                    Asg.Skills.forEach((S, I) => {
                        Html += '<tr data-roll-range="' + (I + 1) + '"><td class="MGT2EDiceCol">' + (I + 1) + '</td><td>' + this.RenderTableCellText(S) + '</td></tr>';
                    });
                    Html += '</tbody></table>';
                }
                if (Asg.Ranks && Asg.Ranks.length > 0) {
                    Html += '<table class="MGT2EDataTable MGT2ECompactTable"><thead><tr><th>Rank</th><th>Title</th><th>Skill or Bonus</th></tr></thead><tbody>';
                    Asg.Ranks.forEach((R) => {
                        Html += '<tr><td>' + this.EscapeHtml(R.Rank) + '</td><td>' + this.EscapeHtml(R.Title || "—") + '</td><td>' + this.RenderInlineText(R.Bonus || "—") + '</td></tr>';
                    });
                    Html += '</tbody></table>';
                }
                Html += '</div>';
            });
        } else if (Tab === "events") {
            const Mishaps = Record.Mishaps || [];
            if (Mishaps.length > 0) {
                Html += '<div class="MGT2ETableCaption">Mishaps (1D)</div><table class="MGT2EDataTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="1D" title="Click to roll 1D">1D</th><th>Mishap</th></tr></thead><tbody>';
                Mishaps.forEach((M, Idx) => {
                    const RollVal = typeof M === "object" ? (M.Roll ?? M.roll ?? (Idx + 1)) : (Idx + 1);
                    const DescVal = typeof M === "object" ? (M.Description ?? M.description ?? M.Effect ?? M.effect ?? "") : M;
                    Html += '<tr data-roll-range="' + this.EscapeHtml(RollVal) + '"><td class="MGT2EDiceCol">' + this.EscapeHtml(RollVal) + '</td><td>' + this.RenderTableCellText(DescVal) + '</td></tr>';
                });
                Html += '</tbody></table>';
            }
            const Events = Record.Events || [];
            if (Events.length > 0) {
                Html += '<div class="MGT2ETableCaption">Events (2D)</div><table class="MGT2EDataTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="2D" title="Click to roll 2D">2D</th><th>Event</th></tr></thead><tbody>';
                Events.forEach((Ev, Idx) => {
                    const RollVal = typeof Ev === "object" ? (Ev.Roll ?? Ev.roll ?? (Idx + 2)) : (Idx + 2);
                    const DescVal = typeof Ev === "object" ? (Ev.Description ?? Ev.description ?? Ev.Effect ?? Ev.effect ?? "") : Ev;
                    Html += '<tr data-roll-range="' + this.EscapeHtml(RollVal) + '"><td class="MGT2EDiceCol">' + this.EscapeHtml(RollVal) + '</td><td>' + this.RenderTableCellText(DescVal) + '</td></tr>';
                });
                Html += '</tbody></table>';
            }
        } else if (Tab === "benefits") {
            const Benefits = Record.Benefits || [];
            if (Benefits.length > 0) {
                Html += '<div class="MGT2ETableCaption">Mustering Out Benefits (1D)</div><table class="MGT2EDataTable MGT2ERollableTable"><thead><tr><th class="MGT2EDiceHeader" data-roll-expr="1D" title="Click to roll 1D">1D</th><th>Cash</th><th>Benefits</th></tr></thead><tbody>';
                Benefits.forEach((B, Idx) => {
                    const RollVal = B.Roll ?? B.roll ?? (Idx + 1);
                    Html += '<tr data-roll-range="' + this.EscapeHtml(RollVal) + '"><td class="MGT2EDiceCol">' + this.EscapeHtml(RollVal) + '</td><td>' + this.EscapeHtml(B.Cash || "—") + '</td><td>' + this.RenderTableCellText(B.Benefit || "—") + '</td></tr>';
                });
                Html += '</tbody></table>';
            }
        }

        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderGearStatblock: function (Record) {
        const Subtitle = (Record.Category || "Equipment") + (Record.Subcategory ? " (" + Record.Subcategory + ")" : "") + (Record.TechLevel !== null && Record.TechLevel !== undefined ? " | TL " + Record.TechLevel : "");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody">';
        if (Record.IsReprinted) {
            const NewerSource = Record.ReprintedInSource || "a newer source";
            Html += '<div class="MGT2EPropertyLine"><strong>Edition Notice:</strong> Reprinted in ' + this.EscapeHtml(NewerSource) + '</div>';
        }
        if (Record.GenericVariant) {
            Html += '<div class="MGT2EPropertyLine"><strong>Base Item:</strong> ' + this.RenderInlineText("{@item " + Record.GenericVariant + "|" + (Record.Source || "CSC") + "|" + Record.GenericVariant + "}") + '</div>';
        }
        Html += '<div class="MGT2EStatGrid">';
        const CostText = Record.CostDisplay || ((Record.CostCredits !== null && Record.CostCredits !== undefined) ? "Cr" + Record.CostCredits : "—");
        const MassText = Record.MassDisplay || ((Record.MassKilograms !== null && Record.MassKilograms !== undefined) ? Record.MassKilograms + " kg" : "—");
        Html += '<div class="MGT2EStatCell"><strong>Cost:</strong> ' + this.EscapeHtml(CostText) + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>Mass:</strong> ' + this.EscapeHtml(MassText) + '</div>';
        if (Record.SkillRequired) Html += '<div class="MGT2EStatCell"><strong>Skill:</strong> ' + this.EscapeHtml(Record.SkillRequired) + '</div>';
        if (Record.Damage) Html += '<div class="MGT2EStatCell"><strong>Damage:</strong> ' + this.EscapeHtml(Record.Damage) + (Record.DamageType ? " (" + this.EscapeHtml(Record.DamageType) + ")" : "") + '</div>';
        if (Record.WeaponRange) Html += '<div class="MGT2EStatCell"><strong>Range:</strong> ' + this.EscapeHtml(Record.WeaponRange) + '</div>';
        if (Record.MagazineCapacity !== null && Record.MagazineCapacity !== undefined) {
            const AmmoCostText = (Record.AmmoCostCredits !== null && Record.AmmoCostCredits !== undefined) ? " (Cr" + Record.AmmoCostCredits + ")" : "";
            Html += '<div class="MGT2EStatCell"><strong>Magazine:</strong> ' + this.EscapeHtml(Record.MagazineCapacity) + this.EscapeHtml(AmmoCostText) + '</div>';
        }
        if (Record.ArmorRating !== null && Record.ArmorRating !== undefined) Html += '<div class="MGT2EStatCell"><strong>Protection:</strong> +' + this.EscapeHtml(Record.ArmorRating) + '</div>';
        if (Record.RadiationProtection !== null && Record.RadiationProtection !== undefined) Html += '<div class="MGT2EStatCell"><strong>Rad Protection:</strong> ' + this.EscapeHtml(Record.RadiationProtection) + '</div>';
        if (Record.StrengthBonus !== null && Record.StrengthBonus !== undefined) Html += '<div class="MGT2EStatCell"><strong>STR Bonus:</strong> ' + this.EscapeHtml(Record.StrengthBonus) + '</div>';
        if (Record.DexterityBonus !== null && Record.DexterityBonus !== undefined) Html += '<div class="MGT2EStatCell"><strong>DEX Bonus:</strong> ' + this.EscapeHtml(Record.DexterityBonus) + '</div>';
        if (Record.Slots !== null && Record.Slots !== undefined) Html += '<div class="MGT2EStatCell"><strong>Slots:</strong> ' + this.EscapeHtml(Record.Slots) + '</div>';
        if (Record.Bandwidth !== null && Record.Bandwidth !== undefined) Html += '<div class="MGT2EStatCell"><strong>Bandwidth:</strong> ' + this.EscapeHtml(Record.Bandwidth) + '</div>';
        if (Record.IntrusionDifficulty) Html += '<div class="MGT2EStatCell"><strong>Intrusion:</strong> ' + this.EscapeHtml(Record.IntrusionDifficulty) + '</div>';
        if (Record.RangeModifier) Html += '<div class="MGT2EStatCell"><strong>Range Mod:</strong> ' + this.EscapeHtml(Record.RangeModifier) + '</div>';
        if (Record.DamageModifier) Html += '<div class="MGT2EStatCell"><strong>Damage Mod:</strong> ' + this.EscapeHtml(Record.DamageModifier) + '</div>';
        if (Record.CostMultiplier) Html += '<div class="MGT2EStatCell"><strong>Cost Mult:</strong> ' + this.EscapeHtml(Record.CostMultiplier) + '</div>';
        if (Record.Quickdraw !== null && Record.Quickdraw !== undefined) Html += '<div class="MGT2EStatCell"><strong>Quickdraw:</strong> ' + this.EscapeHtml(Record.Quickdraw) + '</div>';
        if (Record.Spaces !== null && Record.Spaces !== undefined) Html += '<div class="MGT2EStatCell"><strong>Spaces:</strong> ' + this.EscapeHtml(Record.Spaces) + '</div>';
        Html += '</div>';
        if (Record.CompatibleWeapons && Record.CompatibleWeapons.length > 0) {
            Html += '<div class="MGT2EPropertyLine"><strong>Compatible Weapons:</strong> ' + Record.CompatibleWeapons.map((W) => this.EscapeHtml(W)).join(", ") + '</div>';
        }
        if (Record.Traits && Record.Traits.length > 0) {
            Html += '<div class="MGT2EPropertyLine"><strong>Traits:</strong> ' + Record.Traits.map((T) => this.EscapeHtml(T)).join(", ") + '</div>';
        }
        Html += this.RenderEntries(Record.Entries);
        if (Record.Variants && Record.Variants.length > 0) {
            Html += '<div class="MGT2ESectionBlock"><div class="MGT2ESectionSubheader"><span>Specific Variants</span></div><ul class="MGT2EEntryList">';
            Record.Variants.forEach((VariantName) => {
                Html += '<li>' + this.RenderInlineText("{@item " + VariantName + "|" + (Record.Source || "CSC") + "|" + VariantName + "}") + '</li>';
            });
            Html += '</ul></div>';
        }
        Html += '</div>';
        return Html;
    },

    RenderVehicleStatblock: function (Record) {
        const SubtitleParts = [Record.Category || "Vehicle", "TL " + (Record.TechLevel ?? "—"), "Skill: " + (Record.SkillRequired || "Drive")];
        if (Record.Spaces !== null && Record.Spaces !== undefined) {
            const HitText = (Record.HitDM !== null && Record.HitDM !== undefined) ? " (DM" + (Record.HitDM >= 0 ? "+" : "") + Record.HitDM + " to hit)" : "";
            SubtitleParts.push(Record.Spaces + " Spaces" + HitText);
        }
        const Subtitle = SubtitleParts.join(" | ");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody"><div class="MGT2EStatGrid">';
        Html += '<div class="MGT2EStatCell"><strong>Agility:</strong> ' + this.EscapeHtml(Record.Agility ?? 0) + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>Speed (Cruise):</strong> ' + this.EscapeHtml(Record.SpeedBand || "—") + (Record.CruiseSpeed ? " (" + this.EscapeHtml(Record.CruiseSpeed) + ")" : "") + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>Range (Cruise):</strong> ' + this.EscapeHtml(Record.RangeKm || "—") + (Record.CruiseRangeKm ? " (" + this.EscapeHtml(Record.CruiseRangeKm) + ")" : "") + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>Crew / Pass:</strong> ' + this.EscapeHtml(Record.Crew ?? 1) + ' / ' + this.EscapeHtml(Record.Passengers ?? 0) + '</div>';
        if (Record.ComfortLevel && Record.ComfortLevel !== "—") {
            Html += '<div class="MGT2EStatCell"><strong>Comfort:</strong> ' + this.EscapeHtml(Record.ComfortLevel) + '</div>';
        }
        const FormatTonnage = (Val) => {
            if (Val === null || Val === undefined || Val === "") return "—";
            const Str = String(Val).trim();
            return /\btons?\b/i.test(Str) ? Str : Str + " tons";
        };
        Html += '<div class="MGT2EStatCell"><strong>Cargo:</strong> ' + this.EscapeHtml(FormatTonnage(Record.CargoTons ?? 0)) + '</div>';
        if (Record.Structure !== null && Record.Structure !== undefined) {
            Html += '<div class="MGT2EStatCell"><strong>Structure:</strong> ' + this.EscapeHtml(Record.Structure) + '</div>';
        } else {
            Html += '<div class="MGT2EStatCell"><strong>Hull:</strong> ' + this.EscapeHtml(Record.Hull ?? "—") + '</div>';
        }
        Html += '<div class="MGT2EStatCell"><strong>Shipping:</strong> ' + this.EscapeHtml(FormatTonnage(Record.ShippingTons)) + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>Cost:</strong> ' + this.EscapeHtml(Record.CostDisplay || "—") + '</div>';
        Html += '</div>';
        if (Record.ArmourFacings && typeof Record.ArmourFacings === "object" && Object.keys(Record.ArmourFacings).length > 0) {
            const FacingOrder = ["forward", "port", "dorsal", "aft", "starboard", "ventral"];
            const FacingParts = FacingOrder
                .filter((F) => Record.ArmourFacings[F] !== undefined && Record.ArmourFacings[F] !== "")
                .map((F) => F.charAt(0).toUpperCase() + F.slice(1) + " " + Record.ArmourFacings[F]);
            if (FacingParts.length > 0) {
                Html += '<div class="MGT2EPropertyLine"><strong>Armour:</strong> ' + this.EscapeHtml(FacingParts.join(" | ")) + (Record.ReactiveArmour ? " (" + this.EscapeHtml(Record.ReactiveArmour) + ")" : "") + '</div>';
            }
        } else if (Record.Armor && typeof Record.Armor === "object") {
            Html += '<div class="MGT2EPropertyLine"><strong>Armour:</strong> Front ' + this.EscapeHtml(Record.Armor.Front ?? 0) + ' | Rear ' + this.EscapeHtml(Record.Armor.Rear ?? 0) + ' | Sides ' + this.EscapeHtml(Record.Armor.Sides ?? 0) + '</div>';
        }
        if (Record.Traits && Record.Traits.length > 0) {
            Html += '<div class="MGT2EPropertyLine"><strong>Traits:</strong> ' + Record.Traits.map((T) => this.EscapeHtml(T)).join(", ") + '</div>';
        }
        if (Record.StealthAndSensors && typeof Record.StealthAndSensors === "object" && Object.keys(Record.StealthAndSensors).length > 0) {
            Html += '<div class="MGT2ETableCaption">Systems &amp; Signatures</div><table class="MGT2EDataTable MGT2ECompactTable"><thead><tr><th>System</th><th>Rating / DM</th></tr></thead><tbody>';
            Object.entries(Record.StealthAndSensors).forEach(([SysName, SysVal]) => {
                Html += '<tr><td>' + this.EscapeHtml(SysName) + '</td><td>' + this.EscapeHtml(SysVal) + '</td></tr>';
            });
            Html += '</tbody></table>';
        }
        if (Record.Equipment && Record.Equipment.length > 0) {
            Html += '<div class="MGT2EPropertyLine"><strong>Equipment:</strong> ' + Record.Equipment.map((E) => this.RenderInlineText(E)).join(", ") + '</div>';
        }
        if (Record.Weapons && Record.Weapons.length > 0) {
            const HasExtendedCols = Record.Weapons.some((W) => typeof W === "object" && (W.Magazine !== undefined || W.magazine !== undefined || W.FireControl !== undefined || W.fireControl !== undefined));
            Html += '<div class="MGT2ETableCaption">Mounted Weapons</div><table class="MGT2EDataTable"><thead><tr><th>Weapon</th><th>Range</th>' + (HasExtendedCols ? '' : '<th>Fire Arc</th>') + '<th>Damage</th>' + (HasExtendedCols ? '<th>Magazine</th><th>Mag Cost</th>' : '') + '<th>Traits</th>' + (HasExtendedCols ? '<th>Fire Control</th>' : '') + '</tr></thead><tbody>';
            Record.Weapons.forEach((W) => {
                if (typeof W === "string") {
                    Html += '<tr><td colspan="' + (HasExtendedCols ? 7 : 5) + '">' + this.RenderInlineText(W) + '</td></tr>';
                } else {
                    const WTraits = W.Traits || W.traits || [];
                    const TraitsStr = Array.isArray(WTraits) ? (WTraits.join(", ") || "—") : String(WTraits);
                    if (HasExtendedCols) {
                        Html += '<tr><td>' + this.RenderInlineText(W.Name || W.name || "") + '</td><td>' + this.EscapeHtml(W.Range || W.range || "—") + '</td><td>' + this.EscapeHtml(W.Damage || W.damage || "—") + '</td><td>' + this.EscapeHtml(W.Magazine ?? W.magazine ?? "—") + '</td><td>' + this.EscapeHtml(W.MagazineCost ?? W.magazineCost ?? W.Cost ?? W.cost ?? "—") + '</td><td>' + this.EscapeHtml(TraitsStr) + '</td><td>' + this.EscapeHtml(W.FireControl ?? W.fireControl ?? "—") + '</td></tr>';
                    } else {
                        Html += '<tr><td>' + this.RenderInlineText(W.Name || W.name || "") + '</td><td>' + this.EscapeHtml(W.Range || W.range || "—") + '</td><td>' + this.EscapeHtml(W.FireArc || W.fireArc || W.arc || "—") + '</td><td>' + this.EscapeHtml(W.Damage || W.damage || "—") + '</td><td>' + this.EscapeHtml(TraitsStr) + '</td></tr>';
                    }
                }
            });
            Html += '</tbody></table>';
        }
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderSpacecraftStatblock: function (Record, ActiveTabKey) {
        const Tab = ActiveTabKey || "specs";
        const Subtitle = (Record.ShipClass || "Spacecraft") + " | TL " + (Record.TechLevel ?? "—") + " | " + (Record.Tonnage || "—") + " tons (" + (Record.HullConfig || "Standard") + ")";
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody">';

        if (Tab === "specs") {
            Html += '<div class="MGT2EStatGrid">';
            Html += '<div class="MGT2EStatCell"><strong>Hull:</strong> ' + this.EscapeHtml(Record.HullPoints ?? "—") + '</div>';
            Html += '<div class="MGT2EStatCell"><strong>Armour:</strong> ' + this.EscapeHtml(Record.Armor ?? "0") + '</div>';
            Html += '<div class="MGT2EStatCell"><strong>M-Drive:</strong> ' + this.EscapeHtml(Record.MDrive || "—") + '</div>';
            Html += '<div class="MGT2EStatCell"><strong>J-Drive:</strong> ' + this.EscapeHtml(Record.JDrive || "—") + '</div>';
            Html += '<div class="MGT2EStatCell"><strong>Power Plant:</strong> ' + this.EscapeHtml(Record.PowerPlant || "—") + '</div>';
            Html += '<div class="MGT2EStatCell"><strong>Fuel:</strong> ' + this.EscapeHtml(Record.FuelTons ?? 0) + ' tons' + (Record.FuelNote ? " (" + this.EscapeHtml(Record.FuelNote) + ")" : "") + '</div>';
            Html += '<div class="MGT2EStatCell"><strong>Cargo:</strong> ' + this.EscapeHtml(Record.CargoTons ?? 0) + ' tons</div>';
            Html += '<div class="MGT2EStatCell"><strong>Purchase Cost:</strong> MCr' + this.EscapeHtml(Record.PurchaseCostMCr ?? "—") + '</div>';
            Html += '<div class="MGT2EStatCell"><strong>Maintenance:</strong> Cr' + this.EscapeHtml(Record.MaintenanceCostCr ?? "—") + '/mo</div>';
            Html += '</div>';
            if (Record.Crew) Html += '<div class="MGT2EPropertyLine"><strong>Crew:</strong> ' + this.EscapeHtml(Record.Crew) + '</div>';
            if (Record.Staterooms) Html += '<div class="MGT2EPropertyLine"><strong>Staterooms:</strong> ' + this.EscapeHtml(Record.Staterooms) + '</div>';
            if (Record.CommonAreas) Html += '<div class="MGT2EPropertyLine"><strong>Common Areas:</strong> ' + this.EscapeHtml(Record.CommonAreas) + '</div>';
            if (Record.Bridge) Html += '<div class="MGT2EPropertyLine"><strong>Bridge:</strong> ' + this.EscapeHtml(Record.Bridge) + '</div>';
            if (Record.Electronics) Html += '<div class="MGT2EPropertyLine"><strong>Computer:</strong> ' + this.EscapeHtml(Record.Electronics) + '</div>';
            if (Record.Sensors) Html += '<div class="MGT2EPropertyLine"><strong>Sensors:</strong> ' + this.EscapeHtml(Record.Sensors) + '</div>';
            if (Record.Weapons && Record.Weapons.length > 0) {
                Html += '<div class="MGT2EPropertyLine"><strong>Armament:</strong> ' + Record.Weapons.map((W) => this.RenderInlineText(typeof W === "string" ? W : (W.Name || W.name || JSON.stringify(W)))).join("; ") + '</div>';
            }
            if (Record.Deckplan) {
                const DeckplanText = Array.isArray(Record.Deckplan) ? Record.Deckplan.join(", ") : Record.Deckplan;
                Html += '<div class="MGT2EPropertyLine"><strong>Deckplan Notes:</strong> ' + this.RenderInlineText(DeckplanText) + '</div>';
            }
        } else {
            if (Record.PowerRequirements && Record.PowerRequirements.length > 0) {
                Html += '<div class="MGT2EPropertyLine"><strong>Power Requirements:</strong> ' + Record.PowerRequirements.map((P) => this.EscapeHtml(P)).join(" | ") + '</div>';
            }
            if (Record.Software && Record.Software.length > 0) {
                Html += '<div class="MGT2EPropertyLine"><strong>Software:</strong> ' + Record.Software.map((S) => this.RenderInlineText(S)).join(", ") + '</div>';
            }
            if (Record.Systems && Record.Systems.length > 0) {
                Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Ship Systems &amp; Accommodations</div><ul class="MGT2EEntryList">';
                Record.Systems.forEach((Sys) => {
                    Html += '<li>' + this.RenderInlineText(typeof Sys === "string" ? Sys : (Sys.Name || Sys.name || JSON.stringify(Sys))) + '</li>';
                });
                Html += '</ul></div>';
            }
        }

        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderPsionicStatblock: function (Record) {
        const Subtitle = (Record.Talent || "Psionic") + " Power | Characteristic: " + (Record.Characteristic || "PSI");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody"><div class="MGT2EStatGrid">';
        Html += '<div class="MGT2EStatCell"><strong>Check:</strong> ' + this.EscapeHtml(Record.Difficulty || "Average (8+)") + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>Reach:</strong> ' + this.EscapeHtml(Record.Reach || "Self") + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>PSI Cost:</strong> ' + this.EscapeHtml(Record.PsiCost || "0") + '</div>';
        Html += '</div>';
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderSpeciesStatblock: function (Record) {
        const Subtitle = "Playable Species" + (Record.Homeworld ? " | Homeworld: " + Record.Homeworld : "");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody">';
        if (Record.Characteristics && Object.keys(Record.Characteristics).length > 0) {
            const Entries = Object.entries(Record.Characteristics);
            const AllZero = Entries.every(([, V]) => String(V).trim() === "+0" || String(V).trim() === "0");
            const ModText = AllZero
                ? "+0"
                : this.AnnotateCharacteristicTerms(Entries.map(([K, V]) => this.EscapeHtml(K + " " + V)).join(", "));
            Html += '<div class="MGT2EPropertyLine"><strong>Characteristic Modifiers:</strong> ' + ModText + '</div>';
        }
        if (Record.Traits && Record.Traits.length > 0) {
            Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Species Traits</div><ul class="MGT2EEntryList">';
            Record.Traits.forEach((T) => {
                Html += '<li>' + this.RenderInlineText(T) + '</li>';
            });
            Html += '</ul></div>';
        }
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderBestiaryStatblock: function (Record) {
        const IsNpc = Boolean(Record.Species || Record.Gender || Record.Age || (Record.Characteristics && Object.keys(Record.Characteristics).length > 0) || (Record.Category && /scoundrel|contact|adversary|character|npc/i.test(Record.Category)));
        if (IsNpc) {
            const SubtitleParts = [Record.Category || "NPC"];
            if (Record.Species && Record.Species !== "—") SubtitleParts.push(Record.Species);
            if (Record.Gender && Record.Gender !== "—") SubtitleParts.push(Record.Gender);
            if (Record.Age && Record.Age !== "—") SubtitleParts.push("Age " + Record.Age);
            let Html = this.RenderStatblockHeader(Record.Name, SubtitleParts.join(" | "), Record.Source, Record.Page);
            Html += '<div class="MGT2EStatblockBody">';
            if (Record.Characteristics && Object.keys(Record.Characteristics).length > 0) {
                Html += '<div class="MGT2ENpcCharsGrid">';
                ["STR", "DEX", "END", "INT", "EDU", "SOC", "REP", "PSI", "TER"].forEach((StatKey) => {
                    if (Record.Characteristics[StatKey] !== undefined && Record.Characteristics[StatKey] !== null && Record.Characteristics[StatKey] !== "") {
                        Html += '<div class="MGT2ENpcCharCell"><span class="MGT2ENpcCharLabel">' + StatKey + '</span><span class="MGT2ENpcCharVal">' + this.EscapeHtml(Record.Characteristics[StatKey]) + '</span></div>';
                    }
                });
                Html += '</div>';
            }
            if (Record.Traits && Record.Traits.length > 0) {
                Html += '<div class="MGT2EPropertyLine"><strong>Traits:</strong> ' + Record.Traits.map((T) => this.EscapeHtml(T)).join(", ") + '</div>';
            }
            if (Record.Skills && Record.Skills.length > 0) {
                Html += '<div class="MGT2EPropertyLine"><strong>Skills:</strong> ' + Record.Skills.map((S) => this.EscapeHtml(S)).join(", ") + '</div>';
            }
            if (Record.Equipment && typeof Record.Equipment === "object" && !Array.isArray(Record.Equipment)) {
                const EquipKeys = Object.keys(Record.Equipment);
                if (EquipKeys.length > 0) {
                    Html += '<div class="MGT2EPropertyBlock"><div class="MGT2EPropertyLabel">Equipment</div>';
                    EquipKeys.forEach((EqKey) => {
                        const EqVal = Record.Equipment[EqKey];
                        const EqText = Array.isArray(EqVal) ? EqVal.join(", ") : String(EqVal || "—");
                        Html += '<div class="MGT2EPropertyLine"><strong>' + this.EscapeHtml(EqKey) + ':</strong> ' + this.RenderInlineText(EqText) + '</div>';
                    });
                    Html += '</div>';
                }
            } else if (Array.isArray(Record.Equipment) && Record.Equipment.length > 0) {
                Html += '<div class="MGT2EPropertyLine"><strong>Equipment:</strong> ' + Record.Equipment.map((E) => this.RenderInlineText(E)).join(", ") + '</div>';
            }
            Html += this.RenderEntries(Record.Entries);
            Html += '</div>';
            return Html;
        }
        const Subtitle = (Record.Category || "Animal") + (Record.Size ? " | " + Record.Size : "");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody"><div class="MGT2EStatGrid">';
        Html += '<div class="MGT2EStatCell"><strong>Hits:</strong> ' + this.EscapeHtml(Record.Hits || "—") + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>Speed:</strong> ' + this.EscapeHtml(Record.Speed || "—") + '</div>';
        Html += '<div class="MGT2EStatCell"><strong>Armour:</strong> ' + this.EscapeHtml(Record.Armor || "0") + '</div>';
        Html += '</div>';
        if (Record.Skills && Record.Skills.length > 0) Html += '<div class="MGT2EPropertyLine"><strong>Skills:</strong> ' + Record.Skills.map((S) => this.EscapeHtml(S)).join(", ") + '</div>';
        if (Record.Attacks && Record.Attacks.length > 0) {
            Html += '<div class="MGT2EPropertyLine"><strong>Attacks:</strong> ' + Record.Attacks.map((A) => {
                if (typeof A === "string") return this.EscapeHtml(A);
                const AttackName = A.Name || A.name || "";
                const AttackDamage = A.Damage || A.damage || "";
                return this.EscapeHtml(AttackName + (AttackDamage ? " (" + AttackDamage + ")" : ""));
            }).filter(Boolean).join(", ") + '</div>';
        }
        if (Record.Traits && Record.Traits.length > 0) Html += '<div class="MGT2EPropertyLine"><strong>Traits:</strong> ' + Record.Traits.map((T) => this.EscapeHtml(T)).join(", ") + '</div>';
        if (Record.Behaviours && Record.Behaviours.length > 0) Html += '<div class="MGT2EPropertyLine"><strong>Behaviour:</strong> ' + Record.Behaviours.map((B) => this.EscapeHtml(B)).join(", ") + '</div>';
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderRobotStatblock: function (Record) {
        const Subtitle = (Record.Chassis || "Robot") + " | TL " + (Record.TechLevel ?? "—");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody"><div class="MGT2EStatGrid">';
        if (Record.Hits !== null && Record.Hits !== undefined) Html += '<div class="MGT2EStatCell"><strong>Hits:</strong> ' + this.EscapeHtml(Record.Hits) + '</div>';
        if (Record.Locomotion) Html += '<div class="MGT2EStatCell"><strong>Locomotion:</strong> ' + this.EscapeHtml(Record.Locomotion) + '</div>';
        if (Record.Speed) Html += '<div class="MGT2EStatCell"><strong>Speed:</strong> ' + this.EscapeHtml(Record.Speed) + '</div>';
        if (Record.Endurance) Html += '<div class="MGT2EStatCell"><strong>Endurance:</strong> ' + this.EscapeHtml(Record.Endurance) + '</div>';
        if (Record.CostDisplay || Record.CostCredits) {
            const CostText = Record.CostDisplay || ("Cr" + Record.CostCredits);
            Html += '<div class="MGT2EStatCell"><strong>Cost:</strong> ' + this.EscapeHtml(CostText) + '</div>';
        }
        Html += '</div>';
        if (Record.Programming || Record.Brain) Html += '<div class="MGT2EPropertyLine"><strong>Programming:</strong> ' + this.EscapeHtml(Record.Programming || Record.Brain) + '</div>';
        if (Record.Skills && Record.Skills.length > 0) Html += '<div class="MGT2EPropertyLine"><strong>Skills:</strong> ' + Record.Skills.map((S) => this.EscapeHtml(S)).join(", ") + '</div>';
        if (Record.Attacks && Record.Attacks.length > 0) Html += '<div class="MGT2EPropertyLine"><strong>Attacks:</strong> ' + Record.Attacks.map((A) => this.EscapeHtml(typeof A === "string" ? A : (A.Name || A.name || ""))).filter(Boolean).join(", ") + '</div>';
        if (Record.Manipulators) Html += '<div class="MGT2EPropertyLine"><strong>Manipulators:</strong> ' + this.EscapeHtml(Record.Manipulators) + '</div>';
        if (Record.Traits && Record.Traits.length > 0) Html += '<div class="MGT2EPropertyLine"><strong>Traits:</strong> ' + Record.Traits.map((T) => this.EscapeHtml(T)).join(", ") + '</div>';
        if (Record.Options && Record.Options.length > 0) Html += '<div class="MGT2EPropertyLine"><strong>Options:</strong> ' + Record.Options.map((O) => this.RenderInlineText(O)).join(", ") + '</div>';
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderTableStatblock: function (Record) {
        const Subtitle = (Record.Category || "Table") + (Record.RollExpression ? " | Roll: " + Record.RollExpression : "");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody">';
        const Columns = Record.Columns || [];
        const Rows = Record.Rows || [];
        const RollExpr = Record.RollExpression || (Columns.length > 0 ? this.ExtractTableDiceExpr(Columns[0]) : null);
        if (Rows.length > 0) {
            Html += '<table class="MGT2EDataTable MGT2ERollableTable">';
            if (Columns.length > 0) {
                Html += '<thead><tr>' + Columns.map((C, ColIdx) => {
                    if (ColIdx === 0 && RollExpr) {
                        return this.RenderDiceHeaderCell(C, RollExpr);
                    }
                    return '<th>' + this.EscapeHtml(C) + '</th>';
                }).join("") + '</tr></thead>';
            }
            Html += '<tbody>';
            Rows.forEach((Row, Index) => {
                const RollCell = String(Row[0] ?? "");
                Html += '<tr data-row-index="' + Index + '" data-roll-range="' + this.EscapeHtml(RollCell) + '">' +
                    Row.map((Cell, CellIdx) => {
                        if (CellIdx === 0 && RollExpr) {
                            return '<td>' + this.RenderInlineText(Cell) + '</td>';
                        }
                        return '<td>' + this.RenderTableCellText(Cell) + '</td>';
                    }).join("") +
                    '</tr>';
            });
            Html += '</tbody></table>';
        }
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderWorldStatblock: function (Record) {
        const Subtitle = (Record.Category || "World Creation") + (Record.Code ? " | Code: " + Record.Code : "");
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody">';
        Html += '<div class="MGT2EUwpDecoderBox">' +
            '<div class="MGT2EUwpDecoderTitle">UWP Decoder</div>' +
            '<div class="MGT2EUwpInputRow">' +
            '<button type="button" id="MGT2EUwpRandomiseButton" class="Button MGT2ESmallButton" title="Randomise a UWP using CRB Ch. 14 rules">Randomise</button>' +
            '<input type="text" id="MGT2EUwpInput" class="MGT2EListSearchInput" placeholder="e.g. Cogri 0101 CA6A643-9 N Ri Wa A or A867974-C" value="CA6A643-9" />' +
            '<button type="button" id="MGT2EUwpDecodeButton" class="Button MGT2ESmallButton">Decode</button>' +
            '</div>' +
            '<div id="MGT2EUwpOutput" class="MGT2EUwpOutput"></div>' +
            '</div>';
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    RenderRuleStatblock: function (Record) {
        const Subtitle = Record.Category || "Rule";
        let Html = this.RenderStatblockHeader(Record.Name, Subtitle, Record.Source, Record.Page);
        Html += '<div class="MGT2EStatblockBody">';
        if (Record.Source === "BH" && /contract generator/i.test(Record.Name || "")) {
            Html += '<div id="MGT2ELibraryContractGeneratorHost" class="MGT2EContractGeneratorBox"></div>';
        }
        Html += this.RenderEntries(Record.Entries);
        Html += '</div>';
        return Html;
    },

    GenerateRandomUwp: function () {
        const Roll1D = () => Math.floor(Math.random() * 6) + 1;
        const Roll2D = () => Roll1D() + Roll1D();
        const Clamp = (Val, Min, Max) => Math.max(Min, Math.min(Max, Val));
        const ToHex = (Val) => {
            const Digits = "0123456789ABCDEFGH";
            return Digits[Clamp(Val, 0, Digits.length - 1)] || "0";
        };

        const Size = Roll2D() - 2;
        const Atmosphere = Clamp(Roll2D() - 7 + Size, 0, 15);
        let Hydrographics = 0;
        if (Size > 1) {
            let HydDm = Atmosphere;
            if (Atmosphere <= 1 || Atmosphere >= 10) {
                HydDm -= 4;
            }
            Hydrographics = Clamp(Roll2D() - 7 + HydDm, 0, 10);
        }
        const Population = Roll2D() - 2;
        let StarportDm = 0;
        if (Population >= 10) StarportDm = 2;
        else if (Population >= 8) StarportDm = 1;
        else if (Population <= 2) StarportDm = -2;
        else if (Population <= 4) StarportDm = -1;
        const StarportRoll = Roll2D() + StarportDm;
        let Starport = "X";
        if (StarportRoll >= 11) Starport = "A";
        else if (StarportRoll >= 9) Starport = "B";
        else if (StarportRoll >= 7) Starport = "C";
        else if (StarportRoll >= 5) Starport = "D";
        else if (StarportRoll >= 3) Starport = "E";

        const Government = Population === 0 ? 0 : Clamp(Roll2D() - 7 + Population, 0, 15);
        const LawLevel = Population === 0 ? 0 : Clamp(Roll2D() - 7 + Government, 0, 15);

        let TechDm = 0;
        if (Starport === "A") TechDm += 6;
        else if (Starport === "B") TechDm += 4;
        else if (Starport === "C") TechDm += 2;
        else if (Starport === "X") TechDm -= 4;
        if (Size <= 1) TechDm += 2;
        else if (Size <= 4) TechDm += 1;
        if (Atmosphere <= 3 || Atmosphere >= 10) TechDm += 1;
        if (Hydrographics === 0 || Hydrographics === 9) TechDm += 1;
        else if (Hydrographics === 10) TechDm += 2;
        if ((Population >= 1 && Population <= 5) || Population === 8) TechDm += 1;
        else if (Population === 9) TechDm += 2;
        else if (Population >= 10) TechDm += 4;
        if (Government === 0 || Government === 5) TechDm += 1;
        else if (Government === 7) TechDm += 2;
        else if (Government === 13 || Government === 14) TechDm -= 2;

        const TechLevel = Clamp(Roll1D() + TechDm, 0, 16);
        return Starport + ToHex(Size) + ToHex(Atmosphere) + ToHex(Hydrographics) + ToHex(Population) + ToHex(Government) + ToHex(LawLevel) + "-" + ToHex(TechLevel);
    },

    DecodeUwpString: function (RawInput) {
        const Cleaned = (RawInput || "").trim();
        if (!Cleaned) {
            return "Enter a UWP string such as CA6A643-9.";
        }
        const Match = Cleaned.match(/([A-EX])([0-9A-F])([0-9A-F])([0-9A-F])([0-9A-F])([0-9A-F])([0-9A-F])-([0-9A-G])/i);
        if (!Match) {
            return "Could not find a valid 7-digit+TL UWP pattern (e.g. CA6A643-9).";
        }
        const HexVal = (Ch) => parseInt(Ch.toUpperCase(), 17);
        const StarportMap = { A: "A (Excellent)", B: "B (Good)", C: "C (Routine)", D: "D (Poor)", E: "E (Frontier)", X: "X (No Starport)" };
        const SizeMap = { 0: "<1,000 km (Negligible G)", 1: "1,600 km (0.05G)", 2: "3,200 km (0.15G)", 3: "4,800 km (0.25G)", 4: "6,400 km (0.35G)", 5: "8,000 km (0.45G)", 6: "9,600 km (0.7G)", 7: "11,200 km (0.9G)", 8: "12,800 km (1.0G)", 9: "14,400 km (1.25G)", A: "16,000 km (1.4G)" };
        const AtmoMap = { 0: "None", 1: "Trace", 2: "Very Thin, Tainted", 3: "Very Thin", 4: "Thin, Tainted", 5: "Thin", 6: "Standard", 7: "Standard, Tainted", 8: "Dense", 9: "Dense, Tainted", A: "Exotic", B: "Corrosive", C: "Insidious", D: "Very Dense", E: "Low", F: "Unusual" };

        const [, Sp, Sz, At, Hy, Po, Gv, Lw, Tl] = Match.map((M) => M.toUpperCase());
        return '<div class="MGT2EStatGrid">' +
            '<div class="MGT2EStatCell"><strong>Starport:</strong> ' + (StarportMap[Sp] || Sp) + '</div>' +
            '<div class="MGT2EStatCell"><strong>Size:</strong> ' + Sz + ' (' + (SizeMap[Sz] || "Custom") + ')</div>' +
            '<div class="MGT2EStatCell"><strong>Atmosphere:</strong> ' + At + ' (' + (AtmoMap[At] || "Custom") + ')</div>' +
            '<div class="MGT2EStatCell"><strong>Hydrographics:</strong> ' + Hy + ' (' + (HexVal(Hy) * 10) + '%)</div>' +
            '<div class="MGT2EStatCell"><strong>Population:</strong> ' + Po + ' (~10^' + HexVal(Po) + ')</div>' +
            '<div class="MGT2EStatCell"><strong>Government:</strong> ' + Gv + '</div>' +
            '<div class="MGT2EStatCell"><strong>Law Level:</strong> ' + Lw + '</div>' +
            '<div class="MGT2EStatCell"><strong>Tech Level:</strong> ' + HexVal(Tl) + '</div>' +
            '</div>';
    }
};

window.MGT2ERenderer = MGT2ERenderer;
