---
id: the-tax-house
name: The Tax House
order: 9
landmark: "A stone archive with a clock tower that strikes at every filing deadline"
colour: "#6C757D"
summary: "The taxes a Gulf and India business meets: VAT, GST, Zakat, corporate tax and e-invoicing, plus what auditors check."
links: [the-treasury, the-courthouse, the-harbour, the-product-studio]
---

## Tax on one page

**In one line:** every sale may carry an indirect tax (VAT or GST) that Mizan collects for the government, and the company itself pays tax on profit (corporate tax, or Zakat in Saudi Arabia).

| Country | Indirect tax | Tax on the company | E-invoicing |
|---|---|---|---|
| UAE | VAT 5% (since 2018) | Corporate tax 9% on profit above AED 375,000 (since 2023) | Phased mandate from 1 January 2027 |
| Saudi Arabia | VAT 15% | Zakat (Saudi and GCC owners), income tax (foreign owners) | Live (Fatoora), integration in waves since 2023 |
| Qatar | No VAT in force as of mid-2026 (announced but not implemented) | Corporate income tax on foreign-owned shares | Not applicable to VAT |
| Kuwait | No VAT; not in the 2026–2030 fiscal plan | Taxes on foreign companies | Not applicable to VAT |
| India | GST (rates by item and service) | Corporate income tax | Live for larger B2B sellers |

**Key terms**
- **Indirect tax:** a tax charged on sales and paid by the customer; the business collects and passes it on
- **Output tax:** VAT or GST charged on sales
- **Input tax:** VAT or GST paid on purchases, which can usually be deducted
- **Return:** the periodic filing that settles output minus input tax
- **Zero-rated vs exempt:** zero-rated means 0% tax but input tax can still be reclaimed; exempt means no tax and usually no reclaim

## VAT in the UAE

| Point | What to know |
|---|---|
| Standard rate | 5% |
| Healthcare | Preventive and basic healthcare services can be zero-rated; many wellness and cosmetic services are standard-rated. Each service must be classified |
| Goods | Supplements are generally standard-rated; some approved medicines are zero-rated |
| Registration | Mandatory above a revenue threshold |
| Returns | Usually quarterly, filed with the Federal Tax Authority |
| Corporate tax | 9% on taxable profit above AED 375,000; free zones have special rules |

**Why classification matters:** a booking system that tags every service with the right tax code avoids under-charging (the company pays the gap) or over-charging (customers pay too much).

## VAT and Zakat in Saudi Arabia

| Point | What to know |
|---|---|
| VAT rate | 15% |
| Regulator | ZATCA (Zakat, Tax and Customs Authority) |
| Zakat | An Islamic levy, 2.5% on the "zakat base" (roughly the company's net worth), for Saudi and GCC-owned companies |
| Income tax | 20% on the foreign-owned share of profit |
| Healthcare | Treatment of health services varies; each service needs a tax classification |
| Fatoora (e-invoicing) | Phase 1 (since December 2021): issue invoices electronically. Phase 2 (since 2023, in waves): connect systems to ZATCA's platform, which clears or receives each invoice |

## GST in India

| Point | What to know |
|---|---|
| What it is | Goods and Services Tax, charged on most supplies |
| Healthcare | Healthcare services by clinical establishments and qualified professionals are largely exempt |
| Technology and support services | Typically taxed at the standard services rate |
| Goods | Each product has its own rate by its code (HSN code) |
| Cross-border services | Services from the Bengaluru team to the Dubai company may count as exports, with their own rules |
| E-invoicing | Required for B2B invoices above a turnover threshold, through the government's Invoice Registration Portal |

## E-invoicing

**In one line:** instead of PDFs, invoices are created as structured data, checked or reported to the tax authority, and given a unique ID or QR code.

| Step | Saudi Arabia (Fatoora) | UAE (from 2027) |
|---|---|---|
| Format | Structured XML with a QR code | Structured XML |
| Who connects | The company's own system, integrated with ZATCA | Through an Accredited Service Provider (ASP) |
| B2B vs B2C | B2B invoices cleared in real time; B2C reported within 24 hours | Phase 1: revenue of AED 50 million or more, live 1 January 2027 (ASP appointed by 30 October 2026). Phase 2: smaller businesses, 1 July 2027. Government: 1 October 2027 |

**The product lesson:** e-invoicing is an integration project between the billing system, the ERP and the tax authority, with hard legal deadlines. It is typical work for an operations and finance product manager.

## Group structure and transfer pricing

| Idea | Plain meaning |
|---|---|
| Group | Separate legal companies per country, owned by a parent |
| Intercompany charges | One group company billing another, such as the Bengaluru tech team billing Dubai |
| Transfer pricing | Those charges must be at fair market prices ("arm's length"), documented for tax authorities |

## Audit and controls

**In one line:** auditors check that the numbers are true and that the processes behind them are controlled.

| Audit | What it checks |
|---|---|
| Statutory audit | Annual financial statements, required by law |
| Tax audit | Correct tax charged, filed and paid |
| Internal audit | Whether internal processes and controls work |
| Clinical and regulatory audits | Covered in The Courthouse |

| Control | Example |
|---|---|
| Audit trail | Every change to an invoice or price is logged with who and when |
| Segregation of duties | The person who approves a refund is not the person who requests it |
| Approval limits | Refunds above a set amount need a manager |
| Document retention | Invoices and records kept for the legally required years |
| Reconciliations | Signed off monthly |

**Tax is not legal or financial advice here:** rates and rules change, so a real company checks with its tax advisers and the official authority websites.
