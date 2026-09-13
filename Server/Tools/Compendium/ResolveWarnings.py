import json    as JavaScriptObjectNotation
import pathlib as PathLibrary
import typing  as Typing
import pymupdf as PyMuPDF
import Server.Tools.Compendium.ExtractTables as ExtractTables

COMPENDIUM_ROOT_DIRECTORY : PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"
BOOKS_DIR                 : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "book"
SOURCES_DIR               : PathLibrary.Path = PathLibrary.Path("Server") / "External" / "Books"

HG_FIXES: Typing.Dict[str, str] = {
    "FuelProcessor"                               : "Fuel Processor",
    "ShipSystems"                                 : "Ship Systems",
    "PowerPlant"                                  : "Power Plant",
    "JumpControl"                                 : "Jump Control",
    "FireControl"                                 : "Fire Control",
    "MostTravellerscansustainforcesoftwoorthree": "Most Travellers can sustain forces of two or three",
    "theEffective"                                : "the Effective",
    "usedto"                                      : "used to",
    "MesonScreensx"                               : "Meson Screens x",
    "AccelerationSeatsx"                          : "Acceleration Seats x",
    "ModularCuttersx"                             : "Modular Cutters x",
    "RecoveryDecksx"                              : "Recovery Decks x",
    "CraftCrewx"                                  : "Craft Crew x",
    "NuclearDampersx"                             : "Nuclear Dampers x",
    "SandcasterBarrelsx"                          : "Sandcaster Barrels x",
    "AccelerationBenchesx"                        : "Acceleration Benches x",
    "AdvancedProbeDronesx"                        : "Advanced Probe Drones x",
    "HighSurvivabilityCapsulesx"                  : "High Survivability Capsules x",
    "FrozenWatchx"                                : "Frozen Watch x",
    "FighterPilotsx"                              : "Fighter Pilots x",
    "FusionBarbettesx"                            : "Fusion Barbettes x",
    "MissileBaysx"                                : "Missile Bays x",
    "softwareevenonaComputer"                     : "software even on a Computer"
}

def FixHGGluedTokens() -> int:
    PathObj : PathLibrary.Path             = BOOKS_DIR / "book-hg.json"
    Payload : Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads(PathObj.read_text(encoding = "utf-8"))
    Fixed   : int                          = 0

    def Walk(Node: Typing.Any) -> Typing.Any:
        nonlocal Fixed
        if isinstance(Node, str):
            NewText: str = Node
            for Bad, Good in HG_FIXES.items():
                if Bad in NewText:
                    NewText = NewText.replace(Bad, Good)

            if NewText != Node:
                Fixed += 1

            return NewText

        if isinstance(Node, list):
            return [Walk(Item) for Item in Node]

        if isinstance(Node, dict):
            return {K: (V if K in ("type", "source", "id", "path", "assetID", "category") else Walk(V)) for K, V in Node.items()}

        return Node

    Payload["data"] = Walk(Payload["data"])
    PathObj.write_text(JavaScriptObjectNotation.dumps(Payload, ensure_ascii = False, indent = 2), encoding = "utf-8")
    return Fixed

def LoadCRBLifeEventsTable() -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
    TablesData = JavaScriptObjectNotation.loads((COMPENDIUM_ROOT_DIRECTORY / "tables.json").read_text(encoding = "utf-8"))
    for Tbl in list(TablesData.get("table") or []):
        if (str(Tbl.get("source") or "").upper() == "CRB") and (str(Tbl.get("name") or "") == "Life Events"):
            return {
                "type"          : "table",
                "page"          : 46,
                "caption"       : "Life Events",
                "rollExpression": "2D",
                "colLabels"     : list(Tbl.get("columns") or ["2D", "Event"]),
                "rows"          : list(Tbl.get("rows") or [])
            }

    return None

