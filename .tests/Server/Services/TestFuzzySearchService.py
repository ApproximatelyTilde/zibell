import typing                             as Typing
import Server.Services.FuzzySearchService as FuzzySearchService

class TestFuzzySearchService:
    def TestNormalizeString(self) -> None:
        assert (FuzzySearchService.FuzzySearchService.Normalize("Longsword +1") == "longsword1")
        assert (FuzzySearchService.FuzzySearchService.Normalize("  Potion-Of-Healing! ") == "potionofhealing")
        assert (FuzzySearchService.FuzzySearchService.Normalize("D&D 5E") == "dd5e")

    def TestFindBestMatchExact(self) -> None:
        CandidateOptions : Typing.List[str]     = ["Fighter", "Wizard", "Rogue", "Cleric"]
        BestMatch        : Typing.Optional[str] = FuzzySearchService.FuzzySearchService.FindBestMatch(Query = "wizard", Candidates = CandidateOptions)
        assert (BestMatch == "Wizard")

    def TestFindBestMatchFuzzy(self) -> None:
        CandidateOptions : Typing.List[str]     = ["Barbarian", "Bard", "Paladin", "Sorcerer"]
        BestMatch        : Typing.Optional[str] = FuzzySearchService.FuzzySearchService.FindBestMatch(Query = "barbarian", Candidates = CandidateOptions)
        assert (BestMatch == "Barbarian")

    def TestFindBestMatchEmptyReturnsNone(self) -> None:
        assert (FuzzySearchService.FuzzySearchService.FindBestMatch(Query = "", Candidates = ["Fighter"]) is None)
        assert (FuzzySearchService.FuzzySearchService.FindBestMatch(Query = "Fighter", Candidates = []) is None)

    def TestFindMatchesRanking(self) -> None:
        CandidateOptions : Typing.List[str] = ["Cure Wounds", "Inflict Wounds", "Healing Word", "Mass Cure Wounds"]
        MatchesList      : Typing.List[str] = FuzzySearchService.FuzzySearchService.FindMatches(Query = "Wounds", Candidates = CandidateOptions, Limit = 3)
        assert (len(MatchesList) > 0)

    def TestFindBestMatchTypoTolerance(self) -> None:
        CandidateOptions : Typing.List[str]     = ["Longsword", "Shortsword", "Greatsword", "Battleaxe"]
        BestMatch        : Typing.Optional[str] = FuzzySearchService.FuzzySearchService.FindBestMatch(Query = "longswrod", Candidates = CandidateOptions, Cutoff = 0.6)
        assert (BestMatch == "Longsword")

    def TestFindBestMatchCutoffRejectsUnrelated(self) -> None:
        CandidateOptions : Typing.List[str]     = ["Fighter", "Wizard", "Rogue", "Cleric"]
        BestMatch        : Typing.Optional[str] = FuzzySearchService.FuzzySearchService.FindBestMatch(Query = "zzzzzzzzzz", Candidates = CandidateOptions, Cutoff = 0.8)
        assert (BestMatch is None)

    def TestFindBestMatchNormalizedPunctuation(self) -> None:
        CandidateOptions : Typing.List[str]     = ["Potion of Healing", "Rope, Hempen", "Bag of Holding"]
        BestMatch        : Typing.Optional[str] = FuzzySearchService.FuzzySearchService.FindBestMatch(Query = "potion-of-healing", Candidates = CandidateOptions)
        assert (BestMatch == "Potion of Healing")
