import collections as Collections
import json        as JavaScriptObjectNotation
import pathlib     as PathLibrary
import re          as RegularExpressions
import typing      as Typing

COMPENDIUM_ROOT_DIRECTORY : PathLibrary.Path = PathLibrary.Path("Server") / "Data" / "Compendium" / "MGT2E"
HIGH_GUARD_BOOK_PATH      : PathLibrary.Path = COMPENDIUM_ROOT_DIRECTORY / "book" / "book-hg.json"
CAMEL_SPLIT_PATTERN       : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"([a-z])([A-Z])")
NUMBER_UNIT_PATTERN       : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"(\d)(tons|ton|kg|km|hours|hour|days|day|weeks|week|months|month|years|year|shots|rounds|m|d|x)\b", RegularExpressions.IGNORECASE)
COMMA_NO_SPACE_PATTERN    : RegularExpressions.Pattern[str] = RegularExpressions.compile(r",([A-Za-z])")
COLON_NO_SPACE_PATTERN    : RegularExpressions.Pattern[str] = RegularExpressions.compile(r":([A-Za-z0-9])")
DECIMAL_MCR_PATTERN       : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"\bMCr\s*(\d+\.\d+)\b")
DECK_T0_PATTERN           : RegularExpressions.Pattern[str] = RegularExpressions.compile(r"\b(Deck\s+\d+)\s+T0\s+(\d+)\b")
EXACT_OCR_REPLACEMENTS    : Typing.Dict[str, str] = {
    "Ofthethirdimperium"                         : "Of the Third Imperium",
    "Pacecraft"                                  : "Spacecraft",
    "Cuttermodules"                              : "Cutter Modules",
    "Powerplant/Jumpdrivemanoeuvredrive/Machinery": "Power Plant / Jump Drive / Manoeuvre Drive / Machinery",
    "Ship'S"                                     : "Ship's",
    "Staterooms"                                 : "Staterooms",
    "Manoeuvredrive"                             : "Manoeuvre Drive",
    "Jumpdrive"                                  : "Jump Drive",
    "Powerplant"                                 : "Power Plant",
    "Mesonscreens"                               : "Meson Screens",
    "Nucleardampers"                             : "Nuclear Dampers",
    "Fuelprocessor"                              : "Fuel Processor",
    "Cargobay"                                   : "Cargo Bay",
    "Commonarea"                                 : "Common Area",
    "Irisvalve"                                  : "Iris Valve",
    "Lowberth"                                   : "Low Berth",
    "Dockingspace"                               : "Docking Space",
    "Commandbridge"                              : "Command Bridge",
    "Pointdefence"                               : "Point Defence",
    "Spinalmount"                                : "Spinal Mount",
    "Beamlase"                                   : "Beam Laser",
    "Smallmissilebay"                            : "Small Missile Bay",
    "Mediummissilebay"                           : "Medium Missile Bay",
    "Largemissilebay"                            : "Large Missile Bay",
    "Gravvehicle"                                : "Grav Vehicle",
    "Orbitaldefence"                             : "Orbital Defence",
    "Jumpfuel"                                   : "Jump Fuel",
    "Sensorarray"                                : "Sensor Array",
    "Biosphere"                                  : "Biosphere",
    "Holograph"                                  : "Holograph",
    "Highguard"                                  : "High Guard",
    "Thirdimperium"                              : "Third Imperium",
    "STANDARDDOCKING"                            : "Standard Docking",
    "ENTRANCEALLOWED?"                           : "Entrance Allowed?",
    "ENTRANCEDENIED?"                            : "Entrance Denied?",
    "JumpDrive"                                  : "Jump Drive",
    "ManoeuvreDrive"                             : "Manoeuvre Drive"
}
GLUED_TOKEN_WHITELIST     : Typing.Set[str] = {
    "MCr",
    "KCr",
    "kCr",
    "MGT2E",
    "MultiGun",
    "BioTech",
    "AntiGrav",
    "AeroSpace",
    "CyberNetic",
    "HydroPonics",
    "AutoDoc",
    "AutoPilot",
    "AutoRepair",
    "NanoBot",
    "MegaWatt",
    "GigaWatt",
    "AntiMissile",
    "AntiRadiation",
    "PointDefence",
    "SuperDense",
    "StarPort",
    "SpacePort",
    "HiTech",
    "LoTech",
    "MidTech",
    "TeleCom",
    "VidCom",
    "HoloDisplay",
    "SubSpace",
    "HyperSpace",
    "JumpSpace",
    "LightYear",
    "MegaCredit",
    "KiloCredit",
    "LifeBoat",
    "StarShip",
    "SpaceCraft",
    "AirRaft",
    "GravBelt",
    "GravTank",
    "GravBike",
    "BattleDress",
    "SandCaster",
    "BeamLaser",
    "PulseLaser",
    "FusionGun",
    "PlasmaGun",
    "GaussGun",
    "RailGun",
    "MesonGun",
    "IonCannon",
    "ParticleBeam",
    "RepulsorBay",
    "ForceField",
    "JumpDrive",
    "ManoeuvreDrive",
    "PowerPlant",
    "SolarSail",
    "StasisBox",
    "CryoBerth",
    "LowBerth",
    "HighPassage",
    "MidPassage",
    "LowPassage"
}

