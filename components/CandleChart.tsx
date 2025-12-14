import React, { useEffect, useRef, useState } from 'react';
import { createChart, ColorType, IChartApi, ISeriesApi, MouseEventParams, CrosshairMode, LineStyle } from 'lightweight-charts';
import { Candle } from '../types';

interface CandleChartProps {
  data: Candle[];
}

// --- CONFIGURATION ZONE (Code Form Indicators) ---
// You can easily add/remove indicators here like in TradingView Pine Script
const CHART_CONFIG = {
    colors: {
        up: '#0ECB81',
        down: '#F6465D',
        bg: '#161a25',
        text: '#848E9C',
        grid: '#2B3139',
    },
    // Define your indicators here
    indicators: [
        { id: 'MA7', type: 'SMA', period: 7, color: '#F0B90B', width: 1 }, // Binance Yellow
        { id: 'MA25', type: 'SMA', period: 25, color: '#C026D3', width: 1 }, // Purple
        { id: 'MA99', type: 'SMA', period: 99, color: '#3B82F6', width: 1 }, // Blue
    ] as const
};

// --- CALCULATORS ---
const calculateSMA = (data: Candle[], period: number) => {
    const result = [];
    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            result.push({ time: data[i].timestamp, value: NaN });
            continue;
        }
        const slice = data.slice(i - period + 1, i + 1);
        const sum = slice.reduce((acc, curr) => acc + curr.close, 0);
        result.push({ time: data[i].timestamp, value: sum / period });
    }
    return result;
};

// Example of extending capability (EMA) - Available for use in config
const calculateEMA = (data: Candle[], period: number) => {
    if (data.length === 0) return [];
    const result = [];
    const k = 2 / (period + 1);
    let ema = data[0].close;
    
    for (let i = 0; i < data.length; i++) {
        if (i === 0) {
             result.push({ time: data[i].timestamp, value: ema });
             continue;
        }
        ema = (data[i].close * k) + (ema * (1 - k));
        result.push({ time: data[i].timestamp, value: ema });
    }
    return result;
};

