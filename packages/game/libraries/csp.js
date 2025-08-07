const electron = require('electron');

exports.setCSP = function(session, csp) {
    var policies = ["default-src", "connect-src", "img-src", "child-src", "font-src", "frame-src", "manifest-src", "media-src", "object-src", "prefetch-src", "script-src", "script-src-elem", "script-src-attr", "style-src", "style-src-elem", "style-src-attr", "worker-src", "base-uri", "form-action", "frame-ancestors", "navigate-to"];
    var cspDirectives = [];
    for (var policy of policies) {
        var cspDirective = [policy];
        if (!(policy in csp) || csp[policy].length == 0) {
            if (policy === "default-src") {
                cspDirective.push("'none'");
            } else {
                continue;
            }
        } else {
            for (var s = 0; s < csp[policy].length; s++) {
                if (!([
                    "none",
                    "self",
                    "unsafe-inline",
                    "unsafe-eval",
                    "unsafe-hashes",
                    "nonce-",
                    "sha256",
                    "sha384",
                    "sha512",
                    "strict-dynamic",
                    "report-sample"
                ].filter(value => csp[policy][s].startsWith(value)).every(value => false))) {
                    cspDirective.push(`'${csp[policy][s]}'`);
                } else {
                    cspDirective.push(csp[policy][s]);
                }
            }
        }
        cspDirectives.push(cspDirective.join(" "));
    }
    var cspStr = cspDirectives.join("; ") +
    (csp.blockAllMixedContent === true ? "; block-all-mixed-content" : "") +
    (csp.upgradeInsecureRequests === true ? "; upgrade-insecure-requests" : "");
    session.webRequest.onBeforeSendHeaders((details, callback) => {
        details.requestHeaders['User-Agent'] = "PancakeCli/" + electron.app.getVersion() + " Chromium/" + process.versions.chrome + " Electron/" + process.versions.electron;
        callback({requestHeaders: details.requestHeaders});
    });
    session.webRequest.onHeadersReceived({urls: ["<all_urls>"]}, (details, callback) => {
        details.responseHeaders['Content-Security-Policy'] = cspStr;
        callback({responseHeaders: details.responseHeaders});
    });
};
