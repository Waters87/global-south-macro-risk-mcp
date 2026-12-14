import { Actor, log } from 'apify';

const PPE_EVENT_NAME = 'macro_country_record';
const FREE_TRIAL_MAX_RECORDS = 15;
const CONCURRENCY_LIMIT = 6;
const REQUEST_TIMEOUT_MS = 10000;

const ISO2_TO_ISO3 = {
    AE: 'ARE', AR: 'ARG', BD: 'BGD', BO: 'BOL', BR: 'BRA', BW: 'BWA',
    CL: 'CHL', CN: 'CHN', CO: 'COL', CR: 'CRI', DO: 'DOM', DZ: 'DZA',
    EC: 'ECU', EG: 'EGY', ET: 'ETH', GH: 'GHA', GT: 'GTM', HN: 'HND',
    ID: 'IDN', IN: 'IND', JM: 'JAM', JO: 'JOR', KE: 'KEN', KH: 'KHM',
    LA: 'LAO', LK: 'LKA', MA: 'MAR', MM: 'MMR', MN: 'MNG', MU: 'MUS',
    MX: 'MEX', MY: 'MYS', MZ: 'MOZ', NA: 'NAM', NG: 'NGA', NP: 'NPL',
    OM: 'OMN', PA: 'PAN', PE: 'PER', PH: 'PHL', PK: 'PAK', PY: 'PRY',
    QA: 'QAT', RW: 'RWA', SA: 'SAU', SN: 'SEN', SV: 'SLV', TH: 'THA',
    TN: 'TUN', TR: 'TUR', TZ: 'TZA', UG: 'UGA', UY: 'URY', UZ: 'UZB',
    VN: 'VNM', ZA: 'ZAF', ZM: 'ZMB', ZW: 'ZWE',
};

const WB_INDICATORS = {
    gdpGrowthPct: 'NY.GDP.MKTP.KD.ZG',
    inflationCpiPct: 'FP.CPI.TOTL.ZG',
    currentAccountPctGdp: 'BN.CAB.XOKA.GD.ZS',
    externalDebtPctGni: 'DT.DOD.DECT.GN.ZS',
    fxReservesUsd: 'FI.RES.TOTL.CD',
    reservesMonthsImports: 'FI.RES.TOTL.MO',
    gdpCurrentUsd: 'NY.GDP.MKTP.CD',
};

function normalizeIso3(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (clean.length === 3 && /^[A-Z]{3}$/.test(clean)) return clean;
    if (clean.length === 2 && ISO2_TO_ISO3[clean]) return ISO2_TO_ISO3[clean];
    return null;
}

