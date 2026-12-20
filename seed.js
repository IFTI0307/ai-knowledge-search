const fs = require("fs");
const path = require("path");

const docs = {
  "remote-work-policy.md": `---
title: Remote Work Policy
source: Slack
updated: Today
department: HR
---
Our remote work policy allows employees to work from home up to 3 days per week. It is designed to support flexibility while maintaining productivity, collaboration, and alignment with our company goals.

Team leads should coordinate in-office days for better collaboration, so that the whole team is in the office on the same days.

All remote work must be pre-approved by your manager. To request remote work, message your manager with the days you want, and they will confirm in the HR system.

Employees are responsible for maintaining a productive home workspace with a reliable internet connection and a quiet area for calls.`,

  "employee-handbook.md": `---
title: Employee Handbook
source: Notion
updated: Updated 3 days ago
department: HR
---
Work Arrangements: Remote work must be pre-approved by your manager and is subject to role requirements. Some roles, such as hardware support and facilities, cannot be done remotely.

Equipment: The company provides a laptop, monitor, keyboard, and headset to every employee. Remote employees can also claim a one-time home office stipend of 300 USD for a desk or chair.

Leave: Employees receive 18 days of annual leave and 10 days of paid sick leave per year. Leave requests are submitted through the HR portal at least one week in advance.

Performance: Performance is reviewed twice a year. Reviews are based on OKR progress, peer feedback, and manager assessment.`,

  "workplace-guidelines.md": `---
title: Workplace Guidelines.pdf
source: Google Drive
updated: Updated 1 week ago
department: Operations
---
Core hours for remote employees are 10:00 AM to 3:00 PM in their local time. During core hours employees must be reachable on Slack and available for meetings.

In-office expectations: Employees are expected in the office at least 2 days per week, on the days chosen by their team lead. Tuesday and Thursday are the default team days.

Performance measured remotely: Remote employees are measured by outcomes, not hours. Managers track OKR progress, delivery against deadlines, and quality of work in weekly one-on-one meetings.

Equipment provided: laptop, monitor, keyboard, headset, and access to the VPN. Broken or lost equipment must be reported to IT within 24 hours.`,

  "budget-approval-process.md": `---
title: Budget Approval Process
source: Notion
updated: Updated 2 weeks ago
department: Finance
---
To request budget approval, submit a Budget Request form in the Finance portal. Include the amount, the business reason, and the expected return.

Approval levels: Requests under 1,000 USD are approved by your manager. Requests from 1,000 to 10,000 USD need department head approval. Requests above 10,000 USD need approval from the Finance Director.

Finance replies within 5 business days. Approved budgets are released at the start of the next month. Unused budget does not roll over to the next quarter.`,

  "analytics-tools.md": `---
title: Analytics Tools Wiki
source: Wikis
updated: Updated 1 month ago
department: Product
---
We use Google Analytics 4 for website traffic and Mixpanel for product analytics such as funnels and retention.

Dashboards are built in Looker Studio and shared in the #analytics Slack channel. Raw data lives in BigQuery, and data requests go through the Data Team.

To get access to any analytics tool, open an IT ticket and ask your manager to approve it.`,

  "okr-process.md": `---
title: OKR Process Guide
source: Docs
updated: Updated 2 weeks ago
department: Strategy
---
We set OKRs (Objectives and Key Results) every quarter. Each team writes 3 objectives with up to 4 key results each.

Timeline: Drafts are due in the last week of the previous quarter. Leadership reviews them, and final OKRs are published in the OKR tracker on the first Monday of the quarter.

Check-ins: Teams update key result progress every Friday. A mid-quarter review happens in week 6, and a final scoring happens in the last week of the quarter. A score of 0.7 is considered a success.`,

  "it-security-policy.md": `---
title: IT Security Policy
source: Docs
updated: Updated 5 days ago
department: IT
---
All employees must use multi-factor authentication on company accounts and must use the company VPN when working remotely on public Wi-Fi.

Passwords must be at least 14 characters and are managed with the company password manager. Never share passwords over Slack or email.

Report lost devices or suspected phishing emails to security@acme.com immediately. Company laptops use full-disk encryption and must be locked when unattended.`,
};

fs.mkdirSync("data", { recursive: true });
for (const [name, content] of Object.entries(docs)) {
  fs.writeFileSync(path.join("data", name), content.trim() + "\n");
}
console.log("✅ Created " + Object.keys(docs).length + " docs in /data");