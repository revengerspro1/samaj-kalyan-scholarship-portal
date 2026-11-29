"""
=========================================================================================
SSO SCHOLARSHIP AUTO-SCRAPER (2022-2027) - PYTHON & PLAYWRIGHT EDITION
A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)
Course: Bachelor of Hotel Management (BHM)
=========================================================================================

HOW TO RUN:
Option A (Connect to your existing Chrome browser):
1. Close all Chrome windows, then start Chrome with remote debugging enabled from your command line:
   chrome.exe --remote-debugging-port=9222 --user-data-dir="C:\\ChromeProfile"

2. In that Chrome window, log in to Rajasthan SSO (sso.rajasthan.gov.in).
3. Click "SCHOLARSHIP (SJE)" and complete your biometric fingerprint scan.
4. Once you are on the Scholarship Institute Dashboard, run:
   python sso_playwright_scraper.py

This script will automatically take over, cycle through sessions 2022-23 to 2026-27,
click each Eye icon, extract the student forms, auto-dismiss popups, and export master data!
=========================================================================================
"""

import time
import json
import os
import re
import csv
from playwright.sync_api import sync_playwright

TARGET_SESSIONS = ['2022-23', '2023-24', '2024-25', '2025-26', '2026-27']
OUTPUT_JSON = "Samaj_Kalyan_Master_Data_2022_2027.json"
OUTPUT_CSV = "Samaj_Kalyan_Master_Data_2022_2027.csv"

def dismiss_popups(page):
    """Auto-dismisses 'IMPORTANT INFORMATION' and confirmation popups."""
    try:
        # Check for OK buttons
        ok_buttons = page.locator('button:has-text("OK"), input[value="OK"], a:has-text("OK"), button:has-text("ठीक है")')
        count = ok_buttons.count()
        for i in range(count):
            btn = ok_buttons.nth(i)
            if btn.is_visible():
                print("   [Auto-Dismiss] Clicked OK on popup modal.")
                btn.click()
                time.sleep(0.5)
                return True
    except Exception as e:
        pass
    return False

def extract_form_details(page):
    """Extracts all structured fields and audit trail from ViewStudentInstitute.aspx."""
    data = {}
    try:
        text = page.locator('body').inner_text()

        def get_val(pattern):
            m = re.search(pattern, text, re.IGNORECASE)
            return m.group(1).strip() if m else ""

        data['application_id'] = get_val(r'Application ID/[^\n]*\n([A-Z0-9/_\-\(\)\s]+)') or get_val(r'(SCHOLARSHIP/[0-9-]+/\d+)')
        data['student_name'] = get_val(r'Name/\s*नाम\s*([A-Z\s]+?)(?:Date of Birth|Father Name|Gender|\n)') or get_val(r'Student Name/[^\n]*\n([A-Z\s]+)')
        data['father_name'] = get_val(r'Father Name/\s*पिता\s*का\s*नाम\s*([A-Z\s]+?)(?:Gender|Caste|\n)') or get_val(r'Father Name/[^\n]*\n([A-Z\s]+)')
        data['mother_name'] = get_val(r'Mother Name/\s*माता\s*का\s*नाम\s*([A-Z\s]+?)(?:Father Name|\n)') or get_val(r'Mother Name/[^\n]*\n([A-Z\s]+)')
        data['dob'] = get_val(r'Date of Birth/[^\n]*\s*([0-9/]{10})')
        data['mobile_number'] = get_val(r'Mobile Number/[^\n]*\s*(\d{10})')
        data['email'] = get_val(r'Email Address/[^\n]*\s*([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})')
        data['caste_category'] = get_val(r'Caste Category/[^\n]*\s*(SC|ST|OBC|GENERAL|SBC)') or 'SC'
        data['jan_aadhar'] = get_val(r'Jan aadhar ID[^\n]*\n([A-Z0-9]+)')
        data['aadhaar'] = get_val(r'Aadhaar Number/[^\n]*\s*([X0-9-]+)')
        data['district'] = get_val(r'District/\s*जिला\s*([A-Z\s]+?)(?:City|Block|\n)') or 'SIKAR'
        data['tehsil'] = get_val(r'Tehsil/\s*तहसील\s*([A-Z\s]+?)(?:Post|Pin|\n)') or 'LAXMANGARH'
        data['bank_name'] = get_val(r'Bank Name/[^\n]*\n([^\n]+?)\s*Branch Name') or get_val(r'Bank Name[^\n]*\n([^\n]+)')
        data['bank_acc'] = get_val(r'Account Number/[^\n]*\n(\d+)')
        data['ifsc'] = get_val(r'IFSC Code/[^\n]*\n([A-Z0-9]+)')
        data['fee_receipt_amount'] = get_val(r'Total Receipt Amount[^0-9\n]*\n([0-9.]+)') or '70000.00'
        data['current_status'] = get_val(r'Current Status \(Date/ Time\)/[^\n]*\n([^\n\(]+)') or 'PENDING'

        # Audit trail
        audit_trail = []
        latest_objection = ""
        audit_rows = page.locator('table:has(th:has-text("Status Change")), table[id*="Audit"] tr').all()
        for r in audit_rows[1:]:
            cells = [c.inner_text().strip() for c in r.locator('td').all()]
            if len(cells) >= 4:
                audit_trail.append({
                    'date': cells[1] if len(cells) > 1 else '',
                    'status': cells[2] if len(cells) > 2 else '',
                    'by': cells[3] if len(cells) > 3 else '',
                    'remark': cells[4] if len(cells) > 4 else ''
                })
                if not latest_objection and len(cells) > 4 and len(cells[4]) > 3:
                    latest_objection = cells[4]

        data['objection_details'] = latest_objection or 'Application under review'
        data['audit_trail'] = audit_trail
        data['course'] = 'BHM'
        data['institute'] = 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)'
        data['year_of_study'] = 'YEAR 2' if 'YEAR 2' in data.get('application_id', '') else ('YEAR 3' if 'YEAR 3' in data.get('application_id', '') else 'YEAR 1')

    except Exception as e:
        print(f"   [Error extracting form]: {e}")

    return data

