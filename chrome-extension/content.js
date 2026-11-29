/**
 * =========================================================================================
 * SAMAJ KALYAN SCHOLARSHIP CHROME EXTENSION - CONTENT SCRIPT v4.0 (MAIN WORLD)
 * A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)
 * Course: Bachelor of Hotel Management (BHM)
 * =========================================================================================
 */

console.log("%c[Samaj Kalyan Extension v4.0] Active in MAIN world on Rajasthan SJE Portal!", "color: #4f46e5; font-size: 16px; font-weight: bold;");

// Safe dialog overrides so native alerts never block the automation
try {
    window.alert = function(msg) { console.log("[Auto-Dismiss Native Alert]:", msg); return true; };
    window.confirm = function(msg) { console.log("[Auto-Dismiss Native Confirm]:", msg); return true; };
    window.prompt = function(msg, def) { console.log("[Auto-Dismiss Native Prompt]:", msg); return def || ''; };
} catch (e) {}

// Storage keys
const STORAGE_KEY_STATE = 'samaj_kalyan_scraper_state_v4';
const STORAGE_KEY_DATA = 'samaj_kalyan_scraped_data_v4';
const SESSION_ACTIVE_FLAG = 'samaj_kalyan_session_active_v4';

// Academic sessions to extract: 2022-23 through 2026-27
const TARGET_SESSIONS = ['2022-23', '2023-24', '2024-25', '2025-26', '2026-27'];

function createFreshState() {
    return {
        isRunning: true,
        isPaused: false,
        currentSessionIndex: 0,
        currentPage: 1,
        currentRowIndex: 0,
        waitingForReturn: false,
        lastSearchedSession: null,
        searchRetries: 0,
        pageSyncRetries: 0,
        skippedIds: [],
        attemptCounts: {},
        lastActionTime: Date.now()
    };
}

// Start from scratch whenever a new tab/session starts or arriving from AadharAuth / SSO login
const refUrl = (document.referrer || '').toLowerCase();
const isFreshSession = !sessionStorage.getItem(SESSION_ACTIVE_FLAG) || refUrl.includes('aadharauth') || refUrl.includes('sso.rajasthan');
if (isFreshSession) {
    console.log("[Samaj Kalyan Extension] New session detected — starting fresh from 2022-23!");
    sessionStorage.setItem(SESSION_ACTIVE_FLAG, '1');
    sessionStorage.removeItem(STORAGE_KEY_STATE);
    sessionStorage.removeItem(STORAGE_KEY_DATA);
    localStorage.removeItem(STORAGE_KEY_STATE);
    localStorage.removeItem(STORAGE_KEY_DATA);
}

let state = null;
try {
    state = JSON.parse(sessionStorage.getItem(STORAGE_KEY_STATE) || 'null');
} catch (e) {
    state = null;
}

if (!state) {
    state = createFreshState();
    saveState();
}

function saveState() {
    try {
        sessionStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
        localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
    } catch (e) {}
}

function getScrapedData() {
    try {
        return JSON.parse(sessionStorage.getItem(STORAGE_KEY_DATA) || localStorage.getItem(STORAGE_KEY_DATA) || '[]');
    } catch (e) {
        return [];
    }
}

function saveScrapedData(data) {
    try {
        sessionStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(data));
        localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(data));
        updateHudStats();
    } catch (e) {}
}

function addStudentData(record) {
    if (!record) return;
    const existing = getScrapedData();
    const cleanAppId = (record.application_id || '').split('\n')[0].replace(/Current Status.*$/i, '').trim();
    if (cleanAppId) record.application_id = cleanAppId;

    const idx = existing.findIndex(e => 
        (e.application_id && record.application_id && e.application_id.split(' ')[0] === record.application_id.split(' ')[0]) ||
        (e.student_name && record.student_name && e.student_name === record.student_name && e.academic_year === record.academic_year)
    );

    if (idx >= 0) {
        const prev = existing[idx];
        for (const k of Object.keys(record)) {
            if (record[k] !== undefined && record[k] !== '' && record[k] !== null) {
                // If previous had array audit_trail and new one is empty, preserve previous
                if (k === 'audit_trail' && Array.isArray(prev[k]) && prev[k].length > 0 && (!Array.isArray(record[k]) || record[k].length === 0)) {
                    continue;
                }
                if (k === 'form_extracted') {
                    prev.form_extracted = Boolean(prev.form_extracted || record.form_extracted);
                    continue;
                }
                prev[k] = record[k];
            }
        }
        existing[idx] = prev;
    } else {
        existing.push(record);
    }
    saveScrapedData(existing);
}

function isRowExtracted(appId, studentName) {
    const cleanId = (appId || '').split('\n')[0].replace(/Current Status.*$/i, '').trim().split(' ')[0];
    if (cleanId && Array.isArray(state.skippedIds) && state.skippedIds.includes(cleanId)) {
        return true;
    }
    const data = getScrapedData();
    return data.some(d => d.form_extracted === true && (
        (cleanId && d.application_id && d.application_id.split(' ')[0] === cleanId) ||
        (studentName && d.student_name && d.student_name.toUpperCase() === studentName.toUpperCase())
    ));
}

// ==========================================
// AUTO-DISMISS POPUPS & NOTICES
// ==========================================
setInterval(() => {
    dismissAllPopups();
}, 200);