def LoadCleanLexicon() -> Typing.Set[str]:
    Words: Typing.Set[str] = set()
    for BookPath in sorted((COMPENDIUM_ROOT_DIRECTORY / "book").glob("book-*.json")):
        if BookPath.name == "book-hg.json":
            continue

        RawText: str = BookPath.read_text(encoding = "utf-8")
        for Match in RegularExpressions.findall(r"\b[A-Za-z]{2,}\b", RawText):
            Words.add(Match.lower())

    return Words

def SplitUnknownCompoundWord(Word: str, Lexicon: Typing.Set[str]) -> str:
    if (len(Word) < 16) or (Word.lower() in Lexicon) or (Word in GLUED_TOKEN_WHITELIST):
        return Word

    LowerWord: str = Word.lower()
    if any(Char.isdigit() for Char in Word):
        return Word

    BestSplit: Typing.Optional[Typing.List[str]] = None
    Memo     : Typing.Dict[int, Typing.Optional[Typing.List[str]]] = {
    }

    def Solve(Pos: int) -> Typing.Optional[Typing.List[str]]:
        if Pos == len(LowerWord):
            return []

        if Pos in Memo:
            return Memo[Pos]

        BestLocal: Typing.Optional[Typing.List[str]] = None
        for End in range(min(len(LowerWord), Pos + 16), Pos + 2, -1):
            Chunk: str = LowerWord[Pos:End]
            if (Chunk in Lexicon) and (len(Chunk) >= 3 or Chunk in ("of", "to", "in", "on", "at", "by", "or", "is", "as", "an", "no", "be")):
                Rest = Solve(End)
                if Rest is not None:
                    Candidate = [Word[Pos:End]] + Rest
                    if (BestLocal is None) or (len(Candidate) < len(BestLocal)):
                        BestLocal = Candidate

        Memo[Pos] = BestLocal
        return BestLocal

    BestSplit = Solve(0)
    if BestSplit and (len(BestSplit) >= 2):
        return " ".join(BestSplit)

    return Word

def CleanOCRText(RawText: str, Lexicon: Typing.Set[str]) -> str:
    Text: str = RawText
    for BadToken, GoodToken in EXACT_OCR_REPLACEMENTS.items():
        if BadToken in Text:
            Text = Text.replace(BadToken, GoodToken)

    Text = DECK_T0_PATTERN.sub(r"\1 to \2", Text)
    Text = NUMBER_UNIT_PATTERN.sub(r"\1 \2", Text)
    Text = COMMA_NO_SPACE_PATTERN.sub(r", \1", Text)
    Text = COLON_NO_SPACE_PATTERN.sub(r": \1", Text)
    Text = RegularExpressions.sub(r"\b(\d+(?:,\d+)*)(tons|ton|kg|km)\b", r"\1 \2", Text, flags = RegularExpressions.IGNORECASE)

    def FixCamel(Match: RegularExpressions.Match[str]) -> str:
        FullToken: str = Match.group(0)
        if FullToken in GLUED_TOKEN_WHITELIST:
            return FullToken

        if FullToken.startswith(("MCr", "KCr", "MGT", "d6", "D6")):
            return FullToken

        SplitToken: str = CAMEL_SPLIT_PATTERN.sub(r"\1 \2", FullToken)
        return SplitToken

    Text = RegularExpressions.sub(r"\b[A-Za-z]{4,}[a-z][A-Z][a-z]{3,}[A-Za-z]*\b", FixCamel, Text)
    Text = RegularExpressions.sub(r"\b[A-Za-z]{22,}\b", lambda M: SplitUnknownCompoundWord(M.group(0), Lexicon), Text)
    Text = RegularExpressions.sub(r"\bMCr(\d)", r"MCr \1", Text)
    Text = RegularExpressions.sub(r"\bCr(\d)", r"Cr \1", Text)
    Text = RegularExpressions.sub(r"\s{2,}", " ", Text)
    return Text.strip()

