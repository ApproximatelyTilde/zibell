interface FeatureModifierEntry {
    ModifierType?: string;
    ModifierSubType?: string;
    Value?: number | null;
    StringValue?: string | null;
    IsActive?: boolean;
}

interface FeaturePayloadRecord {
    ID?: string;
    Name?: string;
    SourceType?: string;
    SourceName?: string;
    LevelRequirement?: number | null;
    IsEnabled?: boolean;
    IsManual?: boolean;
    Description?: string;
    Snippet?: string;
    Modifiers?: FeatureModifierEntry[];
}

export const FeatureEditor = {
    Initialize(): void {
        window.FeatureEditor = this;

        const HandleNameChange = (EventObject: Event): void => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            const Target = EventTarget.closest("#EditFeatureNameInput");
            if (!(Target instanceof HTMLInputElement)) {
                return;
            }

            this.InspectFeatureName(Target.value.trim());
        };

        document.addEventListener("input", HandleNameChange);
        document.addEventListener("focusout", HandleNameChange);

        document.addEventListener("click", (EventObject: MouseEvent) => {
            const EventTarget = EventObject.target;
            if (!(EventTarget instanceof Element)) {
                return;
            }

            if (EventTarget.closest("#EditFeatureSaveButton")) {
                this.SaveFeature();
                return;
            }

            if (EventTarget.closest("#EditFeatureCancelButton")) {
                if (window.WindowManager && window.WindowManager.CloseWindow) {
                    window.WindowManager.CloseWindow("WindowEditFeature");
                }
            }
        });
    },

    InspectFeatureName(FeatureName: string): void {
        const NoticeElement = document.getElementById("EditFeature5EToolsNotice");
        if (!FeatureName) {
            if (NoticeElement) {
                NoticeElement.classList.add("HiddenElement");
            }

            this.SetFormEditable(true);
            return;
        }

        const Is5ETools = (typeof RulesDataStore !== "undefined") && RulesDataStore.Is5EToolsFeature(FeatureName);
        if (NoticeElement) {
            NoticeElement.classList.toggle("HiddenElement", (!Is5ETools));
        }

        this.SetFormEditable(!Is5ETools);
    },

    SetFormEditable(IsEditable: boolean): void {
        const FormInputs = document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("#EditFeatureForm input:not(#EditFeatureNameInput), #EditFeatureForm select:not(#EditFeatureNameInput), #EditFeatureForm textarea:not(#EditFeatureNameInput)");
        FormInputs.forEach((InputElement) => {
            InputElement.disabled = !IsEditable;
        });

        const SaveButton = document.getElementById("EditFeatureSaveButton") as HTMLButtonElement | null;
        if (SaveButton) {
            SaveButton.disabled = !IsEditable;
        }
    },

    LoadFeature(FeatureName: string, ExplicitData: FeaturePayloadRecord | null = null): void {
        const NameField = document.getElementById("EditFeatureNameInput") as HTMLInputElement | null;
        if (NameField && FeatureName) {
            NameField.value = FeatureName;
        }

        let FeatureData: FeaturePayloadRecord | null = ExplicitData;
        if ((!FeatureData) && FeatureName) {
            const FeaturesDataInput = document.getElementById("CharacterSheetFeaturesDataInput") as HTMLInputElement | null;
            if (FeaturesDataInput && FeaturesDataInput.value) {
                try {
                    const ParsedList  = JSON.parse(FeaturesDataInput.value) as FeaturePayloadRecord[];
                    const CleanSearch = FeatureName.toLowerCase().trim();
                    for (const Item of ParsedList) {
                        if (Item && Item.Name && (Item.Name.toLowerCase().trim() === CleanSearch)) {
                            FeatureData = Item;
                            break;
                        }
                    }
                } catch {
                }
            }
        }

        if (FeatureData) {
            const SourceTypeSelect = document.getElementById("EditFeatureSourceTypeSelect") as HTMLSelectElement | null;
            if (SourceTypeSelect && FeatureData.SourceType) {
                SourceTypeSelect.value = FeatureData.SourceType;
            }

            const SourceNameInput = document.getElementById("EditFeatureSourceNameInput") as HTMLInputElement | null;
            if (SourceNameInput) {
                SourceNameInput.value = FeatureData.SourceName ?? "";
            }

            const LevelInput = document.getElementById("EditFeatureLevelInput") as HTMLInputElement | null;
            if (LevelInput) {
                LevelInput.value = (FeatureData.LevelRequirement !== undefined && FeatureData.LevelRequirement !== null) ? String(FeatureData.LevelRequirement) : "";
            }

            const IsEnabledCheckbox = document.getElementById("EditFeatureIsEnabledCheckbox") as HTMLInputElement | null;
            if (IsEnabledCheckbox) {
                IsEnabledCheckbox.checked = (FeatureData.IsEnabled !== false);
            }

            const DescriptionInput = document.getElementById("EditFeatureDescriptionInput") as HTMLTextAreaElement | null;
            if (DescriptionInput) {
                DescriptionInput.value = FeatureData.Description ?? FeatureData.Snippet ?? "";
            }

            const ModifiersList         = FeatureData.Modifiers ?? [];
            let HasUnarmoredACModifier  = false;
            let UnarmoredACAbilityValue = "Constitution";
            let HasFlatACBonusModifier  = false;
            let FlatACBonusValue        = 1;
            let HasAbilityBonusModifier = false;
            let AbilityBonusNameValue   = "Strength";
            let AbilityBonusNumberValue = 1;
            let HasSpeedBonusModifier   = false;
            let SpeedBonusValue         = 10;

            for (const ModifierItem of ModifiersList) {
                const SubTypeString   = (ModifierItem.ModifierSubType ?? "").toLowerCase();
                const TypeString      = (ModifierItem.ModifierType ?? "").toLowerCase();
                const StringValueText = ModifierItem.StringValue ?? "";

                if (SubTypeString.includes("unarmored") || TypeString.includes("unarmored")) {
                    HasUnarmoredACModifier = true;
                    if (StringValueText) {
                        UnarmoredACAbilityValue = StringValueText.charAt(0).toUpperCase() + StringValueText.slice(1).toLowerCase();
                    }
                } else if (((SubTypeString === "armor-class") || (SubTypeString === "ac")) && (TypeString === "bonus")) {
                    HasFlatACBonusModifier = true;
                    FlatACBonusValue       = ModifierItem.Value ?? 1;
                } else if (SubTypeString.endsWith("-score") && (TypeString === "bonus")) {
                    HasAbilityBonusModifier = true;
                    const RawAbility        = SubTypeString.replace("-score", "");
                    AbilityBonusNameValue   = RawAbility.charAt(0).toUpperCase() + RawAbility.slice(1).toLowerCase();
                    AbilityBonusNumberValue = ModifierItem.Value ?? 1;
                } else if ((SubTypeString === "speed") && (TypeString === "bonus")) {
                    HasSpeedBonusModifier = true;
                    SpeedBonusValue       = ModifierItem.Value ?? 10;
                }
            }

            const UnarmoredCheckbox      = document.getElementById("EditFeatureIncludeUnarmoredACCheckbox") as HTMLInputElement | null;
            const UnarmoredAbilitySelect = document.getElementById("EditFeatureUnarmoredACAbilitySelect") as HTMLSelectElement | null;
            const FlatACCheckbox         = document.getElementById("EditFeatureFlatACBonusCheckbox") as HTMLInputElement | null;
            const FlatACInput            = document.getElementById("EditFeatureFlatACBonusInput") as HTMLInputElement | null;
            const AbilityBonusCheckbox   = document.getElementById("EditFeatureAbilityBonusCheckbox") as HTMLInputElement | null;
            const AbilityBonusSelect     = document.getElementById("EditFeatureAbilityBonusAbilitySelect") as HTMLSelectElement | null;
            const AbilityBonusValueInput = document.getElementById("EditFeatureAbilityBonusValueInput") as HTMLInputElement | null;
            const SpeedBonusCheckbox     = document.getElementById("EditFeatureSpeedBonusCheckbox") as HTMLInputElement | null;
            const SpeedBonusInput        = document.getElementById("EditFeatureSpeedBonusInput") as HTMLInputElement | null;

            if (UnarmoredCheckbox) {
                UnarmoredCheckbox.checked = HasUnarmoredACModifier;
            }

            if (UnarmoredAbilitySelect) {
                UnarmoredAbilitySelect.value = UnarmoredACAbilityValue;
            }

            if (FlatACCheckbox) {
                FlatACCheckbox.checked = HasFlatACBonusModifier;
            }

            if (FlatACInput) {
                FlatACInput.value = FlatACBonusValue.toString();
            }

            if (AbilityBonusCheckbox) {
                AbilityBonusCheckbox.checked = HasAbilityBonusModifier;
            }

            if (AbilityBonusSelect) {
                AbilityBonusSelect.value = AbilityBonusNameValue;
            }

            if (AbilityBonusValueInput) {
                AbilityBonusValueInput.value = AbilityBonusNumberValue.toString();
            }

            if (SpeedBonusCheckbox) {
                SpeedBonusCheckbox.checked = HasSpeedBonusModifier;
            }

            if (SpeedBonusInput) {
                SpeedBonusInput.value = SpeedBonusValue.toString();
            }
        }

        this.InspectFeatureName(FeatureName);
    },

    SaveFeature(): void {
        const NameField   = document.getElementById("EditFeatureNameInput") as HTMLInputElement | null;
        const StatusText  = document.getElementById("EditFeatureStatusText");
        const FeatureName = NameField ? NameField.value.trim() : "";
        if (!FeatureName) {
            if (StatusText) {
                StatusText.textContent = "Feature name cannot be blank.";
            }

            return;
        }

        if ((typeof RulesDataStore !== "undefined") && RulesDataStore.Is5EToolsFeature(FeatureName)) {
            if (StatusText) {
                StatusText.textContent = "Cannot modify a feature defined by 5ETools.";
            }

            return;
        }

        const SourceTypeField   = document.getElementById("EditFeatureSourceTypeSelect") as HTMLSelectElement | null;
        const SourceType        = SourceTypeField ? SourceTypeField.value : "Custom";
        const SourceNameField   = document.getElementById("EditFeatureSourceNameInput") as HTMLInputElement | null;
        const SourceName        = SourceNameField ? SourceNameField.value.trim() : "Custom";
        const LevelField        = document.getElementById("EditFeatureLevelInput") as HTMLInputElement | null;
        const LevelRequirement  = (LevelField && LevelField.value) ? parseInt(LevelField.value, 10) : null;
        const IsEnabledCheckbox = document.getElementById("EditFeatureIsEnabledCheckbox") as HTMLInputElement | null;
        const IsEnabled         = IsEnabledCheckbox ? IsEnabledCheckbox.checked : true;
        const DescriptionField  = document.getElementById("EditFeatureDescriptionInput") as HTMLTextAreaElement | null;
        const DescriptionText   = DescriptionField ? DescriptionField.value.trim() : "";

        const ModifiersList: FeatureModifierEntry[] = [];

        const UnarmoredCheckbox = document.getElementById("EditFeatureIncludeUnarmoredACCheckbox") as HTMLInputElement | null;
        if (UnarmoredCheckbox && UnarmoredCheckbox.checked) {
            const AbilitySelect = document.getElementById("EditFeatureUnarmoredACAbilitySelect") as HTMLSelectElement | null;
            const AbilityName   = AbilitySelect ? AbilitySelect.value : "Constitution";
            ModifiersList.push({
                ModifierType   : "Bonus",
                ModifierSubType: "UnarmoredArmorClass",
                StringValue    : AbilityName,
                Value          : null,
                IsActive       : true
            });
        }

        const FlatACCheckbox = document.getElementById("EditFeatureFlatACBonusCheckbox") as HTMLInputElement | null;
        if (FlatACCheckbox && FlatACCheckbox.checked) {
            const ACInput    = document.getElementById("EditFeatureFlatACBonusInput") as HTMLInputElement | null;
            const BonusValue = ACInput ? (parseInt(ACInput.value, 10) || 1) : 1;
            ModifiersList.push({
                ModifierType   : "Bonus",
                ModifierSubType: "ArmorClass",
                Value          : BonusValue,
                StringValue    : null,
                IsActive       : true
            });
        }

        const AbilityBonusCheckbox = document.getElementById("EditFeatureAbilityBonusCheckbox") as HTMLInputElement | null;
        if (AbilityBonusCheckbox && AbilityBonusCheckbox.checked) {
            const AbilitySelect = document.getElementById("EditFeatureAbilityBonusAbilitySelect") as HTMLSelectElement | null;
            const AbilityName   = AbilitySelect ? AbilitySelect.value : "Strength";
            const ValueInput    = document.getElementById("EditFeatureAbilityBonusValueInput") as HTMLInputElement | null;
            const BonusValue    = ValueInput ? (parseInt(ValueInput.value, 10) || 1) : 1;
            ModifiersList.push({
                ModifierType   : "Bonus",
                ModifierSubType: `${AbilityName.toLowerCase()}-score`,
                Value          : BonusValue,
                StringValue    : AbilityName,
                IsActive       : true
            });
        }

        const SpeedBonusCheckbox = document.getElementById("EditFeatureSpeedBonusCheckbox") as HTMLInputElement | null;
        if (SpeedBonusCheckbox && SpeedBonusCheckbox.checked) {
            const SpeedInput = document.getElementById("EditFeatureSpeedBonusInput") as HTMLInputElement | null;
            const SpeedValue = SpeedInput ? (parseInt(SpeedInput.value, 10) || 10) : 10;
            ModifiersList.push({
                ModifierType   : "Bonus",
                ModifierSubType: "speed",
                Value          : SpeedValue,
                StringValue    : null,
                IsActive       : true
            });
        }

        const FeaturePayload: FeaturePayloadRecord = {
            ID              : FeatureName.toLowerCase().replace(/\s+/g, "-"),
            Name            : FeatureName,
            SourceType      : SourceType,
            SourceName      : SourceName || "Custom",
            LevelRequirement: LevelRequirement,
            IsEnabled       : IsEnabled,
            IsManual        : true,
            Description     : DescriptionText,
            Snippet         : DescriptionText,
            Modifiers       : ModifiersList
        };

        const FeaturesContainer = document.querySelector('.TagInputContainer[data-category="Features"]');
        const DataHiddenInput   = document.getElementById("CharacterSheetFeaturesDataInput") as HTMLInputElement | null;

        if (FeaturesContainer && window.CharacterSheetFuzzySearch) {
            window.CharacterSheetFuzzySearch.AddTagToContainer(FeaturesContainer, "Features", FeatureName, SourceType, SourceName, LevelRequirement, true);
        }

        if (DataHiddenInput) {
            let ExistingList: FeaturePayloadRecord[] = [];
            if (DataHiddenInput.value) {
                try {
                    ExistingList = JSON.parse(DataHiddenInput.value) as FeaturePayloadRecord[];
                } catch {
                    ExistingList = [];
                }
            }

            let FoundExisting = false;
            for (let Index = 0; Index < ExistingList.length; Index += 1) {
                const Entry = ExistingList[Index];
                if (Entry && Entry.Name && (Entry.Name.toLowerCase().trim() === FeatureName.toLowerCase().trim())) {
                    ExistingList[Index] = FeaturePayload;
                    FoundExisting       = true;
                    break;
                }
            }

            if (!FoundExisting) {
                ExistingList.push(FeaturePayload);
            }

            DataHiddenInput.value = JSON.stringify(ExistingList);
            DataHiddenInput.dispatchEvent(new Event("change", { bubbles: true }));
        }

        if (window.DesktopApplication) {
            window.DesktopApplication.RecalculateArmorClass?.();
            window.DesktopApplication.IsCharacterSheetDirty?.();
        }

        const SaveStatusText = document.getElementById("EditFeatureStatusText");
        if (SaveStatusText) {
            SaveStatusText.textContent = "Feature saved.";
        }

        window.setTimeout(() => {
            if (window.WindowManager && window.WindowManager.CloseWindow) {
                window.WindowManager.CloseWindow("WindowEditFeature");
            }
        }, 300);
    }
};

document.addEventListener("DOMContentLoaded", () => {
    FeatureEditor.Initialize();
});