function dismissAllPopups() {
    try {
        const buttons = Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"], a.btn, div.btn, span.btn, .modal-footer button, .ui-dialog-buttonpane button'));
        for (const btn of buttons) {
            const txt = (btn.innerText || btn.value || '').trim();
            if (/^(OK|ठीक\s*है|I\s*AGREE|AGREE|CLOSE|बंद\s*करें|PROCEED|YES|हाँ)$/i.test(txt) || (btn.id && /btnOk|btnConfirm/i.test(btn.id))) {
                if (isVisible(btn)) {
                    console.log(`[Auto-Dismiss] Clicked '${txt}' on modal popup.`);
                    btn.click();
                    return true;
                }
            }
        }

        const closeIcons = Array.from(document.querySelectorAll('.modal .close, [data-dismiss="modal"], [aria-label="Close"], .ui-dialog-titlebar-close'));
        for (const icon of closeIcons) {
            if (isVisible(icon)) {
                icon.click();
                return true;
            }
        }
    } catch (e) {}
    return false;
}

function hasActivePopup() {
    try {
        const modals = Array.from(document.querySelectorAll('.modal.in, .modal.show, .ui-dialog:not([style*="display: none"]), div[role="dialog"]'));
        for (const m of modals) {
            if (isVisible(m)) return true;
        }
    } catch (e) {}
    return false;
}

