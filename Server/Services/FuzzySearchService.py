import rapidfuzz.fuzz    as RapidFuzzScore
import rapidfuzz.process as RapidFuzzProcess
import re                as RegularExpressions
import typing            as Typing

class FuzzySearchService:
    @staticmethod
    def Normalize(InputString: str) -> str:
        CleanedString: str = RegularExpressions.sub(r"[^a-zA-Z0-9]", "", InputString).lower()
        return CleanedString

    @staticmethod
    def FindBestMatch(Query: str, Candidates: Typing.Sequence[str], Cutoff: float = 0.6) -> Typing.Optional[str]:
        if not Query or not Candidates:
            return None

        CandidateList   : Typing.List[str] = list(Candidates)
        NormalizedQuery : str              = FuzzySearchService.Normalize(Query)

        for Candidate in CandidateList:
            if Candidate.lower() == Query.lower():
                return Candidate

        NormalizedCandidateMap: Typing.Dict[str, str] = ({FuzzySearchService.Normalize(Candidate): Candidate for Candidate in CandidateList})

        if NormalizedQuery in NormalizedCandidateMap:
            return NormalizedCandidateMap[NormalizedQuery]

        ScoreCutoff : float                         = Cutoff * 100.0
        DirectMatch : tuple[str, float, int] | None = RapidFuzzProcess.extractOne(Query, CandidateList, scorer = RapidFuzzScore.WRatio, score_cutoff = ScoreCutoff)
        if DirectMatch is not None:
            return DirectMatch[0]

        NormalizedCandidates : Typing.List[str]              = list(NormalizedCandidateMap.keys())
        NormalizedMatch      : tuple[str, float, int] | None = RapidFuzzProcess.extractOne(NormalizedQuery, NormalizedCandidates, scorer = RapidFuzzScore.WRatio, score_cutoff = ScoreCutoff)
        if NormalizedMatch is not None:
            return NormalizedCandidateMap[NormalizedMatch[0]]

        return None

    @staticmethod
    def FindMatches(Query: str, Candidates: Typing.Sequence[str], Limit: int = 5, Cutoff: float = 0.6) -> Typing.List[str]:
        if not Query or not Candidates:
            return []

        CandidateList : Typing.List[str]              = list(Candidates)
        ScoreCutoff   : float                         = Cutoff * 100.0
        DirectMatches : list[tuple[str, float, int]]  = RapidFuzzProcess.extract(Query, CandidateList, scorer = RapidFuzzScore.WRatio, limit = Limit, score_cutoff = ScoreCutoff)
        if DirectMatches:
            return [MatchEntry[0] for MatchEntry in DirectMatches]

        NormalizedQuery        : str                          = FuzzySearchService.Normalize(Query)
        NormalizedCandidateMap : Typing.Dict[str, str]        = ({FuzzySearchService.Normalize(Candidate): Candidate for Candidate in CandidateList})
        NormalizedMatches      : list[tuple[str, float, int]] = RapidFuzzProcess.extract(NormalizedQuery, list(NormalizedCandidateMap.keys()), scorer = RapidFuzzScore.WRatio, limit = Limit, score_cutoff = ScoreCutoff)
        return [NormalizedCandidateMap[MatchEntry[0]] for MatchEntry in NormalizedMatches]
