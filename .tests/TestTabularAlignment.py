import ast      as AbstractSyntaxTree
import io       as InputOutput
import pathlib  as PathLib
import tokenize as Tokenize

PROJECT_ROOT         : PathLib.Path = PathLib.Path(__file__).resolve().parent.parent
EXCLUDED_DIRECTORIES : set[str]     = {
    "External",
    ".venv",
    ".venv-Linux",
    "__pycache__",
    ".git",
    ".pytest_cache",
    "Scratch"
}

def CollectPythonFiles() -> list[PathLib.Path]:
    PythonFiles : list[PathLib.Path] = []

    for FilePath in sorted(PROJECT_ROOT.rglob("*.py")):
        if any((Part in EXCLUDED_DIRECTORIES) for Part in FilePath.parts):
            continue

        PythonFiles.append(FilePath)

    return PythonFiles

def FindTopLevelTokenColumn(LineText : str, LineNumber : int, TargetToken : str) -> int | None:
    try:
        TokenStream = Tokenize.generate_tokens(InputOutput.StringIO(LineText).readline)

        for Token in TokenStream:
            if (Token.type == Tokenize.NAME) and (Token.string == TargetToken):
                return Token.start[1]

            if (Token.type == Tokenize.OP) and (Token.string == TargetToken):
                return Token.start[1]

    except Tokenize.TokenError:
        return None

    return None

def FindAssignmentColumns(Node : AbstractSyntaxTree.AST, SourceLines : list[str]) -> tuple[int | None, int | None]:
    if isinstance(Node, AbstractSyntaxTree.AnnAssign):
        if Node.lineno != Node.end_lineno:
            return (None, None)

        LineText     : str        = SourceLines[Node.lineno - 1]
        ColonColumn  : int | None = None
        EqualsColumn : int | None = None
        BracketDepth : int        = 0

        try:
            for Token in Tokenize.generate_tokens(InputOutput.StringIO(LineText).readline):
                if (Token.type == Tokenize.OP) and (Token.string in ("(", "[", "{")):
                    BracketDepth += 1
                elif (Token.type == Tokenize.OP) and (Token.string in (")", "]", "}")):
                    BracketDepth -= 1
                elif (BracketDepth == 0) and (Token.type == Tokenize.OP):
                    if (Token.string == ":") and (ColonColumn is None):
                        ColonColumn = Token.start[1]
                    elif (Token.string == "=") and (EqualsColumn is None):
                        EqualsColumn = Token.start[1]

        except Tokenize.TokenError:
            return (None, None)

        return (ColonColumn, EqualsColumn)

    if isinstance(Node, AbstractSyntaxTree.Assign):
        if Node.lineno != Node.end_lineno:
            return (None, None)

        LineText     : str        = SourceLines[Node.lineno - 1]
        EqualsColumn : int | None = None
        BracketDepth : int        = 0

        try:
            for Token in Tokenize.generate_tokens(InputOutput.StringIO(LineText).readline):
                if (Token.type == Tokenize.OP) and (Token.string in ("(", "[", "{")):
                    BracketDepth += 1
                elif (Token.type == Tokenize.OP) and (Token.string in (")", "]", "}")):
                    BracketDepth -= 1
                elif (BracketDepth == 0) and (Token.type == Tokenize.OP) and (Token.string == "=") and (EqualsColumn is None):
                    EqualsColumn = Token.start[1]

        except Tokenize.TokenError:
            return (None, None)

        return (None, EqualsColumn)

    return (None, None)

