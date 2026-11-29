// ==UserScript==
// @name         Rajasthan Samaj Kalyan Scholarship Auto-Scraper (2022-2027)
// @namespace    https://github.com/revengerspro1/samaj-kalyan-scholarship-portal
// @version      4.0
// @description  Automates student form extraction, biometric attendance, and audit trail extraction across all sessions (2022-23 to 2026-27) on sjmsnew.rajasthan.gov.in
// @author       A K International College of Hotel Management, Laxmangarh (Sikar)
// @match        https://sjmsnew.rajasthan.gov.in/scholarship/*
// @match        http://sjmsnew.rajasthan.gov.in/scholarship/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/**
 * =========================================================================================
 * SAMAJ KALYAN SCHOLARSHIP PORTAL AUTO-EXTRACTOR v4.0
 * A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)
 * Course: Bachelor of Hotel Management (BHM)
 * =========================================================================================
 */

(function () {
    console.log("%c[SSO Scraper v4.0] Initializing Samaj Kalyan Auto-Extractor (2022-2027)...", "color: #4f46e5; font-size: 16px; font-weight: bold;");

    // Override alert & confirm
    try {
        window.alert = function (msg) {
            console.log("[Auto-Dismissed Native Alert]:", msg);
            return true;
        };
        window.confirm = function (msg) {
            console.log("[Auto-Dismissed Native Confirm]:", msg);
            return true;
        };
        window.prompt = function () { return null; };
    } catch (e) {}

    const STORAGE_KEY_DATA = 'SSO_SCRAPED_STUDENTS_ALL';
    const STORAGE_KEY_STATE = 'SSO_SCRAPER_ACTIVE_STATE';
    const TARGET_SESSIONS = ['2022-23', '2023-24', '2024-25', '2025-26', '2026-27'];

    let state = null;
    try {
        state = JSON.parse(sessionStorage.getItem(STORAGE_KEY_STATE) || 'null');
    } catch (e) {
        state = null;
    }

    if (!state) {
        state = {
            isRunning: true,
            isPaused: false,
            currentSessionIndex: 0,
            currentPage: 1,
            currentRowIndex: 0,
            waitingForReturn: false,
            lastActionTime: Date.now(),
            totalProcessed: 0
        };
        saveState();
    }

    function saveState() {
        try {
            sessionStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
        } catch (e) {}
    }

    function getScrapedData() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY_DATA) || '[]');
        } catch (e) {
            return [];
        }
    }

    function saveScrapedData(data) {
        try {
            localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(data));
        } catch (e) {}
    }

    function addStudentData(record) {
        if (!record) return;
        const existing = getScrapedData();
        const idx = existing.findIndex(e => 
            (e.application_id && record.application_id && e.application_id === record.application_id) ||
            (e.student_name && record.student_name && e.student_name === record.student_name && e.academic_year === record.academic_year)
        );

        if (idx >= 0) {
            const prev = existing[idx];
            for (const k of Object.keys(record)) {
                if (record[k] !== undefined && record[k] !== '' && record[k] !== null) {
                    prev[k] = record[k];
                }
            }
            existing[idx] = prev;
        } else {
            existing.push(record);
        }
        saveScrapedData(existing);
        updateHudStats();
    }

    // Auto-dismiss popup watcher (200ms)
    setInterval(() => {
        dismissAllPopups();
    }, 200);

    function dismissAllPopups() {
        try {
            const buttons = Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"], a.btn, div.btn, span.btn, .modal-footer button, .ui-dialog-buttonpane button'));
            for (const btn of buttons) {
                const txt = (btn.innerText || btn.value || '').trim();
                if (/^(OK|ठीक है|I AGREE|AGREE|CLOSE|बंद करें|PROCEED)$/i.test(txt)) {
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

    function triggerNativeClick(el) {
        if (!el) return false;

        const href = el.getAttribute('href') || (el.closest('a') ? el.closest('a').getAttribute('href') : '') || '';
        if (href.includes('__doPostBack')) {
            const m = href.match(/__doPostBack\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*\)/);
            if (m && typeof window.__doPostBack === 'function') {
                console.log("[Native Trigger] Directly invoking window.__doPostBack:", m[1], m[2]);
                window.__doPostBack(m[1], m[2] || '');
                return true;
            }
        }

        const onclick = el.getAttribute('onclick') || '';
        if (onclick.includes('__doPostBack')) {
            const m = onclick.match(/__doPostBack\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*\)/);
            if (m && typeof window.__doPostBack === 'function') {
                console.log("[Native Trigger] Directly invoking window.__doPostBack from onclick:", m[1]);
                window.__doPostBack(m[1], m[2] || '');
                return true;
            }
        }

        try {
            el.click();
            return true;
        } catch (e) {}

        return false;
    }

    function getAcademicYearSelect() {
        const selects = Array.from(document.querySelectorAll('select'));
        for (const s of selects) {
            const txt = s.innerText || '';
            if (txt.includes('2022-23') || txt.includes('2024-25') || txt.includes('2025-26') || txt.includes('2023-24')) {
                return s;
            }
        }
        return selects[0] || null;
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
        const direct = document.querySelector('input[id*="Search"], button[id*="Search"], input[value="Search"], input[value="खोजें"]');
        if (direct) return direct;
        const candidates = Array.from(document.querySelectorAll('input[type="button"], input[type="submit"], button, a, div[role="button"]'));
        for (const b of candidates) {
            const val = (b.value || b.innerText || '').trim();
            if (/^search$/i.test(val) || /^खोजें$/i.test(val)) {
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

    function getNextPageLink(doc) {
        const root = doc || document;
        const pageLinks = Array.from(root.querySelectorAll('table[id*="Grid"] tr:last-child a, .pagination a, tr.pager a, table tr:last-child td a'));
        for (const a of pageLinks) {
            if (a.innerText.trim() === String(state.currentPage + 1)) {
                return a;
            }
        }
        return null;
    }

    function getVisibleModalForm() {
        const modals = Array.from(document.querySelectorAll('.modal, div[id*="Modal"], div[id*="pnlView"], div[id*="divView"], div[id*="popup"]'));
        for (const m of modals) {
            if (isVisible(m)) {
                const txt = m.innerText || '';
                if (txt.includes('Father Name') || txt.includes('पिता का नाम') || txt.includes('Jan aadhar') || txt.includes('Bank Name')) {
                    return m;
                }
            }
        }
        return null;
    }

    function createOrUpdateHud() {
        let hud = document.getElementById('sso_auto_scraper_hud');
        if (!hud) {
            hud = document.createElement('div');
            hud.id = 'sso_auto_scraper_hud';
            hud.style.cssText = `
                position: fixed;
                top: 15px;
                right: 15px;
                width: 380px;
                background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%);
                color: #ffffff;
                border: 2px solid #6366f1;
                border-radius: 14px;
                box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.6), 0 8px 10px -6px rgba(0, 0, 0, 0.6);
                z-index: 99999999;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: 12px;
                padding: 14px;
                line-height: 1.4;
            `;
            document.body.appendChild(hud);
        }

        const dataCount = getScrapedData().length;
        const currentYear = TARGET_SESSIONS[state.currentSessionIndex] || 'All Completed';

        hud.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #3730a3; padding-bottom: 8px; margin-bottom: 10px;">
                <div style="font-weight: 800; font-size: 13px; color: #a5b4fc; display: flex; align-items: center; gap: 6px;">
                    <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: ${state.isPaused ? '#f59e0b' : '#10b981'}; box-shadow: 0 0 8px ${state.isPaused ? '#f59e0b' : '#10b981'};"></span>
                    Samaj Kalyan Auto-Scraper v4.0
                </div>
                <div style="font-size: 10px; background: #312e81; padding: 2px 8px; border-radius: 6px; color: #c7d2fe; font-weight: bold;">BHM 2022-2027</div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px;">
                <div style="background: rgba(30, 41, 59, 0.7); padding: 6px 10px; border-radius: 8px; border: 1px solid #334155;">
                    <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase;">Active Session</div>
                    <div style="font-weight: 800; color: #facc15; font-size: 15px;">${currentYear}</div>
                </div>
                <div style="background: rgba(30, 41, 59, 0.7); padding: 6px 10px; border-radius: 8px; border: 1px solid #334155;">
                    <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase;">Extracted Forms</div>
                    <div style="font-weight: 800; color: #34d399; font-size: 15px;" id="hudTotalCount">${dataCount} Forms</div>
                </div>
            </div>

            <div style="background: rgba(15, 23, 42, 0.85); border: 1px solid #3730a3; border-radius: 8px; padding: 8px 10px; margin-bottom: 10px; font-size: 11px;">
                <div style="color: #94a3b8; font-size: 10px; margin-bottom: 2px; font-weight: bold;">LIVE STATUS:</div>
                <div id="hudStatusMsg" style="color: #e2e8f0; font-weight: 500; min-height: 16px;">Running auto-extraction...</div>
            </div>

            <div style="display: flex; gap: 6px;">
                <button id="hudTogglePause" style="flex: 1; padding: 7px 10px; border-radius: 8px; border: none; background: #4f46e5; color: white; font-weight: 700; font-size: 11px; cursor: pointer;">
                    ${state.isPaused ? '▶ Resume' : '⏸ Pause'}
                </button>
                <button id="hudDownloadData" style="flex: 1.3; padding: 7px 10px; border-radius: 8px; border: none; background: #059669; color: white; font-weight: 700; font-size: 11px; cursor: pointer;">
                    📥 Export Master Data
                </button>
                <button id="hudResetData" style="padding: 7px 10px; border-radius: 8px; border: 1px solid #dc2626; background: rgba(220, 38, 38, 0.2); color: #fca5a5; font-size: 11px; cursor: pointer;" title="Reset State to 2022-23">
                    ↺
                </button>
            </div>
        `;

        const btnPause = document.getElementById('hudTogglePause');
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
                if (confirm("Reset scraper state to start fresh from 2022-23? (Extracted data will be preserved)")) {
                    sessionStorage.removeItem(STORAGE_KEY_STATE);
                    location.reload();
                }
            };
        }
    }

    function setHudStatus(msg) {
        console.log("[SSO Scraper]", msg);
        const el = document.getElementById('hudStatusMsg');
        if (el) el.innerText = msg;
    }

    function updateHudStats() {
        const el = document.getElementById('hudTotalCount');
        if (el) el.innerText = `${getScrapedData().length} Forms`;
    }

    function extractCurrentFormFields(container) {
        const root = container || document;
        const text = (root.body ? root.body.innerText : root.innerText) || '';

        const getVal = (regex) => {
            const m = text.match(regex);
            return m ? m[1].trim() : '';
        };

        const app_id = getVal(/Application ID\/[^\n]*\n([A-Z0-9/_\-\(\)\s]+)/i) || 
                       getVal(/(SCHOLARSHIP\/[0-9-]+[^\n]*)/i);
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

        let auditTrail = [];
        let latestObjection = '';
        const tables = Array.from(root.querySelectorAll('table'));
        const auditTable = tables.find(t => /Status Change|Audit Trail|आक्षेप/i.test(t.innerText));
        if (auditTable) {
            const rows = Array.from(auditTable.querySelectorAll('tr')).slice(1);
            for (const r of rows) {
                const cells = Array.from(r.querySelectorAll('td')).map(c => c.innerText.trim());
                if (cells.length >= 4) {
                    auditTrail.push({
                        date: cells[1] || '',
                        status: cells[2] || '',
                        by: cells[3] || '',
                        remark: cells[4] || ''
                    });
                    if (!latestObjection && cells[4] && cells[4].length > 3) {
                        latestObjection = cells[4];
                    }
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
                setHudStatus(`Extracted: ${formData.student_name} (${formData.father_name ? 'Father: ' + formData.father_name : 'Saved'})`);
            }
        } catch (e) {
            console.error("Error extracting form:", e);
        }

        await sleep(1000);
        setHudStatus("Closing form to return to dashboard...");

        const closeBtn = getCloseButton(document);
        if (closeBtn) {
            triggerNativeClick(closeBtn);
        } else {
            if (window.opener) {
                window.close();
            } else {
                window.history.back();
            }
        }
    }

    async function handleDashboardPage() {
        dismissAllPopups();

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

        // 2. If we just returned from ViewStudentInstitute.aspx, advance row pointer now!
        if (state.waitingForReturn) {
            console.log(`[Dashboard] Returned from form! Advancing row pointer from ${state.currentRowIndex} to ${state.currentRowIndex + 1}`);
            state.currentRowIndex++;
            state.waitingForReturn = false;
            saveState();
            await sleep(1000);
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

        if (!yearSelect) {
            setHudStatus("Looking for Academic Session dropdown...");
            setTimeout(runScraperLoop, 2000);
            return;
        }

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
                state.waitingForReturn = false;
                saveState();
                setTimeout(runScraperLoop, 1000);
                return;
            }

            if (statusSelect) {
                for (let i = 0; i < statusSelect.options.length; i++) {
                    if (statusSelect.options[i].text.toUpperCase() === 'ALL' || statusSelect.options[i].value.toUpperCase() === 'ALL') {
                        statusSelect.selectedIndex = i;
                        statusSelect.dispatchEvent(new Event('change', { bubbles: true }));
                        break;
                    }
                }
            }

            await sleep(800);
            if (searchBtn) {
                setHudStatus(`Clicking Search for ${targetYear}...`);
                triggerNativeClick(searchBtn);
            }
            return;
        }

        const table = getStudentTable();
        if (!table) {
            setHudStatus(`No applications found for ${targetYear}. Moving to next year.`);
            await sleep(1500);
            state.currentSessionIndex++;
            state.currentRowIndex = 0;
            state.currentPage = 1;
            state.waitingForReturn = false;
            saveState();
            setTimeout(runScraperLoop, 1000);
            return;
        }

        const rows = Array.from(table.querySelectorAll('tbody tr, tr')).filter(r => r.querySelectorAll('td').length >= 8);
        if (rows.length === 0) {
            setHudStatus(`No records in table for ${targetYear}. Moving to next session.`);
            await sleep(1500);
            state.currentSessionIndex++;
            state.currentRowIndex = 0;
            state.currentPage = 1;
            state.waitingForReturn = false;
            saveState();
            setTimeout(runScraperLoop, 1000);
            return;
        }

        preExtractTableRows(rows, targetYear);

        setHudStatus(`Session ${targetYear}: Processing record #${state.currentRowIndex + 1} of ${rows.length}...`);

        if (state.currentRowIndex >= rows.length) {
            const nextPageBtn = getNextPageLink(document);
            if (nextPageBtn) {
                setHudStatus(`Moving to page ${state.currentPage + 1}...`);
                state.currentPage++;
                state.currentRowIndex = 0;
                state.waitingForReturn = false;
                saveState();
                triggerNativeClick(nextPageBtn);
                return;
            } else {
                setHudStatus(`Completed session ${targetYear}! Advancing to next session...`);
                await sleep(1500);
                state.currentSessionIndex++;
                state.currentPage = 1;
                state.currentRowIndex = 0;
                state.waitingForReturn = false;
                saveState();
                setTimeout(runScraperLoop, 1000);
                return;
            }
        }

        const targetRow = rows[state.currentRowIndex];
        const eyeBtn = getEyeButton(targetRow);

        if (!eyeBtn) {
            console.warn(`Eye button not found on row ${state.currentRowIndex}. Advancing pointer.`);
            state.currentRowIndex++;
            saveState();
            setTimeout(runScraperLoop, 500);
            return;
        }

        state.waitingForReturn = true;
        state.lastActionTime = Date.now();
        saveState();

        setHudStatus(`Opening form for record #${state.currentRowIndex + 1}: ${targetRow.querySelectorAll('td')[3]?.innerText || ''}...`);
        await sleep(600);

        triggerNativeClick(eyeBtn);

        setTimeout(() => {
            if (state.waitingForReturn && Date.now() - state.lastActionTime >= 7500) {
                console.warn("[Timeout Fallback] Form did not open after 8 seconds. Advancing to next record.");
                state.waitingForReturn = false;
                state.currentRowIndex++;
                saveState();
                runScraperLoop();
            }
        }, 8000);
    }

    function preExtractTableRows(rows, academicYear) {
        for (const row of rows) {
            const cells = Array.from(row.querySelectorAll('td')).map(c => c.innerText.trim());
            if (cells.length >= 8) {
                const studentName = cells[3] || '';
                const mobile = (cells[4] || '').replace(/[^0-9]/g, '');
                const appId = cells[5] || '';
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
            `"${s.institute || 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT'}"`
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

    async function runScraperLoop() {
        try {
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
        }
    }

    createOrUpdateHud();
    runScraperLoop();

})();
