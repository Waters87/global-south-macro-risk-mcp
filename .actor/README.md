# Global South Sovereign Debt, FX & Macro Risk MCP

Query sovereign debt, foreign exchange reserve coverage, CPI inflation, current account balance, and real GDP growth across emerging and Global South economies using official **World Bank Open Data APIs**. Built for **Model Context Protocol (MCP)** agents, supply-chain risk teams, and macro research pipelines.

## Key Features

- **Official Sovereign & Macro Indicators:** Pulls the latest reported figures across a configurable multi-year lookback window from World Bank Open Data (`NY.GDP.MKTP.KD.ZG`, `FP.CPI.TOTL.ZG`, `BN.CAB.XOKA.GD.ZS`, `DT.DOD.DECT.GN.ZS`, `FI.RES.TOTL.CD`, `FI.RES.TOTL.MO`, `NY.GDP.MKTP.CD`).
- **Composite Vulnerability Scoring & Ranking:** Calculates a `0–100` `macroVulnerabilityScore` (`Low`, `Moderate`, or `Elevated` tier), surfaces threshold flags in `riskSignals`, and ranks countries by macro stability (`stabilityRank`).
- **Batch Multi-Country Execution:** Runs up to **40 countries** (`ISO-2` or `ISO-3` codes) in a single lightweight run at **128 MB RAM** with no browser or proxy overhead.
- **MCP-Ready Output:** Writes structured JSON records to the default dataset for use with MCP clients and research workflows.

## Input Parameters

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `countryCodes` | `string[]` | `["IN", "BR", "ZA", "KE", "VN", "NG", "ID", "MX"]` | List of ISO-2 or ISO-3 country codes (up to 40 per run). |
| `lookbackYears` | `integer` | `3` | Number of years to look back for the latest reported official figure. |
| `includeImfWEO` | `boolean` | `true` | Include IMF World Economic Outlook context when available. |

## Sample Output

```json
{
  "iso3": "IND",
  "countryName": "India",
  "gdpGrowthPct": 7.57,
  "gdpGrowthYear": 2025,
  "inflationCpiPct": 2.4,
  "inflationYear": 2025,
  "currentAccountPctGdp": -0.51,
  "currentAccountYear": 2025,
  "externalDebtPctGni": 19.54,
  "externalDebtYear": 2025,
  "fxReservesUsd": 700073798240.7,
  "reservesMonthsImports": 7.85,
  "reservesYear": 2025,
  "gdpCurrentUsd": 3956067115771.63,
  "macroVulnerabilityScore": 17,
  "macroVulnerabilityTier": "Low",
  "stabilityRank": 1,
  "riskSignals": [
    "Strong GDP growth buffer (+7.57%)",
    "Healthy FX reserve import cover (7.85 months)"
  ],
  "sources": [
    "World Bank Open Data API"
  ]
}