def IsTinyNumericTable(ColLabels: Typing.List[str], Rows: Typing.List[Typing.List[str]]) -> bool:
    if (len(ColLabels) > 2) or (len(Rows) > 2):
        return False

    Joined: str = " ".join(ColLabels) + " " + " ".join(Cell for R in Rows for Cell in R)
    Stripped: str = Joined.strip()
    if not Stripped:
        return True

    return bool(RegularExpressions.fullmatch(r"[\d\s\.,\-\+A-Za-z]{0,20}", Stripped) and any(Ch.isdigit() for Ch in Stripped))

def IsSingleColProseTable(ColLabels: Typing.List[str], Rows: Typing.List[Typing.List[str]]) -> bool:
    if len(ColLabels) != 1:
        return False

    Lines: Typing.List[str] = [ColLabels[0]] + [R[0] for R in Rows if R]
    HasSentences: int = sum(1 for Line in Lines if (len(Line) >= 25 or ":" in Line or "." in Line))
    return (HasSentences >= max(1, len(Lines) // 2))

def ReflowProseLines(Lines: Typing.List[str]) -> Typing.List[Typing.Any]:
    Blocks: Typing.List[str] = []
    Buffer: Typing.List[str] = []
    for Line in Lines:
        CleanLine: str = Line.strip()
        if not CleanLine:
            continue

        IsHeader: bool = (":" in CleanLine) and (len(CleanLine.split(":", 1)[0]) <= 32) and (not CleanLine.split(":", 1)[0].endswith("."))
        if IsHeader and Buffer:
            Blocks.append(" ".join(Buffer))
            Buffer = [CleanLine]

        else:
            Buffer.append(CleanLine)

        if CleanLine.endswith(".") and (len(" ".join(Buffer)) >= 90):
            Blocks.append(" ".join(Buffer))
            Buffer = []

    if Buffer:
        Blocks.append(" ".join(Buffer))

    return Blocks

def RepairNode(Node: Typing.Any, Lexicon: Typing.Set[str], Stats: Typing.Dict[str, int]) -> Typing.List[Typing.Any]:
    if isinstance(Node, str):
        Cleaned: str = CleanOCRText(Node, Lexicon)
        if Cleaned != Node:
            Stats["StringsCleaned"] += 1

        return [Cleaned] if Cleaned else []

    if not isinstance(Node, dict):
        return [Node]

    NodeType: str = str(Node.get("type") or "")
    if NodeType == "table":
        ColLabels : Typing.List[str]             = [CleanOCRText(str(C), Lexicon) for C in list(Node.get("colLabels") or [])]
        Rows      : Typing.List[Typing.List[str]] = [[CleanOCRText(str(Cell), Lexicon) for Cell in R] for R in list(Node.get("rows") or []) if isinstance(R, list)]
        Caption   : str                          = CleanOCRText(str(Node.get("caption") or ""), Lexicon)

        if IsTinyNumericTable(ColLabels, Rows):
            Stats["TinyTablesDropped"] += 1
            return []

        if (len(ColLabels) == 1) and (ColLabels[0] in ("MIDU AGASHAAM", "12", "18")) and any(("DECK" in R[0].upper()) or (R[0].upper() == "DESTROYER") for R in Rows if R):
            Stats["DeckplanFragmentsDropped"] += 1
            return []

        if (len(ColLabels) == 1) and (ColLabels[0] in ("CONFLICT", "CONTACT", "AND/OR", "ENTRY")):
            Stats["FlowchartsConverted"] += 1
            return [{
                "type"   : "inset",
                "name"   : ColLabels[0].title(),
                "entries": [{
                    "type" : "list",
                    "items": [R[0] for R in Rows if (R and R[0])]
                }]
            }]

        if (len(ColLabels) == 1) and any("Manoeuvre Drive" in R[0] for R in Rows if R):
            Stats["PowerTablesRebuilt"] += 1
            FlatTokens: Typing.List[str] = [R[0] for R in Rows if (R and R[0])]
            PairedRows: Typing.List[Typing.List[str]] = []
            Idx: int = 0
            if RegularExpressions.fullmatch(r"[\d,]+", ColLabels[0].strip()):
                PairedRows.append(["Basic Ship Systems", ColLabels[0].strip()])

            else:
                FlatTokens = [ColLabels[0]] + FlatTokens

            while Idx < len(FlatTokens):
                CurTok: str = FlatTokens[Idx]
                NextTok: str = FlatTokens[Idx + 1] if ((Idx + 1) < len(FlatTokens)) else ""
                if (" " in CurTok) and (" " in NextTok) and any(Ch.isdigit() for Ch in NextTok):
                    LeftParts: Typing.List[str] = CurTok.split()
                    RightParts: Typing.List[str] = NextTok.split()
                    if len(LeftParts) >= 2 and len(RightParts) == 2:
                        PairedRows.append([" ".join(LeftParts[:-1]), RightParts[0]])
                        PairedRows.append([LeftParts[-1], RightParts[1]])
                        Idx += 2
                        continue

                if NextTok and RegularExpressions.fullmatch(r"[\d,]+", NextTok.strip()):
                    PairedRows.append([CurTok, NextTok.strip()])
                    Idx += 2

                else:
                    PairedRows.append([CurTok, "—"])
                    Idx += 1

            return [{
                "type"     : "table",
                "caption"  : "Power Requirements",
                "colLabels": ["System", "Power"],
                "rows"     : PairedRows
            }]

        if (len(ColLabels) == 1) and ColLabels[0].lower().startswith("wear appropriate environmental"):
            Stats["SingleColTablesReflowed"] += 1
            return [ColLabels[0]] + [{"type": "list", "items": [R[0] for R in Rows if (R and R[0])]}]

        if IsSingleColProseTable(ColLabels, Rows):
            Stats["SingleColTablesReflowed"] += 1
            Lines: Typing.List[str] = ([Caption] if Caption else []) + ColLabels + [R[0] for R in Rows if R]
            Reflowed: Typing.List[Typing.Any] = ReflowProseLines(Lines)
            return Reflowed

        if len(ColLabels) == 1:
            Node["allowSingleColumn"] = True

        Node["caption"]   = Caption
        Node["colLabels"] = ColLabels
        Node["rows"]      = Rows
        return [Node]

    if "name" in Node and isinstance(Node["name"], str):
        OldName: str = Node["name"]
        NewName: str = CleanOCRText(OldName, Lexicon)
        if NewName != OldName:
            Node["name"] = NewName
            Stats["HeadersCleaned"] += 1

    if isinstance(Node.get("entries"), list):
        NewEntries: Typing.List[Typing.Any] = []
        for Child in Node["entries"]:
            NewEntries.extend(RepairNode(Child, Lexicon, Stats))

        Node["entries"] = NewEntries

    return [Node]

def RepairHighGuard(DryRun: bool = False) -> Typing.Dict[str, int]:
    Lexicon : Typing.Set[str]              = LoadCleanLexicon()
    Payload : Typing.Dict[str, Typing.Any] = JavaScriptObjectNotation.loads(HIGH_GUARD_BOOK_PATH.read_text(encoding = "utf-8"))
    Stats   : Typing.Dict[str, int]        = Collections.defaultdict(int)

    NewData: Typing.List[Typing.Any] = []
    for Section in list(Payload.get("data") or []):
        NewData.extend(RepairNode(Section, Lexicon, Stats))

    Payload["data"] = NewData
    if not DryRun:
        HIGH_GUARD_BOOK_PATH.write_text(JavaScriptObjectNotation.dumps(Payload, ensure_ascii = False, indent = 2), encoding = "utf-8")

    return dict(Stats)

if __name__ == "__main__":
    ResultStats = RepairHighGuard(DryRun = False)
    print("High Guard Repair Complete:", JavaScriptObjectNotation.dumps(ResultStats, indent = 2))