async function fetchJsonWithTimeout(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: { Accept: 'application/json', 'User-Agent': 'Apify-GlobalSouthMacroMCP/1.0' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

async function fetchWorldBankIndicator(iso3, indicatorCode, lookbackYears) {
    const currentYear = new Date().getUTCFullYear();
    const startYear = currentYear - lookbackYears;
    const url = `https://api.worldbank.org/v2/country/${iso3}/indicator/${indicatorCode}?format=json&date=${startYear}:${currentYear}&per_page=20`;
    const payload = await fetchJsonWithTimeout(url);
    if (!Array.isArray(payload) || !Array.isArray(payload[1])) return null;

    const validEntry = payload[1].find((row) => row && row.value !== null && row.value !== undefined);
    if (!validEntry) return null;

    return {
        countryName: validEntry.country?.value || iso3,
        year: Number(validEntry.date),
        value: Number(Number(validEntry.value).toFixed(2)),
    };
}

async function fetchImfWeoForecast(iso3, indicatorCode) {
    const url = `https://www.imf.org/external/datamapper/api/v1/${indicatorCode}/${iso3}`;
    const payload = await fetchJsonWithTimeout(url);
    const series = payload?.values?.[indicatorCode]?.[iso3];
    if (!series || typeof series !== 'object') return null;

    const currentYear = new Date().getUTCFullYear();
    const targetYears = [String(currentYear), String(currentYear + 1)];
    const out = {};
    for (const yr of targetYears) {
        if (series[yr] !== undefined && series[yr] !== null) {
            out[yr] = Number(Number(series[yr]).toFixed(2));
        }
    }
    return Object.keys(out).length > 0 ? out : null;
}

function computeMacroRiskScore(metrics) {
    let score = 50;
    const flags = [];

    if (typeof metrics.inflationCpiPct === 'number') {
        if (metrics.inflationCpiPct > 15) {
            score += 20;
            flags.push('Elevated CPI inflation (>15%)');
        } else if (metrics.inflationCpiPct > 7) {
            score += 10;
            flags.push('Above-target CPI inflation (>7%)');
        } else if (metrics.inflationCpiPct <= 4) {
            score -= 8;
        }
    }

    if (typeof metrics.reservesMonthsImports === 'number') {
        if (metrics.reservesMonthsImports < 3) {
            score += 20;
            flags.push('Low FX reserve cover (<3 months imports)');
        } else if (metrics.reservesMonthsImports >= 6) {
            score -= 10;
            flags.push('Strong FX reserve buffer (>=6 months imports)');
        }
    }

    if (typeof metrics.externalDebtPctGni === 'number') {
        if (metrics.externalDebtPctGni > 70) {
            score += 15;
            flags.push('High external debt-to-GNI (>70%)');
        } else if (metrics.externalDebtPctGni < 35) {
            score -= 7;
        }
    }

    if (typeof metrics.currentAccountPctGdp === 'number') {
        if (metrics.currentAccountPctGdp < -5) {
            score += 12;
            flags.push('Wide current-account deficit (<-5% GDP)');
        } else if (metrics.currentAccountPctGdp > 1) {
            score -= 6;
        }
    }

    if (typeof metrics.gdpGrowthPct === 'number') {
        if (metrics.gdpGrowthPct >= 5) {
            score -= 8;
            flags.push('High real GDP expansion (>=5%)');
        } else if (metrics.gdpGrowthPct < 1) {
            score += 10;
            flags.push('Sub-1% GDP growth');
        }
    }

    const bounded = Math.max(0, Math.min(100, Math.round(score)));
    const tier = bounded >= 65 ? 'Elevated' : bounded >= 40 ? 'Moderate' : 'Low';
    return { macroVulnerabilityScore: bounded, macroVulnerabilityTier: tier, riskSignals: flags };
}

async function processCountry(rawCode, lookbackYears, includeImfProjections) {
    const iso3 = normalizeIso3(rawCode);
    if (!iso3) {
        log.warning(`Country skipped (not charged): unrecognized code "${rawCode}"`);
        return null;
    }

    const wbEntries = await Promise.all(
        Object.entries(WB_INDICATORS).map(async ([key, code]) => {
            try {
                const res = await fetchWorldBankIndicator(iso3, code, lookbackYears);
                return [key, res];
            } catch {
                return [key, null];
            }
        }),
    );

    const wbMap = Object.fromEntries(wbEntries);
    const hasAnyWbData = Object.values(wbMap).some((v) => v !== null);
    if (!hasAnyWbData) {
        log.warning(`Country skipped (not charged): no World Bank data returned for ${iso3}`);
        return null;
    }

    const countryName = Object.values(wbMap).find((v) => v?.countryName)?.countryName || iso3;
    const metrics = {
        gdpGrowthPct: wbMap.gdpGrowthPct?.value ?? null,
        gdpGrowthYear: wbMap.gdpGrowthPct?.year ?? null,
        inflationCpiPct: wbMap.inflationCpiPct?.value ?? null,
        inflationYear: wbMap.inflationCpiPct?.year ?? null,
        currentAccountPctGdp: wbMap.currentAccountPctGdp?.value ?? null,
        currentAccountYear: wbMap.currentAccountPctGdp?.year ?? null,
        externalDebtPctGni: wbMap.externalDebtPctGni?.value ?? null,
        externalDebtYear: wbMap.externalDebtPctGni?.year ?? null,
        fxReservesUsd: wbMap.fxReservesUsd?.value ?? null,
        reservesMonthsImports: wbMap.reservesMonthsImports?.value ?? null,
        reservesYear: wbMap.reservesMonthsImports?.year ?? wbMap.fxReservesUsd?.year ?? null,
        gdpCurrentUsd: wbMap.gdpCurrentUsd?.value ?? null,
    };

    let imfWeoProjections = null;
    if (includeImfProjections) {
        const [gdpProj, cpiProj] = await Promise.all([
            fetchImfWeoForecast(iso3, 'NGDP_RPCH').catch(() => null),
            fetchImfWeoForecast(iso3, 'PCPIPCH').catch(() => null),
        ]);
        if (gdpProj || cpiProj) {
            imfWeoProjections = {
                realGdpGrowthPctForecast: gdpProj,
                inflationCpiPctForecast: cpiProj,
            };
        }
    }

    const risk = computeMacroRiskScore(metrics);

    return {
        iso3,
        countryName,
        ...metrics,
        imfWeoProjections,
        ...risk,
        sources: ['World Bank Open Data API v2', ...(includeImfProjections ? ['IMF DataMapper WEO API'] : [])],
    };
}

await Actor.init();

try {
    const input = (await Actor.getInput()) ?? {};
    const rawCountries = Array.isArray(input.countries) && input.countries.length > 0
        ? input.countries.slice(0, 40)
        : ['IN', 'BR', 'ZA', 'KE', 'VN', 'NG', 'ID', 'MX'];
    const lookbackYears = Math.min(5, Math.max(1, Number(input.lookbackYears) || 3));
    const includeImfProjections = input.includeImfProjections !== false;

    const isPayingUser = Boolean(Actor.getEnv().userIsPaying);
    const maxAllowed = isPayingUser ? rawCountries.length : Math.min(rawCountries.length, FREE_TRIAL_MAX_RECORDS);
    const targetList = [...new Set(rawCountries.map((c) => String(c).trim().toUpperCase()))].slice(0, maxAllowed);

    const results = [];
    for (let i = 0; i < targetList.length; i += CONCURRENCY_LIMIT) {
        const chunk = targetList.slice(i, i + CONCURRENCY_LIMIT);
        const batchOut = await Promise.all(
            chunk.map((code) => processCountry(code, lookbackYears, includeImfProjections)),
        );
        for (const row of batchOut) {
            if (row) results.push(row);
        }
    }

    results.sort((a, b) => a.macroVulnerabilityScore - b.macroVulnerabilityScore);
    results.forEach((row, idx) => {
        row.stabilityRank = idx + 1;
    });

    if (results.length > 0) {
        await Actor.pushData(results, PPE_EVENT_NAME);
    }

    log.info(`Macro risk batch complete: ${results.length} country record(s) pushed in 1 batch.`);
} finally {
    await Actor.exit();
}
