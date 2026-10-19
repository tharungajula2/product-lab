---
id: the-product-studio
name: The Product Studio
order: 11
landmark: "A glass workshop with whiteboards for walls and a roadmap mural"
colour: "#F4A261"
summary: "The product manager's craft for internal tools: finding the real problem, writing it down, prioritising, shipping, measuring and getting people to actually use it."
links: [the-engine-room, the-treasury, the-tax-house, the-courthouse, the-gate, the-harbour]
---

## The role

**In one line:** an operations, finance and compliance product manager turns messy internal problems into tools and processes that make the company faster, cheaper and safer, and proves it with numbers.

| Part of the job | What it looks like at Mizan |
|---|---|
| Own the efficiency roadmap | A ranked list of bottlenecks across ops, finance and business |
| Turn pain into problem statements | "Finance spends 3 days a month matching BNPL settlements by hand" |
| Write PRDs and success metrics | What we build, why, and how we'll know it worked |
| Ship with engineering and design | Internal tools, automation, integrations |
| Work with finance | Billing, payments, reconciliation, invoicing, tax, audit |
| Keep products compliant | Data protection and health rules in each country |
| Support market launches | Localise ops, finance and compliance processes |
| Track KPIs | Turnaround time, cost per transaction, error rate, manual effort saved |
| Manage stakeholders | Ops, finance, business, leadership |
| Drive adoption | Make sure new tools are actually used |

**Key terms**
- **Internal tools:** software used by staff, not customers (dispatch dashboards, reconciliation tools, licence trackers)
- **Stakeholder:** anyone affected by or with a say in the work

## Finding the real problem

**In one line:** people bring solutions ("we need a new dashboard"); the job is to find the problem underneath.

| Technique | How |
|---|---|
| Shadowing | Sit with a dispatcher or accountant for a day; watch the real work |
| Process mapping | Draw every step, hand-off and tool of a process (see the order-to-care flow) |
| Five whys | Ask "why" until you reach the root cause |
| Data first | Measure how often and how costly the problem is |
| Time and motion | Count minutes spent on each manual step |

**A good problem statement** names who, what, how often, and the cost:

> "Each month, two finance analysts spend about 30 hours matching card and BNPL settlements to orders in spreadsheets. Unmatched items average 4% of volume and delay month-end close by 3 days." *(illustrative)*

## The PRD

**In one line:** a product requirements document is the single written source of truth for what will be built and why.

| Section | What goes in it |
|---|---|
| Problem | The problem statement and evidence |
| Goals and non-goals | What success is, and what is deliberately out of scope |
| Users | Who uses the tool and their workflow |
| Requirements | What the tool must do, as user stories with acceptance criteria |
| Business rules | Exact rules, such as matching logic or tax codes |
| Data and integrations | Systems it reads from and writes to |
| Compliance | Data, audit and regulatory requirements |
| Success metrics | Baseline today and target |
| Rollout | Pilot, training, launch, support |
| Risks and open questions | What could go wrong; what is still undecided |

**User story format:** "As a finance analyst, I want unmatched settlements listed with a suggested match, so that I can clear them in minutes."
**Acceptance criteria:** the testable conditions that prove the story is done.

## Prioritisation

**In one line:** there will always be more problems than engineers; rank by impact against effort, ruthlessly.

| Method | How it works |
|---|---|
| Impact vs effort | Quick wins (high impact, low effort) first |
| RICE | Reach × Impact × Confidence ÷ Effort |
| Cost of delay | What each week of waiting costs the business |
| Risk and compliance first | Legal deadlines (such as e-invoicing go-live) jump the queue |

**Worked example (illustrative):**

| Idea | Hours saved a month | Effort (weeks) | Notes | Rank |
|---|---|---|---|---|
| Licence expiry blocks scheduling | Prevents serious compliance risk | 2 | Regulatory | 1 |
| Automated settlement matching | 30 | 4 | Faster close | 2 |
| Auto-assign nearest nurse | 60 | 8 | Bigger, higher impact | 3 |
| New ops dashboard colours | 0 | 1 | No measured problem | Not now |

## Automation, internal tools and integrations

| Pattern | Example |
|---|---|
| Replace spreadsheets with a system | Licence register, settlement matching |
| Integrate systems instead of retyping | Lab results straight into the app; ERP to accounting |
| Rules engines | Tax codes by service and country |
| Alerts and queues | "Sample not at lab after 4 hours" goes to an operations queue |
| Self-service | Customers reschedule in the app instead of calling support |
| Workflow tools | Approvals for refunds, ads, price changes |

**Build, buy or configure:** many needs are met by configuring existing tools (ERP, accounting, workflow software) rather than building from scratch. The product manager decides which, by cost, speed and fit.

## KPIs and measuring impact

**In one line:** define the metric and its baseline before building, so the gain can be proven afterwards.

| KPI | Formula | Example target (illustrative) |
|---|---|---|
| Turnaround time | Collection to result, median hours | 24 → 18 hours |
| Cost per transaction | Processing cost ÷ transactions | Down 20% |
| Error rate | Errors ÷ transactions | Under 0.5% |
| Manual effort saved | Hours before − hours after | 30 hours a month |
| Adoption | Active users of the tool ÷ intended users | 90% in 60 days |

**Leading vs lagging:** adoption is a leading signal (early); cost savings are lagging (later). Track both.

## Stakeholders and communication

| Practice | How |
|---|---|
| Stakeholder map | Who decides, who is consulted, who is informed |
| Expectation setting | What will and won't ship, and when |
| Regular updates | A short weekly note: done, next, risks, decisions needed |
| Leadership reviews | One page: problem, progress, metrics, asks |
| Decision logs | Record decisions and why, so they aren't reopened |
| Saying no | Explain with priorities and data, offer an alternative |

## Adoption and change management

**In one line:** a tool nobody uses saves nothing; adoption is part of the product.

| Step | What it involves |
|---|---|
| Involve users early | Users help design and test |
| Pilot | One team or one city first |
| Train | Short guides and live sessions |
| Champions | A respected user in each team who helps others |
| Remove the old way | Switch off the spreadsheet once the tool works |
| Listen and iterate | Feedback channel; quick fixes in the first weeks |
| Measure use | Track logins and tasks done in the tool |

## The craft, summarised

| Habit | Why |
|---|---|
| Watch the work before designing | Real problems hide in hand-offs |
| Write it down | PRDs end arguments and align teams |
| Measure before and after | Proves value and earns trust |
| Compliance by design | Cheaper than fixing it later |
| Ship small, then improve | Learn quickly, reduce risk |
