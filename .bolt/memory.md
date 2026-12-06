# Project memory

## Product intent & audience

- WhatsApp-related operations panel with quick-test simulations: a testing/simulation dashboard where messages drive cart building and payment flows (branded SilverServe).
- Three-panel desktop workflow collapsing to stacked vertical layout on mobile/tablet.
- Human-in-the-loop safety flows: caregiver approval for large orders and emergency human escalation.

## Brand personality & voice

- Production-grade, polished, non-cookie-cutter UI (see `.bolt/prompt`).
- Utility-oriented but aesthetically refined; care-oriented, trust-signaling for elderly-support domain.

## Visual design & UX direction

- Three-column flexbox layout (not CSS grid) with draggable grip-handle dividers (lucide-react grip icon) for live resize.
- Column width constraints: min 20%, max 60% of viewport; widths persisted in localStorage and restored on reload.
- Mobile/tablet: columns stack; dividers hidden.
- Quick-test chips: responsive grid (3 cols wide, 1 col narrow) with auto-wrapping text; cards grow to fit content — no truncation/clipping. Four chips including a red "I want to talk to a human" escalation chip.
- Order Summary Card rendered as a WhatsApp chat bubble; compact ✕ remove buttons; totals recalc instantly on removal.
- Caregiver approval: amber "Approval Needed" card with ✅ Approve / ❌ Decline buttons.
- Human escalation: high-contrast red "Human Care & Emergency Support" card with live specialist (Priya Sharma), "Caregiver Rohan has been alerted" notice, Call Specialist and Emergency 112 buttons.
- Center Inspector includes a Human-in-the-Loop Audit Trail box (`APPROVED_BY_CAREGIVER`, escalations).
- UPI QR card includes a green "Simulate NPCI Payment Callback" button (no automatic timeout).
- Stack: Vite + React (JSX), Tailwind, lucide-react, `@/` alias → `src/`; custom hook for resizable columns.

## Decisions, constraints & rationale

- **Whole Rupees Only (hard rule): never divide price/mrp by 100 in the frontend; display as `₹${Math.round(Number(product.price))}`.**
- **Expense ledger is per-item categorized (hard rule):** each cart item's category is assigned at add-to-cart time — `routeTag === 'RAPIDO_ONDC_ADAPTER'` → Mobility; name matching /bp|blood pressure|monitor|medicine|tablet|strip|diabetes|glucometer|thermometer|pharmacy|syrup|capsule|bandage|first aid/i → Medical; else Groceries. On payment completion, aggregate each item's price × qty into its category (Groceries/Medical/Mobility) in the localStorage expense ledger — never a single bucket for the whole order.
- Payment completion is explicitly user-triggered (no automatic timeout); the NPCI simulation button completes payment (order confirms, cart clears, receipt logged to ledger per-item, "Payment received" bubble). Caregiver approval only unlocks the QR.
- Cart persists across messages; clears only via NPCI button, explicit "Clear Cart", or caregiver decline.
- ₹2,000 caregiver-approval guard runs on every cart change: dropping to ≤ ₹2,000 auto-switches to UPI QR flow.
- Approve logs `APPROVED_BY_CAREGIVER`, flips policy to caregiver override, unlocks QR; Decline cancels order and clears cart.
- Escalation triggers: header button, red quick-test chip, or keywords "human", "person", "help", "madad"; every escalation logged in audit trail.
- Flexbox over grid for drag-resize; localStorage for layout persistence (no backend).
- No extra UI/icon packages beyond lucide-react. Ledger change was a minimal diff confined to App.tsx (in-file type extension with optional `category` on cart items).

## Open questions & assumptions

- Chip-grid breakpoint values ("3 cols / 1 col") not confirmed.
- Layout persistence is per-device (localStorage); per-user persistence unclear.
- No documented design tokens/palette; Tailwind defaults plus ad-hoc choices.
- Real NPCI integration out of scope; simulation-only button.
- Caregiver threshold edge cases not yet specified.
- Decline flow UX beyond cancel + cart clear not specified.
- Specialist/alert names (Priya Sharma, Rohan) are hardcoded simulation data.
- Category assignment relies on name regex and routeTag only; ambiguous item names (e.g. "monitor") may misclassify — no user override mechanism for category yet.