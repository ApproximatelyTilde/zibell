interface VehiclePerfRow {
    MinTL: number;
    MaxTL: number;
    Speed: number;
    Range: number;
}

interface VehicleTypeSpec {
    Label: string;
    Category: string;
    MinTL: number;
    Skill: string;
    Agility: number;
    HullPerSpace: number;
    ShippingPerSpace: number;
    CostPerSpace: number;
    Traits: readonly string[];
    AllowedFeatures: readonly string[];
    Perf: readonly VehiclePerfRow[];
}

interface VehicleFeatureSpec {
    Label: string;
    CostPct: number;
    SpeedMod: number;
    AgilityMod: number;
    HullMult?: number;
    Trait: string;
}

interface VehicleArmourTier {
    MinTL: number;
    MaxTL: number;
    Material: string;
    Base: number;
    Max: number;
    SpacePct: number;
    CostPerPoint: number;
}

interface VehicleCustomItem {
    Name: string;
    Spaces: number;
    Cost: number;
}

interface VehicleSizeProfile {
    Size: string;
    HitDM: number;
    SpeedMod: number;
    AgilityMod: number;
    ArmourVol: number;
    Unresponsive?: boolean;
}

interface ComputedVehicleDesign {
    Record: Record<string, unknown>;
    Summary: {
        Size: string;
        TotalAvailable: number;
        UsedSpaces: number;
        RemainingSpaces: number;
        ArmourMaterial: string;
        ArmourSpaces: number;
    };
}