def ExtractSinglePageTable(PDFName: str, PDFPage: int, MatchText: str, Caption: str = "") -> Typing.Optional[Typing.Dict[str, Typing.Any]]:
    Doc     = PyMuPDF.open(str(SOURCES_DIR / PDFName))
    PageObj = Doc[PDFPage - 1]
    Words   = PageObj.get_text("words")
    Found   = PageObj.find_tables(strategy = "lines")
    Needle  : str = MatchText.lower()
    Result  : Typing.Optional[Typing.Dict[str, Typing.Any]] = None
    for RawTable in Found.tables:
        Hdrs, Rows, Cap = ExtractTables.DetectTableBounds(PageObj, RawTable, Words)
        if (len(Hdrs) < 2) or (not Rows):
            continue

        Blob: str = (" ".join(Hdrs) + " " + " ".join(Cell for R in Rows for Cell in R)).lower()
        if Needle in Blob:
            Result = {
                "type"     : "table",
                "page"     : max(1, PDFPage - 1),
                "caption"  : Caption or Cap,
                "colLabels": Hdrs,
                "rows"     : Rows
            }
            break

    Doc.close()
    return Result

def ResolveEntryReplacements() -> Typing.Dict[str, int]:
    Stats: Typing.Dict[str, int] = {
    }

    def ReplaceBySubstring(BookID: str, Substring: str, ReplacementNodes: Typing.List[Typing.Any]) -> bool:
        BookPath : PathLibrary.Path             = BOOKS_DIR / f"book-{BookID.lower()}.json"
        Payload  : Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads(BookPath.read_text(encoding = "utf-8"))
        Replaced : bool                         = False

        def WalkList(Entries: Typing.List[Typing.Any]) -> Typing.List[Typing.Any]:
            nonlocal Replaced
            Out: Typing.List[Typing.Any] = []
            for Item in Entries:
                if (not Replaced) and isinstance(Item, str) and (Substring in Item):
                    Replaced = True
                    Out.extend(ReplacementNodes)
                    continue

                if isinstance(Item, dict) and isinstance(Item.get("entries"), list):
                    Item["entries"] = WalkList(Item["entries"])

                Out.append(Item)

            return Out

        for Sec in list(Payload.get("data") or []):
            if isinstance(Sec.get("entries"), list):
                Sec["entries"] = WalkList(Sec["entries"])

        if Replaced:
            BookPath.write_text(JavaScriptObjectNotation.dumps(Payload, ensure_ascii = False, indent = 2), encoding = "utf-8")
            Stats[BookID] = Stats.get(BookID, 0) + 1

        return Replaced

    LifeEvents = LoadCRBLifeEventsTable()
    if LifeEvents is not None:
        ReplaceBySubstring("CRB", "Life Events 2D Event 2 Sickness or Injury:", [LifeEvents])

    ManualTables: Typing.List[Typing.Tuple[str, str, Typing.Dict[str, Typing.Any]]] = [
        ("VHB", "Item TL Cost Effect 6 Allows control of Drone Cr100 Interface", {
            "type": "table", "page": 92, "caption": "Drone Control Options",
            "colLabels": ["Item", "TL", "Cost", "Effect"],
            "rows": [
                ["Drone Interface", "6", "Cr100", "Allows control of drone"],
                ["Drone Actuators", "6", "Cr50 per vehicle Space", "Allows drone to control the vehicle"]
            ]
        }),
        ("RHB", "Item TL Cost per Base Slot Reflec Armour 10 Cr100", {
            "type": "table", "page": 31, "caption": "Zero-Slot Armour & Sound Options",
            "colLabels": ["Item", "TL", "Cost per Base Slot", "Notes"],
            "rows": [
                ["Reflec Armour", "10", "Cr100", "Laser-reflective coating"],
                ["Coverings and dampers", "—", "Cr5", "Base acoustic covering"],
                ["+Active sound dampening", "—", "Cr10", "Reduces audio signature"],
                ["+Active sound suppression", "—", "Cr20", "Near-silent operation"]
            ]
        }),
        ("RHB", "Item TL Cost per Base Slot Magnetic Grippers 8 Cr10", {
            "type": "table", "page": 37, "caption": "Magnetic Grippers & Self-Maintenance",
            "colLabels": ["Item", "TL", "Cost / Period"],
            "rows": [
                ["Magnetic Grippers", "8", "Cr10 per Base Slot"],
                ["Self-Maintenance (Basic)", "7", "12 years"],
                ["Self-Maintenance (Improved)", "8", "24 years"]
            ]
        }),
        ("RHB", "Other Cybernetic Options Item TL Cost Detachable 9 Cr5000", {
            "type": "table", "page": 89, "caption": "Other Cybernetic Options",
            "colLabels": ["Item", "TL", "Cost"],
            "rows": [
                ["Detachable", "9", "Cr5000, +25% of augment"],
                ["Invisitech", "12", "+100% of augment"],
                ["Invisitech", "16", "+200% of augment"]
            ]
        }),
        ("RHB", "Item TL Cost Remotely-operated 11 Cr10000 detachable augment", {
            "type": "table", "page": 94, "caption": "Detachable Augment Options",
            "colLabels": ["Item", "TL", "Cost"],
            "rows": [
                ["Remotely-operated detachable augment", "11", "Cr10000"],
                ["Grav-propelled detachable augment", "13", "+200% of augment"]
            ]
        }),
        ("RHB", "Weapon TL Range Damage Kg Cost Pulse Carbine 2D 4 11 50", {
            "type": "table", "page": 107, "caption": "Pulse Carbine",
            "colLabels": ["Weapon", "TL", "Range", "Damage", "Kg", "Cost", "Magazine", "Power Pack Cost", "Traits"],
            "rows": [
                ["Pulse Carbine", "11", "50", "2D", "4", "Cr5000", "50", "Cr200", "Stun, Zero-G"],
                ["Pulse Carbine (Blast)", "11", "50", "2D", "4", "Cr2000", "50", "Cr200", "Blast 5, Stun, Zero-G"],
                ["Pulse Carbine (Ion)", "11", "50", "2D", "4", "Cr2000", "50", "Cr200", "Blast 5, Ion, Zero-G"]
            ]
        }),
        ("ACS2", "Weapon TL Range Damage Kg Cost Magazine Magazine Cost Traits Hiver Gauss Pistol", {
            "type": "table", "page": 252, "caption": "Hiver Personal Weapons",
            "colLabels": ["Weapon", "TL", "Range", "Damage", "Kg", "Cost", "Magazine", "Magazine Cost", "Traits"],
            "rows": [
                ["Hiver Gauss Pistol", "13", "20", "3D", "1", "Cr600", "40", "Cr20", "AP3, Auto 2"],
                ["Hiver Gauss PDW", "13", "30", "3D+1", "2", "Cr1100", "75", "Cr45", "AP3, Auto 4"]
            ]
        }),
        ("ACS2", "Weapon TL Range Damage Kg Cost Magazine Magazine Cost Traits Hiver Gauss Sniper Rifle", {
            "type": "table", "page": 252, "caption": "Hiver Combat Weapons",
            "colLabels": ["Weapon", "TL", "Range", "Damage", "Kg", "Cost", "Magazine", "Magazine Cost", "Traits"],
            "rows": [
                ["Hiver Gauss Sniper Rifle", "13", "1000", "5D", "6", "Cr3500", "40", "Cr75", "AP6, Scope"],
                ["Hiver Gauss Support Weapon (HE/Frag)", "13", "—", "—", "—", "—", "—", "—", "—"]
            ]
        }),
        ("SF", "Weapon TL Range Damage Tons Anti-Bunker Missile 9 75 2DD 1.25", {
            "type": "table", "page": 38, "caption": "Anti-Bunker Missile",
            "colLabels": ["Weapon", "TL", "Range", "Damage", "Tons"],
            "rows": [
                ["Anti-Bunker Missile (ground-launched)", "9", "75", "2DD", "1.25"],
                ["Anti-Bunker Missile (air-launched)", "9", "150", "2DD", "0.5"],
                ["Anti-Bunker Missile (ship-launched)", "9", "1,000", "2DD", "0.5"]
            ]
        }),
        ("SF", "Weapon TL Range Damage Combat Shield 10 Melee 1D 1.5", {
            "type": "table", "page": 72, "caption": "Rexwell Military Vacc Suit Weapons",
            "colLabels": ["Weapon", "TL", "Range", "Damage", "Kg"],
            "rows": [
                ["Combat Shield", "10", "Melee", "1D", "1.5"],
                ["Rexwell Laser Carbine", "10", "200m", "4D+1", "2.5"],
                ["Combat Spike", "10", "Melee", "2D+2", "1"]
            ]
        }),
        ("AFFW", "Weapon TL Range Damage Tons Imperial/Darrian ISW-150 Support Mortar", {
            "type": "table", "page": 66, "caption": "Imperial/Darrian ISW-150 Mortar System",
            "colLabels": ["Weapon", "TL", "Range", "Damage", "Tons"],
            "rows": [
                ["ISW-150 Support Mortar (HEDP)", "12", "8", "9D", "1.5"],
                ["ISW-150 (Extended Range HEDP)", "12", "15", "8D", "1.5"],
                ["ISW-150 (Anti-Armour)", "12", "8", "6D", "1.5"]
            ]
        }),
        ("AFFW", "Weapon TL Range Damage Tons Imperial/Darrian 3 2DD 2 DFW-58A2", {
            "type": "table", "page": 67, "caption": "Vehicle-Mounted Projectile Weapons",
            "colLabels": ["Faction", "Weapon", "TL", "Range", "Damage", "Tons"],
            "rows": [
                ["Imperial/Darrian", "DFW-58A2 Heavy Gauss Cannon", "12", "3", "2DD", "2"],
                ["Zhodani", "CCLS-High Velocity Mass Driver Cannon", "14", "40 (4)", "2DD", "4"]
            ]
        }),
        ("VHB", "Weapon TL Range (km) Anti-Air Missile (light) 7 10 20", {
            "type": "table", "page": 118, "caption": "Rockets, Bombs and Missiles",
            "colLabels": ["Weapon", "TL", "Range (km)", "Damage", "Tons", "Spaces", "Cost", "Power"],
            "rows": [
                ["Anti-Air Missile (light)", "7", "10", "6D", "0.1", "1", "Cr5000", "—"],
                ["Anti-Air Missile (standard)", "7", "20", "8D", "0.15", "1", "Cr12000", "—"],
                ["Anti-Air Missile (long range)", "7", "100", "8D", "0.25", "1", "Cr22000", "—"],
                ["Anti-Tank Missile", "7", "6", "8D", "0.2", "1", "Cr18000", "—"],
                ["Bomb (light)", "4", "—", "1DD", "0.1", "1", "Cr1500", "—"],
                ["Bomb (medium)", "4", "—", "2DD", "0.5", "2", "Cr4000", "—"],
                ["Bomb (heavy)", "4", "—", "3DD", "1", "4", "Cr8000", "—"],
                ["Bombardment Missile", "9", "200", "1DD", "1", "4", "Cr36000", "—"],
                ["Bombardment Rocket Rack", "6", "8", "5D", "2", "8", "Cr30000", "—"],
                ["Earthquake Bomb", "4", "—", "5DD", "10", "40", "Cr100000", "—"],
                ["Plasma Missile Rack", "12", "50", "4DD", "2", "8", "MCr1", "P"],
                ["Rocket Pod (light)", "6", "1.5", "4D", "0.25", "1", "Cr8000", "P"],
                ["Rocket Pod (medium)", "6", "2", "6D", "0.5", "2", "Cr12000", "P"],
                ["Rocket Pod (heavy)", "6", "3", "8D", "1", "4", "Cr16000", "P"],
                ["Tac Launcher (anti-aircraft)", "8", "10", "8D", "0.25", "1", "Cr16000", "P"],
                ["Tac Launcher (anti-personnel)", "8", "6", "4D", "0.25", "1", "Cr12000", "P"],
                ["Tac Launcher (armour piercing)", "8", "6", "8D", "0.25", "1", "Cr15000", "P"],
                ["Torpedo (primitive)", "4", "1", "1DD", "0.5", "2", "Cr3000", "—"],
                ["Torpedo (basic)", "5", "5", "3DD", "0.5", "2", "Cr5000", "—"],
                ["Torpedo (advanced)", "8", "50", "5DD", "0.5", "2", "Cr12000", "—"],
                ["Water Cannon", "5", "0.1", "—", "0.5", "2", "Cr2000", "P"]
            ]
        }),
        ("VHB", "Weapon TL Range (km) Arc Cannon 11 0.5 Biolaser (light)", {
            "type": "table", "page": 134, "caption": "Biotech Weapons",
            "colLabels": ["Weapon", "TL", "Range (km)", "Damage", "Tons", "Spaces", "Cost"],
            "rows": [
                ["Arc Cannon", "11", "0.5", "1DD", "2", "8", "Cr120000"],
                ["Biolaser (light)", "14", "1", "5D", "0.25", "1", "Cr60000"],
                ["Biolaser (medium)", "14", "3", "1DD", "1", "4", "Cr600000"],
                ["Biolaser (heavy)", "14", "10", "2DD", "8", "32", "MCr2"],
                ["Biolaser (very heavy)", "14", "20", "3DD", "16", "64", "MCr6"],
                ["Bombardier Cannon", "10", "5", "8D", "2.5", "10", "Cr60000"],
                ["Fire Breath", "10", "0.02", "4D", "0.25", "1", "Cr10000"],
                ["Flame Spitter", "10", "0.5", "3D+3", "3", "12", "Cr20000"],
                ["Scything Claw (small)", "10", "Melee", "3D", "0.25", "1", "Cr20000"],
                ["Scything Claw (light)", "10", "Melee", "5D", "1", "4", "Cr50000"],
                ["Scything Claw (heavy)", "10", "Melee", "1DD", "4", "16", "Cr200000"],
                ["Scything Claw (huge)", "10", "Melee", "2DD", "8", "24", "Cr500000"],
                ["Scything Claw (massive)", "10", "Melee", "3DD", "24", "96", "MCr1.5"],
                ["Sonic Screamer", "11", "1", "8D", "2", "8", "Cr150000"],
                ["Sonic Stun Screamer", "12", "0.1", "4D", "2", "8", "Cr150000"],
                ["Spore Mortar", "12", "4", "5D", "1", "4", "Cr25000"],
                ["Swarm Cannon", "12", "1", "7D", "1", "4", "Cr60000"]
            ]
        }),
        ("AFFW", "Weapon TL Range Damage Tons Imperial/Darrian 25 4.5 150mm Mass Driver", {
            "type": "table", "page": 69, "caption": "Artillery Mass Drivers",
            "colLabels": ["Faction", "Weapon", "TL", "Range", "Damage", "Tons", "Cost", "Magazine", "Magazine Cost", "Traits"],
            "rows": [
                ["Imperial/Darrian", "150mm Mass Driver Howitzer", "12", "25", "1DD", "4.5", "Cr400000", "3", "Cr2500", "Artillery, Blast 10"],
                ["Imperial/Darrian", "IBS(T)-150 150mm Mass Driver Gun Howitzer", "12", "40", "1DD", "7", "Cr500000", "3", "Cr2500", "Artillery, Blast 10"],
                ["Imperial/Darrian", "150mm Mass Driver Cannon (Gun)", "12", "60", "1DD", "10", "Cr600000", "3", "Cr2500", "Artillery, Blast 10"],
                ["Imperial/Darrian", "150mm Mass Driver Cannon (Gun) Discarding Sabot Ammunition", "12", "3", "1DD", "10", "Cr600000", "3", "Cr3500", "AP 25"],
                ["Imperial/Darrian", "250mm Heavy Mass Driver Gun", "12", "75", "2DD", "25", "MCr1.25", "3", "Cr7000", "Artillery, Blast 20"],
                ["Zhodani", "CCLS-Light Mass Driver Howitzer (110mm)", "14", "20", "1DD", "1.5", "Cr100000", "50", "Cr500", "Artillery, Blast 8"],
                ["Zhodani", "CCLS-Heavy Mass Driver Howitzer", "14", "30", "3DD", "40", "MCr2", "10", "Cr50000", "Artillery, Blast 40"]
            ]
        })
    ]

    for BookID, Needle, TblObj in ManualTables:
        ReplaceBySubstring(BookID, Needle, [TblObj])

    PDFPullSpecs: Typing.List[Typing.Tuple[str, str, int, str, str, str]] = [
        ("VHB", "Vehicle Handbook Update 2026.pdf", 118, "Anti-Air Missile", "Weapon TL Range (km) Anti-Air Missile (light)", "Heavy Weapons"),
        ("VHB", "Vehicle Handbook Update 2026.pdf", 123, "APDS", "Weapon TL Range Aerosol ---", "Special Ammunition"),
        ("VHB", "Vehicle Handbook Update 2026.pdf", 125, "Ballista", "Weapon TL Range (km) 0.2 Ballista (bolt)", "Archaic Weapons"),
        ("VHB", "Vehicle Handbook Update 2026.pdf", 134, "Arc Cannon", "Weapon TL Range (km) Arc Cannon 11 0.5", "Biotech Weapons"),
        ("AFFW", "Armies of the Fifth Frontier War.pdf", 70, "150mm Mass Driver", "Weapon TL Range Damage Tons Imperial/Darrian 25 4.5 150mm Mass Driver", "Artillery Mass Drivers")
    ]
    for BookID, PDFName, PDFPg, TblNeedle, SubNeedle, Cap in PDFPullSpecs:
        Extracted = ExtractSinglePageTable(PDFName, PDFPg, TblNeedle, Caption = Cap)
        if Extracted is not None:
            ReplaceBySubstring(BookID, SubNeedle, [Extracted])

    ReplaceBySubstring(
        "ACS1",
        "Item TL Cost 12 Cr100000 Predator Suite",
        [
            "This enhancement was developed by the Awyraolr clan during the Kinstrife and is banned throughout Aslan space. Nonetheless, some clans have kept the technology and even refined it. The predator suite sharpens the recipient's senses and tweaks the endocrine system, enhancing the predator instincts of the Aslan. This augmentation increases the recipient's STR, DEX and END by +2 permanently, although INT and EDU are both reduced by -2, and DM-4 is applied to all Tolerance checks.",
            {
                "type": "table", "page": 46, "caption": "Predator Suite",
                "colLabels": ["Item", "TL", "Cost"],
                "rows": [["Predator Suite", "12", "Cr100000"]]
            }
        ]
    )
    ReplaceBySubstring(
        "RHB",
        "Ship's Brain Interface Item TL Cost per ton Ship's Brain Interface",
        [
            "In addition to a standard computer, a spacecraft or station may have an installed robot brain of Advanced or greater capability. Nearly universally referred to as a 'Ship's Brain', this robot brain is installed in its own chassis, often integrated into the ship's computer core.",
            {
                "type": "table", "page": 102, "caption": "Ship's Brain Interface",
                "colLabels": ["Item", "TL", "Cost per ton"],
                "rows": [
                    ["Ship's Brain Interface", "10", "Cr5000"],
                    ["Ship's Brain Interface Retrofit", "10", "Cr8000"],
                    ["+ Full Haptics", "10", "+Cr2000"]
                ]
            }
        ]
    )
    ReplaceBySubstring(
        "SF",
        "Weapon TL Range Power PAD Missile Orbital 10 0 all cases",
        [
            {
                "type": "table", "page": 53, "caption": "PAD Missile",
                "colLabels": ["Weapon", "TL", "Range", "Power"],
                "rows": [["PAD Missile", "10", "Orbital", "0"]]
            },
            "In all cases the weapon is carried in a one-use container-launcher. Reloading requires lifting the expended container out of its mounts and replacing it with a loaded one, a process that takes about an hour for a skilled team with a handling hoist, plus however long it takes to reach a remote site. PAD missiles defending an installation are normally sited a few kilometres away and well dispersed, to prevent an enemy eliminating the weapons with a concentrated strike and perhaps damaging the installation."
        ]
    )

    RHBPath : PathLibrary.Path             = BOOKS_DIR / "book-rhb.json"
    RHBData : Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads(RHBPath.read_text(encoding = "utf-8"))
    DroppedSheets: int = 0
    for Sec in list(RHBData.get("data") or []):
        def StripWorksheets(Entries: Typing.List[Typing.Any]) -> Typing.List[Typing.Any]:
            nonlocal DroppedSheets
            Out: Typing.List[Typing.Any] = []
            for Item in Entries:
                if isinstance(Item, str) and ("Default Suite (5 Zero-Slot Items)" in Item) and ("Bandwidth Upgrade:" in Item):
                    DroppedSheets += 1
                    continue

                if isinstance(Item, dict) and isinstance(Item.get("entries"), list):
                    Item["entries"] = StripWorksheets(Item["entries"])

                Out.append(Item)

            return Out

        if isinstance(Sec.get("entries"), list):
            Sec["entries"] = StripWorksheets(Sec["entries"])

    if DroppedSheets > 0:
        RHBPath.write_text(JavaScriptObjectNotation.dumps(RHBData, ensure_ascii = False, indent = 2), encoding = "utf-8")
        Stats["RHB_WorksheetsDropped"] = DroppedSheets

    return Stats

if __name__ == "__main__":
    HGFixed = FixHGGluedTokens()
    RepStats = ResolveEntryReplacements()
    print(JavaScriptObjectNotation.dumps({"HGGstringsFixed": HGFixed, "Replacements": RepStats}, indent = 2))
