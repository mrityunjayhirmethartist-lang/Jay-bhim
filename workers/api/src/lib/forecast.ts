import { ForecastModelType, ForecastScenario, MonthlyRoyalty } from '../types';

export interface ForecastMonthData {
  month: string;
  monthLabel: string;
  isForecast: true;
  projectedNetRoyalty: number;
  projectedGrossRoyalty: number;
  lowerBound: number;
  upperBound: number;
  projectedStreams: number;
  confidenceScore: number;
  spotify: number;
  appleMusic: number;
  youtubeMusic: number;
  jioSaavn: number;
  amazonMusic: number;
  otherDSPs: number;
  projectedPayoutDate: string;
}

export interface CombinedChartPoint {
  month: string;
  monthLabel: string;
  isForecast: boolean;
  actualNet?: number;
  actualGross?: number;
  actualStreams?: number;
  forecastNet?: number;
  forecastGross?: number;
  forecastStreams?: number;
  lowerBound?: number;
  upperBound?: number;
  rangeSpan?: [number, number];
  status?: string;
  spotify?: number;
  appleMusic?: number;
  youtubeMusic?: number;
  jioSaavn?: number;
  amazonMusic?: number;
  otherDSPs?: number;
}

export interface QuarterlyForecastResult {
  available: boolean;
  unavailableReason?: string;
  quarterLabel: string;
  projectedQuarterNetTotal: number;
  projectedQuarterGrossTotal: number;
  projectedQuarterStreams: number;
  previousQuarterNetTotal: number;
  projectedQoQGrowth: number;
  projectedAvgRPM: number;
  rSquared: number;
  mape: number;
  rmse: number;
  modelType: ForecastModelType;
  scenario: ForecastScenario;
  forecastMonths: ForecastMonthData[];
  combinedChartData: CombinedChartPoint[];
}

function fitLinearRegression(yValues: number[]) {
  const n = yValues.length;
  if (n < 2) {
    return { slope: 0, intercept: yValues[0] || 0, rSquared: 0, rmse: 0, predict: () => yValues[0] || 0 };
  }
  let sumX = 0,
    sumY = 0,
    sumXY = 0,
    sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += yValues[i];
    sumXY += i * yValues[i];
    sumX2 += i * i;
  }
  const denom = n * sumX2 - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;
  const yMean = sumY / n;
  let ssTot = 0,
    ssRes = 0;
  for (let i = 0; i < n; i++) {
    const yHat = slope * i + intercept;
    ssTot += Math.pow(yValues[i] - yMean, 2);
    ssRes += Math.pow(yValues[i] - yHat, 2);
  }
  const rSquared = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;
  return {
    slope,
    intercept,
    rSquared,
    rmse: Math.sqrt(ssRes / n),
    predict: (x: number) => Math.max(0, slope * x + intercept)
  };
}