export const VehicleDesigner = {
    RootContainer   : null as Element | null,
    CustomItems     : [] as VehicleCustomItem[],
    SelectedFeatures: new Set<string>(),

    SPEED_BANDS: [
        "Stopped", "Idle", "Very Slow", "Slow", "Medium", "High",
        "Fast", "Very Fast", "Subsonic", "Supersonic", "Hypersonic", "Orbital"
    ] as readonly string[],

    VEHICLE_TYPES: {
        Aeroplane: {
            Label: "Aeroplane", Category: "Aeroplanes", MinTL: 4, Skill: "Flyer (wing)", Agility: 1,
            HullPerSpace: 0.5, ShippingPerSpace: 1.0, CostPerSpace: 15000, Traits: [],
            AllowedFeatures: ["Agile", "Biotech", "Fast", "Floats", "FoldingWings", "Hypersonic", "JetEngines", "OpenFrame", "OpenTopped", "Responsive", "Slow", "STOL", "Streamlined", "Supersonic", "TiltEngines", "Unresponsive"],
            Perf: [
                { MinTL: 4, MaxTL: 4, Speed: 4, Range: 300 },
                { MinTL: 5, MaxTL: 6, Speed: 5, Range: 600 },
                { MinTL: 7, MaxTL: 8, Speed: 6, Range: 1200 },
                { MinTL: 9, MaxTL: 10, Speed: 7, Range: 2400 },
                { MinTL: 11, MaxTL: 99, Speed: 7, Range: 4800 }
            ]
        },
        Airship: {
            Label: "Airship", Category: "Airships", MinTL: 3, Skill: "Flyer (airship)", Agility: -3,
            HullPerSpace: 0.2, ShippingPerSpace: 0.5, CostPerSpace: 300, Traits: ["VTOL"],
            AllowedFeatures: ["Agile", "Biotech", "Fast", "OpenFrame", "Responsive", "Rigid", "Slow", "Streamlined", "Unresponsive"],
            Perf: [
                { MinTL: 3, MaxTL: 3, Speed: 1, Range: 100 },
                { MinTL: 4, MaxTL: 4, Speed: 3, Range: 4000 },
                { MinTL: 5, MaxTL: 7, Speed: 4, Range: 6000 },
                { MinTL: 8, MaxTL: 9, Speed: 4, Range: 8000 },
                { MinTL: 10, MaxTL: 11, Speed: 4, Range: 12000 },
                { MinTL: 12, MaxTL: 99, Speed: 4, Range: 18000 }
            ]
        },
        GravVehicle: {
            Label: "Grav Vehicle", Category: "Grav Vehicles", MinTL: 8, Skill: "Flyer (grav)", Agility: 1,
            HullPerSpace: 2.0, ShippingPerSpace: 0.5, CostPerSpace: 30000, Traits: ["VTOL"],
            AllowedFeatures: ["AFV", "Agile", "Fast", "Locomotive", "OpenFrame", "OpenTopped", "Responsive", "Slow", "Streamlined", "Unresponsive"],
            Perf: [
                { MinTL: 8, MaxTL: 8, Speed: 5, Range: 1000 },
                { MinTL: 9, MaxTL: 10, Speed: 6, Range: 2000 },
                { MinTL: 11, MaxTL: 12, Speed: 6, Range: 3000 },
                { MinTL: 13, MaxTL: 14, Speed: 7, Range: 4000 },
                { MinTL: 15, MaxTL: 99, Speed: 7, Range: 5000 }
            ]
        },
        GroundVehicle: {
            Label: "Ground Vehicle", Category: "Ground Vehicles", MinTL: 1, Skill: "Drive (wheel)", Agility: 0,
            HullPerSpace: 2.0, ShippingPerSpace: 0.5, CostPerSpace: 750, Traits: [],
            AllowedFeatures: ["AFV", "Agile", "ATV", "Biotech", "Fast", "Locomotive", "Monowheel", "OffRoader", "OpenFrame", "OpenTopped", "RailRider", "Responsive", "Slow", "SmartWheels", "Streamlined", "Tracks", "Tunneller", "Unresponsive"],
            Perf: [
                { MinTL: 1, MaxTL: 2, Speed: 1, Range: 0 },
                { MinTL: 3, MaxTL: 3, Speed: 1, Range: 50 },
                { MinTL: 4, MaxTL: 4, Speed: 2, Range: 100 },
                { MinTL: 5, MaxTL: 6, Speed: 3, Range: 300 },
                { MinTL: 7, MaxTL: 8, Speed: 4, Range: 500 },
                { MinTL: 9, MaxTL: 10, Speed: 5, Range: 800 },
                { MinTL: 11, MaxTL: 99, Speed: 6, Range: 1000 }
            ]
        },
        Hovercraft: {
            Label: "Hovercraft", Category: "Hovercraft", MinTL: 5, Skill: "Drive (hovercraft)", Agility: 1,
            HullPerSpace: 0.5, ShippingPerSpace: 0.5, CostPerSpace: 10000, Traits: [],
            AllowedFeatures: ["Agile", "Biotech", "Fast", "OpenFrame", "OpenTopped", "Responsive", "Slow", "Streamlined", "Unresponsive"],
            Perf: [
                { MinTL: 5, MaxTL: 5, Speed: 3, Range: 300 },
                { MinTL: 6, MaxTL: 7, Speed: 4, Range: 400 },
                { MinTL: 8, MaxTL: 9, Speed: 5, Range: 500 },
                { MinTL: 10, MaxTL: 11, Speed: 5, Range: 600 },
                { MinTL: 12, MaxTL: 99, Speed: 6, Range: 800 }
            ]
        },
        Rotorcraft: {
            Label: "Rotorcraft", Category: "Rotorcraft", MinTL: 5, Skill: "Flyer (rotor)", Agility: 0,
            HullPerSpace: 0.5, ShippingPerSpace: 1.0, CostPerSpace: 25000, Traits: ["VTOL"],
            AllowedFeatures: ["Aerodyne", "Agile", "Biotech", "Fast", "Floats", "FoldingWings", "OpenFrame", "OpenTopped", "Ornithopter", "Responsive", "Slow", "Streamlined", "Unresponsive"],
            Perf: [
                { MinTL: 5, MaxTL: 6, Speed: 4, Range: 500 },
                { MinTL: 7, MaxTL: 7, Speed: 5, Range: 1000 },
                { MinTL: 8, MaxTL: 10, Speed: 5, Range: 2000 },
                { MinTL: 11, MaxTL: 99, Speed: 6, Range: 4000 }
            ]
        },
        Structure: {
            Label: "Structure", Category: "Structures", MinTL: 0, Skill: "n/a", Agility: -6,
            HullPerSpace: 1.0, ShippingPerSpace: 0.5, CostPerSpace: 50, Traits: [],
            AllowedFeatures: ["AFV", "Biotech", "OpenFrame", "OpenTopped", "Streamlined"],
            Perf: [{ MinTL: 0, MaxTL: 99, Speed: 0, Range: 0 }]
        },
        Submersible: {
            Label: "Submersible", Category: "Submersibles", MinTL: 4, Skill: "Seafarer (submarine)", Agility: -2,
            HullPerSpace: 3.0, ShippingPerSpace: 0.5, CostPerSpace: 50000, Traits: [],
            AllowedFeatures: ["AFV", "Agile", "Biotech", "Fast", "Locomotive", "OpenFrame", "Responsive", "Slow", "Tunneller", "Unresponsive"],
            Perf: [
                { MinTL: 4, MaxTL: 4, Speed: 1, Range: 50 },
                { MinTL: 5, MaxTL: 5, Speed: 2, Range: 100 },
                { MinTL: 6, MaxTL: 8, Speed: 3, Range: 150 },
                { MinTL: 9, MaxTL: 11, Speed: 3, Range: 200 },
                { MinTL: 12, MaxTL: 14, Speed: 4, Range: 300 },
                { MinTL: 15, MaxTL: 99, Speed: 5, Range: 500 }
            ]
        },
        Walker: {
            Label: "Walker", Category: "Walkers", MinTL: 8, Skill: "Drive (walker)", Agility: 0,
            HullPerSpace: 2.0, ShippingPerSpace: 0.5, CostPerSpace: 10000, Traits: ["ATV"],
            AllowedFeatures: ["AFV", "Agile", "Biotech", "Fast", "Locomotive", "MultiLegged", "OpenFrame", "OpenTopped", "Responsive", "Slow", "Tunneller", "Unresponsive"],
            Perf: [
                { MinTL: 8, MaxTL: 8, Speed: 2, Range: 150 },
                { MinTL: 9, MaxTL: 10, Speed: 3, Range: 300 },
                { MinTL: 11, MaxTL: 12, Speed: 4, Range: 450 },
                { MinTL: 13, MaxTL: 14, Speed: 5, Range: 600 },
                { MinTL: 15, MaxTL: 99, Speed: 5, Range: 750 }
            ]
        },
        Watercraft: {
            Label: "Watercraft", Category: "Watercraft", MinTL: 0, Skill: "Seafarer (ocean ships)", Agility: -2,
            HullPerSpace: 2.0, ShippingPerSpace: 0.5, CostPerSpace: 2000, Traits: [],
            AllowedFeatures: ["AFV", "Agile", "Biotech", "Fast", "Floats", "Hydrofoil", "Locomotive", "OpenFrame", "OpenTopped", "Responsive", "Slow", "Unresponsive"],
            Perf: [
                { MinTL: 0, MaxTL: 2, Speed: 1, Range: 0 },
                { MinTL: 3, MaxTL: 3, Speed: 1, Range: 100 },
                { MinTL: 4, MaxTL: 4, Speed: 2, Range: 200 },
                { MinTL: 5, MaxTL: 5, Speed: 2, Range: 400 },
                { MinTL: 6, MaxTL: 7, Speed: 3, Range: 600 },
                { MinTL: 8, MaxTL: 11, Speed: 3, Range: 800 },
                { MinTL: 12, MaxTL: 99, Speed: 4, Range: 1200 }
            ]
        }
    } as Record<string, VehicleTypeSpec>,

    FEATURES: {
        Aerodyne    : { Label: "Aerodyne", CostPct: 0.5, SpeedMod: 0, AgilityMod: 0, Trait: "Aerodyne" },
        AFV         : { Label: "AFV (Heavy+)", CostPct: 1.0, SpeedMod: -1, AgilityMod: 0, HullMult: 1.5, Trait: "AFV" },
        Agile       : { Label: "Agile", CostPct: 1.0, SpeedMod: 0, AgilityMod: 1, Trait: "Agile" },
        ATV         : { Label: "ATV", CostPct: 0.25, SpeedMod: 0, AgilityMod: 0, Trait: "ATV" },
        Biotech     : { Label: "Biotech", CostPct: 1.0, SpeedMod: 0, AgilityMod: 0, Trait: "Biotech" },
        Fast        : { Label: "Fast", CostPct: 1.0, SpeedMod: 1, AgilityMod: 0, Trait: "Fast" },
        Floats      : { Label: "Floats", CostPct: 0.1, SpeedMod: 0, AgilityMod: 0, Trait: "Floats" },
        FoldingWings: { Label: "Folding Wings", CostPct: 0.1, SpeedMod: 0, AgilityMod: 0, Trait: "Folding Wings" },
        Hydrofoil   : { Label: "Hydrofoil", CostPct: 0.5, SpeedMod: 1, AgilityMod: 0, Trait: "Hydrofoil" },
        Hypersonic  : { Label: "Hypersonic", CostPct: 4.0, SpeedMod: 3, AgilityMod: 0, Trait: "Hypersonic" },
        JetEngines  : { Label: "Jet Engines", CostPct: 1.0, SpeedMod: 1, AgilityMod: 0, Trait: "Jet Engines" },
        Locomotive  : { Label: "Locomotive (Heavy+)", CostPct: 0.5, SpeedMod: 0, AgilityMod: 0, Trait: "Locomotive" },
        Monowheel   : { Label: "Monowheel", CostPct: 0.25, SpeedMod: 0, AgilityMod: 1, Trait: "Monowheel" },
        MultiLegged : { Label: "Multi-Legged", CostPct: 0.25, SpeedMod: 0, AgilityMod: 1, Trait: "Multi-Legged" },
        OffRoader   : { Label: "Off-Roader", CostPct: 0.1, SpeedMod: 0, AgilityMod: 0, Trait: "Off-Roader" },
        OpenFrame   : { Label: "Open Frame (Small)", CostPct: -0.5, SpeedMod: 0, AgilityMod: 1, HullMult: 0.5, Trait: "Open Frame" },
        OpenTopped  : { Label: "Open-Topped", CostPct: -0.25, SpeedMod: 0, AgilityMod: 0, Trait: "Open-Topped" },
        Ornithopter : { Label: "Ornithopter", CostPct: 0.25, SpeedMod: 0, AgilityMod: 1, Trait: "Ornithopter" },
        RailRider   : { Label: "Rail Rider", CostPct: 0.1, SpeedMod: 1, AgilityMod: 0, Trait: "Rail Rider" },
        Responsive  : { Label: "Responsive", CostPct: 0.5, SpeedMod: 0, AgilityMod: 0, Trait: "Responsive" },
        Rigid       : { Label: "Rigid (Airship)", CostPct: 0.5, SpeedMod: 0, AgilityMod: 0, Trait: "Rigid" },
        Slow        : { Label: "Slow", CostPct: -0.25, SpeedMod: -1, AgilityMod: 0, Trait: "Slow" },
        SmartWheels : { Label: "Smart Wheels", CostPct: 0.2, SpeedMod: 0, AgilityMod: 1, Trait: "Smart Wheels" },
        STOL        : { Label: "STOL", CostPct: 0.25, SpeedMod: 0, AgilityMod: 0, Trait: "STOL" },
        Streamlined : { Label: "Streamlined", CostPct: 2.0, SpeedMod: 1, AgilityMod: 1, Trait: "Streamlined" },
        Supersonic  : { Label: "Supersonic", CostPct: 2.0, SpeedMod: 2, AgilityMod: 0, Trait: "Supersonic" },
        TiltEngines : { Label: "Tilt Engines", CostPct: 1.0, SpeedMod: 0, AgilityMod: 0, Trait: "VTOL" },
        Tracks      : { Label: "Tracks", CostPct: 0.2, SpeedMod: -1, AgilityMod: 0, Trait: "Tracked" },
        Tunneller   : { Label: "Tunneller (Heavy+)", CostPct: 2.0, SpeedMod: -1, AgilityMod: -2, Trait: "Tunneller" },
        Unresponsive: { Label: "Unresponsive", CostPct: -0.25, SpeedMod: 0, AgilityMod: 0, Trait: "Unresponsive" }
    } as Record<string, VehicleFeatureSpec>,

    ARMOUR_TIERS: [
        { MinTL: 0, MaxTL: 2, Material: "Wood, Bone, etc.", Base: 0, Max: 10, SpacePct: 0.025, CostPerPoint: 25 },
        { MinTL: 3, MaxTL: 4, Material: "Iron", Base: 1, Max: 15, SpacePct: 0.015, CostPerPoint: 75 },
        { MinTL: 5, MaxTL: 6, Material: "Steel", Base: 2, Max: 20, SpacePct: 0.01, CostPerPoint: 75 },
        { MinTL: 7, MaxTL: 9, Material: "Alloys, Composites", Base: 3, Max: 30, SpacePct: 0.01, CostPerPoint: 125 },
        { MinTL: 10, MaxTL: 11, Material: "Crystaliron", Base: 5, Max: 40, SpacePct: 0.005, CostPerPoint: 250 },
        { MinTL: 12, MaxTL: 13, Material: "Superdense", Base: 6, Max: 50, SpacePct: 0.004, CostPerPoint: 300 },
        { MinTL: 14, MaxTL: 15, Material: "Bonded Superdense", Base: 8, Max: 60, SpacePct: 0.0032, CostPerPoint: 400 },
        { MinTL: 16, MaxTL: 16, Material: "Molecular Bonded", Base: 10, Max: 80, SpacePct: 0.002, CostPerPoint: 750 },
        { MinTL: 17, MaxTL: 17, Material: "Coherent Superdense", Base: 15, Max: 100, SpacePct: 0.0016, CostPerPoint: 800 },
        { MinTL: 18, MaxTL: 99, Material: "Collapsium", Base: 20, Max: 160, SpacePct: 0.001, CostPerPoint: 1000 }
    ] as readonly VehicleArmourTier[],

    Initialize(ContentDomNode?: Element | null): void {
        window.VehicleDesigner = this;
        this.RootContainer     = ContentDomNode ?? document.getElementById("VehicleDesignerRoot");
        if (!this.RootContainer) {
            return;
        }

        this.CustomItems      = [];
        this.SelectedFeatures = new Set();
        this.RenderFeaturesChecklist();
        this.BindEvents();
        this.RecalculateAndRender();
    },

    BindEvents(): void {
        if (!this.RootContainer) {
            return;
        }

        const Inputs = this.RootContainer.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select");
        Inputs.forEach((El) => {
            if (El.id && El.id.startsWith("VehicleDesignCustomItem")) {
                return;
            }

            El.addEventListener("input", () => this.RecalculateAndRender());
            El.addEventListener("change", () => {
                if (El.id === "VehicleDesignType") {
                    this.RenderFeaturesChecklist();
                }

                this.RecalculateAndRender();
            });
        });

        const AddBtn = this.RootContainer.querySelector("#VehicleDesignAddItemButton");
        if (AddBtn) {
            AddBtn.addEventListener("click", () => this.AddCustomItem());
        }

        const ResetBtn = this.RootContainer.querySelector("#VehicleDesignerResetButton");
        if (ResetBtn) {
            ResetBtn.addEventListener("click", () => this.ResetForm());
        }

        const CopyBtn = this.RootContainer.querySelector("#VehicleDesignerCopyJsonButton");
        if (CopyBtn) {
            CopyBtn.addEventListener("click", () => this.CopyVehicleJSON());
        }
    },

    RenderFeaturesChecklist(): void {
        if (!this.RootContainer) {
            return;
        }

        const Grid     = this.RootContainer.querySelector("#VehicleDesignFeaturesGrid");
        const TypeEl   = this.RootContainer.querySelector("#VehicleDesignType") as HTMLSelectElement | null;
        const TypeKey  = TypeEl?.value ?? "GroundVehicle";
        const TypeSpec = this.VEHICLE_TYPES[TypeKey] ?? this.VEHICLE_TYPES.GroundVehicle;
        const GasField = this.RootContainer.querySelector("#VehicleDesignGasField");
        if (GasField) {
            GasField.classList.toggle("HiddenElement", (TypeKey !== "Airship"));
        }

        if ((!Grid) || (!TypeSpec)) {
            return;
        }

        const Allowed = new Set(TypeSpec.AllowedFeatures);
        Array.from(this.SelectedFeatures).forEach((FKey: string) => {
            if (!Allowed.has(FKey)) {
                this.SelectedFeatures.delete(FKey);
            }
        });

        let Html = "";
        TypeSpec.AllowedFeatures.forEach((FKey: string) => {
            const FSpec = this.FEATURES[FKey];
            if (!FSpec) {
                return;
            }

            const CheckedAttr = this.SelectedFeatures.has(FKey) ? " checked" : "";
            Html             += `<label class="CheckboxLabel VehicleDesignerFeatureLabel"><input type="checkbox" class="VehicleDesignFeatureCheckbox" value="${FKey}"${CheckedAttr} /> ${FSpec.Label}</label>`;
        });
        HTMLSanitizer.SetHTML(Grid, Html);

        Grid.querySelectorAll<HTMLInputElement>(".VehicleDesignFeatureCheckbox").forEach((Box) => {
            Box.addEventListener("change", (Ev: Event) => {
                const Target = Ev.target as HTMLInputElement;
                if (Target.checked) {
                    this.SelectedFeatures.add(Target.value);
                } else {
                    this.SelectedFeatures.delete(Target.value);
                }

                this.RecalculateAndRender();
            });
        });
    },

    AddCustomItem(): void {
        if (!this.RootContainer) {
            return;
        }

        const NameEl   = this.RootContainer.querySelector("#VehicleDesignCustomItemName") as HTMLInputElement | null;
        const SpacesEl = this.RootContainer.querySelector("#VehicleDesignCustomItemSpaces") as HTMLInputElement | null;
        const CostEl   = this.RootContainer.querySelector("#VehicleDesignCustomItemCost") as HTMLInputElement | null;
        const ItemName = String(NameEl?.value ?? "").trim();
        if (!ItemName) {
            return;
        }

        const SpacesVal = Math.max(0, Number(SpacesEl?.value ?? 0));
        const CostVal   = Math.max(0, Number(CostEl?.value ?? 0));
        this.CustomItems.push({ Name: ItemName, Spaces: SpacesVal, Cost: CostVal });
        if (NameEl) {
            NameEl.value = "";
        }

        this.RenderCustomItemsList();
        this.RecalculateAndRender();
    },

    RenderCustomItemsList(): void {
        if (!this.RootContainer) {
            return;
        }

        const ListEl = this.RootContainer.querySelector("#VehicleDesignCustomItemsList");
        if (!ListEl) {
            return;
        }

        if (this.CustomItems.length === 0) {
            ListEl.textContent = "";
            return;
        }

        let Html = "";
        this.CustomItems.forEach((Item: VehicleCustomItem, Idx: number) => {
            Html += '<div class="VehicleDesignerCustomItemRow">' +
                `<span>${MGT2ERenderer.EscapeHTML(Item.Name)} (${Item.Spaces} Sp, Cr${Item.Cost.toLocaleString()})</span>` +
                `<button type="button" class="Button MGT2ESmallButton VehicleDesignerRemoveItemBtn" data-idx="${Idx}">X</button>` +
                '</div>';
        });
        HTMLSanitizer.SetHTML(ListEl, Html);
        ListEl.querySelectorAll(".VehicleDesignerRemoveItemBtn").forEach((Btn) => {
            Btn.addEventListener("click", () => {
                const RemoveIdx = Number(Btn.getAttribute("data-idx"));
                this.CustomItems.splice(RemoveIdx, 1);
                this.RenderCustomItemsList();
                this.RecalculateAndRender();
            });
        });
    },

    ResetForm(): void {
        if (!this.RootContainer) {
            return;
        }

        const SetVal = (Selector: string, Value: string): void => {
            const Element = this.RootContainer?.querySelector(Selector) as HTMLInputElement | HTMLSelectElement | null;
            if (Element) {
                Element.value = Value;
            }
        };

        SetVal("#VehicleDesignName", "Custom Utility Vehicle");
        SetVal("#VehicleDesignTechLevel", "10");
        SetVal("#VehicleDesignType", "GroundVehicle");
        SetVal("#VehicleDesignSpaces", "12");
        SetVal("#VehicleDesignPowerPlant", "Standard");
        SetVal("#VehicleDesignSpeedMod", "0");
        SetVal("#VehicleDesignFuelEff", "0");
        SetVal("#VehicleDesignFuelCap", "0");
        SetVal("#VehicleDesignHullMod", "Standard");
        ["Forward", "Port", "Dorsal", "Aft", "Starboard", "Ventral"].forEach((Facing: string) => {
            SetVal(`#VehicleDesignArmour${Facing}`, "0");
        });
        SetVal("#VehicleDesignCrew", "1");
        SetVal("#VehicleDesignPassengers", "3");
        SetVal("#VehicleDesignComfortBonus", "0");
        SetVal("#VehicleDesignCargoSpaces", "2");
        this.SelectedFeatures.clear();
        this.CustomItems = [];
        this.RenderFeaturesChecklist();
        this.RenderCustomItemsList();
        this.RecalculateAndRender();
    },

    GetSizeProfile(Spaces: number): VehicleSizeProfile {
        if (Spaces <= 3) {
            return { Size: "Small", HitDM: 0, SpeedMod: 0, AgilityMod: 0, ArmourVol: 4 };
        }

        if (Spaces <= 19) {
            return { Size: "Light", HitDM: 1, SpeedMod: 0, AgilityMod: 0, ArmourVol: 2 };
        }

        if (Spaces <= 199) {
            return { Size: "Heavy", HitDM: 2, SpeedMod: -1, AgilityMod: -1, ArmourVol: 1 };
        }

        if (Spaces <= 1999) {
            return { Size: "Huge", HitDM: 4, SpeedMod: -1, AgilityMod: -2, ArmourVol: 0.5, Unresponsive: true };
        }

        return { Size: "Massive", HitDM: 6, SpeedMod: -1, AgilityMod: -4, ArmourVol: 0.5, Unresponsive: true };
    },

    GetComfortLabel(ComfortScore: number): string {
        if (ComfortScore < 0.5) return "Intolerable";
        if (ComfortScore < 1.0) return "Uncomfortable Seating";
        if (ComfortScore < 1.25) return "Basic Seating";
        if (ComfortScore < 1.5) return "Long Duration Seating";
        if (ComfortScore < 2.0) return "Extended Seating";
        if (ComfortScore < 4.0) return "Basic Comfort";
        if (ComfortScore < 8.0) return "Standard Comfort";
        if (ComfortScore < 24.0) return "Good Comfort";
        if (ComfortScore < 40.0) return "Excellent Comfort";
        return "Luxury Comfort";
    },

    FormatCost(Credits: number): string {
        if (Credits >= 1000000) {
            return `MCr${Math.round((Credits / 1000000) * 100) / 100}`;
        }

        return `Cr${Math.round(Credits).toLocaleString()}`;
    },

    ComputeDesign(): ComputedVehicleDesign {
        const ReadVal = (Selector: string, Default: string): string => {
            const Element = this.RootContainer?.querySelector(Selector) as HTMLInputElement | HTMLSelectElement | null;
            return Element?.value ?? Default;
        };

        const Name       = ReadVal("#VehicleDesignName", "Custom Vehicle").trim();
        const TL         = Math.max(0, Math.min(19, Number(ReadVal("#VehicleDesignTechLevel", "10"))));
        const TypeKey    = ReadVal("#VehicleDesignType", "GroundVehicle");
        const TypeSpec   = this.VEHICLE_TYPES[TypeKey] ?? this.VEHICLE_TYPES.GroundVehicle!;
        const BaseSpaces = Math.max(1, Number(ReadVal("#VehicleDesignSpaces", "12")));
        const SizeProf   = this.GetSizeProfile(BaseSpaces);

        let AvailableSpaces = BaseSpaces;
        if (TypeKey === "Structure") {
            AvailableSpaces = BaseSpaces * 2;
        } else if (TypeKey === "Airship") {
            const GasType     = ReadVal("#VehicleDesignGasType", "Helium");
            const GasPct      = (GasType === "HotAir") ? 0.01 : ((GasType === "Helium") ? 0.015 : ((GasType === "Hydrogen") ? 0.02 : 0.025));
            const StreamBonus = this.SelectedFeatures.has("Streamlined") ? 0.01 : 0;
            AvailableSpaces   = Math.max(1, Math.floor(BaseSpaces * (GasPct + StreamBonus)));
        }

        const PerfRow = TypeSpec.Perf.find((P) => (TL >= P.MinTL) && (TL <= P.MaxTL)) ?? TypeSpec.Perf[0]!;
        let SpeedIdx  = PerfRow.Speed;
        let RangeKm   = PerfRow.Range;
        let Agility   = TypeSpec.Agility + SizeProf.AgilityMod;
        if ((TypeKey !== "Aeroplane") && (TypeKey !== "Submersible")) {
            SpeedIdx += SizeProf.SpeedMod;
        }

        const BaseChassisCost = BaseSpaces * TypeSpec.CostPerSpace;
        let FeatureCostMult   = 1.0;
        let HullMult          = 1.0;
        const Traits: string[] = [...TypeSpec.Traits];
        if (SizeProf.Unresponsive) {
            Traits.push("Unresponsive");
        }

        this.SelectedFeatures.forEach((FKey: string) => {
            const F = this.FEATURES[FKey];
            if (!F) {
                return;
            }

            FeatureCostMult += F.CostPct;
            SpeedIdx        += F.SpeedMod;
            Agility         += F.AgilityMod;
            if (F.HullMult) {
                HullMult *= F.HullMult;
            }

            if (F.Trait && (!Traits.includes(F.Trait))) {
                Traits.push(F.Trait);
            }
        });

        let Skill = TypeSpec.Skill;
        if (this.SelectedFeatures.has("Tracks")) {
            Skill = "Drive (track)";
        } else if (this.SelectedFeatures.has("Ornithopter")) {
            Skill = "Flyer (ornithopter)";
        }

        const PowerPlant    = ReadVal("#VehicleDesignPowerPlant", "Standard");
        let PowerSpaceDelta = 0;
        let PowerCostDelta  = 0;
        if (PowerPlant === "Unpowered") {
            PowerSpaceDelta = Math.floor(BaseSpaces * 0.25);
            PowerCostDelta  = -0.25 * BaseChassisCost;
            RangeKm         = 0;
        } else if (PowerPlant === "Fission") {
            PowerSpaceDelta = -Math.max(1, Math.ceil(BaseSpaces * 0.1));
            PowerCostDelta  = BaseSpaces * 10000;
            RangeKm         = 0;
        } else if (PowerPlant === "Fusion") {
            PowerSpaceDelta = -Math.max(1, Math.ceil(BaseSpaces * 0.1));
            PowerCostDelta  = BaseSpaces * 50000;
            RangeKm         = 0;
        } else if (PowerPlant === "FusionPlus") {
            PowerSpaceDelta = -Math.max(1, Math.ceil(BaseSpaces * 0.05));
            PowerCostDelta  = BaseSpaces * 100000;
        }

        const SpeedMod = Number(ReadVal("#VehicleDesignSpeedMod", "0"));
        const FuelEff  = Number(ReadVal("#VehicleDesignFuelEff", "0"));
        const FuelCap  = Number(ReadVal("#VehicleDesignFuelCap", "0"));
        const HullMod  = ReadVal("#VehicleDesignHullMod", "Standard");

        SpeedIdx              = Math.max(0, Math.min((this.SPEED_BANDS.length - 1), (SpeedIdx + SpeedMod)));
        const SpeedSpaceDelta = (SpeedMod > 0) ? -Math.ceil(BaseSpaces * 0.2 * SpeedMod) : Math.floor(BaseSpaces * 0.1 * Math.abs(SpeedMod));
        const SpeedCostDelta  = (SpeedMod > 0) ? (BaseChassisCost * SpeedMod) : (BaseChassisCost * 0.1 * SpeedMod);
        const FuelSpaceDelta  = (FuelCap > 0) ? -Math.ceil(BaseSpaces * 0.1 * FuelCap) : Math.floor(BaseSpaces * 0.1 * Math.abs(FuelCap));
        const EffCostDelta    = (FuelEff > 0) ? (BaseChassisCost * 0.25 * FuelEff) : (BaseChassisCost * 0.1 * FuelEff);

        if (RangeKm > 0) {
            const RangePct = 1 + ((FuelEff > 0) ? (0.5 * FuelEff) : (0.25 * FuelEff)) + (0.25 * FuelCap);
            RangeKm        = Math.max(0, Math.round(RangeKm * Math.max(0.1, RangePct)));
        }

        let HullModMult = 1.0;
        let HullModCost = 0;
        if (HullMod === "Reinforced") {
            HullModMult = 1.1;
            HullModCost = 0.5 * BaseChassisCost;
            Traits.push("Reinforced Hull");
        } else if (HullMod === "Light") {
            HullModMult = 0.75;
            HullModCost = -0.25 * BaseChassisCost;
        }

        const RawHull   = Math.max(1, Math.round(BaseSpaces * TypeSpec.HullPerSpace * HullMult * HullModMult));
        const Structure = Math.max(1, Math.ceil(RawHull / 10));

        const ArmourTier                    = this.ARMOUR_TIERS.find((A) => (TL >= A.MinTL) && (TL <= A.MaxTL)) ?? this.ARMOUR_TIERS[0]!;
        const MaxArmour                     = this.SelectedFeatures.has("AFV") ? (ArmourTier.Max * 3) : ArmourTier.Max;
        const Facings                       = ["Forward", "Port", "Dorsal", "Aft", "Starboard", "Ventral"];
        let TotalAddedArmour                = 0;
        const ArmourDisplay: Record<string, string> = {};
        Facings.forEach((F: string) => {
            const Added                     = Math.max(0, Number(ReadVal(`#VehicleDesignArmour${F}`, "0")));
            const Capped                    = Math.min((MaxArmour - ArmourTier.Base), Added);
            TotalAddedArmour               += Capped;
            ArmourDisplay[F.toLowerCase()]  = String(ArmourTier.Base + Capped);
        });
        const AvgAddedArmour = TotalAddedArmour / 6;
        const ArmourSpaces   = Math.ceil(AvgAddedArmour * BaseSpaces * ArmourTier.SpacePct * SizeProf.ArmourVol);
        const ArmourCost     = Math.round(AvgAddedArmour * BaseSpaces * ArmourTier.CostPerPoint * SizeProf.ArmourVol);

        const Crew           = Math.max(0, Number(ReadVal("#VehicleDesignCrew", "0")));
        const Passengers     = Math.max(0, Number(ReadVal("#VehicleDesignPassengers", "0")));
        const ExtraCP        = Math.max(0, Number(ReadVal("#VehicleDesignComfortBonus", "0")));
        const CargoSpaces    = Math.max(0, Number(ReadVal("#VehicleDesignCargoSpaces", "0")));
        const TotalOccupants = Crew + Passengers;
        const ComfortScore   = (TotalOccupants > 0) ? ((TotalOccupants + ExtraCP) / TotalOccupants) : 1.0;
        const ComfortLabel   = this.GetComfortLabel(ComfortScore);

        let CustomSpaces = 0;
        let CustomCost   = 0;
        this.CustomItems.forEach((I: VehicleCustomItem) => {
            CustomSpaces += I.Spaces;
            CustomCost   += I.Cost;
        });

        const TotalAvailable  = AvailableSpaces + PowerSpaceDelta + SpeedSpaceDelta + FuelSpaceDelta;
        const UsedSpaces      = ArmourSpaces + TotalOccupants + CargoSpaces + CustomSpaces;
        const RemainingSpaces = TotalAvailable - UsedSpaces;
        const TotalCost       = Math.max(
            BaseChassisCost * 0.1,
            (BaseChassisCost * Math.max(0.1, FeatureCostMult)) + PowerCostDelta + SpeedCostDelta + EffCostDelta + HullModCost + ArmourCost + CustomCost
        );

        const SpeedName    = this.SPEED_BANDS[SpeedIdx] ?? "Stopped";
        const CruiseIdx    = Math.max(0, (SpeedIdx - 1));
        const CruiseName   = (SpeedIdx <= 1) ? SpeedName : (this.SPEED_BANDS[CruiseIdx] ?? SpeedName);
        const CruiseRange  = (RangeKm > 0) ? Math.round(RangeKm * 1.5) : 0;
        const RangeDisplay = ((PowerPlant === "Fission") || (PowerPlant === "Fusion")) ? "Unlimited" : ((RangeKm > 0) ? `${RangeKm.toLocaleString()} (${CruiseRange.toLocaleString()})` : "n/a");

        return {
            Record: {
                name         : Name,
                source       : "VHB",
                techLevel    : TL,
                category     : TypeSpec.Category,
                skill        : Skill,
                agility      : Agility,
                speed        : `${SpeedName} (${CruiseName})`,
                rangeDisplay : RangeDisplay,
                crew         : Crew,
                passengers   : Passengers,
                comfortLevel : ComfortLabel,
                cargoDisplay : (CargoSpaces > 0) ? `${CargoSpaces * 0.25} tons` : "—",
                spaces       : BaseSpaces,
                hitDm        : SizeProf.HitDM,
                structure    : Structure,
                shippingTons : BaseSpaces * TypeSpec.ShippingPerSpace,
                costDisplay  : this.FormatCost(TotalCost),
                costCredits  : Math.round(TotalCost),
                armourFacings: ArmourDisplay,
                traits       : Traits,
                equipment    : this.CustomItems.map((I: VehicleCustomItem) => I.Name),
                entries      : [`Custom vehicle designed with the Vehicle Handbook Update 2026 rules. Armour material: ${ArmourTier.Material} (Base +${ArmourTier.Base}, Max +${MaxArmour}).`]
            },
            Summary: {
                Size           : SizeProf.Size,
                TotalAvailable : TotalAvailable,
                UsedSpaces     : UsedSpaces,
                RemainingSpaces: RemainingSpaces,
                ArmourMaterial : ArmourTier.Material,
                ArmourSpaces   : ArmourSpaces
            }
        };
    },

    RecalculateAndRender(): void {
        if (!this.RootContainer) {
            return;
        }

        const Canvas = this.RootContainer.querySelector("#VehicleDesignerOutputCanvas");
        if (!Canvas) {
            return;
        }

        const Result = this.ComputeDesign();
        const Sum    = Result.Summary;
        const Norm   = MGT2ERenderer.NormalizeRecord(Result.Record);
        let Html     = `<div class="VehicleDesignerBudgetBar ${Sum.RemainingSpaces < 0 ? "TextWarm" : ""}">` +
            `<span><strong>Size:</strong> ${Sum.Size}</span>` +
            `<span><strong>Available Spaces:</strong> ${Sum.TotalAvailable}</span>` +
            `<span><strong>Used:</strong> ${Sum.UsedSpaces} (Armour: ${Sum.ArmourSpaces})</span>` +
            `<span><strong>Remaining:</strong> ${Sum.RemainingSpaces}</span>` +
            "</div>";
        Html += MGT2ERenderer.RenderVehicleStatblock(Norm);
        HTMLSanitizer.SetHTML(Canvas, Html);
    },

    CopyVehicleJSON(): void {
        const Result   = this.ComputeDesign();
        const JsonText = JSON.stringify(Result.Record, null, 2);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            void navigator.clipboard.writeText(JsonText);
        }

        const Btn = this.RootContainer?.querySelector("#VehicleDesignerCopyJsonButton") as HTMLElement | null;
        if (Btn) {
            Btn.textContent = "Copied!";
            window.setTimeout(() => {
                Btn.textContent = "Copy JSON";
            }, 1200);
        }
    }
};

window.VehicleDesigner = VehicleDesigner;
