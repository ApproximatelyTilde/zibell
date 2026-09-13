import typing                           as Typing
import httpx2                           as HTTPClient
import sqlalchemy.ext.asyncio           as AsyncIO
import Server.Authentication.JWTManager as JWTManager
import Server.Config                    as Config
import Server.Models.Character          as Character
import Server.Models.User               as User

def MakeServiceHeaders(Subject: str) -> Typing.Dict[str, str]:
    Token: str = JWTManager.CreateAccessToken(PayloadData = {"sub": Subject, "token_type": "service", "in_guild": True})
    return {"Authorization": f"Bearer {Token}"}

class TestPlatformUpgradeContracts:
    async def TestServiceAuthRejectsLegacyAndNonServiceTokens(self, AsyncTestClient: HTTPClient.AsyncClient, AdministratorToken: str) -> None:
        TallyHeaders   : Typing.Dict[str, str] = {"Authorization": f"Bearer {JWTManager.CreateAccessToken(PayloadData = {"sub": "Tally", "token_type": "service"})}"}
        UnknownHeaders : Typing.Dict[str, str] = {"Authorization": f"Bearer {JWTManager.CreateAccessToken(PayloadData = {"sub": "Unknown", "token_type": "service"})}"}
        NoTypeHeaders  : Typing.Dict[str, str] = {"Authorization": f"Bearer {JWTManager.CreateAccessToken(PayloadData = {"sub": "Boffn", "role": "Administrator"})}"}
        AdminHeaders   : Typing.Dict[str, str] = {"Authorization": f"Bearer {AdministratorToken}"}

        assert ((await AsyncTestClient.get("/_Internal/Health", headers = MakeServiceHeaders("Boffn"))).status_code == 200)
        assert ((await AsyncTestClient.get("/_Internal/Health", headers = MakeServiceHeaders("Beepr"))).status_code == 200)
        assert ((await AsyncTestClient.get("/_Internal/Health", headers = TallyHeaders)).status_code == 401)
        assert ((await AsyncTestClient.get("/_Internal/Health", headers = UnknownHeaders)).status_code == 401)
        assert ((await AsyncTestClient.get("/_Internal/Health", headers = NoTypeHeaders)).status_code == 401)
        assert ((await AsyncTestClient.get("/_Internal/Health", headers = AdminHeaders)).status_code == 200)

        ImportPayload: Typing.Dict[str, str] = {"ImportURL": "https://example.invalid/sheet", "DiscordID": "123"}
        assert ((await AsyncTestClient.post("/_Internal/Characters/Import", json = ImportPayload, headers = AdminHeaders)).status_code == 401)
        assert ((await AsyncTestClient.post("/_Internal/Characters/Import", json = ImportPayload, headers = TallyHeaders)).status_code == 401)

    async def TestServerSettingsContractGetPutAndReset(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        Headers: Typing.Dict[str, str] = MakeServiceHeaders("Boffn")

        GetResp: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Servers/guild-upgrade-1/Settings", headers = Headers)
        assert (GetResp.status_code == 200)
        assert (GetResp.json() == {"GuildID": "guild-upgrade-1", "MacroMasterRoleID": None, "MacroMasterRoleName": "Macro Master"})

        PutResp: HTTPClient.Response = await AsyncTestClient.put("/_Internal/Servers/guild-upgrade-1/Settings", json = {"MacroMasterRoleID": "role-42", "MacroMasterRoleName": "Dungeon Admin"}, headers = Headers)
        assert (PutResp.status_code == 200)
        assert (PutResp.json() == {"GuildID": "guild-upgrade-1", "MacroMasterRoleID": "role-42", "MacroMasterRoleName": "Dungeon Admin"})

        ResetResp: HTTPClient.Response = await AsyncTestClient.put("/_Internal/Servers/guild-upgrade-1/Settings", json = {"MacroMasterRoleID": None, "MacroMasterRoleName": "   "}, headers = Headers)
        assert (ResetResp.status_code == 200)
        assert (ResetResp.json() == {"GuildID": "guild-upgrade-1", "MacroMasterRoleID": None, "MacroMasterRoleName": "Macro Master"})

    async def TestGlobalAndScopedVariablesCRUD(self, AsyncTestClient: HTTPClient.AsyncClient, RegularUserRecord: User.User, RegularUserToken: str, GameMasterToken: str) -> None:
        import uuid as UUID
        BoffnHeaders  : Typing.Dict[str, str] = MakeServiceHeaders("Boffn")
        UserHeaders   : Typing.Dict[str, str] = {"Authorization": f"Bearer {RegularUserToken}"}
        OtherHeaders  : Typing.Dict[str, str] = {"Authorization": f"Bearer {GameMasterToken}"}
        GlobalVarID1  : str                   = str(UUID.uuid7())
        GlobalVarID2  : str                   = str(UUID.uuid7())
        OwnerIDString : str                   = str(RegularUserRecord.ID)

        CreateResp: HTTPClient.Response = await AsyncTestClient.post("/_Internal/Variables/Global", json = {"ID": GlobalVarID1, "Content": "alpha", "Name": "First", "OwnerID": OwnerIDString}, headers = BoffnHeaders)
        assert (CreateResp.status_code == 201)
        assert (CreateResp.json()["ID"] == GlobalVarID1)

        ConflictResp: HTTPClient.Response = await AsyncTestClient.post("/_Internal/Variables/Global", json = {"ID": GlobalVarID1, "Content": "dup"}, headers = BoffnHeaders)
        assert (ConflictResp.status_code == 409)

        UpsertResp: HTTPClient.Response = await AsyncTestClient.put(f"/_Internal/Variables/Global/{GlobalVarID1}", json = {"Content": "beta", "Name": "Updated"}, headers = BoffnHeaders)
        assert (UpsertResp.status_code == 200)
        assert (UpsertResp.json()["Content"] == "beta")
        assert (UpsertResp.json()["Name"] == "Updated")

        UpsertNewResp: HTTPClient.Response = await AsyncTestClient.put(f"/_Internal/Variables/Global/{GlobalVarID2}", json = {"Content": "gamma", "OwnerID": OwnerIDString}, headers = BoffnHeaders)
        assert (UpsertNewResp.status_code == 201)

        ListOwnerResp: HTTPClient.Response = await AsyncTestClient.get(f"/_Internal/Variables/Global?OwnerID={OwnerIDString}", headers = BoffnHeaders)
        assert (ListOwnerResp.status_code == 200)
        assert (len(ListOwnerResp.json()) == 2)

        ForbiddenUserPut: HTTPClient.Response = await AsyncTestClient.put(f"/_Internal/Variables/Global/{GlobalVarID1}", json = {"Content": "hack"}, headers = OtherHeaders)
        assert (ForbiddenUserPut.status_code == 403)

        OwnerUserPut: HTTPClient.Response = await AsyncTestClient.put(f"/_Internal/Variables/Global/{GlobalVarID1}", json = {"Content": "owner-edit"}, headers = UserHeaders)
        assert (OwnerUserPut.status_code == 200)

        DeleteResp: HTTPClient.Response = await AsyncTestClient.delete(f"/_Internal/Variables/Global/{GlobalVarID1}", headers = BoffnHeaders)
        assert (DeleteResp.status_code == 200)
        assert (DeleteResp.json() == {"IsSuccess": True, "DeletedID": GlobalVarID1})

        MissingResp: HTTPClient.Response = await AsyncTestClient.get(f"/_Internal/Variables/Global/{GlobalVarID1}", headers = BoffnHeaders)
        assert (MissingResp.status_code == 404)

        assert ((await AsyncTestClient.post("/_Internal/Variables/User/u-1", json = {"Name": "foo", "Value": "bar"}, headers = BoffnHeaders)).status_code == 200)
        assert ((await AsyncTestClient.delete("/_Internal/Variables/User/u-1/foo", headers = BoffnHeaders)).status_code == 200)
        assert ((await AsyncTestClient.delete("/_Internal/Variables/User/u-1/foo", headers = BoffnHeaders)).status_code == 404)

        assert ((await AsyncTestClient.post("/_Internal/Variables/Server/g-1", json = {"Name": "motd", "Value": "hi"}, headers = BoffnHeaders)).status_code == 200)
        assert ((await AsyncTestClient.delete("/_Internal/Variables/Server/g-1/motd", headers = BoffnHeaders)).status_code == 200)
        assert ((await AsyncTestClient.delete("/_Internal/Variables/Server/g-1/motd", headers = BoffnHeaders)).status_code == 404)

    async def TestSameChannelMultiBotCombatIsolation(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        BoffnHeaders: Typing.Dict[str, str] = MakeServiceHeaders("Boffn")
        BeeprHeaders: Typing.Dict[str, str] = MakeServiceHeaders("Beepr")

        DNDResp: HTTPClient.Response = await AsyncTestClient.put("/_Internal/Combat/Encounters/shared-chan", json = {"GameSystem": "DND5E", "RoundNumber": 3, "Combatants": []}, headers = BoffnHeaders)
        MGTResp: HTTPClient.Response = await AsyncTestClient.put("/_Internal/Combat/Encounters/shared-chan", json = {"GameSystem": "MGT2E", "RoundNumber": 5, "Combatants": []}, headers = BeeprHeaders)
        assert (DNDResp.status_code == 200)
        assert (MGTResp.status_code == 200)

        GetDND: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Combat/Encounters/shared-chan?GameSystem=DND5E", headers = BoffnHeaders)
        GetMGT: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Combat/Encounters/shared-chan?GameSystem=MGT2E", headers = BeeprHeaders)
        assert (GetDND.json()["RoundNumber"] == 3)
        assert (GetMGT.json()["RoundNumber"] == 5)

        DelDND: HTTPClient.Response = await AsyncTestClient.delete("/_Internal/Combat/Encounters/shared-chan?GameSystem=DND5E", headers = BoffnHeaders)
        assert (DelDND.status_code == 200)
        assert ((await AsyncTestClient.get("/_Internal/Combat/Encounters/shared-chan?GameSystem=DND5E", headers = BoffnHeaders)).status_code == 404)
        assert ((await AsyncTestClient.get("/_Internal/Combat/Encounters/shared-chan?GameSystem=MGT2E", headers = BeeprHeaders)).status_code == 200)

    async def TestCharacterSubRoutesTransferDeepLinkAndSnippets(self, AsyncTestClient: HTTPClient.AsyncClient, DatabaseSession: AsyncIO.AsyncSession, RegularUserRecord: User.User, GameMasterUserRecord: User.User) -> None:
        Hero: Character.Character = Character.Character(OwnerID = RegularUserRecord.ID, Name = "Lyra", GameSystem = Character.GameSystemType.DND5E, EntityType = Character.EntityType.Character, IsPublic = False)
        DatabaseSession.add(Hero)
        await DatabaseSession.commit()
        await DatabaseSession.refresh(Hero)

        BoffnHeaders: Typing.Dict[str, str] = MakeServiceHeaders("Boffn")

        ByIDResp: HTTPClient.Response = await AsyncTestClient.get(f"/_Internal/Characters/{Hero.ID}", headers = BoffnHeaders)
        assert (ByIDResp.status_code == 200)
        assert (ByIDResp.json()["WebURL"].endswith(f"/characters/{Hero.ID}"))

        MissingIDResp: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Characters/nonexistent-id", headers = BoffnHeaders)
        assert (MissingIDResp.status_code == 404)

        DeepLinkResp: HTTPClient.Response = await AsyncTestClient.get(f"/characters/{Hero.ID}", follow_redirects = False)
        assert (DeepLinkResp.status_code == 303)
        assert (DeepLinkResp.headers["location"] == f"/?CharacterID={Hero.ID}")

        ValidateResp: HTTPClient.Response = await AsyncTestClient.post("/_Internal/Automations/Validate", json = {"Automation": []}, headers = BoffnHeaders)
        assert (ValidateResp.status_code == 200)
        assert ((await AsyncTestClient.post("/_Internal/Automations/Validate", json = {"Automation": []})).status_code == 401)

        CreateActionResp: HTTPClient.Response = await AsyncTestClient.post(f"/_Internal/Characters/{Hero.ID}/Actions", json = {"Name": "Slash", "ActivationType": "Action", "Automation": []}, headers = BoffnHeaders)
        assert (CreateActionResp.status_code == 201)
        ActionID: str = CreateActionResp.json()["ID"]
        assert ((await AsyncTestClient.get(f"/_Internal/Characters/{Hero.ID}/Actions", headers = BoffnHeaders)).status_code == 200)
        assert ((await AsyncTestClient.patch(f"/_Internal/Characters/{Hero.ID}/Actions/{ActionID}", json = {"Name": "Heavy Slash"}, headers = BoffnHeaders)).status_code == 200)
        assert ((await AsyncTestClient.delete(f"/_Internal/Characters/{Hero.ID}/Actions/{ActionID}", headers = BoffnHeaders)).status_code == 200)

        CreateCounterResp: HTTPClient.Response = await AsyncTestClient.post(f"/_Internal/Characters/{Hero.ID}/Counters", json = {"Name": "Rage", "Value": 2, "MaxValue": 2, "MinValue": 0}, headers = BoffnHeaders)
        assert (CreateCounterResp.status_code == 200)
        assert ((await AsyncTestClient.patch(f"/_Internal/Characters/{Hero.ID}/Counters/Rage", json = {"Delta": -1}, headers = BoffnHeaders)).json()["Counter"]["Value"] == 1)
        assert ((await AsyncTestClient.patch(f"/_Internal/Characters/{Hero.ID}/Counters/Rage", json = {"Operation": "delete"}, headers = BoffnHeaders)).status_code == 200)
        assert ((await AsyncTestClient.post(f"/_Internal/Characters/{Hero.ID}/Counters", json = {"Name": "Ki", "Value": 3, "MaxValue": 3, "MinValue": 0}, headers = BoffnHeaders)).status_code == 200)
        assert ((await AsyncTestClient.delete(f"/_Internal/Characters/{Hero.ID}/Counters/Ki", headers = BoffnHeaders)).status_code == 200)

        SetVarResp: HTTPClient.Response = await AsyncTestClient.post(f"/_Internal/Characters/{Hero.ID}/Variables", json = {"Name": "stance", "Value": "defensive"}, headers = BoffnHeaders)
        assert (SetVarResp.status_code == 200)
        assert (SetVarResp.json()["Variables"]["stance"] == "defensive")
        DelVarResp: HTTPClient.Response = await AsyncTestClient.post(f"/_Internal/Characters/{Hero.ID}/Variables", json = {"Name": "stance", "Value": None}, headers = BoffnHeaders)
        assert (DelVarResp.status_code == 200)
        assert ("stance" not in DelVarResp.json()["Variables"])

        TransferResp: HTTPClient.Response = await AsyncTestClient.post(f"/_Internal/Characters/{Hero.ID}/Transfer", json = {"TargetDiscordID": GameMasterUserRecord.DiscordID}, headers = BoffnHeaders)
        assert (TransferResp.status_code == 200)
        assert (TransferResp.json()["OwnerID"] == str(GameMasterUserRecord.ID))

        assert ((await AsyncTestClient.get("/_Internal/Aliases?Scope=User&OwnerID=123", headers = BoffnHeaders)).status_code == 404)

        SnippetCreate: HTTPClient.Response = await AsyncTestClient.post("/_Internal/Snippets", json = {"Scope": "Server", "ServerID": "guild-1", "Name": "Adv", "Content": "adv"}, headers = BoffnHeaders)
        assert (SnippetCreate.status_code == 201)
        SnippetUpsert: HTTPClient.Response = await AsyncTestClient.post("/_Internal/Snippets", json = {"Scope": "Server", "ServerID": "guild-1", "Name": "  adv  ", "Content": "updated"}, headers = BoffnHeaders)
        assert (SnippetUpsert.status_code == 200)
        assert (SnippetUpsert.json()["ID"] == SnippetCreate.json()["ID"])
        assert (SnippetUpsert.json()["Content"] == "updated")

        assert (Config.GLOBAL_SETTINGS.DISCORD_ROLE_SYNC_BOT_TOKEN == "TestDiscordBotTokenValue")