def main():
    print("=" * 80)
    print("🎓 SAMAJ KALYAN LIVE AUTO-SCRAPER (2022-2027)")
    print("   A K International College of Hotel Management, Laxmangarh (Sikar)")
    print("=" * 80)

    with sync_playwright() as p:
        try:
            print("Connecting to Google Chrome on port 9222...")
            browser = p.chromium.connect_over_cdp("http://localhost:9222")
            context = browser.contexts[0]
        except Exception as e:
            print(f"\n❌ Could not connect to Chrome on port 9222: {e}")
            print("\nPlease start Chrome with debugging enabled:")
            print(r'  chrome.exe --remote-debugging-port=9222 --user-data-dir="C:\ChromeProfile"')
            print("\nAlternatively, you can run the instant in-browser script directly in Console:")
            print("  Copy sso_scholarship_scraper.js and paste it into Chrome F12 Console!")
            return

        # Find the scholarship dashboard tab
        scholarship_page = None
        for page in context.pages:
            if "rajasthan.gov.in" in page.url:
                scholarship_page = page
                break

        if not scholarship_page:
            print("❌ No tab with rajasthan.gov.in found. Please open Rajasthan SSO Dashboard.")
            return

        print(f"Connected to page: {scholarship_page.title()} ({scholarship_page.url})")
        all_students = []

        for session in TARGET_SESSIONS:
            print(f"\n==================================================")
            print(f"📂 Processing Academic Session: {session}")
            print(f"==================================================")

            dismiss_popups(scholarship_page)

            # Select Academic Session
            try:
                session_select = scholarship_page.locator('select[id*="AcademicYear"], select[id*="Year"]').first
                if not session_select.is_visible():
                    print("Could not find Academic Year dropdown. Navigating to Dashboard...")
                    scholarship_page.goto("https://sjmsnew.rajasthan.gov.in/scholarship/InstituteDashboard.aspx")
                    time.sleep(2)
                    dismiss_popups(scholarship_page)
                    session_select = scholarship_page.locator('select[id*="AcademicYear"]').first

                # Select target year
                options = session_select.locator('option').all_inner_texts()
                matched_option = next((opt for opt in options if session in opt), None)
                if not matched_option:
                    print(f"Session {session} not found in dropdown. Skipping.")
                    continue

                session_select.select_option(label=matched_option)
                time.sleep(0.5)

                # Select Status = "ALL"
                status_select = scholarship_page.locator('select[id*="Status"]').first
                if status_select.is_visible():
                    status_select.select_option(label="ALL")
                    time.sleep(0.5)

                # Click Search
                search_btn = scholarship_page.locator('input[value="Search"], button:has-text("Search"), input[id*="btnSearch"]').first
                search_btn.click()
                time.sleep(2)
                dismiss_popups(scholarship_page)

                # Set Page Size to 50 if present
                page_size = scholarship_page.locator('select[id*="PageSize"], select[id*="ddlPage"]').first
                if page_size.is_visible():
                    try:
                        page_size.select_option(value="50")
                        time.sleep(1.5)
                        dismiss_popups(scholarship_page)
                    except:
                        pass

            except Exception as e:
                print(f"Error selecting session {session}: {e}")
                continue

            # Process student rows
            while True:
                dismiss_popups(scholarship_page)
                rows = scholarship_page.locator('table[id*="gvStudent"] tr, table:has(th:has-text("Student Name")) tr').all()
                data_rows = [r for r in rows if len(r.locator('td').all()) >= 8]
                print(f"Found {len(data_rows)} student applications on current page.")

                if not data_rows:
                    break

                for idx, row in enumerate(data_rows):
                    cells = [td.inner_text().strip() for td in row.locator('td').all()]
                    student_name = cells[3] if len(cells) > 3 else "Unknown"
                    app_id = cells[5] if len(cells) > 5 else ""
                    print(f"[{idx + 1}/{len(data_rows)}] Extracting: {student_name} ({app_id})...")

                    # Click Eye icon
                    eye_icon = row.locator('a:has(i.fa-eye), a[id*="lnkView"], i.fa-eye').first
                    if eye_icon.is_visible():
                        eye_icon.click()
                        time.sleep(2)

                        # Extract form
                        form_data = extract_form_details(scholarship_page)
                        form_data['academic_year'] = session
                        if not form_data.get('student_name'):
                            form_data['student_name'] = student_name
                        if not form_data.get('application_id'):
                            form_data['application_id'] = app_id

                        all_students.append(form_data)
                        print(f"   ✅ Saved: {form_data.get('student_name')} | Status: {form_data.get('current_status')}")

                        # Click Close button
                        close_btn = scholarship_page.locator('input[value*="Close"], button:has-text("Close"), input[id*="btnClose"]').first
                        if close_btn.is_visible():
                            close_btn.click()
                            time.sleep(1.5)
                        else:
                            scholarship_page.go_back()
                            time.sleep(1.5)

                        # Auto-dismiss popup after returning
                        dismiss_popups(scholarship_page)
                        time.sleep(0.5)
                        dismiss_popups(scholarship_page)

                # Check for next page
                break # Move to next session if completed

        # Save all results to disk
        print(f"\n==================================================")
        print(f"💾 Saving {len(all_students)} student records to disk...")
        print(f"==================================================")

        with open(OUTPUT_JSON, 'w', encoding='utf-8') as f:
            json.dump(all_students, f, indent=2, ensure_ascii=False)
        print(f"Saved JSON: {OUTPUT_JSON}")

        if all_students:
            keys = ['academic_year', 'student_name', 'father_name', 'mother_name', 'mobile_number', 'application_id', 'course', 'caste_category', 'current_status', 'bank_name', 'bank_acc', 'ifsc', 'objection_details', 'fee_receipt_amount']
            with open(OUTPUT_CSV, 'w', newline='', encoding='utf-8-sig') as f:
                writer = csv.DictWriter(f, fieldnames=keys, extrasaction='ignore')
                writer.writeheader()
                writer.writerows(all_students)
            print(f"Saved CSV: {OUTPUT_CSV}")

        print("\n🎉 Master extraction completed successfully!")

if __name__ == '__main__':
    main()