export const CandlestickChart: React.FC<CandleChartProps> = ({ data }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<{ [key: string]: ISeriesApi<any> }>({});

  const [legend, setLegend] = useState<any>(null);

  // 1. Initialize Chart (Once)
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: CHART_CONFIG.colors.bg },
        textColor: CHART_CONFIG.colors.text,
        fontFamily: "'Trebuchet MS', Roboto, Ubuntu, sans-serif",
      },
      grid: {
        vertLines: { color: CHART_CONFIG.colors.grid, style: LineStyle.Dotted, visible: false },
        horzLines: { color: CHART_CONFIG.colors.grid, style: LineStyle.Dotted },
      },
      width: chartContainerRef.current.clientWidth,
      height: chartContainerRef.current.clientHeight,
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
            width: 1,
            color: '#758696',
            style: LineStyle.Dashed,
            labelBackgroundColor: '#758696',
        },
        horzLine: {
            width: 1,
            color: '#758696',
            style: LineStyle.Dashed,
            labelBackgroundColor: '#758696',
        },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: true,
        borderColor: CHART_CONFIG.colors.grid,
        rightOffset: 5,
        barSpacing: 6,
        // Binance-like Axis Format (HH:mm)
        tickMarkFormatter: (time: number, tickMarkType: any, locale: any) => {
           const date = new Date(time * 1000);
           return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        }
      },
      rightPriceScale: {
        borderColor: CHART_CONFIG.colors.grid,
        scaleMargins: { top: 0.1, bottom: 0.2 }, // Reserve space for volume
      },
    });

    // A. Candle Series
    const candleSeries = chart.addCandlestickSeries({
      upColor: CHART_CONFIG.colors.up,
      downColor: CHART_CONFIG.colors.down,
      borderUpColor: CHART_CONFIG.colors.up,
      borderDownColor: CHART_CONFIG.colors.down,
      wickUpColor: CHART_CONFIG.colors.up,
      wickDownColor: CHART_CONFIG.colors.down,
    });
    seriesRef.current['candle'] = candleSeries;

    // B. Volume Series
    const volumeSeries = chart.addHistogramSeries({
      color: '#26a69a',
      priceFormat: { type: 'volume' },
      priceScaleId: '', // Overlay
    });
    volumeSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
    });
    seriesRef.current['volume'] = volumeSeries;

    // C. Add Indicators from Config Loop
    CHART_CONFIG.indicators.forEach(ind => {
        const lineSeries = chart.addLineSeries({
            color: ind.color,
            lineWidth: ind.width as any,
            crosshairMarkerVisible: false,
            priceLineVisible: false,
            lastValueVisible: false, 
        });
        seriesRef.current[ind.id] = lineSeries;
    });

    chartRef.current = chart;

    // Crosshair Listener for Legend Updates
    chart.subscribeCrosshairMove((param: MouseEventParams) => {
        if (!param.time || param.point === undefined) {
             // Optional: You could choose to reset to the latest candle here
             // setLegend(null); 
             return;
        }
        
        const timestamp = param.time as number;
        // Format: MM-DD HH:mm (Standard Exchange Format)
        const dateObj = new Date(timestamp * 1000);
        const dateStr = `${(dateObj.getMonth()+1).toString().padStart(2, '0')}-${dateObj.getDate().toString().padStart(2, '0')} ${dateObj.getHours().toString().padStart(2, '0')}:${dateObj.getMinutes().toString().padStart(2, '0')}`;

        // Get Values
        const candleData = param.seriesData.get(candleSeries) as any;
        const indicatorsData: any = {};
        
        CHART_CONFIG.indicators.forEach(ind => {
            const series = seriesRef.current[ind.id];
            if (series) {
                const val = param.seriesData.get(series);
                indicatorsData[ind.id] = val; // Object { time, value } or null
            }
        });

        if (candleData) {
            const isUp = candleData.close >= candleData.open;
            const change = ((candleData.close - candleData.open) / candleData.open) * 100;
            
            setLegend({
                time: dateStr,
                open: candleData.open.toFixed(2),
                high: candleData.high.toFixed(2),
                low: candleData.low.toFixed(2),
                close: candleData.close.toFixed(2),
                change: change.toFixed(2),
                isUp,
                indicators: indicatorsData
            });
        }
    });

    // Resize Handler
    const handleResize = () => {
        if (chartContainerRef.current && chartRef.current) {
            chartRef.current.applyOptions({ 
                width: chartContainerRef.current.clientWidth,
                height: chartContainerRef.current.clientHeight
            });
        }
    };
    window.addEventListener('resize', handleResize);
    
    // Also use ResizeObserver for container changes
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(chartContainerRef.current);

    return () => {
        window.removeEventListener('resize', handleResize);
        resizeObserver.disconnect();
        chart.remove();
    };
  }, []);

  // 2. Update Data Effect
  useEffect(() => {
    if (!chartRef.current || data.length === 0) return;

    // Prepare Base Data
    const candleData = data.map(d => ({
        time: d.timestamp,
        open: d.open, high: d.high, low: d.low, close: d.close
    }));
    const volumeData = data.map(d => ({
        time: d.timestamp,
        value: d.volume,
        color: d.close >= d.open ? 'rgba(14, 203, 129, 0.5)' : 'rgba(246, 70, 93, 0.5)',
    }));

    seriesRef.current['candle'].setData(candleData);
    seriesRef.current['volume'].setData(volumeData);

    // Calculate & Set Indicator Data dynamically
    CHART_CONFIG.indicators.forEach(ind => {
        let indData: any[] = [];
        if (ind.type === 'SMA') {
            indData = calculateSMA(data, ind.period);
        } else if (ind.type === 'EMA') {
            indData = calculateEMA(data, ind.period);
        }
        // Filter NaNs for Lightweight Charts (it rejects NaN)
        const cleanData = indData.filter(d => !isNaN(d.value));
        seriesRef.current[ind.id].setData(cleanData);
    });
    
    // Set initial legend to latest candle if not hovering
    if (!legend && data.length > 0) {
        const last = data[data.length - 1];
        const dateObj = new Date(last.timestamp * 1000);
        const dateStr = `${(dateObj.getMonth()+1).toString().padStart(2, '0')}-${dateObj.getDate().toString().padStart(2, '0')} ${dateObj.getHours().toString().padStart(2, '0')}:${dateObj.getMinutes().toString().padStart(2, '0')}`;
        const isUp = last.close >= last.open;
        const change = ((last.close - last.open) / last.open) * 100;
        
        // Calculate initial indicator values
        const indicatorsData: any = {};
        CHART_CONFIG.indicators.forEach(ind => {
             // Re-calculate simply for the last point or grab from computed? 
             // Ideally we should store the computed data, but for this lightweight display:
             let val = 0;
             if(ind.type === 'SMA') {
                 const slice = data.slice(-ind.period);
                 val = slice.reduce((a,b)=>a+b.close,0) / slice.length;
             }
             indicatorsData[ind.id] = { value: val };
        });

        setLegend({
            time: dateStr,
            open: last.open.toFixed(2),
            high: last.high.toFixed(2),
            low: last.low.toFixed(2),
            close: last.close.toFixed(2),
            change: change.toFixed(2),
            isUp,
            indicators: indicatorsData
        });
    }

  }, [data]);

  return (
    <div className="h-full w-full relative">
        <div ref={chartContainerRef} className="absolute inset-0" />
        
        {/* BINANCE STYLE LEGEND OVERLAY */}
        <div className="absolute top-2 left-2 right-2 z-10 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono pointer-events-none select-none">
            {legend ? (
                <>
                    {/* Time & OHLC */}
                    <div className="flex gap-3">
                        <span className="text-slate-400">{legend.time}</span>
                        <span><span className="text-slate-500">O</span> <span className={legend.isUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{legend.open}</span></span>
                        <span><span className="text-slate-500">H</span> <span className={legend.isUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{legend.high}</span></span>
                        <span><span className="text-slate-500">L</span> <span className={legend.isUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{legend.low}</span></span>
                        <span><span className="text-slate-500">C</span> <span className={legend.isUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{legend.close}</span></span>
                        <span><span className="text-slate-500">Change</span> <span className={legend.isUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>{legend.change}%</span></span>
                    </div>

                    {/* Indicator Values */}
                    <div className="flex gap-3 border-l border-slate-700 pl-3 ml-1">
                        {CHART_CONFIG.indicators.map(ind => {
                            const val = legend.indicators?.[ind.id]?.value;
                            if (val === undefined || isNaN(val)) return null;
                            return (
                                <span key={ind.id} style={{ color: ind.color }}>
                                    {ind.type}({ind.period}): {val.toFixed(2)}
                                </span>
                            );
                        })}
                    </div>
                </>
            ) : (
                 <span className="text-slate-500">Loading Market Data...</span>
            )}
        </div>
    </div>
  );
};