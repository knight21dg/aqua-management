# AquaFlow engineering documentation

Built from the two source PDFs in the parent folder (PRD and developer document, 23 Nov 2026). **Scope: the basic software; AI and IoT are deferred.** Status: **draft for review**; designs are not approved yet.

## Read first

1. The PRD puts 56 in-scope requirements in the first 4 weeks. The plan needs re-baselining.
2. The riskiest areas are offline sync, double-counted cost, and money data on workers' phones.
3. [Architecture](01-principal/architecture.md) and [tech stack](01-principal/tech-stack.md) define what is being built.

## Map

| Level | Question it answers | Documents |
|---|---|---|
| Analysis | What do the sources say, and where do they break? | [Gap register](00-analysis/gap-register.md) |
| Principal | Why this shape, what are the risks and decisions? | [Architecture](01-principal/architecture.md) · [Tech stack](01-principal/tech-stack.md) · [Decisions](01-principal/decisions.md) |
| Staff | How do the systems work? | [Offline sync](02-staff/offline-sync.md) · [Data model](02-staff/data-model.md) · [Money and calculations](02-staff/money-and-calculations.md) · [Security and tenancy](02-staff/security-and-tenancy.md) · [Alerts and operations](02-staff/alerts-and-operations.md) · [Web dashboard](02-staff/web-dashboard.md) |
| Senior | What do we build, in what order, to what standard? | [Implementation guide](03-senior/implementation-guide.md) · [Delivery plan](03-senior/delivery-plan.md) · [Status](03-senior/status.md) · [AI and MCP guide](03-senior/ai-and-mcp-guide.md) · [Application flow](03-senior/application-flow.md) · [Traceability](03-senior/traceability.md) |

## Who reads what

- **Product owner:** this page, gap register, architecture §2, §12–13, delivery plan.
- **Technical lead:** everything under principal and staff.
- **Developer:** implementation guide, then the staff document for the module.
- **QA:** traceability, testing section, required sync tests.
- **Domain adviser:** money and calculations, alert limits.

## Rules for changing these documents

The PRD says what; these say how. A change in scope updates the PRD first. A significant technical choice gets a decision record. Mark items **proposed** or **open** until signed.
