export const NetworkClient: NetworkClientAPI = {
    GetBaseURL(): string {
        const MetaElement = document.querySelector('meta[name="InternalBaseURL"]');
        const RawValue    = MetaElement ? (MetaElement.getAttribute("content") ?? "") : "/_Internal";
        return RawValue.replace(/\/+$/, "");
    },

    IsExternalURL(TargetURL: string): boolean {
        if ((!TargetURL) || (typeof TargetURL !== "string")) {
            return false;
        }

        return (/^(?:https?:)?\/\//i).test(TargetURL);
    },

    IsCrossOrigin(): boolean {
        const BaseURL = this.GetBaseURL();
        if ((!BaseURL) || (!this.IsExternalURL(BaseURL))) {
            return false;
        }

        try {
            const ResolvedOrigin = new URL(BaseURL, window.location.origin).origin;
            return ResolvedOrigin !== window.location.origin;
        } catch {
            return false;
        }
    },

    BuildURL(Path: string): string {
        if ((!Path) || (typeof Path !== "string")) {
            return Path;
        }

        if (this.IsExternalURL(Path)) {
            return Path;
        }

        const BaseURL = this.GetBaseURL();
        if (!BaseURL) {
            return Path;
        }

        const NormalizedPath = Path.startsWith("/") ? Path : `/${Path}`;
        if ((NormalizedPath === BaseURL) || NormalizedPath.startsWith(`${BaseURL}/`)) {
            return NormalizedPath;
        }

        return `${BaseURL}${NormalizedPath}`;
    },

    Fetch(Path: string, Options?: RequestInit): Promise<Response> {
        const RequestOptions: RequestInit = Object.assign({}, Options ?? {});
        if (this.IsExternalURL(Path)) {
            return window.fetch(Path, RequestOptions);
        }

        const TargetURL = this.BuildURL(Path);
        if (!RequestOptions.credentials) {
            RequestOptions.credentials = "include";
        }

        if (!RequestOptions.mode) {
            RequestOptions.mode = this.IsCrossOrigin() ? "cors" : "same-origin";
        }

        return window.fetch(TargetURL, RequestOptions);
    },

    Initialize(): void {
        window.NetworkClient = this;
        const CrossOrigin    = this.IsCrossOrigin();
        if (window.htmx && window.htmx.config) {
            window.htmx.config.mode = CrossOrigin ? "cors" : "same-origin";
        }

        document.addEventListener("htmx:config:request", (EventObject: Event) => {
            const CustomEventObject = EventObject as CustomEvent<HTMXConfigRequestDetail>;
            const RequestObject     = CustomEventObject.detail?.ctx?.request;
            if (!RequestObject) {
                return;
            }

            if ((typeof RequestObject.action === "string") && (!this.IsExternalURL(RequestObject.action))) {
                RequestObject.action = this.BuildURL(RequestObject.action);
            }

            RequestObject.credentials = "include";
            RequestObject.mode        = this.IsCrossOrigin() ? "cors" : "same-origin";
        });
    }
};

NetworkClient.Initialize();
