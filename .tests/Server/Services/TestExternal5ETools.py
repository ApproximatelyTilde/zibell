import typing                          as Typing
import Server.Services.External5ETools as External5ETools

class TestExternal5ETools:
    def TestCompendiumDataInitialization(self) -> None:
        ToolsInstance: External5ETools.External5ETools = External5ETools.External5ETools()
        assert (ToolsInstance.DataDirectoryPath.exists() is True)

    def TestFindCanonicalClassName(self) -> None:
        ToolsInstance: External5ETools.External5ETools = External5ETools.External5ETools()
        assert (ToolsInstance.FindClassName("wizard") == "Wizard")
        assert (ToolsInstance.FindClassName("FIGHTER") == "Fighter")
        assert (ToolsInstance.FindClassName("rogue") == "Rogue")

    def TestGetClassHitDie(self) -> None:
        ToolsInstance: External5ETools.External5ETools = External5ETools.External5ETools()
        assert (ToolsInstance.GetClassHitDie("Wizard") == 6)
        assert (ToolsInstance.GetClassHitDie("Fighter") == 10)
        assert (ToolsInstance.GetClassHitDie("Barbarian") == 12)

    def TestFindCanonicalWeaponName(self) -> None:
        ToolsInstance : External5ETools.External5ETools = External5ETools.External5ETools()
        CanonicalName : Typing.Optional[str]            = ToolsInstance.FindWeaponName("dagger")
        assert (CanonicalName == "Dagger")

    def TestFindCanonicalSpellName(self) -> None:
        ToolsInstance  : External5ETools.External5ETools = External5ETools.External5ETools()
        CanonicalSpell : Typing.Optional[str]            = ToolsInstance.FindSpellName("fireball")
        assert (CanonicalSpell == "Fireball")
