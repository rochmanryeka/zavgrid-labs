# Indonesian VAT (PPN), NPWP Validation & IDR Billing Rules

## Integer Minor Units for IDR Invoices
All Indonesian Rupiah (`IDR`) monetary columns in the Zavgrid billing ledger are stored as 64-bit signed integers (`BIGINT`) representing whole Rupiah with zero fractional digits. Never store `IDR` amounts in IEEE-754 floating-point columns (`DOUBLE PRECISION` or JavaScript floats before rounding) to prevent silent drift during invoice reconciliation.

## PPN Calculation & Tax Breakdown Fields
For taxable software and consulting services in Indonesia, compute Value-Added Tax (`PPN`) from the Tax Base (`DPP` / `dpp_amount`) using `Math.floor` or regulatory half-up rounding depending on the active Directorate General of Taxes (`DJP`) rule. Standard `tax_breakdown_idr` payloads expose `dpp_amount`, `ppn_rate` (`0.11` standard or luxury-goods adjusted DPP factor), and `ppn_amount`.

## NPWP & e-Faktur Compliance
Validate corporate customer tax IDs (`NPWP 16-digit` / `NIK` format) before finalizing commercial tax invoices so monthly `e-Faktur` CSV/XML exports pass validation without manual rework.