function isVisible(el) {
    if (!el) return false;
    try {
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && el.offsetWidth > 0;
    } catch (e) {
        return false;
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ==========================================
// NATIVE POSTBACK & CLICK TRIGGER
// ==========================================
function triggerNativeClick(el) {
    if (!el) return false;

    try {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {}

    const href = el.getAttribute('href') || (el.closest('a') ? el.closest('a').getAttribute('href') : '') || '';
    if (href.includes('__doPostBack')) {
        const m = href.match(/__doPostBack\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*\)/);
        if (m && typeof window.__doPostBack === 'function') {
            console.log(`[NativePostBack] Calling window.__doPostBack('${m[1]}', '${m[2]}')`);
            window.__doPostBack(m[1], m[2]);
            return true;
        }
    }

    const onclick = el.getAttribute('onclick') || '';
    if (onclick.includes('__doPostBack')) {
        const m = onclick.match(/__doPostBack\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*\)/);
        if (m && typeof window.__doPostBack === 'function') {
            console.log(`[NativePostBack] Calling window.__doPostBack('${m[1]}', '${m[2]}')`);
            window.__doPostBack(m[1], m[2]);
            return true;
        }
    }

    try {
        el.click();
        return true;
    } catch (e) {}

    try {
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        return true;
    } catch (e) {}

    return false;
}

// ==========================================
// DOM SELECTORS & LOCATORS
// ==========================================
function getAcademicYearSelect() {
    const direct = document.querySelector('select[id*="AcademicYear"], select[id*="ddlSession"], select[name*="AcademicYear"], select[name*="Session"]');
    if (direct) return direct;
    const selects = Array.from(document.querySelectorAll('select'));
    for (const s of selects) {
        const txt = s.innerText || '';
        if (txt.includes('2022-23') || txt.includes('2023-24') || txt.includes('2024-25') || txt.includes('2025-26') || txt.includes('2026-27')) {
            return s;
        }
    }
    return null;
}

function getStatusSelect() {
    const direct = document.querySelector('select[id*="Status"], select[name*="Status"]');
    if (direct) return direct;
    const selects = Array.from(document.querySelectorAll('select'));
    for (const s of selects) {
        const txt = (s.innerText || '').toUpperCase();
        if (txt.includes('ALL') && (txt.includes('OBJECTION') || txt.includes('PENDING') || txt.includes('DISBURSED') || txt.includes('REJECTED'))) {
            return s;
        }
    }
    return selects[1] || null;
}

function getSearchButton() {
    // Only inspect clickable elements (never match text inputs like txtSearch / Enter Value)
    const clickableSelector = 'input[type="button"], input[type="submit"], input[type="image"], button, a, div[role="button"]';
    const candidates = Array.from(document.querySelectorAll(clickableSelector));

    // 1. Exact text/value match for "Search" or "खोजें"
    for (const b of candidates) {
        if (!isVisible(b)) continue;
        const val = (b.value || b.innerText || b.textContent || '').trim();
        if (/^search$/i.test(val) || /^खोजें$/i.test(val)) {
            return b;
        }
    }

    // 2. Fallback: clickable element with btnSearch / Search in id or onclick
    for (const b of candidates) {
        if (!isVisible(b)) continue;
        const id = (b.id || '').toLowerCase();
        const val = (b.value || b.innerText || '').trim().toLowerCase();
        if (id.includes('btnsearch') || id.includes('lnksearch') || (id.includes('search') && val.includes('search'))) {
            return b;
        }
    }
    return null;
}

function getStudentTable() {
    const direct = document.querySelector('table[id*="gvStudent"], table[id*="Grid"], table[id*="Student"]');
    if (direct) return direct;
    const tables = Array.from(document.querySelectorAll('table'));
    for (const t of tables) {
        const txt = t.innerText || '';
        if (txt.includes('Application Id') || txt.includes('आवेदन आईडी') || txt.includes('Student Name') || txt.includes('विद्यार्थी का नाम')) {
            return t;
        }
    }
    return null;
}

function getEyeButton(row) {
    const cells = row.querySelectorAll('td');
    if (cells.length > 0) {
        const actionCell = cells[cells.length - 1];
        const eyeIcon = actionCell.querySelector('.fa-eye, i[class*="eye"], img[src*="view"], img[src*="eye"]');
        if (eyeIcon) {
            return eyeIcon.closest('a') || eyeIcon;
        }
        const lnk = actionCell.querySelector('a[id*="View"], a[id*="lnkView"], a[title*="View"], a[title*="देखें"]');
        if (lnk) return lnk;
        const links = actionCell.querySelectorAll('a, button, input[type="image"]');
        if (links.length > 0) return links[0];
    }
    return null;
}

function getCloseButton(doc) {
    const root = doc || document;
    const direct = root.querySelector('input[id*="btnClose"], button[id*="btnClose"], a[id*="btnClose"], input[id*="btnBack"], button[id*="btnBack"], input[value="Close"], input[value="बंद"]');
    if (direct) return direct;
    const allBtns = Array.from(root.querySelectorAll('input[type="button"], input[type="submit"], button, a.btn, a'));
    return allBtns.find(b => /close|बंद|back|वापस/i.test(b.innerText || b.value || ''));
}

function getCurrentTablePage() {
    // 1. Check explicit "Page X of Y" indicator on the page
    const bodyText = document.body ? document.body.innerText : '';
    const pageOfMatch = bodyText.match(/Page\s+(\d+)\s+of\s+\d+/i);
    if (pageOfMatch) {
        const num = parseInt(pageOfMatch[1], 10);
        if (!isNaN(num)) return num;
    }

    // 2. Fallback: active span inside a pager row containing Page$ links or .pagination .active
    const table = getStudentTable();
    if (!table) return 1;
    const pagerRows = Array.from(table.querySelectorAll('tr')).filter(tr => tr.querySelector('a[href*="Page$"]'));
    for (const pr of pagerRows) {
        const activeSpan = pr.querySelector('span');
        if (activeSpan) {
            const num = parseInt(activeSpan.innerText.trim(), 10);
            if (!isNaN(num)) return num;
        }
    }
    const activePag = document.querySelector('.pagination .active, tr.pager span');
    if (activePag) {
        const num = parseInt(activePag.innerText.trim(), 10);
        if (!isNaN(num)) return num;
    }
    return 1;
}

function getPageLink(doc, pageNum) {
    const root = doc || document;
    const pageLinks = Array.from(root.querySelectorAll('a[href*="Page$"], table[id*="Grid"] tr:last-child a, .pagination a, tr.pager a, table tr:last-child td a'));
    for (const a of pageLinks) {
        const txt = (a.innerText || '').trim();
        const href = a.getAttribute('href') || '';
        if (txt === String(pageNum) || href.includes(`'Page$${pageNum}'`) || href.includes(`"Page$${pageNum}"`)) {
            return a;
        }
    }
    return null;
}

function getNextPageLink(doc) {
    return getPageLink(doc, state.currentPage + 1);
}

function getVisibleModalForm() {
    const modals = Array.from(document.querySelectorAll('.modal, .ui-dialog, div[role="dialog"]'));
    return modals.find(m => isVisible(m) && (m.innerText.includes('Father Name') || m.innerText.includes('Jan aadhar') || m.innerText.includes('पिता का नाम')));
}

// ==========================================
// FLOATING HEADS-UP DISPLAY (HUD)
// ==========================================
function createOrUpdateHud() {
    let hud = document.getElementById('samajKalyanHud');
    if (!hud) {
        hud = document.createElement('div');
        hud.id = 'samajKalyanHud';
        hud.style.cssText = `
            position: fixed;
            top: 12px;
            right: 12px;
            z-index: 999999;
            background: rgba(15, 23, 42, 0.95);
            color: #f8fafc;
            border: 1px solid #3b82f6;
            border-radius: 12px;
            padding: 14px 18px;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 13px;
            width: 320px;
            backdrop-filter: blur(8px);
        `;
        document.body.appendChild(hud);
    }

    const currentYear = TARGET_SESSIONS[state.currentSessionIndex] || 'Done';
    const totalForms = getScrapedData().length;

    hud.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 8px; margin-bottom: 10px;">
            <div style="font-weight: 700; color: #60a5fa; display: flex; align-items: center; gap: 6px;">
                <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: ${state.isPaused ? '#f59e0b' : '#10b981'};"></span>
                Samaj Kalyan Auto-Scraper v4.0
            </div>
            <span style="font-size: 11px; color: #94a3b8; background: #1e293b; padding: 2px 6px; border-radius: 4px;">BHM 2022-2027</span>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px;">
            <div style="background: #1e293b; padding: 8px; border-radius: 6px;">
                <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase;">Active Session</div>
                <div style="font-size: 14px; font-weight: 700; color: #38bdf8;">${currentYear}</div>
            </div>
            <div style="background: #1e293b; padding: 8px; border-radius: 6px;">
                <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase;">Extracted Forms</div>
                <div id="hudTotalCount" style="font-size: 14px; font-weight: 700; color: #4ade80;">${totalForms} Forms</div>
            </div>
        </div>
        <div style="margin-bottom: 12px;">
            <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase; margin-bottom: 3px;">Live Status:</div>
            <div id="hudStatusMsg" style="font-size: 12px; color: #e2e8f0; line-height: 1.4; min-height: 32px; word-break: break-word;">Initializing scraper engine...</div>
        </div>
        <div style="display: flex; gap: 6px;">
            <button id="hudPauseResume" style="flex: 1; padding: 6px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; border: none; background: ${state.isPaused ? '#10b981' : '#475569'}; color: white;">
                ${state.isPaused ? '▶ Resume' : '⏸ Pause'}
            </button>
            <button id="hudDownloadData" style="flex: 1; padding: 6px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; border: none; background: #2563eb; color: white;">
                📥 Export Master Data
            </button>
            <button id="hudResetData" title="Reset and restart from 2022-23" style="padding: 6px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; border: 1px solid #475569; background: #0f172a; color: #94a3b8;">
                ↺
            </button>
        </div>
    `;

    const btnPause = document.getElementById('hudPauseResume');
    if (btnPause) {
        btnPause.onclick = () => {
            state.isPaused = !state.isPaused;
            saveState();
            createOrUpdateHud();
            if (!state.isPaused) {
                runScraperLoop();
            }
        };
    }

    const btnDl = document.getElementById('hudDownloadData');
    if (btnDl) {
        btnDl.onclick = () => {
            exportScrapedData();
        };
    }

    const btnReset = document.getElementById('hudResetData');
    if (btnReset) {
        btnReset.onclick = () => {
            if (confirm("Start completely fresh from 2022-23 (Page 1, 0 Forms)?")) {
                sessionStorage.removeItem(SESSION_ACTIVE_FLAG);
                sessionStorage.removeItem(STORAGE_KEY_STATE);
                sessionStorage.removeItem(STORAGE_KEY_DATA);
                localStorage.removeItem(STORAGE_KEY_STATE);
                localStorage.removeItem(STORAGE_KEY_DATA);
                location.reload();
            }
        };
    }
}

function setHudStatus(msg) {
    console.log("[Samaj Kalyan Extension]", msg);
    const el = document.getElementById('hudStatusMsg');
    if (el) el.innerText = msg;
}

function updateHudStats() {
    const el = document.getElementById('hudTotalCount');
    if (el) el.innerText = `${getScrapedData().length} Forms`;
}

// ==========================================
// STUDENT FORM EXTRACTOR (FULL DATA PARSING)
// ==========================================
function extractCurrentFormFields(container) {
    const root = container || document;
    const text = (root.body ? root.body.innerText : root.innerText) || '';

    const getVal = (regex) => {
        const m = text.match(regex);
        return m ? m[1].trim() : '';
    };

    let app_id = '';
    const mApp = text.match(/(?:Application ID\/[^\n]*\n|Application ID\s*:\s*)([^\r\n]+)/i) ||
                 text.match(/(SCHOLARSHIP\/[0-9-]+\/[0-9A-Z\(\)\s]+)/i);
    if (mApp) {
        app_id = mApp[1].split('\n')[0].replace(/Current Status.*$/i, '').trim();
    }

    const name = getVal(/Name\/\s*नाम\s*([A-Z\s]+?)(?:Date of Birth|Father Name|Gender|\n)/i) ||
                 getVal(/Student Name\/\s*विद्यार्थी का नाम\s*([A-Z\s]+?)(?:\n|$)/i);
    const father = getVal(/Father Name\/\s*पिता\s*का\s*नाम\s*([A-Z\s]+?)(?:Gender|Caste|\n)/i) ||
                   getVal(/Father Name[^\n]*\n([A-Z\s]+)/i);
    const mother = getVal(/Mother Name\/\s*माता\s*का\s*नाम\s*([A-Z\s]+?)(?:Father Name|\n)/i) ||
                   getVal(/Mother Name[^\n]*\n([A-Z\s]+)/i);
    const dob = getVal(/Date of Birth\/[^\n]*\s*([0-9/]{10})/i);
    const mob = getVal(/Student\'s Mobile Number\/[^\n]*\s*(\d{10})/i) || getVal(/Mobile Number\/[^\n]*\s*(\d{10})/i);
    const email = getVal(/Student\'s Email Address\/[^\n]*\s*([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/i);
    const caste = getVal(/Caste Category\/[^\n]*\s*(SC|ST|OBC|GENERAL|SBC)/i) || 'SC';
    const jan_aadhar = getVal(/Jan aadhar ID[^\n]*\n([A-Z0-9]+)/i);
    const aadhaar = getVal(/Aadhaar Number\/[^\n]*\s*([X0-9-]+)/i);
    const district = getVal(/District\/\s*जिला\s*([A-Z\s]+?)(?:City|Block|Panchayat|\n)/i) || 'SIKAR';
    const tehsil = getVal(/Tehsil\/\s*तहसील\s*([A-Z\s]+?)(?:Post|Pin|\n)/i) || 'LAXMANGARH';

    const bank_name = getVal(/Bank Name\/[^\n]*\n([^\n]+?)\s*Branch Name/i) || getVal(/Bank Name[^\n]*\n([^\n]+)/i);
    const bank_acc = getVal(/Account Number\/[^\n]*\n(\d+)/i);
    const ifsc = getVal(/IFSC Code\/[^\n]*\n([A-Z0-9]+)/i);

    const adm_date = getVal(/Date of Admission\/[^\n]*\n([0-9/]+)/i);
    const fee = getVal(/Total Receipt Amount[^0-9\n]*\n([0-9.]+)/i) || '70000.00';
    const current_status = getVal(/Current Status \(Date\/ Time\)\/[^\n]*\n([^\n\(]+)/i) ||
                           getVal(/Current Status\/[^\n]*\n([^\n]+)/i);

    // Audit Trail parsing
    let auditTrail = [];
    let latestObjection = '';
    const tables = Array.from(root.querySelectorAll('table'));
    const auditTable = tables.find(t => /Status Change|Audit Trail|आक्षेप/i.test(t.innerText));
    if (auditTable) {
        const rows = Array.from(auditTable.querySelectorAll('tr')).slice(1);
        for (const r of rows) {
            const cells = Array.from(r.querySelectorAll('td')).map(c => c.innerText.trim());
            if (cells.length >= 4) {
                const date = cells[1] || '';
                const status = cells[2] || '';
                const by = cells[3] || '';
                const remark = cells[4] || '';
                auditTrail.push({ date, status, by, remark });
            }
        }

        // 1. Search for explicit objection or rejection remarks in audit trail
        for (const item of auditTrail) {
            const isObjection = /objection|rejected|आक्षेप|निरस्त/i.test(item.status) || /objection|rejected|आक्षेप|निरस्त/i.test(item.remark);
            if (isObjection && item.remark && item.remark.length > 2 && !/disbursed|sanctioned/i.test(item.remark)) {
                latestObjection = item.remark;
                break;
            }
        }
        // 2. If no objection found, look for any meaningful remark (excluding disbursed/nsp)
        if (!latestObjection) {
            for (const item of auditTrail) {
                if (item.remark && item.remark.length > 3 && !/shared with nsp|disbursed/i.test(item.remark)) {
                    latestObjection = item.remark;
                    break;
                }
            }
        }
        // 3. Fallback based on current_status
        if (!latestObjection) {
            if (/disbursed/i.test(current_status)) {
                latestObjection = 'Scholarship Disbursed';
            } else if (/pending/i.test(current_status)) {
                latestObjection = 'Pending Verification';
            } else {
                latestObjection = current_status || 'Document verification in progress';
            }
        }
    }

    let academic_year = TARGET_SESSIONS[state.currentSessionIndex] || '2025-26';
    if (app_id.includes('2022-23')) academic_year = '2022-23';
    else if (app_id.includes('2023-24')) academic_year = '2023-24';
    else if (app_id.includes('2024-25')) academic_year = '2024-25';
    else if (app_id.includes('2025-26')) academic_year = '2025-26';
    else if (app_id.includes('2026-27')) academic_year = '2026-27';

    return {
        id: Date.now() + Math.floor(Math.random() * 1000),
        academic_year: academic_year,
        student_name: name || 'Student',
        father_name: father || '',
        mother_name: mother || '',
        dob: dob || '',
        mobile_number: mob || '',
        email: email || '',
        caste_category: caste || 'SC',
        jan_aadhar: jan_aadhar || '',
        aadhaar: aadhaar || '',
        district: district || 'SIKAR',
        tehsil: tehsil || 'LAXMANGARH',
        application_id: app_id || '',
        year_of_study: app_id.includes('YEAR 2') ? 'YEAR 2' : (app_id.includes('YEAR 3') ? 'YEAR 3' : 'YEAR 1'),
        course: 'BHM',
        bank_name: bank_name || '',
        bank_acc: bank_acc || '',
        ifsc: ifsc || '',
        admission_date: adm_date || '',
        fee_amount: fee,
        current_status: current_status || 'PENDING',
        objection_details: latestObjection || 'Document verification in progress',
        audit_trail: auditTrail,
        form_extracted: true,
        institute: 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)'
    };
}

async function handleFormPage() {
    setHudStatus("Extracting student form data & audit trail...");
    await sleep(1000);

    try {
        const formData = extractCurrentFormFields(document);
        if (formData && (formData.student_name || formData.application_id)) {
            addStudentData(formData);
            setHudStatus(`Extracted: ${formData.student_name} (Father: ${formData.father_name || 'Saved'})`);
        }
    } catch (e) {
        console.error("Error extracting form:", e);
    }

    await sleep(1200);
    setHudStatus("Closing form to return to dashboard...");

    const closeBtn = getCloseButton(document);
    if (closeBtn) {
        triggerNativeClick(closeBtn);
        // Safety navigation fallback after 2.5s
        setTimeout(() => {
            if (window.location.href.toLowerCase().includes('viewstudent')) {
                if (window.opener) {
                    window.close();
                } else {
                    window.history.back();
                }
            }
        }, 2500);
    } else {
        if (window.opener) {
            window.close();
        } else {
            window.history.back();
        }
    }
}

// ==========================================
// DASHBOARD HANDLER (InstituteDashboard.aspx)
// ==========================================
async function handleDashboardPage() {
    // 1. Check if an inline modal student form is currently open
    const modalForm = getVisibleModalForm();
    if (modalForm) {
        setHudStatus("Extracting form from open modal...");
        await sleep(800);
        try {
            const formData = extractCurrentFormFields(modalForm);
            if (formData && (formData.student_name || formData.application_id)) {
                addStudentData(formData);
                setHudStatus(`Extracted: ${formData.student_name} (${formData.father_name})`);
            }
        } catch (e) {}

        const closeBtn = getCloseButton(modalForm);
        if (closeBtn) triggerNativeClick(closeBtn);
        await sleep(1000);
        dismissAllPopups();

        state.currentRowIndex++;
        state.waitingForReturn = false;
        saveState();
        setTimeout(runScraperLoop, 1000);
        return;
    }

    // 2. If returning from separate page ViewStudentInstitute.aspx, advance row pointer now!
    if (state.waitingForReturn) {
        console.log(`[Dashboard] Returned from form! Advancing row pointer from ${state.currentRowIndex} to ${state.currentRowIndex + 1}`);
        state.currentRowIndex++;
        state.waitingForReturn = false;
        saveState();

        // Dismiss both sequential popups that appear after returning from form
        await sleep(600);
        dismissAllPopups();
        await sleep(600);
        dismissAllPopups();
    }

    // 3. Check if all target sessions are done
    if (state.currentSessionIndex >= TARGET_SESSIONS.length) {
        setHudStatus("🎉 All sessions (2022-2027) completed successfully!");
        state.isRunning = false;
        saveState();
        exportScrapedData();
        return;
    }

    const targetYear = TARGET_SESSIONS[state.currentSessionIndex];
    const yearSelect = getAcademicYearSelect();
    const statusSelect = getStatusSelect();
    const searchBtn = getSearchButton();

    if (!yearSelect || !searchBtn) {
        setHudStatus("Looking for Academic Session controls...");
        setTimeout(runScraperLoop, 2000);
        return;
    }

    // Ensure Status is set to ALL
    let statusChanged = false;
    if (statusSelect) {
        const currentStatusText = (statusSelect.options[statusSelect.selectedIndex]?.text || '').trim().toUpperCase();
        if (currentStatusText !== 'ALL') {
            for (let i = 0; i < statusSelect.options.length; i++) {
                if (statusSelect.options[i].text.trim().toUpperCase() === 'ALL' || statusSelect.options[i].value.trim().toUpperCase() === 'ALL') {
                    statusSelect.selectedIndex = i;
                    statusSelect.dispatchEvent(new Event('change', { bubbles: true }));
                    statusChanged = true;
                    break;
                }
            }
        }
    }

    // Check if Academic Session is selected
    const currentSelectedYear = yearSelect.options[yearSelect.selectedIndex]?.text || '';
    if (!currentSelectedYear.includes(targetYear)) {
        setHudStatus(`Selecting Academic Session: ${targetYear}...`);

        let found = false;
        for (let i = 0; i < yearSelect.options.length; i++) {
            if (yearSelect.options[i].text.includes(targetYear)) {
                yearSelect.selectedIndex = i;
                yearSelect.dispatchEvent(new Event('change', { bubbles: true }));
                found = true;
                break;
            }
        }

        if (!found) {
            console.warn(`Year ${targetYear} not found in dropdown. Moving to next session.`);
            state.currentSessionIndex++;
            state.currentRowIndex = 0;
            state.currentPage = 1;
            state.lastSearchedSession = null;
            state.searchRetries = 0;
            state.waitingForReturn = false;
            saveState();
            setTimeout(runScraperLoop, 1000);
            return;
        }

        await sleep(800);
        setHudStatus(`Clicking Search for ${targetYear}...`);
        state.lastSearchedSession = targetYear;
        state.searchRetries = 1;
        saveState();
        triggerNativeClick(getSearchButton() || searchBtn);
        setTimeout(runScraperLoop, 6000);
        return;
    }

    if (statusChanged) {
        await sleep(500);
        setHudStatus(`Status set to ALL. Clicking Search for ${targetYear}...`);
        state.lastSearchedSession = targetYear;
        state.searchRetries = 1;
        saveState();
        triggerNativeClick(getSearchButton() || searchBtn);
        setTimeout(runScraperLoop, 6000);
        return;
    }

    // Table locate
    const table = getStudentTable();
    if (!table) {
        const retries = state.lastSearchedSession === targetYear ? (state.searchRetries || 0) : 0;
        if (retries >= 3) {
            // Already clicked search 3 times for this session and table is still not present: no records for this year!
            setHudStatus(`No applications found for ${targetYear}. Moving to next session.`);
            await sleep(1500);
            state.currentSessionIndex++;
            state.currentRowIndex = 0;
            state.currentPage = 1;
            state.lastSearchedSession = null;
            state.searchRetries = 0;
            state.waitingForReturn = false;
            saveState();
            setTimeout(runScraperLoop, 1000);
            return;
        }

        // Table is not loaded yet: click Search to load records!
        state.lastSearchedSession = targetYear;
        state.searchRetries = retries + 1;
        saveState();
        setHudStatus(`Clicking Search to load records for ${targetYear} (Attempt ${state.searchRetries})...`);
        triggerNativeClick(getSearchButton() || searchBtn);
        setTimeout(runScraperLoop, 6000);
        return;
    }

    // Synchronize page if table is on a different page than state.currentPage
    const curTablePage = getCurrentTablePage();
    if (curTablePage !== state.currentPage) {
        const pageRetries = state.pageSyncRetries || 0;
        const targetPageBtn = getPageLink(document, state.currentPage);
        if (targetPageBtn && pageRetries < 2) {
            state.pageSyncRetries = pageRetries + 1;
            saveState();
            setHudStatus(`Navigating to table page ${state.currentPage}...`);
            triggerNativeClick(targetPageBtn);
            setTimeout(runScraperLoop, 6000);
            return;
        } else {
            // Accept actual table page if sync couldn't switch
            state.currentPage = curTablePage;
            state.pageSyncRetries = 0;
            saveState();
        }
    } else {
        state.pageSyncRetries = 0;
    }

    // Check table rows
    const rows = Array.from(table.querySelectorAll('tbody tr, tr')).filter(r => r.querySelectorAll('td').length >= 8);
    if (rows.length === 0) {
        setHudStatus(`No applications found for ${targetYear}. Moving to next session.`);
        await sleep(1500);
        state.currentSessionIndex++;
        state.currentRowIndex = 0;
        state.currentPage = 1;
        state.lastSearchedSession = null;
        state.waitingForReturn = false;
        saveState();
        setTimeout(runScraperLoop, 1000);
        return;
    }

    // Pre-extract visible rows into memory
    preExtractTableRows(rows, targetYear);

    // Find the first row on this page that has NOT been form-extracted yet
    let nextRowIdx = -1;
    for (let i = state.currentRowIndex; i < rows.length; i++) {
        const cells = Array.from(rows[i].querySelectorAll('td')).map(c => c.innerText.trim());
        const rName = cells[3] || '';
        const rAppId = (cells[5] || '').split('\n')[0].trim();
        if (!isRowExtracted(rAppId, rName)) {
            nextRowIdx = i;
            break;
        }
    }
    if (nextRowIdx === -1) {
        // Double-check from row 0 in case currentRowIndex was out of sync
        for (let i = 0; i < Math.min(state.currentRowIndex, rows.length); i++) {
            const cells = Array.from(rows[i].querySelectorAll('td')).map(c => c.innerText.trim());
            const rName = cells[3] || '';
            const rAppId = (cells[5] || '').split('\n')[0].trim();
            if (!isRowExtracted(rAppId, rName)) {
                nextRowIdx = i;
                break;
            }
        }
    }

    if (nextRowIdx !== -1) {
        state.currentRowIndex = nextRowIdx;
        saveState();
    } else {
        state.currentRowIndex = rows.length;
    }

    setHudStatus(`Session ${targetYear}: Processing record #${state.currentRowIndex + 1} of ${rows.length}...`);

    // Check if we reached the end of current page's rows
    if (state.currentRowIndex >= rows.length) {
        const nextPageBtn = getNextPageLink(document);
        if (nextPageBtn) {
            setHudStatus(`Moving to page ${state.currentPage + 1}...`);
            state.currentPage++;
            state.currentRowIndex = 0;
            state.waitingForReturn = false;
            saveState();
            triggerNativeClick(nextPageBtn);
            setTimeout(runScraperLoop, 6000);
            return;
        } else {
            // Done with all pages for this Academic Session!
            setHudStatus(`Completed session ${targetYear}! Advancing to next session...`);
            await sleep(1500);
            state.currentSessionIndex++;
            state.currentPage = 1;
            state.currentRowIndex = 0;
            state.lastSearchedSession = null;
            state.searchRetries = 0;
            state.waitingForReturn = false;
            saveState();
            setTimeout(runScraperLoop, 1000);
            return;
        }
    }

    // Wait for any dialogs to settle before clicking eye
    if (hasActivePopup()) {
        dismissAllPopups();
        await sleep(500);
    }

    // Target row to open
    const targetRow = rows[state.currentRowIndex];
    const rowCells = targetRow.querySelectorAll('td');
    const studentName = rowCells[3] ? rowCells[3].innerText.trim() : '';
    const rowAppId = (rowCells[5] ? rowCells[5].innerText.trim() : '').split('\n')[0].replace(/Current Status.*$/i, '').trim().split(' ')[0];

    state.attemptCounts = state.attemptCounts || {};
    state.skippedIds = state.skippedIds || [];
    const attempts = rowAppId ? (state.attemptCounts[rowAppId] || 0) : 0;
    if (rowAppId && attempts >= 2) {
        console.warn(`Skipping ${rowAppId} (${studentName}) after ${attempts} failed open attempts.`);
        state.skippedIds.push(rowAppId);
        state.currentRowIndex++;
        state.waitingForReturn = false;
        saveState();
        setTimeout(runScraperLoop, 500);
        return;
    }

    const eyeBtn = getEyeButton(targetRow);

    if (!eyeBtn) {
        console.warn(`Eye button not found on row ${state.currentRowIndex}. Advancing pointer.`);
        if (rowAppId) state.skippedIds.push(rowAppId);
        state.currentRowIndex++;
        saveState();
        setTimeout(runScraperLoop, 500);
        return;
    }

    if (rowAppId) state.attemptCounts[rowAppId] = attempts + 1;
    state.waitingForReturn = true;
    state.lastActionTime = Date.now();
    saveState();

    setHudStatus(`Page ${state.currentPage} — Opening #${state.currentRowIndex + 1}: ${studentName}...`);
    await sleep(600);

    triggerNativeClick(eyeBtn);

    // Timeout safety fallback: if nothing happens after 25 seconds, advance
    setTimeout(() => {
        if (state.waitingForReturn && Date.now() - state.lastActionTime >= 24000) {
            console.warn("[Timeout Fallback] Form did not open after 24 seconds. Advancing to next record.");
            state.waitingForReturn = false;
            if (rowAppId && (state.attemptCounts[rowAppId] || 0) >= 2 && !state.skippedIds.includes(rowAppId)) {
                state.skippedIds.push(rowAppId);
            }
            state.currentRowIndex++;
            saveState();
            runScraperLoop();
        }
    }, 25000);
}

function preExtractTableRows(rows, academicYear) {
    for (const row of rows) {
        const cells = Array.from(row.querySelectorAll('td')).map(c => c.innerText.trim());
        if (cells.length >= 8) {
            const studentName = cells[3] || '';
            const mobile = (cells[4] || '').replace(/[^0-9]/g, '');
            const rawAppId = cells[5] || '';
            const appId = rawAppId.split('\n')[0].replace(/Current Status.*$/i, '').trim();
            const status = cells[8] || 'PENDING';
            const attendance = parseInt(cells[9] || '1', 10);
            const pendingDays = parseInt(cells[10] || '0', 10);

            if (studentName && appId) {
                addStudentData({
                    sr_no: cells[0] || '',
                    academic_year: cells[1] || academicYear,
                    submit_date: cells[2] || '',
                    student_name: studentName,
                    mobile_number: mobile,
                    application_id: appId,
                    year_of_study: appId.includes('YEAR 2') ? 'YEAR 2' : (appId.includes('YEAR 3') ? 'YEAR 3' : 'YEAR 1'),
                    course: 'BHM',
                    caste_category: cells[6] || 'SC',
                    scheme_name: cells[7] || 'SCHEME OF POST METRIC SCHOLARSHIP FOR THE SCHEDULE CASTE',
                    current_status: status,
                    attendance_count: isNaN(attendance) ? 1 : attendance,
                    pending_days: isNaN(pendingDays) ? 0 : pendingDays,
                    institute: 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)'
                });
            }
        }
    }
}

