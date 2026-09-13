import { CompendiumCache } from "./CompendiumCacheManager.js";
export const ContractGenerator = {
    TablesCache: null,
    CurrentContract: null,
    async Initialize(ContentDomNode) {
        const Root = ContentDomNode ?? document.getElementById("ContractGeneratorRoot");
        if (!Root) {
            return;
        }
        await this.EnsureTablesLoaded();
        const RollBtn = Root.querySelector("#ContractGeneratorRollButton");
        if (RollBtn && (!RollBtn.dataset.bound)) {
            RollBtn.dataset.bound = "true";
            RollBtn.addEventListener("click", () => {
                this.GenerateFromContainer(Root);
            });
        }
        const CopyBtn = Root.querySelector("#ContractGeneratorCopyJsonButton");
        if (CopyBtn && (!CopyBtn.dataset.bound)) {
            CopyBtn.dataset.bound = "true";
            CopyBtn.addEventListener("click", () => {
                this.CopyCurrentJSON(CopyBtn);
            });
        }
        Root.querySelectorAll(".ContractGenStepBtn").forEach((Btn) => {
            if (!Btn.dataset.bound) {
                Btn.dataset.bound = "true";
                Btn.addEventListener("click", () => {
                    this.RerollStep(Root, Btn.getAttribute("data-step") ?? "");
                });
            }
        });
        this.GenerateFromContainer(Root);
    },
    async MountInlineWidget(HostElement) {
        if (!HostElement) {
            return;
        }
        await this.EnsureTablesLoaded();
        HTMLSanitizer.SetHTML(HostElement, '<div class="MGT2EUwpDecoderTitle">Interactive Contract Generator (Ch. 5)</div>' +
            '<div class="MGT2EUwpInputRow">' +
            '<select id="MGT2EInlineContractPriority" class="MGT2EListSearchInput">' +
            '<option value="Auto" selected>Random Priority (Client Table)</option>' +
            '<option value="Low">Low Priority</option>' +
            '<option value="Mid">Mid Priority</option>' +
            '<option value="High">High Priority</option>' +
            '<option value="Critical">Critical Priority</option>' +
            '<option value="Variant">Variant Contract</option>' +
            '</select>' +
            '<button type="button" id="MGT2EInlineContractGenBtn" class="Button MGT2ESmallButton">Generate Contract</button>' +
            '</div>' +
            '<div id="MGT2EInlineContractOutput" class="MGT2EUwpOutput"></div>');
        const GenBtn = HostElement.querySelector("#MGT2EInlineContractGenBtn");
        const OutEl = HostElement.querySelector("#MGT2EInlineContractOutput");
        const PriorityEl = HostElement.querySelector("#MGT2EInlineContractPriority");
        const RunInline = () => {
            const PriorityOverride = PriorityEl ? PriorityEl.value : "Auto";
            const Contract = this.RollFullContract("Auto", PriorityOverride, 2, false);
            if (OutEl) {
                HTMLSanitizer.SetHTML(OutEl, this.RenderContractHTML(Contract));
            }
        };
        if (GenBtn) {
            GenBtn.addEventListener("click", RunInline);
        }
        RunInline();
    },
    async EnsureTablesLoaded() {
        if (this.TablesCache) {
            return this.TablesCache;
        }
        try {
            const Payload = await CompendiumCache.GetJSON("MGT2E/Datasets/Tables.json");
            if (Payload) {
                this.TablesCache = (Payload.Records ?? []).filter((T) => String(T.source ?? T.Source ?? "").toUpperCase() === "BH");
                return this.TablesCache;
            }
        }
        catch {
            this.TablesCache = [];
        }
        this.TablesCache = [];
        return this.TablesCache;
    },
    FindTable(NameQuery) {
        const Norm = (S) => String(S ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
        const Target = Norm(NameQuery);
        return (this.TablesCache ?? []).find((T) => Norm(T.name ?? T.Name) === Target)
            ?? (this.TablesCache ?? []).find((T) => Norm(T.name ?? T.Name).includes(Target))
            ?? null;
    },
    Roll1D() {
        return Math.floor(Math.random() * 6) + 1;
    },
    Roll2D() {
        return this.Roll1D() + this.Roll1D();
    },
    RollD66() {
        return Number(`${this.Roll1D()}${this.Roll1D()}`);
    },
    LookupTableRow(TableObj, RollVal) {
        if (!TableObj) {
            return null;
        }
        const Rows = TableObj.rows ?? TableObj.Rows ?? [];
        for (const Row of Rows) {
            if ((!Array.isArray(Row)) || (Row.length === 0)) {
                continue;
            }
            const RangeStr = String(Row[0] ?? "").trim();
            if ((typeof CompendiumManager !== "undefined") && CompendiumManager.MatchesRollRange(RollVal, RangeStr)) {
                return Row;
            }
            if (String(RollVal) === RangeStr) {
                return Row;
            }
        }
        return (Rows.length > 0) ? (Rows[Math.floor(Math.random() * Rows.length)] ?? null) : null;
    },
    RollFromTable(TableName, Expr) {
        const TableObj = this.FindTable(TableName);
        if (!TableObj) {
            return { Roll: "-", Value: `Table not loaded (${TableName})`, Row: null };
        }
        let RollVal = this.RollD66();
        if (Expr === "1D") {
            RollVal = this.Roll1D();
        }
        else if (Expr === "2D") {
            RollVal = this.Roll2D();
        }
        const Row = this.LookupTableRow(TableObj, RollVal);
        return {
            Roll: RollVal,
            Value: Row ? String(Row[1] ?? Row[0] ?? "—") : "—",
            Row: Row
        };
    },
    RollClientAndPriority(ClientOverride, PriorityOverride) {
        const ClientTable = this.FindTable("Client and Priority");
        const ClientRoll = this.Roll2D();
        let ClientName = (ClientOverride && (ClientOverride !== "Auto")) ? ClientOverride : "Patron";
        let PriorityName = (PriorityOverride && (PriorityOverride !== "Auto")) ? PriorityOverride : "Low";
        if (ClientTable) {
            const Rows = ClientTable.rows ?? ClientTable.Rows ?? [];
            let ChosenRow = null;
            if (ClientOverride && (ClientOverride !== "Auto")) {
                ChosenRow = Rows.find((R) => String(R[1] ?? "").toLowerCase() === ClientOverride.toLowerCase()) ?? null;
            }
            else {
                ChosenRow = this.LookupTableRow(ClientTable, ClientRoll);
            }
            if (ChosenRow) {
                ClientName = String(ChosenRow[1] ?? ClientName);
                if ((!PriorityOverride) || (PriorityOverride === "Auto")) {
                    const PriorityDie = this.Roll1D();
                    PriorityName = String(ChosenRow[1 + PriorityDie] ?? PriorityName);
                    return { Client: ClientName, Priority: PriorityName, ClientRoll: ClientRoll, PriorityRoll: PriorityDie };
                }
            }
        }
        return { Client: ClientName, Priority: PriorityName, ClientRoll: (ClientOverride === "Auto") ? ClientRoll : "Selected", PriorityRoll: "Selected" };
    },
    RollObjectiveForPriority(PriorityName) {
        const CleanPriority = String(PriorityName || "Low").trim().toLowerCase();
        if (CleanPriority === "variant") {
            return this.RollFromTable("Variant Contracts", "D66");
        }
        if (CleanPriority === "critical") {
            return this.RollFromTable("Critical Priority Contracts", "1D");
        }
        if (CleanPriority === "high") {
            return this.RollFromTable("High Priority Contracts", "D66");
        }
        if (CleanPriority === "mid") {
            return this.RollFromTable("Mid Priority Contracts", "D66");
        }
        return this.RollFromTable("Low Priority Contracts", "D66");
    },
    RollBountyForPriority(PriorityName) {
        const CleanPriority = String(PriorityName || "Low").trim().toLowerCase();
        const EffectivePriority = (CleanPriority === "variant") ? "mid" : CleanPriority;
        const BountyTable = this.FindTable("Bounty Offered");
        const RollVal = this.Roll2D();
        if (!BountyTable) {
            return { Roll: RollVal, Value: "—" };
        }
        const Row = this.LookupTableRow(BountyTable, RollVal);
        if (!Row) {
            return { Roll: RollVal, Value: "—" };
        }
        let ColIdx = 1;
        if (EffectivePriority === "mid") {
            ColIdx = 2;
        }
        else if (EffectivePriority === "high") {
            ColIdx = 3;
        }
        else if (EffectivePriority === "critical") {
            ColIdx = 4;
        }
        return { Roll: RollVal, Value: String(Row[ColIdx] ?? "—") };
    },
    RollFullContract(ClientOverride, PriorityOverride, HubCount, IncludeVariant) {
        const CP = this.RollClientAndPriority(ClientOverride, PriorityOverride);
        const Objective = this.RollObjectiveForPriority(CP.Priority);
        const VariantObjective = IncludeVariant ? this.RollFromTable("Variant Contracts", "D66") : null;
        const Opposition = this.RollFromTable("Opposition", "D66");
        const Hubs = [];
        const Count = Math.max(1, Math.min(3, Number(HubCount) || 2));
        for (let Idx = 0; Idx < Count; Idx += 1) {
            const HubRoll = this.RollFromTable("Regional Location Hubs", "D66");
            const ClueRoll = this.RollFromTable("Clues", "D66");
            Hubs.push({
                Location: HubRoll.Value,
                LocationRoll: HubRoll.Roll,
                Clue: ClueRoll.Value,
                ClueRoll: ClueRoll.Roll
            });
        }
        const FinalLocation = this.RollFromTable("Mark’s Final Location", "D66");
        const Bounty = this.RollBountyForPriority(CP.Priority);
        this.CurrentContract = {
            Client: CP.Client,
            ClientRoll: CP.ClientRoll,
            Priority: CP.Priority,
            PriorityRoll: CP.PriorityRoll,
            Objective: Objective.Value,
            ObjectiveRoll: Objective.Roll,
            VariantObjective: VariantObjective ? VariantObjective.Value : null,
            Opposition: Opposition.Value,
            OppositionRoll: Opposition.Roll,
            InvestigationTrail: Hubs,
            FinalLocation: FinalLocation.Value,
            FinalLocationRoll: FinalLocation.Roll,
            Bounty: Bounty.Value,
            BountyRoll: Bounty.Roll
        };
        return this.CurrentContract;
    },
    GenerateFromContainer(Root) {
        const ClientEl = Root.querySelector("#ContractGenClientSelect");
        const PriorityEl = Root.querySelector("#ContractGenPrioritySelect");
        const HubCountEl = Root.querySelector("#ContractGenHubCount");
        const VariantEl = Root.querySelector("#ContractGenIncludeVariant");
        const OutputEl = Root.querySelector("#ContractGeneratorOutputCanvas");
        const Contract = this.RollFullContract(ClientEl ? ClientEl.value : "Auto", PriorityEl ? PriorityEl.value : "Auto", HubCountEl ? Number(HubCountEl.value) : 2, VariantEl ? (VariantEl.value === "Yes") : false);
        if (OutputEl) {
            HTMLSanitizer.SetHTML(OutputEl, this.RenderContractHTML(Contract));
        }
    },
    RerollStep(Root, StepName) {
        if (!this.CurrentContract) {
            this.GenerateFromContainer(Root);
            return;
        }
        const C = this.CurrentContract;
        if (StepName === "Objective") {
            const Obj = this.RollObjectiveForPriority(C.Priority);
            C.Objective = Obj.Value;
            C.ObjectiveRoll = Obj.Roll;
        }
        else if (StepName === "Opposition") {
            const Opp = this.RollFromTable("Opposition", "D66");
            C.Opposition = Opp.Value;
            C.OppositionRoll = Opp.Roll;
        }
        else if (StepName === "Hubs") {
            const HubCountEl = Root.querySelector("#ContractGenHubCount");
            const Count = Math.max(1, Math.min(3, HubCountEl ? Number(HubCountEl.value) : 2));
            C.InvestigationTrail = [];
            for (let Idx = 0; Idx < Count; Idx += 1) {
                const HubRoll = this.RollFromTable("Regional Location Hubs", "D66");
                const ClueRoll = this.RollFromTable("Clues", "D66");
                C.InvestigationTrail.push({
                    Location: HubRoll.Value,
                    LocationRoll: HubRoll.Roll,
                    Clue: ClueRoll.Value,
                    ClueRoll: ClueRoll.Roll
                });
            }
        }
        else if (StepName === "FinalLocation") {
            const Loc = this.RollFromTable("Mark’s Final Location", "D66");
            C.FinalLocation = Loc.Value;
            C.FinalLocationRoll = Loc.Roll;
        }
        else if (StepName === "Bounty") {
            const B = this.RollBountyForPriority(C.Priority);
            C.Bounty = B.Value;
            C.BountyRoll = B.Roll;
        }
        const OutputEl = Root.querySelector("#ContractGeneratorOutputCanvas");
        if (OutputEl) {
            HTMLSanitizer.SetHTML(OutputEl, this.RenderContractHTML(C));
        }
    },
    RenderContractHTML(C) {
        if (!C) {
            return "";
        }
        const Esc = (V) => MGT2ERenderer.EscapeHTML(V);
        let Html = '<div class="MGT2EStatGrid">' +
            `<div class="MGT2EStatCell"><strong>Client:</strong> ${Esc(C.Client)}</div>` +
            `<div class="MGT2EStatCell"><strong>Priority:</strong> ${Esc(C.Priority)}</div>` +
            `<div class="MGT2EStatCell"><strong>Bounty Offered:</strong> ${Esc(C.Bounty)}</div>` +
            '</div>';
        Html += `<div class="MGT2EPropertyLine"><strong>Contract Objective:</strong> ${Esc(C.Objective)}</div>`;
        if (C.VariantObjective) {
            Html += `<div class="MGT2EPropertyLine"><strong>Variant Objective:</strong> ${Esc(C.VariantObjective)}</div>`;
        }
        Html += `<div class="MGT2EPropertyLine"><strong>Opposition:</strong> ${Esc(C.Opposition)}</div>`;
        Html += `<div class="MGT2EPropertyLine"><strong>Mark&rsquo;s Final Location:</strong> ${Esc(C.FinalLocation)}</div>`;
        if (Array.isArray(C.InvestigationTrail) && (C.InvestigationTrail.length > 0)) {
            Html += '<div class="MGT2ETableCaption">Investigation Trail</div><table class="MGT2EDataTable MGT2ECompactTable"><thead><tr><th>Step</th><th>Regional Location Hub</th><th>Clue</th></tr></thead><tbody>';
            C.InvestigationTrail.forEach((Step, Idx) => {
                Html += `<tr><td>${Idx + 1}</td><td>${Esc(Step.Location)}</td><td>${Esc(Step.Clue)}</td></tr>`;
            });
            Html += '</tbody></table>';
        }
        return Html;
    },
    CopyCurrentJSON(Btn) {
        if ((!this.CurrentContract) || (!navigator.clipboard)) {
            return;
        }
        void navigator.clipboard.writeText(JSON.stringify(this.CurrentContract, null, 2)).then(() => {
            if (Btn) {
                const Orig = Btn.textContent;
                Btn.textContent = "Copied!";
                window.setTimeout(() => {
                    Btn.textContent = Orig;
                }, 1200);
            }
        });
    }
};
window.ContractGenerator = ContractGenerator;
//# sourceMappingURL=ContractGenerator.js.map