export const HTMLSanitizer: HTMLSanitizerAPI = {
    ContentSanitizer: null,

    GetSanitizer(): Sanitizer | null {
        if (this.ContentSanitizer !== null) {
            return this.ContentSanitizer;
        }

        if (typeof Sanitizer !== "undefined") {
            this.ContentSanitizer = new Sanitizer({
                removeElements             : ["script", "iframe", "object", "embed", "style", "meta", "link"],
                replaceWithChildrenElements: []
            });
        }

        return this.ContentSanitizer;
    },

    SetHTML(TargetElement: Element | null, HTMLString: string): void {
        if (!TargetElement) {
            return;
        }

        const SafeString = (typeof HTMLString === "string") ? HTMLString : "";
        if (typeof TargetElement.setHTML === "function") {
            const SanitizerInstance = this.GetSanitizer();
            if (SanitizerInstance !== null) {
                TargetElement.setHTML(SafeString, { sanitizer: SanitizerInstance });
                return;
            }

            TargetElement.setHTML(SafeString);
            return;
        }

        const ParsedDocument = new DOMParser().parseFromString(SafeString, "text/html");
        ParsedDocument.querySelectorAll("script, iframe, object, embed, style").forEach((BlockedElement: Element) => {
            BlockedElement.remove();
        });
        ParsedDocument.querySelectorAll("*").forEach((NodeElement: Element) => {
            Array.from(NodeElement.attributes).forEach((Attribute: Attr) => {
                const LowerName = Attribute.name.toLowerCase();
                if (LowerName.startsWith("on") || (((LowerName === "href") || (LowerName === "src")) && Attribute.value.trim().toLowerCase().startsWith("javascript:"))) {
                    NodeElement.removeAttribute(Attribute.name);
                }
            });
        });
        TargetElement.replaceChildren(...ParsedDocument.body.childNodes);
    }
};

window.HTMLSanitizer = HTMLSanitizer;
