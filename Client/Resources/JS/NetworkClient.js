const NetworkClient = {
    GetInternalBaseURL: function () {
        const MetaElement = document.querySelector('meta[name="InternalBaseURL"]');
        const RawValue = MetaElement ? (MetaElement.getAttribute("content") || "") : "/_Internal";
        return RawValue.replace(/\/+$/, "");
    },

    IsExternalURL: function (TargetURL) {
        if (!TargetURL || typeof TargetURL !== "string") {
            return false;
        }
        return (/^(?:https?:)?\/\//i).test(TargetURL);
    },

    IsCrossOrigin: function () {
        const BaseURL = this.GetInternalBaseURL();
        if (!BaseURL || !this.IsExternalURL(BaseURL)) {
            return false;
        }
        try {
            const ResolvedOrigin = new URL(BaseURL, window.location.origin).origin;
            return ResolvedOrigin !== window.location.origin;
        } catch (ParseError) {
            return false;
        }
    },

    BuildURL: function (Path) {
        if (!Path || typeof Path !== "string") {
            return Path;
        }
        if (this.IsExternalURL(Path)) {
            return Path;
        }
        const BaseURL = this.GetInternalBaseURL();
        if (!BaseURL) {
            return Path;
        }
        const NormalizedPath = Path.startsWith("/") ? Path : ("/" + Path);
        if (NormalizedPath === BaseURL || NormalizedPath.startsWith(BaseURL + "/")) {
            return NormalizedPath;
        }
        return BaseURL + NormalizedPath;
    },

    Fetch: function (Path, Options) {
        const RequestOptions = Object.assign({}, Options || {});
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

    Initialize: function () {
        window.NetworkClient = this;
        const CrossOrigin = this.IsCrossOrigin();
        if (window.htmx && window.htmx.config) {
            window.htmx.config.mode = CrossOrigin ? "cors" : "same-origin";
        }

        document.addEventListener("htmx:config:request", (Event) => {
            const RequestObject = Event && Event.detail && Event.detail.ctx && Event.detail.ctx.request;
            if (!RequestObject) {
                return;
            }
            if (typeof RequestObject.action === "string" && !this.IsExternalURL(RequestObject.action)) {
                RequestObject.action = this.BuildURL(RequestObject.action);
            }
            RequestObject.credentials = "include";
            RequestObject.mode = this.IsCrossOrigin() ? "cors" : "same-origin";
        });
    }
};

NetworkClient.Initialize();
