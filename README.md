# Global South Sovereign & Macro Risk MCP

Screen sovereign debt, FX volatility, CPI inflation, reserve adequacy, and political stability across Global South economies in a single deterministic JSON/MCP call powered by **World Bank Open Data APIs**.

Designed for AI research agents, autonomous workflows (n8n, Make, Claude Desktop, Cursor), and emerging-market analysts who want pre-scored country risk profiles without writing multi-indicator API boilerplate.

## Metrics Covered
* **External & Sovereign Debt:** External debt stocks (% of GNI) and debt service ratios.
* **Inflation & Monetary Pressure:** Consumer Price Index (CPI annual %) and real interest rate signals.
* **External Liquidity & Reserves:** Total reserves in months of imports and current account balance (% of GDP).
* **Governance & Stability:** World Bank Worldwide Governance Indicators (Political Stability & Absence of Violence).

## Quick MCP Setup (Claude Desktop / Cursor)

```json
{
  "mcpServers": {
    "global-south-macro-risk": {
      "url": "[https://mcp.apify.com/?actors=honey_branchlet/global-south-macro-risk-mcp](https://mcp.apify.com/?actors=honey_branchlet/global-south-macro-risk-mcp)",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_API_TOKEN"
      }
    }
  }
}
```

## Example Input

```json
{
  "countries": ["BRA", "IND", "NGA", "VNM", "ZAF"]
}
```

## Example Output

```json
{
  "countryCode": "VNM",
  "countryName": "Vietnam",
  "cpiInflationPct": 3.63,
  "reservesMonthsOfImports": 3.4,
  "externalDebtPctGni": 34.8,
  "riskSignals": [
    "Contained CPI inflation (3.63%)",
    "Moderate external debt burden"
  ],
  "macroRiskTier": "Low-Moderate"
}
```

## Pricing & Attribution
* **Pay-Per-Event:** `$0.015` per country record returned (first **15 records free** per run).
* **Data Source:** World Bank Open Data API (CC BY 4.0). Indicators reflect the latest available official annual observation per series.

---

## Related Global South MCP Tools

* **[Global South Multi-Origin Landed Cost & Preferential Tariff MCP](https://apify.com/honey_branchlet/global-south-landed-cost-mcp)** — Batch UK/US tariff, preferential duty, and VAT comparison across Global South supplier markets.
* **[Global South Sovereign & Macro Risk MCP](https://apify.com/honey_branchlet/global-south-macro-risk-mcp)** — Sovereign debt, FX volatility, CPI inflation, and reserve adequacy screening via World Bank APIs.
* **[Global South Trade, Logistics & Currency Exposure MCP](https://apify.com/honey_branchlet/global-south-trade-logistics-mcp)** — Logistics Performance Index (LPI), customs readiness, trade openness, and FX exposure metrics.
