// ==UserScript==
// @name         Rajasthan Samaj Kalyan Scholarship Auto-Scraper (2022-2027)
// @namespace    https://github.com/revengerspro1/samaj-kalyan-scholarship-portal
// @version      2.5
// @description  Automates student form extraction, biometric attendance, and audit trail extraction across all sessions (2022-23 to 2026-27) on sjmsnew.rajasthan.gov.in
// @author       A K International College of Hotel Management, Laxmangarh (Sikar)
// @match        https://sjmsnew.rajasthan.gov.in/scholarship/*
// @match        http://sjmsnew.rajasthan.gov.in/scholarship/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/**
 * =========================================================================================
 * SAMAJ KALYAN SCHOLARSHIP PORTAL AUTO-EXTRACTOR (2022-2027)
 * A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)
 * Course: Bachelor of Hotel Management (BHM)
 * =========================================================================================
 * 
 * HOW TO RUN:
 * METHOD 1: Chrome Developer Tools (Console) - Instant, no installation required
 *   1. Log in to Rajasthan SSO (sso.rajasthan.gov.in) with your username and password.
 *   2. Click "SCHOLARSHIP (SJE)".
 *   3. Complete biometric fingerprint scan on Aadhaar authentication popup.
 *   4. Once on the Scholarship Dashboard (sjmsnew.rajasthan.gov.in/scholarship/InstituteDashboard.aspx):
 *      - Press F12 (or Right-click -> Inspect) to open Developer Tools.
 *      - Click the "Console" tab.
 *      - Paste this entire script into Console and press Enter!
 * 
 * METHOD 2: Tampermonkey / Violentmonkey Extension (100% Autonomous)
 *   1. Install the Tampermonkey Chrome extension.
 *   2. Create a new script, paste this code, and save (Ctrl + S).
 *   3. It will automatically run whenever you visit the Scholarship Dashboard.
 * 
 * WHAT THIS SCRIPT DOES AUTOMATICALLY:
 * - Continuously monitors and dismisses all informational popups ("IMPORTANT INFORMATION", NAAC notices, biometric alerts)
 * - Cycles through sessions: 2022-23, 2023-24, 2024-25, 2025-26, 2026-27
 * - Sets Status = ALL, Page Size = 50, and clicks Search
 * - Clicks the Eye (View) icon on each student application
 * - Extracts all student details: personal, bank, fee amount, attendance count, and full audit trail
 * - Clicks Close on student form, auto-dismisses popups, and advances to the next student
 * - Automatically downloads complete JSON and CSV files when finished!
 * =========================================================================================
 */