def CheckStatementBlock(Statements : list[AbstractSyntaxTree.stmt], SourceLines : list[str], FilePath : PathLib.Path, Violations : list[str]) -> None:
    ImportGroup     : list[tuple[int, int]]                    = []
    AssignmentGroup : list[tuple[int, int | None, int | None]] = []

    def FlushImportGroup() -> None:
        if len(ImportGroup) > 1:
            Columns : set[int] = {Column for _, Column in ImportGroup}

            if len(Columns) > 1:
                LineRange : str = f"{ImportGroup[0][0]}-{ImportGroup[-1][0]}"
                Violations.append(f"{FilePath.relative_to(PROJECT_ROOT)}:{LineRange} misaligned 'as' in imports (columns {sorted(Columns)})")

        ImportGroup.clear()

    def FlushAssignmentGroup() -> None:
        if len(AssignmentGroup) > 1:
            ColonEntries  : list[tuple[int, int]] = [(Line, Colon) for Line, Colon, _ in AssignmentGroup if Colon is not None]
            EqualsEntries : list[tuple[int, int]] = [(Line, Equals) for Line, _, Equals in AssignmentGroup if Equals is not None]

            if len(ColonEntries) > 1:
                ColonColumns : set[int] = {Column for _, Column in ColonEntries}

                if len(ColonColumns) > 1:
                    LineRange : str = f"{ColonEntries[0][0]}-{ColonEntries[-1][0]}"
                    Violations.append(f"{FilePath.relative_to(PROJECT_ROOT)}:{LineRange} misaligned ':' in annotations (columns {sorted(ColonColumns)})")

            if len(EqualsEntries) > 1:
                EqualsColumns : set[int] = {Column for _, Column in EqualsEntries}

                if len(EqualsColumns) > 1:
                    LineRange : str = f"{EqualsEntries[0][0]}-{EqualsEntries[-1][0]}"
                    Violations.append(f"{FilePath.relative_to(PROJECT_ROOT)}:{LineRange} misaligned '=' in assignments (columns {sorted(EqualsColumns)})")

        AssignmentGroup.clear()

    for Statement in Statements:
        if isinstance(Statement, AbstractSyntaxTree.Import) and (len(Statement.names) == 1) and (Statement.names[0].asname is not None) and (Statement.lineno == Statement.end_lineno):
            FlushAssignmentGroup()
            AsColumn : int | None = FindTopLevelTokenColumn(SourceLines[Statement.lineno - 1], Statement.lineno, "as")

            if (AsColumn is not None) and ((not ImportGroup) or (Statement.lineno == (ImportGroup[-1][0] + 1))):
                ImportGroup.append((Statement.lineno, AsColumn))
            else:
                FlushImportGroup()

                if AsColumn is not None:
                    ImportGroup.append((Statement.lineno, AsColumn))

        elif isinstance(Statement, (AbstractSyntaxTree.AnnAssign, AbstractSyntaxTree.Assign)):
            FlushImportGroup()
            ColonColumn, EqualsColumn = FindAssignmentColumns(Statement, SourceLines)

            if ((ColonColumn is not None) or (EqualsColumn is not None)) and ((not AssignmentGroup) or (Statement.lineno == (AssignmentGroup[-1][0] + 1))):
                AssignmentGroup.append((Statement.lineno, ColonColumn, EqualsColumn))
            else:
                FlushAssignmentGroup()

                if (ColonColumn is not None) or (EqualsColumn is not None):
                    AssignmentGroup.append((Statement.lineno, ColonColumn, EqualsColumn))

        else:
            FlushImportGroup()
            FlushAssignmentGroup()

        for ChildField in ("body", "orelse", "finalbody"):
            ChildBody = getattr(Statement, ChildField, None)

            if isinstance(ChildBody, list):
                CheckStatementBlock(ChildBody, SourceLines, FilePath, Violations)

    FlushImportGroup()
    FlushAssignmentGroup()

def CheckDictionaryNodes(Tree : AbstractSyntaxTree.AST, SourceLines : list[str], FilePath : PathLib.Path, Violations : list[str]) -> None:
    for Node in AbstractSyntaxTree.walk(Tree):
        if not isinstance(Node, AbstractSyntaxTree.Dict):
            continue

        if (Node.lineno == Node.end_lineno) or (len(Node.keys) < 2):
            continue

        KeyGroups : list[list[tuple[int, int]]] = []

        for KeyNode, ValueNode in zip(Node.keys, Node.values):
            if (KeyNode is None) or (KeyNode.lineno != ValueNode.lineno):
                continue

            LineText     : str        = SourceLines[KeyNode.lineno - 1]
            BracketDepth : int        = 0
            ColonColumn  : int | None = None

            try:
                for Token in Tokenize.generate_tokens(InputOutput.StringIO(LineText).readline):
                    if (Token.type == Tokenize.OP) and (Token.string in ("(", "[", "{")):
                        BracketDepth += 1
                    elif (Token.type == Tokenize.OP) and (Token.string in (")", "]", "}")):
                        BracketDepth -= 1
                    elif (BracketDepth == 0) and (Token.type == Tokenize.OP) and (Token.string == ":") and (Token.start[1] >= KeyNode.end_col_offset):
                        ColonColumn = Token.start[1]
                        break

            except Tokenize.TokenError:
                continue

            if ColonColumn is None:
                continue

            if KeyGroups and (KeyNode.lineno == (KeyGroups[-1][-1][0] + 1)):
                KeyGroups[-1].append((KeyNode.lineno, ColonColumn))
            else:
                KeyGroups.append([(KeyNode.lineno, ColonColumn)])

        for Group in KeyGroups:
            if len(Group) > 1:
                Columns : set[int] = {Column for _, Column in Group}

                if len(Columns) > 1:
                    LineRange : str = f"{Group[0][0]}-{Group[-1][0]}"
                    Violations.append(f"{FilePath.relative_to(PROJECT_ROOT)}:{LineRange} misaligned ':' in dictionary (columns {sorted(Columns)})")

def TestTabularAlignment() -> None:
    Violations : list[str] = []

    for FilePath in CollectPythonFiles():
        SourceText  : str                       = FilePath.read_text(encoding = "utf-8")
        SourceLines : list[str]                 = SourceText.splitlines()
        SyntaxTree  : AbstractSyntaxTree.Module = AbstractSyntaxTree.parse(SourceText, filename = str(FilePath))

        CheckStatementBlock(SyntaxTree.body, SourceLines, FilePath, Violations)
        CheckDictionaryNodes(SyntaxTree, SourceLines, FilePath, Violations)

    assert not Violations, "Tabular alignment violations:\n" + "\n".join(Violations)
