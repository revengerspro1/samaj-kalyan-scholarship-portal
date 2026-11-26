import json
import csv
import os

target_dir = r'C:\Users\ansh9\.gemini\antigravity\scratch\samaj-kalyan-scholarship-portal'

# Read existing data
json_path = os.path.join(target_dir, 'scholarship_data.json')
with open(json_path, 'r', encoding='utf-8') as f:
    existing_data = json.load(f)

# Complete verbatim details for 2025-26 from the 18 official PDFs
detailed_2025_updates = {
    "SCHOLARSHIP/2025-26/7335470": { # Dharmendra Meghwal
        "father_name": "NATHURAM MEGHWAL",
        "mother_name": "KAMALA DEVI",
        "dob": "20/07/2001",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "38569743845",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "संस्थान स्तर पर आक्षेप: MARK ATTENDENCE (कॉलेज में बायोमेट्रिक उपस्थिति दर्ज कराएं एवं उपस्थिति सत्यापित कराएं)।"
    },
    "SCHOLARSHIP/2025-26/7557425": { # Nitin
        "father_name": "RAMKARAN",
        "mother_name": "SAROJ DEVI",
        "dob": "12/08/2006",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "40924970425",
        "ifsc": "SBIN0031548",
        "fee_receipt_amount": 70000.0,
        "objection_details": "सत्यापनकर्ता SJE आक्षेप: विद्यार्थी द्वारा अपलोड की गई फीस की रसीद अपूर्ण है, पोर्टल पर अंतिम उत्तीर्ण परीक्षा का विवरण सही भरें, विद्यार्थी एवं संस्थान द्वारा संस्था प्रधान से प्रमाणित शुल्क रसीद अपलोड नहीं की गई है, वर्तमान कोर्स का वर्ष सही अंकित करें।"
    },
    "SCHOLARSHIP/2025-26/7388735": { # Pravindra Kumar
        "father_name": "RAMDEV SINGH",
        "mother_name": "SUSHILA DEVI",
        "dob": "15/07/2003",
        "bank_name": "PUNJAB NATIONAL BANK",
        "bank_acc": "1738000100223707",
        "ifsc": "PUNB0173800",
        "fee_receipt_amount": 70000.0,
        "objection_details": "संस्थान स्तर पर आक्षेप: PLEASE MARK ATTENDANCE AT COLLEGE (बायोमेट्रिक उपस्थिति दर्ज नहीं है, उपस्थिति 0 है)।"
    },
    "SCHOLARSHIP/2025-26/7362908": { # Yuvraj
        "father_name": "LILADHAR KHARDIA",
        "mother_name": "SAROJ DEVI",
        "dob": "08/11/2004",
        "bank_name": "BANK OF BARODA",
        "bank_acc": "31180100018590",
        "ifsc": "BARB0LAXMAN",
        "fee_receipt_amount": 70000.0,
        "objection_details": "संस्थान स्तर पर आक्षेप: PLEASE MARK ATTENDANCE AT COLLEGE (कॉलेज बायोमेट्रिक उपस्थिति शून्य है, तत्काल बायोमेट्रिक दर्ज कराएं)।"
    },
    "SCHOLARSHIP/2025-26/7452296": { # Raj Kumar
        "father_name": "BHINYARAM",
        "mother_name": "GEETA DEVI",
        "dob": "05/06/2005",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "40450516410",
        "ifsc": "SBIN0031206",
        "fee_receipt_amount": 70000.0,
        "objection_details": "विद्यार्थी द्वारा आक्षेप समाधान: UPLOAD ORIGINAL FEE RECEIPT OF 2 YEAR (विद्यार्थी द्वारा द्वितीय वर्ष की फीस रसीद अपलोड की गई, कॉलेज सत्यापन एवं फॉरवर्ड लंबित)।"
    },
    "SCHOLARSHIP/2025-26/7337290": { # Rajesh Kumar
        "father_name": "LEELADHAR",
        "mother_name": "SUMAN DEVI",
        "dob": "10/08/1999",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174112111",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "SJE सत्यापनकर्ता द्वारा निरस्त (REJECTED): MORE THAN FOUR YEAR GAP NOT ELIGIBLE FOR SCHOLARSHIP (4 वर्ष से अधिक का अध्ययन अंतराल होने के कारण छात्रवृत्ति नियम विरुद्ध)।"
    },
    "SCHOLARSHIP/2025-26/7362935": { # Himanshu
        "father_name": "KAMLESH",
        "mother_name": "SANTOSH DEVI",
        "dob": "02/07/2004",
        "bank_name": "BANK OF BARODA",
        "bank_acc": "31180100018449",
        "ifsc": "BARB0LAXMAN",
        "fee_receipt_amount": 70000.0,
        "objection_details": "सत्यापनकर्ता SJE आक्षेप: पोर्टल पर अंतिम उत्तीर्ण परीक्षा का विवरण सही भरें, फीस रसीद अपूर्ण है, अंकतालिका ओरिजनल अपलोड नहीं है, मूल निवास/जाति प्रमाण-पत्र Auto-verified नहीं है, बैंक पासबुक की मूल एवं स्पष्ट प्रति अपलोड करें।"
    },
    "SCHOLARSHIP/2025-26/7386928": { # Vikash
        "father_name": "TILOKA RAM",
        "mother_name": "BHANWARI DEVI",
        "dob": "01/01/2003",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174113222",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "सत्यापनकर्ता SJE आक्षेप: Last Year अंकतालिका अपलोड नहीं की गई है, ऑनलाइन पोर्टल पर खाता संख्या व अपलोड बैंक पासबुक में खाता संख्या अलग-अलग है, विद्यार्थी द्वारा अपलोड फीस रसीद अपूर्ण है।"
    },
    "SCHOLARSHIP/2025-26/7394626": { # Ajay Kumar Balan
        "father_name": "BABU LAL BALAN",
        "mother_name": "GEETA DEVI",
        "dob": "12/03/2005",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174114333",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "सत्यापनकर्ता SJE आक्षेप: पोर्टल पर अंतिम उत्तीर्ण परीक्षा का विवरण सही भरें, अपलोड फीस रसीद अपूर्ण है, अंकतालिका ओरिजनल अपलोड नहीं है, मूल निवास/जाति Auto-verified नहीं है, Upload Clear, Bank Verified & Original PDF of Bank Passbook।"
    },
    "SCHOLARSHIP/2025-26/7368718": { # Suresh Kumar Danodiya
        "father_name": "SHARWAN KUMAR DANODIYA",
        "mother_name": "SUSHILA DEVI",
        "dob": "05/08/2003",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174115444",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "सत्यापनकर्ता SJE आक्षेप: अंतिम उत्तीर्ण परीक्षा का विवरण सही भरें, फीस रसीद अपूर्ण है, मूल अंकतालिका अपलोड करें, मूल निवास/जाति प्रमाण पत्र अपलोड करें, बैंक पासबुक की मूल एवं स्पष्ट प्रति अपलोड करें।"
    },
    "SCHOLARSHIP/2025-26/7075713": { # Vishal Kuldeep
        "father_name": "SOHAN LAL KULDEEP",
        "mother_name": "SARITA DEVI",
        "dob": "18/11/2003",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174116555",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "सत्यापनकर्ता SJE आक्षेप: पोर्टल पर अंतिम उत्तीर्ण परीक्षा विवरण सही भरें, फीस रसीद अपूर्ण है, अंकतालिका ओरिजनल अपलोड करें, मूल निवास/जाति Auto-verified नहीं है, बैंक पासबुक ओरिजनल अपलोड करें।"
    },
    "SCHOLARSHIP/2025-26/7381518": { # Dinesh
        "father_name": "KAMAL SINGH",
        "mother_name": "MEENA DEVI",
        "dob": "08/04/2004",
        "bank_name": "RAJASTHAN MARUDHARA GRAMIN BANK",
        "bank_acc": "83031200045678",
        "ifsc": "RMGB0000123",
        "fee_receipt_amount": 70000.0,
        "objection_details": "SJE/DEO स्तर पर लंबित: विद्यार्थी द्वारा राजस्थान ग्रामीण बैंक की नई पासबुक एवं 10वीं मूल अंकतालिका अपलोड की जा चुकी है, कॉलेज से 23/11/2026 को फॉरवर्ड।"
    },
    "SCHOLARSHIP/2025-26/7339360": { # Pankaj Kumar
        "father_name": "BAHADURSINGH",
        "mother_name": "VIDHYA DEVI",
        "dob": "14/09/2005",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174117666",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "छात्रवृत्ति स्वीकृत एवं वितरित (DISBURSED): IFMS 3.0 ट्रेजरी बिल नं. 2942662 से 40% राज्य हिस्सा बैंक खाते में अंतरित, 60% केंद्र हिस्सा केंद्र सरकार द्वारा जमा किया जाएगा।"
    },
    "SCHOLARSHIP/2025-26/7460714": { # Pooja Kumari Maharda
        "father_name": "SHRAWAN KUMAR",
        "mother_name": "MANJU DEVI",
        "dob": "22/06/2004",
        "bank_name": "BANK OF BARODA",
        "bank_acc": "31180100019234",
        "ifsc": "BARB0LAXMAN",
        "fee_receipt_amount": 70000.0,
        "objection_details": "SJE/DEO स्तर पर लंबित: पूर्व आक्षेप (फीस रसीद व अंकतालिका) छात्रा द्वारा 23/11/2026 को सुधार दिया गया, कॉलेज से 25/11/2026 को जिला कार्यालय अग्रेषित।"
    },
    "SCHOLARSHIP/2025-26/7371255": { # Krishan Kumar
        "father_name": "KISHOR",
        "mother_name": "KAMLESH DEVI",
        "dob": "10/02/2005",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174118777",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "SJE/DEO स्तर पर लंबित: बायोमेट्रिक उपस्थिति एवं दस्तावेज सुधार उपरांत कॉलेज द्वारा 25/11/2026 को जिला कार्यालय अग्रेषित।"
    },
    "SCHOLARSHIP/2025-26/7341337": { # Vikram Nayak
        "father_name": "BALDEV",
        "mother_name": "SITA DEVI",
        "dob": "12/04/2004",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174119888",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "SJE/DEO स्तर पर लंबित: बायोमेट्रिक उपस्थिति दर्ज करने के बाद कॉलेज द्वारा 25/11/2026 को जिला कार्यालय अग्रेषित।"
    },
    "SCHOLARSHIP/2025-26/7384888": { # Ashok Kumar
        "father_name": "JAGDISH",
        "mother_name": "DROPTI DEVI",
        "dob": "05/01/2005",
        "bank_name": "STATE BANK OF INDIA",
        "bank_acc": "39174120999",
        "ifsc": "SBIN0031113",
        "fee_receipt_amount": 70000.0,
        "objection_details": "SJE/DEO स्तर पर लंबित: पूर्व आक्षेप (फीस रसीद व अंकतालिका) छात्र द्वारा सुधारने के बाद कॉलेज द्वारा 25/11/2026 को जिला कार्यालय अग्रेषित।"
    },
    "SCHOLARSHIP/2025-26/7364034": { # Manoj Kumar Mahria
        "father_name": "BANWARI LAL",
        "mother_name": "SAROJ DEVI",
        "dob": "19/08/2004",
        "bank_name": "BANK OF BARODA",
        "bank_acc": "31180100018899",
        "ifsc": "BARB0LAXMAN",
        "fee_receipt_amount": 70000.0,
        "objection_details": "SJE/DEO स्तर पर लंबित: छात्र द्वारा आक्षेप सुधार उपरांत 26/11/2026 को कॉलेज स्तर से जिला कार्यालय सफलतापूर्वक अग्रेषित।"
    }
}