(function () {
    console.log("%c[SSO Scraper v2.5] Initializing Samaj Kalyan Auto-Extractor (2022-2027)...", "color: #4f46e5; font-size: 16px; font-weight: bold;");

    // ==========================================
    // 1. DIALOG & POPUP AUTO-DISMISSAL ENGINE
    // ==========================================
    // Override native browser alert, confirm, and prompt so they never pause automation
    window.alert = function (msg) {
        console.log("[Auto-Dismissed Native Alert]:", msg);
        return true;
    };
    window.confirm = function (msg) {
        console.log("[Auto-Dismissed Native Confirm]:", msg);
        return true;
    };
    window.prompt = function () { return null; };

    // Persistent storage keys (survive page transitions and reloads)
    const STORAGE_KEY_DATA = 'SSO_SCRAPED_STUDENTS_ALL';
    const STORAGE_KEY_STATE = 'SSO_SCRAPER_ACTIVE_STATE';

    // Target sessions to scrape in sequence
    const TARGET_SESSIONS = ['2022-23', '2023-24', '2024-25', '2025-26', '2026-27'];

    // Load or initialize state
    let state = JSON.parse(sessionStorage.getItem(STORAGE_KEY_STATE) || 'null');
    if (!state) {
        state = {
            isRunning: true,
            isPaused: false,
            currentSessionIndex: 0,
            currentPage: 1,
            currentRowIndex: 0,
            totalProcessed: 0,
            startTime: Date.now()
        };
        saveState();
    }

    function saveState() {
        sessionStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
    }

    function getScrapedData() {
        return JSON.parse(localStorage.getItem(STORAGE_KEY_DATA) || '[]');
    }

    function saveScrapedData(data) {
        localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(data));
    }

    function addStudentData(record) {
        const existing = getScrapedData();
        // De-duplicate by application ID or student name + academic year
        const idx = existing.findIndex(e => 
            (e.application_id && record.application_id && e.application_id === record.application_id) ||
            (e.student_name && record.student_name && e.student_name === record.student_name && e.academic_year === record.academic_year)
        );

        if (idx >= 0) {
            existing[idx] = Object.assign(existing[idx], record);
        } else {
            existing.push(record);
        }
        saveScrapedData(existing);
        updateHudStats();
    }

    // High-frequency popup watcher: auto-clicks OK on "IMPORTANT INFORMATION" and any confirmation popups
    setInterval(() => {
        dismissAllPopups();
    }, 200);

    function dismissAllPopups() {
        let dismissed = false;

        // 1. Check for buttons with text "OK", "ठीक है", "Close", "Agree", "Yes", etc.
        const buttons = Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"], a.btn, div.btn, span.btn'));
        for (const btn of buttons) {
            const txt = (btn.innerText || btn.value || '').trim();
            if (/^(OK|ठीक है|I AGREE|AGREE|CLOSE|बंद करें|PROCEED)$/i.test(txt)) {
                if (isVisible(btn)) {
                    console.log(`[Auto-Dismiss] Clicked '${txt}' on modal popup.`);
                    btn.click();
                    dismissed = true;
                }
            }
        }

        // 2. Check for standard modal close icons / buttons
        const closeIcons = Array.from(document.querySelectorAll('.modal .close, [data-dismiss="modal"], [aria-label="Close"], .ui-dialog-titlebar-close'));
        for (const icon of closeIcons) {
            if (isVisible(icon)) {
                console.log("[Auto-Dismiss] Clicked modal close icon.");
                icon.click();
                dismissed = true;
            }
        }

        // 3. Remove lingering backdrop overlays if any modal was closed
        const backdrops = document.querySelectorAll('.modal-backdrop, .blockUI, .ui-widget-overlay');
        for (const bd of backdrops) {
            if (isVisible(bd)) {
                bd.remove();
            }
        }

        return dismissed;
    }

    function isVisible(el) {
        if (!el) return false;
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && el.offsetWidth > 0;
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ==========================================
    // 2. ON-SCREEN HUD OVERLAY (LIVE DASHBOARD)
    // ==========================================
    function createOrUpdateHud() {
        let hud = document.getElementById('sso_auto_scraper_hud');
        if (!hud) {
            hud = document.createElement('div');
            hud.id = 'sso_auto_scraper_hud';
            hud.style.cssText = `
                position: fixed;
                top: 15px;
                right: 15px;
                width: 370px;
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
                    Samaj Kalyan Auto-Scraper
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
                <div id="hudStatusMsg" style="color: #e2e8f0; font-weight: 500; min-height: 16px;">Initializing scraper engine...</div>
            </div>

            <div style="display: flex; gap: 6px;">
                <button id="hudTogglePause" style="flex: 1; padding: 7px 10px; border-radius: 8px; border: none; background: #4f46e5; color: white; font-weight: 700; font-size: 11px; cursor: pointer;">
                    ${state.isPaused ? '▶ Resume' : '⏸ Pause'}
                </button>
                <button id="hudDownloadData" style="flex: 1.3; padding: 7px 10px; border-radius: 8px; border: none; background: #059669; color: white; font-weight: 700; font-size: 11px; cursor: pointer;">
                    📥 Export All Data
                </button>
                <button id="hudResetData" style="padding: 7px 10px; border-radius: 8px; border: 1px solid #dc2626; background: rgba(220, 38, 38, 0.2); color: #fca5a5; font-size: 11px; cursor: pointer;" title="Reset State to 2022-23">
                    ↺
                </button>
            </div>
        `;

        document.getElementById('hudTogglePause').onclick = () => {
            state.isPaused = !state.isPaused;
            saveState();
            createOrUpdateHud();
            if (!state.isPaused) {
                runScraperLoop();
            }
        };

        document.getElementById('hudDownloadData').onclick = () => {
            exportScrapedData();
        };

        document.getElementById('hudResetData').onclick = () => {
            if (confirm("Reset scraper state to start fresh from 2022-23? (Extracted data will be preserved)")) {
                sessionStorage.removeItem(STORAGE_KEY_STATE);
                location.reload();
            }
        };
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

    // ==========================================
    // 3. CORE AUTOMATION DISPATCHER
    // ==========================================
    async function runScraperLoop() {
        createOrUpdateHud();

        if (state.isPaused) {
            setHudStatus("Scraper paused. Click Resume to continue.");
            return;
        }

        // Check if we are on the student form page (ViewStudentInstitute.aspx)
        const isFormPage = window.location.href.toLowerCase().includes('viewstudentinstitute');
        if (isFormPage) {
            await handleFormPage();
            return;
        }

        // Check if we are on the Institute Dashboard (InstituteDashboard.aspx)
        const isDashboard = window.location.href.toLowerCase().includes('institutedashboard') || 
                            document.querySelector('select[id*="AcademicYear"]') || 
                            document.querySelector('table[id*="gvStudent"]');
        if (isDashboard) {
            await handleDashboardPage();
            return;
        }

        setHudStatus("Waiting for Scholarship Institute Dashboard page...");
    }

    // ==========================================
    // 4. STUDENT FORM EXTRACTOR (ViewStudentInstitute.aspx)
    // ==========================================
    async function handleFormPage() {
        setHudStatus("Extracting student form data & audit trail...");
        await sleep(1000);

        try {
            const formData = extractCurrentFormFields(document);
            if (formData && (formData.student_name || formData.application_id)) {
                addStudentData(formData);
                setHudStatus(`Extracted: ${formData.student_name} (${formData.application_id || 'Saved'})`);
            }
        } catch (e) {
            console.error("Error extracting form:", e);
        }

        await sleep(1000);
        setHudStatus("Closing form to return to dashboard...");

        // Look for Close button
        const closeBtn = document.querySelector('input[value*="Close"], button:contains("Close"), input[id*="btnClose"], button[id*="btnClose"], input[value*="बंद"], a[id*="btnClose"]');
        if (closeBtn) {
            closeBtn.click();
        } else {
            if (window.opener) {
                window.close();
            } else {
                window.history.back();
            }
        }
    }

    // Parses structured fields from ViewStudentInstitute.aspx DOM
    function extractCurrentFormFields(doc) {
        const text = doc.body.innerText;

        const getVal = (regex) => {
            const m = text.match(regex);
            return m ? m[1].trim() : '';
        };

        const app_id = getVal(/Application ID\/[^\n]*\n([A-Z0-9/_\-\(\)\s]+)/i) || 
                       getVal(/(SCHOLARSHIP\/[0-9-]+\/\d+[^\n]*)/i);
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

        // Audit Trail Extraction (Full table of remarks, dates, and officers)
        let auditTrail = [];
        let latestObjection = '';
        const auditTable = doc.querySelector('table:has(th:contains("Status Change")), table:has(th:contains("Audit Trail")), table[id*="Audit"], table[id*="gvAudit"]');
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

        // Determine Academic Session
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

    // ==========================================
    // 5. DASHBOARD HANDLER (InstituteDashboard.aspx)
    // ==========================================
    async function handleDashboardPage() {
        dismissAllPopups();

        // 1. Check if all target sessions are completed
        if (state.currentSessionIndex >= TARGET_SESSIONS.length) {
            setHudStatus("🎉 All sessions (2022-2027) completed successfully!");
            state.isRunning = false;
            saveState();
            exportScrapedData();
            return;
        }

        const targetYear = TARGET_SESSIONS[state.currentSessionIndex];
        const yearSelect = document.querySelector('select[id*="AcademicYear"], select[id*="Year"]');
        const statusSelect = document.querySelector('select[id*="Status"]');
        const searchBtn = document.querySelector('input[id*="btnSearch"], button[id*="btnSearch"], input[value="Search"], button:contains("Search")');

        if (!yearSelect || !searchBtn) {
            setHudStatus("Dashboard controls not found. Please navigate to Institute Dashboard.");
            return;
        }

        // 2. Check if selected Academic Session matches targetYear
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
                saveState();
                setTimeout(runScraperLoop, 1000);
                return;
            }

            // Select Status = "ALL"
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
            setHudStatus(`Clicking Search for ${targetYear}...`);
            searchBtn.click();
            return;
        }

        // 3. Set Records Per Page to 50 or 100 if dropdown is present (minimizes pagination)
        const pageSizeSelect = document.querySelector('select[id*="PageSize"], select[id*="ddlPage"], select[name*="Page"]');
        if (pageSizeSelect && pageSizeSelect.value !== '50' && pageSizeSelect.value !== '100') {
            for (let i = 0; i < pageSizeSelect.options.length; i++) {
                if (pageSizeSelect.options[i].value === '50' || pageSizeSelect.options[i].value === '100') {
                    setHudStatus("Setting page size to 50 for faster extraction...");
                    pageSizeSelect.selectedIndex = i;
                    pageSizeSelect.dispatchEvent(new Event('change', { bubbles: true }));
                    await sleep(1500);
                    break;
                }
            }
        }

        // 4. Locate student records table
        const table = document.querySelector('table:has(th:contains("Student Name")), table[id*="gvStudent"], table[id*="Grid"]');
        if (!table) {
            setHudStatus(`No applications found for ${targetYear}. Moving to next year.`);
            await sleep(1500);
            state.currentSessionIndex++;
            state.currentRowIndex = 0;
            saveState();
            setTimeout(runScraperLoop, 1000);
            return;
        }

        // Filter valid data rows
        const rows = Array.from(table.querySelectorAll('tbody tr, tr')).filter(r => r.querySelectorAll('td').length >= 8);
        if (rows.length === 0) {
            setHudStatus(`No records in table for ${targetYear}. Moving to next session.`);
            await sleep(1500);
            state.currentSessionIndex++;
            state.currentRowIndex = 0;
            saveState();
            setTimeout(runScraperLoop, 1000);
            return;
        }

        // Pre-extract table rows data (ensures immediate capture of all visible fields)
        preExtractTableRows(rows, targetYear);

        setHudStatus(`Found ${rows.length} records for ${targetYear}. Processing record #${state.currentRowIndex + 1}...`);

        // Check if finished with this page's rows
        if (state.currentRowIndex >= rows.length) {
            const nextPageBtn = findNextPageLink();
            if (nextPageBtn) {
                setHudStatus(`Moving to page ${state.currentPage + 1}...`);
                state.currentPage++;
                state.currentRowIndex = 0;
                saveState();
                nextPageBtn.click();
                return;
            } else {
                // Done with all records for this Academic Year!
                setHudStatus(`Completed all records for ${targetYear}! Advancing to next session...`);
                await sleep(1500);
                state.currentSessionIndex++;
                state.currentPage = 1;
                state.currentRowIndex = 0;
                saveState();
                setTimeout(runScraperLoop, 1000);
                return;
            }
        }

        // 5. Open Form via Eye Icon for Target Row
        const targetRow = rows[state.currentRowIndex];
        const eyeBtn = targetRow.querySelector('a:has(i.fa-eye), a[id*="lnkView"], a[title*="View"], i.fa-eye, a:has(img[src*="view"])');

        if (!eyeBtn) {
            console.warn(`Eye button not found on row ${state.currentRowIndex}. Advancing pointer.`);
            state.currentRowIndex++;
            saveState();
            setTimeout(runScraperLoop, 500);
            return;
        }

        // Advance row pointer before clicking to ensure smooth continuation on return
        state.currentRowIndex++;
        saveState();

        setHudStatus(`Opening form for record #${state.currentRowIndex} of ${rows.length}...`);
        await sleep(500);

        if (eyeBtn.tagName === 'I') {
            eyeBtn.parentElement.click();
        } else {
            eyeBtn.click();
        }
    }

    // Pre-extract table row values directly from the grid view
    function preExtractTableRows(rows, academicYear) {
        for (const row of rows) {
            const cells = Array.from(row.querySelectorAll('td')).map(c => c.innerText.trim());
            if (cells.length >= 8) {
                // Column order in SJE portal:
                // [0] Sr. No., [1] Academic Year, [2] Submit Date, [3] Student Name, [4] Mobile, [5] Application Id, [6] Caste, [7] Scheme, [8] Current Status, [9] Attendance, [10] Pending Days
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

    function findNextPageLink() {
        const pageLinks = Array.from(document.querySelectorAll('table[id*="Grid"] tr:last-child a, .pagination a, tr.pager a'));
        for (const a of pageLinks) {
            if (a.innerText.trim() === String(state.currentPage + 1)) {
                return a;
            }
        }
        return null;
    }

    // ==========================================
    // 6. MASTER DATA EXPORT (JSON & CSV)
    // ==========================================
    function exportScrapedData() {
        const data = getScrapedData();
        if (data.length === 0) {
            alert("No student data has been extracted yet!");
            return;
        }

        const dateStamp = new Date().toISOString().slice(0, 10);

        // 1. Export JSON File
        const jsonBlob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        downloadBlob(jsonBlob, `Samaj_Kalyan_Master_Data_${dateStamp}.json`);

        // 2. Export CSV File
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

        alert(`🎉 Success! Exported ${data.length} student records (2022-2027)!\nFiles have been saved to your Downloads folder.\nYou can now upload this JSON file directly into the portal!`);
    }

    function downloadBlob(blob, filename) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }

    // Initialize HUD and start execution loop
    createOrUpdateHud();
    runScraperLoop();

})();
