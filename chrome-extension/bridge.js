/**
 * Samaj Kalyan Auto-Extractor v5.1.0 - Isolated World Bridge
 * Connects MAIN-world content.js cleanly to Extension background service worker and popup.
 */
(() => {
    const pendingExtResponses = new Map();

    function sendToMainWorld(payload, timeoutMs = 1500) {
        return new Promise((resolve) => {
            const requestId = `bg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const timer = setTimeout(() => {
                pendingExtResponses.delete(requestId);
                resolve(null);
            }, timeoutMs);

            pendingExtResponses.set(requestId, (data) => {
                clearTimeout(timer);
                resolve(data);
            });

            window.dispatchEvent(new CustomEvent('SK_BG_TO_EXT', {
                detail: JSON.stringify({ ...payload, requestId })
            }));
        });
    }

    window.addEventListener('SK_EXT_RESPONSE', (event) => {
        try {
            const data = typeof event.detail === 'string' ? JSON.parse(event.detail) : event.detail;
            if (!data || !data.requestId) return;
            const cb = pendingExtResponses.get(data.requestId);
            if (cb) {
                pendingExtResponses.delete(data.requestId);
                cb(data.payload ?? data);
            }
        } catch (e) {}
    });

    window.addEventListener('SK_EXT_TO_BG', (event) => {
        try {
            const msg = typeof event.detail === 'string' ? JSON.parse(event.detail) : event.detail;
            if (!msg || !msg.type) return;

            if (msg.type === 'PUBLISH_GITHUB') {
                chrome.runtime.sendMessage(
                    {
                        action: 'PUBLISH_GITHUB',
                        records: msg.records,
                        auto: Boolean(msg.auto),
                        replaceMode: msg.replaceMode || 'replace_all',
                        scannedSessions: Array.isArray(msg.scannedSessions) ? msg.scannedSessions : []
                    },
                    (result) => {
                        const err = chrome.runtime.lastError;
                        window.dispatchEvent(new CustomEvent('SK_BG_RESULT', {
                            detail: JSON.stringify({
                                requestId: msg.requestId || null,
                                type: 'PUBLISH_GITHUB',
                                result: err ? { ok: false, error: err.message } : (result || { ok: false, error: 'No response from background worker' })
                            })
                        }));
                    }
                );
            } else if (msg.type === 'GET_GH_STATE') {
                chrome.runtime.sendMessage({ action: 'GET_GH_STATE' }, (result) => {
                    const err = chrome.runtime.lastError;
                    window.dispatchEvent(new CustomEvent('SK_BG_RESULT', {
                        detail: JSON.stringify({
                            requestId: msg.requestId || null,
                            type: 'GET_GH_STATE',
                            result: err ? { ok: false, error: err.message } : result
                        })
                    }));
                });
            }
        } catch (e) {}
    });

    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || !msg.action) return false;

        if (
            msg.action === 'getStatus' ||
            msg.action === 'startScan' ||
            msg.action === 'stopScan' ||
            msg.action === 'togglePause' ||
            msg.action === 'exportData' ||
            msg.action === 'freshRestart' ||
            msg.action === 'publishNow'
        ) {
            sendToMainWorld({ action: msg.action, scope: msg.scope, year: msg.year }, 2000).then((resp) => {
                sendResponse(resp || null);
            });
            return true;
        }
        return false;
    });
})();