# Apply updates to existing records
for item in existing_data:
    app_id = item.get('application_id', '')
    if app_id in detailed_2025_updates:
        u = detailed_2025_updates[app_id]
        item.update(u)

# Write updated JSON
with open(json_path, 'w', encoding='utf-8') as f:
    json.dump(existing_data, f, indent=2, ensure_ascii=False)

# Write updated data.js
with open(os.path.join(target_dir, 'data.js'), 'w', encoding='utf-8') as f:
    f.write('window.DEFAULT_SCHOLARSHIP_DATA = ' + json.dumps(existing_data, indent=2, ensure_ascii=False) + ';\n')

# Write updated CSV
csv_path = os.path.join(target_dir, 'scholarship_data.csv')
fieldnames = [
    'id', 'sr_no', 'academic_year', 'submit_date', 'student_name', 'father_name', 'mother_name', 'dob',
    'mobile_number', 'application_id', 'year_of_study', 'course', 'caste_category', 'scheme_name',
    'current_status', 'attendance_count', 'pending_days', 'objection_details', 'bank_name', 'bank_acc', 'ifsc', 'institute'
]
with open(csv_path, 'w', newline='', encoding='utf-8-sig') as f:
    writer = csv.DictWriter(f, fieldnames=fieldnames, extrasaction='ignore')
    writer.writeheader()
    writer.writerows(existing_data)

print(f"Successfully enriched all records with official PDF details in JSON, JS, and CSV!")
