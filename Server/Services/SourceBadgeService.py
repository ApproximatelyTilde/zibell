import hashlib                            as HashLibrary
import pathlib                            as PathLibrary
import re                                 as RegularExpression
import typing                             as Typing
import Server.Services.DebugService       as Debug
import Server.Services.ExternalMGT2ETools as ExternalMGT2ETools

SOURCE_BADGES_STYLESHEET_PATH : PathLibrary.Path                     = PathLibrary.Path("Client") / "Resources" / "CSS" / "SourceBadges.css"
SOURCE_SELECTOR_PATTERN       :       RegularExpression.Pattern[str] = RegularExpression.compile(r"\.MGT2EListSourceBadge\[data-source=\"([^\"]+)\"(?:\s+i)?\]")

def HashSourceToColor(SourceName: str) -> str:
    NormalizedSource : str        = SourceName.strip().upper()
    DigestHex        :        str = HashLibrary.sha256(NormalizedSource.encode("utf-8")).hexdigest()[:6]
    return f"#{DigestHex}"

def LinearizeChannel(ChannelValue: int) -> float:
    NormalizedValue: float = ChannelValue / 255.0
    return (NormalizedValue / 12.92) if (NormalizedValue <= 0.03928) else (((NormalizedValue + 0.055) / 1.055) ** 2.4)

def SelectContrastForeground(HexColor: str) -> str:
    CleanHex          :          str = HexColor.lstrip("#")
    RedChannel        :        int   = int(CleanHex[0:2], 16)
    GreenChannel      :      int     = int(CleanHex[2:4], 16)
    BlueChannel       :       int    = int(CleanHex[4:6], 16)
    RelativeLuminance : float        = (0.2126 * LinearizeChannel(RedChannel)) + (0.7152 * LinearizeChannel(GreenChannel)) + (0.0722 * LinearizeChannel(BlueChannel))
    return "var(--Color0)" if (RelativeLuminance > 0.179) else "var(--Color15)"

def CollectKnownSources() -> Typing.List[str]:
    ToolsInstance    : ExternalMGT2ETools.ExternalMGT2ETools = ExternalMGT2ETools.GLOBAL_EXTERNAL_MGT2E_TOOLS
    CollectedSources : Typing.Set[str]                       = set()
    for SourceKey in ToolsInstance.SourceDisplayNames.keys():
        CleanSource: str = str(SourceKey or "").strip().upper()
        if CleanSource:
            CollectedSources.add(CleanSource)

    for BookEntry in ToolsInstance.BooksList:
        CleanSource: str = str(BookEntry.get("id") or BookEntry.get("source") or "").strip().upper()
        if CleanSource:
            CollectedSources.add(CleanSource)

    DetailAttributeNames: Typing.Tuple[str, ...] = ("ItemsDetailData", "CareersDetailData", "SkillsDetailData", "StarshipsDetailData", "VehiclesDetailData", "RobotsDetailData", "SpeciesDetailData", "RulesDetailData", "PsionicsDetailData", "BestiaryDetailData", "TablesDetailData", "WorldsDetailData")
    for AttributeName in DetailAttributeNames:
        DetailMap: Typing.Dict[str, Typing.Any] = getattr(ToolsInstance, AttributeName, {})
        for RecordEntry in DetailMap.values():
            if isinstance(RecordEntry, dict):
                CleanSource: str = str(RecordEntry.get("Source") or RecordEntry.get("source") or "").strip().upper()
                if CleanSource:
                    CollectedSources.add(CleanSource)

    return sorted(CollectedSources)

def FormatBadgeCSSRule(SourceCode: str, BackgroundHex: str, ForegroundVariable: str) -> str:
    EscapedSource: str = SourceCode.replace("\\", "\\\\").replace("\"", "\\\"")
    return f"  .MGT2EListSourceBadge[data-source=\"{EscapedSource}\" i] {{\n      background-color: {BackgroundHex};\n      color: {ForegroundVariable};\n  }}"

def SynchronizeSourceBadgeStylesheet() -> int:
    SOURCE_BADGES_STYLESHEET_PATH.parent.mkdir(parents = True, exist_ok = True)
    ExistingContent : str               = SOURCE_BADGES_STYLESHEET_PATH.read_text(encoding = "utf-8") if (SOURCE_BADGES_STYLESHEET_PATH.exists()) else ""
    DefinedSources  :  Typing.Set[str]  = set(MatchValue.strip().upper() for MatchValue in SOURCE_SELECTOR_PATTERN.findall(ExistingContent) if MatchValue.strip())
    AppendedBlocks  :  Typing.List[str] = []
    for SourceCode in CollectKnownSources():
        if SourceCode not in DefinedSources:
            BackgroundHex      :      str = HashSourceToColor(SourceCode)
            ForegroundVariable : str      = SelectContrastForeground(BackgroundHex)
            AppendedBlocks.append(FormatBadgeCSSRule(SourceCode, BackgroundHex, ForegroundVariable))
            DefinedSources.add(SourceCode)

    if AppendedBlocks:
        JoinedBlocks  : str = "\n\n".join(AppendedBlocks)
        StrippedText  : str = ExistingContent.rstrip()
        if StrippedText.startswith("@layer Badges {") and StrippedText.endswith("}"):
            InnerContent : str = StrippedText[:-1].rstrip()
            UpdatedText  : str = f"{InnerContent}\n\n{JoinedBlocks}\n}}\n"

        else:
            UpdatedText: str = f"@layer Badges {{\n{JoinedBlocks}\n}}\n"

        SOURCE_BADGES_STYLESHEET_PATH.write_text(UpdatedText, encoding = "utf-8")

    Debug.LogMessage(Level = Debug.LogLevel.Info, Message = f"Source Badges Stylesheet Synchronized: Added={len(AppendedBlocks)}, Total={len(DefinedSources)}")
    return len(AppendedBlocks)
