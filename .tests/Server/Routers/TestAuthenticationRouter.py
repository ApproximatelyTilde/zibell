import typing        as Typing
import httpx2        as HTTPClient
import Server.Config as Config

class TestAuthenticationRouter:
    async def TestDiscordLoginRedirect(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Authentication/Discord/Login", follow_redirects = False)
        assert ((ResponseInstance.status_code == 307) or (ResponseInstance.status_code == 302))
        assert ("discord.com/oauth2/authorize" in ResponseInstance.headers.get("location", ""))

    async def TestSessionStatusAnonymous(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response          = await AsyncTestClient.get("/_Internal/Authentication/Session/Status")
        assert (ResponseInstance.status_code == 200)

        JSONContent     : Typing.Dict[str, Typing.Any] = ResponseInstance.json()
        assert (JSONContent.get("IsAuthenticated") is False)

    async def TestSessionStatusAuthenticated(self, AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
        ResponseInstance: HTTPClient.Response          = await AsyncTestClient.get("/_Internal/Authentication/Session/Status", headers = {"Authorization": f"Bearer {RegularUserToken}"})
        assert (ResponseInstance.status_code == 200)

        JSONContent     : Typing.Dict[str, Typing.Any] = ResponseInstance.json()
        assert (JSONContent.get("IsAuthenticated") is True)
        assert (JSONContent.get("Role") == "NormalUser")

    async def TestLogoutClearsSessionCookie(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.post("/_Internal/Authentication/Logout")
        assert (ResponseInstance.status_code == 200)

    async def TestGuestLogin(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response          = await AsyncTestClient.post("/_Internal/Authentication/GuestLogin")
        assert (ResponseInstance.status_code == 200)

        JSONContent     : Typing.Dict[str, Typing.Any] = ResponseInstance.json()
        assert (JSONContent.get("Role") == "Visitor")

    async def TestDiscordBotAuthorizedCallback(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Discord?code=SampleCode&guild_id=1549114640938573855&permissions=8", follow_redirects = False)
        assert (ResponseInstance.status_code == 303)
        assert (ResponseInstance.headers.get("location") == f"{Config.GLOBAL_SETTINGS.FRONTEND_BASE_URL.rstrip('/')}/?BotAuthorized=true")

    async def TestDiscordBotAuthorizedCallbackUsesFrontendOrigin(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        OriginalFrontendURL: str = Config.GLOBAL_SETTINGS.FRONTEND_BASE_URL
        try:
            Config.GLOBAL_SETTINGS.FRONTEND_BASE_URL = "https://zibell.example.com"
            ResponseInstance: HTTPClient.Response    = await AsyncTestClient.get("/_Internal/Discord?code=SampleCode&guild_id=1549114640938573855&permissions=8", follow_redirects = False)
            assert (ResponseInstance.status_code == 303)
            assert (ResponseInstance.headers.get("location") == "https://zibell.example.com/?BotAuthorized=true")

        finally:
            Config.GLOBAL_SETTINGS.FRONTEND_BASE_URL = OriginalFrontendURL

    async def TestDiscordCallbackMissingStateHandledGracefully(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Discord?code=SampleCode", follow_redirects = False)
        assert (ResponseInstance.status_code == 403)
        assert ("text/html" in ResponseInstance.headers.get("content-type", ""))

    async def TestDiscordCallbackAccessDeniedRedirectsToLogin(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        AsyncTestClient.cookies.set("OAuthState", "SampleState")
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Discord?error=access_denied&error_description=Cancelled", follow_redirects = False)
        assert (ResponseInstance.status_code == 303)
        assert (ResponseInstance.headers.get("location") == f"{Config.GLOBAL_SETTINGS.FRONTEND_BASE_URL.rstrip('/')}/?Error=OAuthMissingCode")
        SetCookieHeader : str                 = ResponseInstance.headers.get("set-cookie", "")
        assert ("OAuthState=" in SetCookieHeader)

    async def TestDiscordCallbackErrorRedirectsToLogin(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Discord?error=server_error", follow_redirects = False)
        assert (ResponseInstance.status_code == 303)
        assert (ResponseInstance.headers.get("location") == f"{Config.GLOBAL_SETTINGS.FRONTEND_BASE_URL.rstrip('/')}/?Error=server_error")