function fitPolynomialRegression(yValues: number[]) {
  const n = yValues.length;
  if (n < 3) {
    const lin = fitLinearRegression(yValues);
    return { predict: lin.predict, rSquared: lin.rSquared };
  }
  const s0 = n;
  let s1 = 0,
    s2 = 0,
    s3 = 0,
    s4 = 0,
    t0 = 0,
    t1 = 0,
    t2 = 0;
  for (let i = 0; i < n; i++) {
    const x = i,
      y = yValues[i],
      x2 = x * x;
    s1 += x;
    s2 += x2;
    s3 += x2 * x;
    s4 += x2 * x2;
    t0 += y;
    t1 += x * y;
    t2 += x2 * y;
  }
  const A = [
    [s4, s3, s2, t2],
    [s3, s2, s1, t1],
    [s2, s1, s0, t0]
  ];
  for (let i = 0; i < 3; i++) {
    let maxRow = i;
    for (let k = i + 1; k < 3; k++) {
      if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    const pivot = A[i][i];
    if (Math.abs(pivot) < 1e-12) continue;
    for (let j = i; j <= 3; j++) A[i][j] /= pivot;
    for (let k = 0; k < 3; k++) {
      if (k !== i) {
        const factor = A[k][i];
        for (let j = i; j <= 3; j++) A[k][j] -= factor * A[i][j];
      }
    }
  }
  const a = A[0][3] || 0,
    b = A[1][3] || 0,
    c = A[2][3] || 0;
  const yMean = t0 / n;
  let ssTot = 0,
    ssRes = 0;
  for (let i = 0; i < n; i++) {
    const yHat = a * i * i + b * i + c;
    ssTot += Math.pow(yValues[i] - yMean, 2);
    ssRes += Math.pow(yValues[i] - yHat, 2);
  }
  return {
    predict: (x: number) => Math.max(0, a * x * x + b * x + c),
    rSquared: ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0
  };
}

function fitHoltWinters(yValues: number[]) {
  const n = yValues.length;
  if (n < 2) {
    return { predict: () => yValues[0] || 0, alpha: 0.5, beta: 0.2, rSquared: 0, rmse: 0 };
  }
  let bestAlpha = 0.5,
    bestBeta = 0.2,
    bestMse = Infinity;
  for (const a of [0.2, 0.4, 0.6, 0.8]) {
    for (const b of [0.05, 0.1, 0.2, 0.3]) {
      let level = yValues[0],
        trend = yValues[1] - yValues[0],
        mse = 0;
      for (let t = 1; t < n; t++) {
        const err = yValues[t] - (level + trend);
        mse += err * err;
        const nextLevel = a * yValues[t] + (1 - a) * (level + trend);
        trend = b * (nextLevel - level) + (1 - b) * trend;
        level = nextLevel;
      }
      if (mse < bestMse) {
        bestMse = mse;
        bestAlpha = a;
        bestBeta = b;
      }
    }
  }
  let level = yValues[0],
    trend = yValues[1] - yValues[0];
  const inSamplePreds: number[] = [yValues[0]];
  for (let t = 1; t < n; t++) {
    inSamplePreds.push(level + trend);
    const nextLevel = bestAlpha * yValues[t] + (1 - bestAlpha) * (level + trend);
    trend = bestBeta * (nextLevel - level) + (1 - bestBeta) * trend;
    level = nextLevel;
  }
  const yMean = yValues.reduce((a, b) => a + b, 0) / n;
  let ssTot = 0,
    ssRes = 0;
  for (let i = 0; i < n; i++) {
    ssTot += Math.pow(yValues[i] - yMean, 2);
    ssRes += Math.pow(yValues[i] - inSamplePreds[i], 2);
  }
  return {
    alpha: bestAlpha,
    beta: bestBeta,
    rSquared: ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0,
    rmse: Math.sqrt(ssRes / n),
    predict: (horizon: number) => Math.max(0, level + horizon * trend)
  };
}

function getNextQuarterMonths(lastMonthStr: string) {
  let year: number, monthIndex: number;
  if (lastMonthStr && lastMonthStr.includes('-')) {
    const parts = lastMonthStr.split('-');
    year = parseInt(parts[0], 10);
    monthIndex = parseInt(parts[1], 10) - 1;
  } else {
    const now = new Date();
    year = now.getFullYear();
    monthIndex = now.getMonth();
  }
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const results: Array<{ month: string; monthLabel: string }> = [];
  for (let i = 1; i <= 3; i++) {
    monthIndex++;
    if (monthIndex > 11) {
      monthIndex = 0;
      year++;
    }
    results.push({
      month: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
      monthLabel: `${monthNames[monthIndex]} ${year}`
    });
  }
  return results;
}

export function generateRoyaltyForecast(
  history: MonthlyRoyalty[],
  options: {
    modelType?: ForecastModelType;
    scenario?: ForecastScenario;
    confidenceLevel?: 80 | 90 | 95;
    plannedReleases?: number;
    playlistTraction?: boolean;
  } = {}
): QuarterlyForecastResult {
  const modelType = options.modelType || 'ensemble';
  const scenario = options.scenario || 'baseline';
  const confidenceLevel = options.confidenceLevel || 90;
  const plannedReleases = options.plannedReleases || 0;
  const playlistTraction = Boolean(options.playlistTraction);

  const verifiedHistory: MonthlyRoyalty[] = (Array.isArray(history) ? history : [])
    .filter((m) => m && String(m.status || '') !== 'Projected' && (Number(m.netRoyalty) > 0 || Number(m.streams) > 0))
    .slice()
    .sort((a, b) => String(a.month).localeCompare(String(b.month)));

  const totalVerifiedNet = verifiedHistory.reduce((acc, m) => acc + Number(m.netRoyalty || 0), 0);

  if (verifiedHistory.length < 3 || totalVerifiedNet <= 0) {
    return {
      available: false,
      unavailableReason: 'Forecast Unavailable – Waiting for Verified Historical Data.',
      quarterLabel: 'Forecast Unavailable',
      projectedQuarterNetTotal: 0,
      projectedQuarterGrossTotal: 0,
      projectedQuarterStreams: 0,
      previousQuarterNetTotal: 0,
      projectedQoQGrowth: 0,
      projectedAvgRPM: 0,
      rSquared: 0,
      mape: 0,
      rmse: 0,
      modelType,
      scenario,
      forecastMonths: [],
      combinedChartData: []
    };
  }

  const safeHistory = verifiedHistory;
  const n = safeHistory.length;
  const netRoyalties = safeHistory.map((m) => Number(m.netRoyalty || 0));
  const streamCounts = safeHistory.map((m) => Number(m.streams || 0));

  const linNet = fitLinearRegression(netRoyalties);
  const polyNet = fitPolynomialRegression(netRoyalties);
  const hwNet = fitHoltWinters(netRoyalties);
  const linStreams = fitLinearRegression(streamCounts);
  const hwStreams = fitHoltWinters(streamCounts);

  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    ssRes += Math.pow(netRoyalties[i] - linNet.predict(i), 2);
  }
  const stdError = Math.sqrt(ssRes / Math.max(1, n - 2));
  const zScore = confidenceLevel === 95 ? 1.96 : confidenceLevel === 80 ? 1.28 : 1.645;
  const scenarioMultiplier = scenario === 'conservative' ? 0.88 : scenario === 'optimistic' ? 1.18 : 1.0;
  const catalystMultiplier = 1 + plannedReleases * 0.08 + (playlistTraction ? 0.12 : 0);

  const dspRawTotals = {
    spotify: safeHistory.reduce((acc, m) => acc + (m.spotify || 0), 0),
    appleMusic: safeHistory.reduce((acc, m) => acc + (m.appleMusic || 0), 0),
    youtubeMusic: safeHistory.reduce((acc, m) => acc + (m.youtubeMusic || 0), 0),
    jioSaavn: safeHistory.reduce((acc, m) => acc + (m.jioSaavn || 0), 0),
    amazonMusic: safeHistory.reduce((acc, m) => acc + (m.amazonMusic || 0), 0),
    otherDSPs: safeHistory.reduce((acc, m) => acc + (m.otherDSPs || 0), 0)
  };
  const totalDspAttributed =
    dspRawTotals.spotify +
    dspRawTotals.appleMusic +
    dspRawTotals.youtubeMusic +
    dspRawTotals.jioSaavn +
    dspRawTotals.amazonMusic +
    dspRawTotals.otherDSPs;

  const dspRatios = {
    spotify: totalDspAttributed > 0 ? dspRawTotals.spotify / totalDspAttributed : 0,
    appleMusic: totalDspAttributed > 0 ? dspRawTotals.appleMusic / totalDspAttributed : 0,
    youtubeMusic: totalDspAttributed > 0 ? dspRawTotals.youtubeMusic / totalDspAttributed : 0,
    jioSaavn: totalDspAttributed > 0 ? dspRawTotals.jioSaavn / totalDspAttributed : 0,
    amazonMusic: totalDspAttributed > 0 ? dspRawTotals.amazonMusic / totalDspAttributed : 0,
    otherDSPs: totalDspAttributed > 0 ? dspRawTotals.otherDSPs / totalDspAttributed : 0
  };

  let sumApe = 0;
  let positiveCount = 0;
  for (let i = 0; i < n; i++) {
    const actual = netRoyalties[i];
    if (actual > 0) {
      sumApe += Math.abs((actual - linNet.predict(i)) / actual);
      positiveCount++;
    }
  }
  const mape = positiveCount > 0 ? Math.round((sumApe / positiveCount) * 1000) / 10 : 0;
  const rSquared =
    modelType === 'polynomial'
      ? Math.round(polyNet.rSquared * 1000) / 1000
      : modelType === 'holt_winters'
        ? Math.round(hwNet.rSquared * 1000) / 1000
        : Math.round(linNet.rSquared * 1000) / 1000;
  const rmse = Math.round(linNet.rmse * 100) / 100;

  const totalGrossHist = safeHistory.reduce((acc, m) => acc + Number(m.grossRoyalty || 0), 0);
  const grossToNetRatio = totalGrossHist > 0 && totalVerifiedNet > 0 ? totalGrossHist / totalVerifiedNet : 1;

  const nextMonths = getNextQuarterMonths(safeHistory[safeHistory.length - 1].month);
  const forecastMonths: ForecastMonthData[] = nextMonths.map((mInfo, index) => {
    const horizon = index + 1;
    const xIndex = n - 1 + horizon;
    let rawNet = 0;
    if (modelType === 'linear_regression') rawNet = linNet.predict(xIndex);
    else if (modelType === 'polynomial') rawNet = polyNet.predict(xIndex);
    else if (modelType === 'holt_winters') rawNet = hwNet.predict(horizon);
    else rawNet = 0.45 * hwNet.predict(horizon) + 0.35 * linNet.predict(xIndex) + 0.2 * polyNet.predict(xIndex);

    const adjustedNet = Math.round(rawNet * scenarioMultiplier * catalystMultiplier * 100) / 100;
    const grossRoyalty = Math.round(adjustedNet * grossToNetRatio * 100) / 100;
    const margin = zScore * stdError * Math.sqrt(1 + horizon / n);
    const lowerBound = Math.max(0, Math.round((adjustedNet - margin) * 100) / 100);
    const upperBound = Math.round((adjustedNet + margin) * 100) / 100;
    const rawStreams = modelType === 'holt_winters' ? hwStreams.predict(horizon) : (linStreams.predict(xIndex) + hwStreams.predict(horizon)) / 2;
    const projectedStreams = Math.max(0, Math.round(rawStreams * scenarioMultiplier * catalystMultiplier));
    const confidenceScore = Math.max(0, Math.min(99, Math.round(rSquared * 100 - (horizon - 1) * 4)));

    return {
      month: mInfo.month,
      monthLabel: mInfo.monthLabel,
      isForecast: true,
      projectedNetRoyalty: adjustedNet,
      projectedGrossRoyalty: grossRoyalty,
      lowerBound,
      upperBound,
      projectedStreams,
      confidenceScore,
      spotify: Math.round(adjustedNet * dspRatios.spotify * 100) / 100,
      appleMusic: Math.round(adjustedNet * dspRatios.appleMusic * 100) / 100,
      youtubeMusic: Math.round(adjustedNet * dspRatios.youtubeMusic * 100) / 100,
      jioSaavn: Math.round(adjustedNet * dspRatios.jioSaavn * 100) / 100,
      amazonMusic: Math.round(adjustedNet * dspRatios.amazonMusic * 100) / 100,
      otherDSPs: Math.round(adjustedNet * dspRatios.otherDSPs * 100) / 100,
      projectedPayoutDate: 'Pending DSP Settlement Cycle'
    };
  });

  const projectedQuarterNetTotal = forecastMonths.reduce((sum, m) => sum + m.projectedNetRoyalty, 0);
  const projectedQuarterGrossTotal = forecastMonths.reduce((sum, m) => sum + m.projectedGrossRoyalty, 0);
  const projectedQuarterStreams = forecastMonths.reduce((sum, m) => sum + m.projectedStreams, 0);
  const previousQuarterNetTotal = safeHistory.slice(-3).reduce((sum, m) => sum + m.netRoyalty, 0);
  const projectedQoQGrowth =
    previousQuarterNetTotal > 0 ? Math.round(((projectedQuarterNetTotal - previousQuarterNetTotal) / previousQuarterNetTotal) * 1000) / 10 : 0;
  const projectedAvgRPM = projectedQuarterStreams > 0 ? Math.round((projectedQuarterNetTotal / projectedQuarterStreams) * 1000 * 100) / 100 : 0;

  const combinedChartData: CombinedChartPoint[] = safeHistory.map((m) => ({
    month: m.month,
    monthLabel: m.monthLabel,
    isForecast: false,
    actualNet: m.netRoyalty,
    actualGross: m.grossRoyalty,
    actualStreams: m.streams,
    status: m.status,
    spotify: m.spotify,
    appleMusic: m.appleMusic,
    youtubeMusic: m.youtubeMusic,
    jioSaavn: m.jioSaavn,
    amazonMusic: m.amazonMusic,
    otherDSPs: m.otherDSPs
  }));

  const lastActual = safeHistory[safeHistory.length - 1];
  if (lastActual && combinedChartData.length > 0) {
    const anchor = combinedChartData[combinedChartData.length - 1];
    anchor.forecastNet = anchor.actualNet;
    anchor.lowerBound = anchor.actualNet;
    anchor.upperBound = anchor.actualNet;
    anchor.rangeSpan = [anchor.actualNet || 0, anchor.actualNet || 0];
  }

  for (const fm of forecastMonths) {
    combinedChartData.push({
      month: fm.month,
      monthLabel: fm.monthLabel + ' (Proj)',
      isForecast: true,
      forecastNet: fm.projectedNetRoyalty,
      forecastGross: fm.projectedGrossRoyalty,
      forecastStreams: fm.projectedStreams,
      lowerBound: fm.lowerBound,
      upperBound: fm.upperBound,
      rangeSpan: [fm.lowerBound, fm.upperBound],
      spotify: fm.spotify,
      appleMusic: fm.appleMusic,
      youtubeMusic: fm.youtubeMusic,
      jioSaavn: fm.jioSaavn,
      amazonMusic: fm.amazonMusic,
      otherDSPs: fm.otherDSPs,
      status: 'Projected'
    });
  }

  const startM = forecastMonths[0]?.monthLabel.split(' ')[0] || '';
  const endM = forecastMonths[2]?.monthLabel || '';
  return {
    available: true,
    quarterLabel: `Next Quarter (${startM} – ${endM})`,
    projectedQuarterNetTotal,
    projectedQuarterGrossTotal,
    projectedQuarterStreams,
    previousQuarterNetTotal,
    projectedQoQGrowth,
    projectedAvgRPM,
    rSquared,
    mape,
    rmse,
    modelType,
    scenario,
    forecastMonths,
    combinedChartData
  };
}
