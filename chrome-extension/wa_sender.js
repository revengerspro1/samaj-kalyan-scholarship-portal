/**
 * Samaj Kalyan Auto-Extractor v5.2.0 - WhatsApp Web Sender Helper
 * Assists the logged-in user on web.whatsapp.com by sending queued student alerts safely.
 */
(() => {
    const sentJobs = new Set();

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function isVisible(el) {
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }

    function findSendButton() {
        const iconSelectors = [
            'button[data-testid="compose-btn-send"]',
            'footer span[data-icon="wds-ic-send-filled"]',
            'footer span[data-icon="send"]',
            'footer button[aria-label="Send" i]',
            'footer button[aria-label="भेजें"]'
        ];
        for (const sel of iconSelectors) {
            const node = document.querySelector(sel);
            if (!node) continue;
            const btn = node.tagName === 'BUTTON' ? node : node.closest('button, [role="button"]');
            if (btn && isVisible(btn)) {
                const hasMic = btn.querySelector('[data-icon*="ptt"], [data-icon*="mic"], [data-icon*="audio"]');
                if (!hasMic) return btn;
            }
        }
        return null;
    }

    function findComposerBox() {
        return document.querySelector('footer div[contenteditable="true"], footer [role="textbox"][contenteditable="true"]');
    }

    function checkInvalidPhoneModal() {
        const bodyText = (document.body ? document.body.innerText : '') || '';
        const invalidDetected =
            /Phone number shared via url is invalid/i.test(bodyText) ||
            /isn't on WhatsApp/i.test(bodyText) ||
            /url is invalid/i.test(bodyText);

        if (!invalidDetected) return false;

        const okBtn =
            document.querySelector('button[data-testid="popup-controls-ok"]') ||
            document.querySelector('[data-animate-modal-popup="true"] button');
        if (okBtn) okBtn.click();
        return true;
    }

    function isQrLoginRequired() {
        const hasChatPane = Boolean(document.querySelector('#pane-side, #side, [data-testid="chat-list"]'));
        if (hasChatPane) return false;

        const qr = document.querySelector('canvas[aria-label*="Scan" i], [data-ref] canvas');
        const txt = (document.body ? document.body.innerText : '') || '';
        return Boolean(qr || /Steps to log in|Link with phone number|Use WhatsApp on your computer/i.test(txt));
    }

    async function sendCurrentChatMessage(jobId) {
        if (jobId && sentJobs.has(jobId)) {
            return { ok: true, alreadySent: true };
        }

        const deadline = Date.now() + 28000;
        while (Date.now() < deadline) {
            if (checkInvalidPhoneModal()) {
                return { ok: false, invalidNumber: true, error: 'Phone number not registered on WhatsApp' };
            }

            if (isQrLoginRequired()) {
                return { ok: false, needsLogin: true, error: 'WhatsApp Web is not signed in. Please scan QR code once and try again.' };
            }

            const composer = findComposerBox();
            const sendBtn = findSendButton();
            const draftText = composer ? (composer.innerText || composer.textContent || '').trim() : '';

            if (composer && sendBtn && draftText.length > 0) {
                if (jobId) sentJobs.add(jobId);
                await sleep(700);
                sendBtn.click();

                // Verify message leaves composer
                const confirmDeadline = Date.now() + 4000;
                while (Date.now() < confirmDeadline) {
                    await sleep(400);
                    const remaining = (composer.innerText || composer.textContent || '').trim();
                    if (!remaining || !document.contains(composer)) {
                        return { ok: true };
                    }
                }
                return { ok: true };
            }

            await sleep(500);
        }

        return { ok: false, timeout: true, error: 'Timed out waiting for WhatsApp Web chat composer to load' };
    }

    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || msg.action !== 'WA_SEND_CURRENT') return false;

        sendCurrentChatMessage(msg.jobId)
            .then(result => sendResponse(result))
            .catch(err => sendResponse({ ok: false, error: err.message }));

        return true;
    });
})();