// Data Export (JSON & CSV)
function exportScrapedData() {
    const data = getScrapedData();
    if (data.length === 0) {
        alert("No student data has been extracted yet!");
        return;
    }

    const dateStamp = new Date().toISOString().slice(0, 10);

    const jsonBlob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    downloadBlob(jsonBlob, `Samaj_Kalyan_Master_Data_${dateStamp}.json`);

    const headers = [
        'Academic Year', 'Student Name', 'Father Name', 'Mother Name', 'Mobile Number',
        'Application ID', 'Course', 'Year of Study', 'Caste', 'Status',
        'Attendance Count', 'Pending Days', 'Bank Name', 'Account Number', 'IFSC',
        'Fee Amount', 'Objection Remarks', 'Submit Date', 'Institute'
    ];
    const csvRows = data.map((s) => [
        `"${s.academic_year || ''}"`,
        `"${(s.student_name || '').replace(/"/g, '""')}"`,
        `"${(s.father_name || '').replace(/"/g, '""')}"`,
        `"${(s.mother_name || '').replace(/"/g, '""')}"`,
        `"${s.mobile_number || ''}"`,
        `"${s.application_id || ''}"`,
        '"BHM"',
        `"${s.year_of_study || ''}"`,
        `"${s.caste_category || ''}"`,
        `"${(s.current_status || '').replace(/"/g, '""')}"`,
        s.attendance_count ?? 1,
        s.pending_days ?? 0,
        `"${(s.bank_name || '').replace(/"/g, '""')}"`,
        `"${s.bank_acc || ''}"`,
        `"${s.ifsc || ''}"`,
        `"${s.fee_amount || s.fee_receipt_amount || '70000.00'}"`,
        `"${(s.objection_details || '').replace(/"/g, '""')}"`,
        `"${s.submit_date || ''}"`,
        `"${s.institute || 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)'}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...csvRows.map(r => r.join(','))].join('\n');
    downloadBlob(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), `Samaj_Kalyan_Master_Data_${dateStamp}.csv`);

    alert(`🎉 Success! Exported ${data.length} student records (2022-2027)!\nFiles have been saved to your Downloads folder.`);
}

function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// Main execution loop
let loopRunning = false;
async function runScraperLoop() {
    if (loopRunning) return;
    loopRunning = true;
    try {
        try {
            const freshState = JSON.parse(sessionStorage.getItem(STORAGE_KEY_STATE) || localStorage.getItem(STORAGE_KEY_STATE) || 'null');
            if (freshState) state = freshState;
        } catch (e) {}

        createOrUpdateHud();

        if (state.isPaused) {
            setHudStatus("Scraper paused. Click Resume in on-screen HUD.");
            return;
        }

        const url = window.location.href.toLowerCase();
        const isFormPage = url.includes('viewstudent') || url.includes('viewapplication') || url.includes('studentdetail');
        if (isFormPage) {
            await handleFormPage();
            return;
        }

        const isDashboard = url.includes('institutedashboard') || 
                            document.querySelector('select[id*="AcademicYear"]') || 
                            document.querySelector('table[id*="gvStudent"]') ||
                            getAcademicYearSelect() !== null;
        if (isDashboard) {
            await handleDashboardPage();
            return;
        }

        setHudStatus("Waiting for Scholarship Institute Dashboard...");
    } catch (err) {
        console.error("[Extension Loop Error]:", err);
        setHudStatus("Retrying step in 2 seconds...");
        setTimeout(runScraperLoop, 2000);
    } finally {
        loopRunning = false;
    }
}

window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        console.log("[Samaj Kalyan Extension] Restored from bfcache, resuming loop...");
        setTimeout(runScraperLoop, 500);
    }
});

createOrUpdateHud();
runScraperLoop();
