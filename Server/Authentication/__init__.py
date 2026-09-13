import Server.Authentication.DiscordOAuth           as DiscordOAuth
import Server.Authentication.JWTManager             as JWTManager
import Server.Authentication.RoleBasedAccessControl as RoleBasedAccessControl

CreateAccessToken        = JWTManager.CreateAccessToken
DecodeAccessToken        = JWTManager.DecodeAccessToken
GetCurrentUser           = RoleBasedAccessControl.GetCurrentUser
RequireAuthenticatedUser = RoleBasedAccessControl.RequireAuthenticatedUser
