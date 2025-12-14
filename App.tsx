import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TraderList } from './components/TraderList';
import { CandlestickChart } from './components/CandleChart';
import { StrategyEditor } from './components/StrategyEditor';
import { Trader, TraderType, StrategyType, Candle, NewsItem, Transaction } from './types';
import { generateMarketNews } from './services/geminiService';
import { ArrowDown, ArrowUp, Info, Play, Pause, DollarSign, Activity, Briefcase, BrainCircuit, Clock, ChevronDown, History, Code, LayoutDashboard } from 'lucide-react';

// --- INITIAL DATA & CONSTANTS ---
const INITIAL_PRICE = 1000;
const TICK_RATE_MS = 1000; 
const CANDLE_PERIOD_TICKS = 5; 

// Timeframe Definitions
const TIMEFRAMES = {
  '5S': { label: '5秒', period: 1 },    
  '1M': { label: '1分', period: 12 },   
  '5M': { label: '5分', period: 60 },   
};
type TimeframeKey = keyof typeof TIMEFRAMES;

const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

// --- RANDOM TRADER GENERATOR ---
const ADJECTIVES = ['疯狂', '冷静', '贪婪', '恐惧', '智能', '复利', '阿尔法', '钻石', '短线', '长期'];
const NOUNS = ['鲨鱼', '牛', '熊', '火箭', '韭菜', '机器', '猎手', '隐士', '操盘手', '信号'];
const NAMES_FIRST = ['Elon', 'CZ', 'Satoshi', 'Vitalik', 'Dave', 'Lisa', 'Michael', 'Catherine', 'Bob', 'Alice'];

const getRandomElement = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)];

const generateRandomTrader = (): Trader => {
    const r = Math.random();
    let type = TraderType.RETAIL;
    let strategy = StrategyType.MOMENTUM;
    let cash = 10000;
    let personality = "一名普通的市场参与者。";

    // Determine Type & Base Props
    if (r > 0.95) { // 5% Whale
        type = TraderType.WHALE;
        cash = 10000000 + Math.random() * 50000000;
        strategy = Math.random() > 0.5 ? StrategyType.PUMP_AND_DUMP : StrategyType.DCA;
        personality = "拥有巨额资金的市场主导者，其一举一动都能引发海啸。";
    } else if (r > 0.75) { // 20% Institution
        type = TraderType.INSTITUTION;
        cash = 1000000 + Math.random() * 5000000;
        strategy = getRandomElement([StrategyType.MEAN_REVERSION, StrategyType.MOMENTUM]);
        personality = "纪律严明的专业机构，使用算法模型进行高频交易。";
    } else { // 75% Retail
        type = TraderType.RETAIL;
        cash = 1000 + Math.random() * 90000;
        strategy = getRandomElement([StrategyType.PANIC_SELLER, StrategyType.HODL, StrategyType.MOMENTUM]);
        personality = "充满激情的散户投资者，容易受情绪影响，但也梦想一夜暴富。";
    }

    const name = type === TraderType.RETAIL 
        ? `${getRandomElement(NAMES_FIRST)}_${Math.floor(Math.random()*100)}` 
        : `${getRandomElement(ADJECTIVES)}${getRandomElement(NOUNS)} ${type === TraderType.WHALE ? 'Capital' : 'Fund'}`;

    return {
        id: Date.now().toString() + Math.random().toString().slice(2,5),
        name: name,
        type: type,
        cash: Math.floor(cash),
        shares: Math.floor(cash / 2000), // Start with some shares
        strategy: strategy,
        transactions: [],
        initialCapital: Math.floor(cash + (Math.floor(cash / 2000) * 1000)), // Approx
        personality: personality,
        isActive: true, // Default active
        pnlPercentage: 0
    };
};

// Generate a robust initial list
const generateInitialTraders = (count: number) => {
    const list = [];
    for(let i=0; i<count; i++) list.push(generateRandomTrader());
    return list;
};

// Generate History
const generateHistory = () => {
    const candles: Candle[] = [];
    let price = INITIAL_PRICE;
    const now = new Date();
    const startTime = new Date(now.getTime() - (1000 * 5 * 1000));

    for (let i = 0; i < 1000; i++) {
        const volatility = 2; 
        const change = (Math.random() * volatility * 2) - volatility;
        const open = price;
        const close = price + change;
        const high = Math.max(open, close) + Math.random() * 5;
        const low = Math.min(open, close) - Math.random() * 5;
        const volume = Math.floor(Math.random() * 500) + 100;
        
        const candleTime = new Date(startTime.getTime() + (i * 5000));
        
        candles.push({
            time: formatTime(candleTime),
            timestamp: Math.floor(candleTime.getTime() / 1000), 
            open, high, low, close, volume
        });
        price = close;
    }
    return { candles, lastPrice: price, lastTime: new Date(startTime.getTime() + (1000 * 5000)) };
};

const initialHistory = generateHistory();


// --- HELPER FUNCTIONS ---

const calculatePnL = (trader: Trader, currentPrice: number) => {
  const totalValue = trader.cash + (trader.shares * currentPrice);
  const pnl = ((totalValue - trader.initialCapital) / trader.initialCapital) * 100;
  return pnl;
};

const aggregateCandles = (baseCandles: Candle[], currentLive: Candle, tf: TimeframeKey): Candle[] => {
    const period = TIMEFRAMES[tf].period;
    const allCandles = [...baseCandles, currentLive];

    if (period === 1) return allCandles.slice(-200); 

    const aggregated: Candle[] = [];
    let currentGroup: Candle[] = [];

    for (let i = 0; i < allCandles.length; i++) {
        currentGroup.push(allCandles[i]);
        if (currentGroup.length === period) {
            const open = currentGroup[0].open;
            const close = currentGroup[currentGroup.length - 1].close;
            const high = Math.max(...currentGroup.map(c => c.high));
            const low = Math.min(...currentGroup.map(c => c.low));
            const volume = currentGroup.reduce((sum, c) => sum + c.volume, 0);
            const time = currentGroup[currentGroup.length - 1].time;
            const timestamp = currentGroup[currentGroup.length - 1].timestamp;
            
            aggregated.push({ time, timestamp, open, high, low, close, volume });
            currentGroup = [];
        }
    }

    if (currentGroup.length > 0) {
        const open = currentGroup[0].open;
        const close = currentGroup[currentGroup.length - 1].close;
        const high = Math.max(...currentGroup.map(c => c.high));
        const low = Math.min(...currentGroup.map(c => c.low));
        const volume = currentGroup.reduce((sum, c) => sum + c.volume, 0);
        const time = currentGroup[currentGroup.length - 1].time;
        const timestamp = currentGroup[currentGroup.length - 1].timestamp;
        aggregated.push({ time, timestamp, open, high, low, close, volume });
    }

    return aggregated.slice(-200); 
};


// --- MAIN APP COMPONENT ---

const App: React.FC = () => {
  // Initialize with more traders (e.g., 15)
  const [traders, setTraders] = useState<Trader[]>(() => generateInitialTraders(15));
  const [candles, setCandles] = useState<Candle[]>(initialHistory.candles);
  const [selectedTrader, setSelectedTrader] = useState<Trader | null>(null);
  const [currentPrice, setCurrentPrice] = useState<number>(initialHistory.lastPrice);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  
  // UI State for Right Panel
  const [rightPanelTab, setRightPanelTab] = useState<'DASHBOARD' | 'CODE'>('DASHBOARD');

  // Select first trader on mount
  useEffect(() => {
      if (traders.length > 0 && !selectedTrader) {
          setSelectedTrader(traders[0]);
      }
  }, []); // Run once

  // News State
  const [newsHistory, setNewsHistory] = useState<NewsItem[]>([]);
  const [isNewsHistoryOpen, setIsNewsHistoryOpen] = useState(false);
  const latestNews = newsHistory.length > 0 ? newsHistory[0] : null;

  const [timeframe, setTimeframe] = useState<TimeframeKey>('5S');
  
  // Simulation State Refs
  const currentPriceRef = useRef(initialHistory.lastPrice);
  const simTimeRef = useRef(initialHistory.lastTime);
  
  const currentCandleRef = useRef<Candle>({ 
    time: 'Live', 
    timestamp: Math.floor(simTimeRef.current.getTime() / 1000) + 5,
    open: initialHistory.lastPrice, 
    close: initialHistory.lastPrice, 
    high: initialHistory.lastPrice, 
    low: initialHistory.lastPrice, 
    volume: 0 
  });
  
  const tickCountRef = useRef(0);
  const newsTickerRef = useRef(0);

  // --- TRADER MANAGEMENT HANDLERS ---
  const handleAddTrader = () => {
      setTraders(prev => [...prev, generateRandomTrader()]);
  };

  const handleRemoveTrader = (id: string) => {
      setTraders(prev => prev.filter(t => t.id !== id));
      if (selectedTrader?.id === id) {
          setSelectedTrader(null); // Clear selection if removed
      }
  };

  const handleToggleTrader = (id: string) => {
      setTraders(prev => prev.map(t => {
          if (t.id === id) return { ...t, isActive: !t.isActive };
          return t;
      }));
      // Update selected trader if it's the one being toggled
      if (selectedTrader?.id === id) {
          setSelectedTrader(prev => prev ? { ...prev, isActive: !prev.isActive } : null);
      }
  };

  const handleSaveStrategy = (newCode: string) => {
      if (selectedTrader) {
          const updatedTrader = { 
              ...selectedTrader, 
              strategy: StrategyType.CUSTOM, 
              customStrategyCode: newCode 
          };
          
          setTraders(prev => prev.map(t => t.id === selectedTrader.id ? updatedTrader : t));
          setSelectedTrader(updatedTrader);
      }
  };

  // --- SIMULATION ENGINE ---
  const runSimulationTick = useCallback(async () => {
    let netBuyVolume = 0;
    let netSellVolume = 0;
    const price = currentPriceRef.current;

    // 1. Process Trader Strategies
    const updatedTraders = traders.map(trader => {
      // SKIP if disabled
      if (!trader.isActive) {
          return trader;
      }

      let action: 'BUY' | 'SELL' | 'HOLD' = 'HOLD';
      let quantity = 0;
      const randomFactor = Math.random();
      
      // ... Strategy Logic ...
      if (trader.strategy === StrategyType.CUSTOM && trader.customStrategyCode) {
          // SAFE(ish) CUSTOM CODE EXECUTION
          try {
             // Create a safe function wrapper
             // We pass 'candles' to allow technical analysis
             const userStrategy = new Function('price', 'cash', 'shares', 'candles', trader.customStrategyCode);
             
             // Execute
             const result = userStrategy(price, trader.cash, trader.shares, candles);
             
             if (result) {
                 if (result.action === 'BUY' || result.action === 'SELL') {
                     action = result.action;
                     quantity = Number(result.amount) || 0;
                 }
             }
          } catch (e) {
              console.warn(`Error in trader ${trader.name} strategy:`, e);
          }

      } else if (trader.type === TraderType.WHALE && randomFactor > 0.95) {
        if (trader.strategy === StrategyType.PUMP_AND_DUMP) {
           if (price < 1000) { action = 'BUY'; quantity = 500; }
           else if (price > 1100) { action = 'SELL'; quantity = 500; }
        } else {
           action = 'BUY'; quantity = 100;
        }
      } else if (trader.type === TraderType.INSTITUTION && randomFactor > 0.8) {
         if (trader.strategy === StrategyType.MOMENTUM) {
             const lastCandle = candles[candles.length - 1];
             if (lastCandle.close > lastCandle.open) { action = 'BUY'; quantity = 50; }
         } else {
             if (price > 1050) { action = 'SELL'; quantity = 50; }
             if (price < 950) { action = 'BUY'; quantity = 50; }
         }
      } else if (trader.type === TraderType.RETAIL && randomFactor > 0.7) {
         if (trader.strategy === StrategyType.PANIC_SELLER) {
             if (price < 980) { action = 'SELL'; quantity = trader.shares; }
         } else if (trader.strategy === StrategyType.HODL) {
             if (price < 900) { action = 'BUY'; quantity = 5; }
         } else {
             action = Math.random() > 0.5 ? 'BUY' : 'SELL';
             quantity = Math.floor(Math.random() * 10);
         }
      }

      let newCash = trader.cash;
      let newShares = trader.shares;
      const transactionValue = quantity * price;

      if (action === 'BUY' && trader.cash >= transactionValue) {
        newCash -= transactionValue;
        newShares += quantity;
        netBuyVolume += quantity;
      } else if (action === 'SELL' && trader.shares >= quantity) {
        newCash += transactionValue;
        newShares -= quantity;
        netSellVolume += quantity;
      } else {
        action = 'HOLD';
      }

      const newTransaction: Transaction | null = action !== 'HOLD' ? {
        id: Math.random().toString(36).substr(2, 9),
        type: action,
        amount: quantity,
        price: price,
        timestamp: Date.now()
      } : null;

      const updatedTrader = {
        ...trader,
        cash: newCash,
        shares: newShares,
        transactions: newTransaction ? [newTransaction, ...trader.transactions].slice(0, 50) : trader.transactions,
        lastAction: action,
        pnlPercentage: calculatePnL({ ...trader, cash: newCash, shares: newShares }, price)
      };
      return updatedTrader;
    });

    setTraders(updatedTraders);
    // Sync currently selected trader with updated state
    if (selectedTrader) {
        const updatedSelected = updatedTraders.find(t => t.id === selectedTrader.id);
        if (updatedSelected) setSelectedTrader(updatedSelected);
    }

    // 2. Price Impact
    const volumeDelta = netBuyVolume - netSellVolume;
    const volatility = 0.5; 
    const priceChange = (volumeDelta * volatility) + (Math.random() * 2 - 1);
    
    let newPrice = price + priceChange;
    if (newPrice < 1) newPrice = 1;
    
    currentPriceRef.current = newPrice;
    setCurrentPrice(newPrice);

    // 3. Update Current forming 5S Candle
    const curCandle = currentCandleRef.current;
    currentCandleRef.current = {
      ...curCandle,
      high: Math.max(curCandle.high, newPrice),
      low: Math.min(curCandle.low, newPrice),
      close: newPrice,
      volume: curCandle.volume + Math.abs(volumeDelta)
    };

    // 4. Finalize 5S Candle
    tickCountRef.current += 1;
    if (tickCountRef.current >= CANDLE_PERIOD_TICKS) {
       const finalizedCandle = { ...currentCandleRef.current };
       
       simTimeRef.current = new Date(simTimeRef.current.getTime() + 5000);
       
       finalizedCandle.time = formatTime(simTimeRef.current);
       finalizedCandle.timestamp = Math.floor(simTimeRef.current.getTime() / 1000);

       setCandles(prev => {
         const newHistory = [...prev, finalizedCandle];
         return newHistory.slice(-2000); 
       });
       
       currentCandleRef.current = {
         time: 'Live', 
         timestamp: Math.floor(simTimeRef.current.getTime() / 1000) + 5,
         open: newPrice,
         close: newPrice,
         high: newPrice,
         low: newPrice,
         volume: 0
       };
       tickCountRef.current = 0;

       // 5. News Generation Trigger
       newsTickerRef.current += 1;
       if (newsTickerRef.current >= 4) { 
         const trend = finalizedCandle.close > finalizedCandle.open ? 'UP' : finalizedCandle.close < finalizedCandle.open ? 'DOWN' : 'SIDEWAYS';
         generateMarketNews(finalizedCandle, trend).then(newsItem => {
            if (newsItem) {
                setNewsHistory(prev => [newsItem, ...prev]);
            }
         });
         newsTickerRef.current = 0;
       }
    }

  }, [traders, candles, selectedTrader]);

  // Loop Effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isPlaying) {
      interval = setInterval(runSimulationTick, TICK_RATE_MS);
    }
    return () => clearInterval(interval);
  }, [isPlaying, runSimulationTick]);

  // Compute Display Data based on Timeframe
  const displayData = aggregateCandles(candles, currentCandleRef.current, timeframe);

  // --- RENDER ---
  return (
    <div className="flex h-screen w-screen bg-slate-900 text-slate-100 font-sans">
      
      {/* LEFT SIDEBAR: Traders */}
      <TraderList 
        traders={traders} 
        onSelectTrader={(t) => { setSelectedTrader(t); setRightPanelTab('DASHBOARD'); }} 
        selectedTraderId={selectedTrader?.id}
        onAddTrader={handleAddTrader}
        onRemoveTrader={handleRemoveTrader}
        onToggleTrader={handleToggleTrader}
      />

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* HEADER / NEWS BAR */}
        <div className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/90 relative z-20">
            <div className="flex items-center gap-4 flex-1">
               
               {/* Current Price Display - Left side for importance */}
               <div className="flex items-baseline gap-2 mr-4">
                   <span className="text-2xl font-mono font-bold text-white">${currentPrice.toFixed(2)}</span>
                   <span className={`text-sm font-medium flex items-center ${candles[candles.length-1]?.close > candles[candles.length-1]?.open ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
                        {candles[candles.length-1]?.close > candles[candles.length-1]?.open ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                   </span>
               </div>

               {/* NEWS BAR (Expandable) */}
               <div className="relative flex-1 max-w-3xl">
                   <button 
                     onClick={() => setIsNewsHistoryOpen(!isNewsHistoryOpen)}
                     className="flex items-center gap-3 px-4 py-2 bg-slate-800/50 rounded-lg border border-slate-700 hover:border-slate-600 hover:bg-slate-800 transition-all w-full group"
                   >
                       <div className={`p-1 rounded-full ${latestNews ? (latestNews.sentiment === 'POSITIVE' ? 'bg-green-500/20 text-green-500' : latestNews.sentiment === 'NEGATIVE' ? 'bg-red-500/20 text-red-500' : 'bg-blue-500/20 text-blue-500') : 'bg-slate-700 text-slate-400'}`}>
                           <Info className="w-3.5 h-3.5" />
                       </div>
                       
                       <div className="flex-1 text-left flex items-center gap-2 overflow-hidden">
                            <span className="text-xs font-bold text-slate-500 whitespace-nowrap uppercase">市场情报</span>
                            <div className="h-4 w-[1px] bg-slate-700"></div>
                            {latestNews ? (
                                <span className={`text-sm truncate font-medium ${latestNews.sentiment === 'POSITIVE' ? 'text-green-400' : latestNews.sentiment === 'NEGATIVE' ? 'text-red-400' : 'text-slate-200'}`}>
                                    {latestNews.headline}
                                </span>
                            ) : (
                                <span className="text-sm text-slate-500 italic">正在分析市场数据...</span>
                            )}
                       </div>
                       
                       <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${isNewsHistoryOpen ? 'rotate-180' : 'group-hover:text-slate-300'}`} />
                   </button>
                   
                   {/* NEWS HISTORY DROPDOWN */}
                   {isNewsHistoryOpen && (
                       <div className="absolute top-full left-0 mt-2 w-full bg-slate-800 border border-slate-700 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 z-50 flex flex-col max-h-[400px]">
                           <div className="p-3 bg-slate-900/50 border-b border-slate-700 flex justify-between items-center">
                               <h4 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                   <History className="w-3 h-3" /> 历史情报记录
                               </h4>
                               <span className="text-[10px] text-slate-500">{newsHistory.length} 条记录</span>
                           </div>
                           
                           <div className="overflow-y-auto">
                               {newsHistory.length === 0 ? (
                                   <div className="p-6 text-center text-slate-500 text-sm">暂无历史记录</div>
                               ) : (
                                   newsHistory.map((item) => (
                                       <div key={item.id} className="p-3 border-b border-slate-700/50 hover:bg-slate-700/50 transition-colors">
                                           <div className="flex justify-between items-start mb-1">
                                                <div className="flex items-center gap-2">
                                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                                        item.sentiment === 'POSITIVE' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 
                                                        item.sentiment === 'NEGATIVE' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 
                                                        'bg-slate-500/10 text-slate-400 border-slate-500/20'
                                                    }`}>
                                                        {item.sentiment === 'POSITIVE' ? '利好' : item.sentiment === 'NEGATIVE' ? '利空' : '中性'}
                                                    </span>
                                                    <span className="text-[10px] text-slate-500 font-mono">{item.timestamp}</span>
                                                </div>
                                           </div>
                                           <div className="text-sm text-slate-200 pl-1">{item.headline}</div>
                                       </div>
                                   ))
                               )}
                           </div>
                       </div>
                   )}
               </div>

            </div>

            {/* CONTROLS */}
            <div className="flex gap-2">
                <button 
                    onClick={() => setIsPlaying(!isPlaying)}
                    className={`p-2 rounded-full ${isPlaying ? 'bg-amber-500/20 text-amber-500 hover:bg-amber-500/30' : 'bg-green-500/20 text-green-500 hover:bg-green-500/30'}`}
                >
                    {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                </button>
            </div>
        </div>

        {/* CONTENT GRID */}
        <div className="flex-1 flex overflow-hidden">
            
            {/* LEFT PANE OF MAIN: Chart */}
            <div className="flex-[2] p-4 flex flex-col min-w-0 bg-[#161a25]">
                <div className="flex-1 min-h-0 relative flex flex-col">
                    {/* CHART HEADER with Timeframes */}
                    <div className="flex items-center justify-between mb-2 px-2">
                        <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-slate-500" />
                            <div className="flex bg-[#1E2329] rounded-lg p-1">
                                {(Object.keys(TIMEFRAMES) as TimeframeKey[]).map((tf) => (
                                    <button
                                        key={tf}
                                        onClick={() => setTimeframe(tf)}
                                        className={`px-3 py-1 text-xs rounded-md transition-all font-medium ${
                                            timeframe === tf 
                                            ? 'bg-[#2B3139] text-[#EAECEF] shadow' 
                                            : 'text-[#848E9C] hover:text-[#EAECEF] hover:bg-[#2B3139]'
                                        }`}
                                    >
                                        {TIMEFRAMES[tf].label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="text-xs text-[#848E9C]">
                             实时模拟
                        </div>
                    </div>

                    <div className="flex-1 min-h-0">
                        <CandlestickChart data={displayData} />
                    </div>
                </div>
            </div>

            {/* RIGHT PANE OF MAIN: Trader Details */}
            {selectedTrader ? (
            <div className="flex-1 border-l border-slate-800 bg-slate-900/50 flex flex-col min-w-[320px] max-w-md overflow-hidden">
                {/* Header (Always Visible) */}
                <div className="p-6 border-b border-slate-800/50 flex-shrink-0">
                    <div className="flex items-center justify-between mb-2">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <Activity className="w-5 h-5 text-blue-500" />
                            交易员控制台
                        </h2>
                        <span className={`px-2 py-1 rounded text-xs font-bold border ${
                            selectedTrader.type === TraderType.WHALE ? 'border-purple-500/50 text-purple-400 bg-purple-500/10' :
                            selectedTrader.type === TraderType.INSTITUTION ? 'border-blue-500/50 text-blue-400 bg-blue-500/10' :
                            'border-green-500/50 text-green-400 bg-green-500/10'
                        }`}>
                            {selectedTrader.type}
                        </span>
                    </div>
                    
                    {/* Custom Tabs */}
                    <div className="flex bg-slate-800 rounded-lg p-1 mt-4">
                        <button 
                            onClick={() => setRightPanelTab('DASHBOARD')}
                            className={`flex-1 flex items-center justify-center gap-2 py-1.5 text-xs font-bold rounded-md transition-all ${
                                rightPanelTab === 'DASHBOARD' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <LayoutDashboard className="w-3 h-3" /> 资产视图
                        </button>
                        <button 
                            onClick={() => setRightPanelTab('CODE')}
                            className={`flex-1 flex items-center justify-center gap-2 py-1.5 text-xs font-bold rounded-md transition-all ${
                                rightPanelTab === 'CODE' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <Code className="w-3 h-3" /> 策略代码
                        </button>
                    </div>
                </div>

                {/* Tab Content */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                    {rightPanelTab === 'DASHBOARD' ? (
                        <>
                            {/* ASSET CARD */}
                            <div className={`bg-slate-800 rounded-xl p-4 mb-6 shadow-lg border border-slate-700 relative overflow-hidden ${!selectedTrader.isActive ? 'grayscale opacity-75' : ''}`}>
                                {!selectedTrader.isActive && (
                                    <div className="absolute inset-0 z-10 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center">
                                        <div className="bg-red-500/20 text-red-500 border border-red-500/50 px-4 py-2 rounded-lg font-bold uppercase tracking-widest text-sm flex items-center gap-2">
                                            <Pause className="w-4 h-4" /> 暂停交易中
                                        </div>
                                    </div>
                                )}

                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-12 h-12 rounded-full bg-slate-700 flex items-center justify-center text-xl">
                                        {selectedTrader.name.charAt(0)}
                                    </div>
                                    <div>
                                        <div className="font-bold text-white text-lg">{selectedTrader.name}</div>
                                        <div className="text-xs text-slate-400">当前策略: <span className="text-blue-300">{selectedTrader.strategy}</span></div>
                                    </div>
                                </div>

                                {/* PERSONALITY SECTION */}
                                <div className="mb-4 bg-slate-900/50 p-3 rounded-lg border border-slate-700/50">
                                    <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1 mb-2">
                                    <BrainCircuit className="w-3 h-3" /> 性格侧写
                                    </div>
                                    <p className="text-xs text-slate-300 italic leading-relaxed">
                                        "{selectedTrader.personality}"
                                    </p>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-slate-900/50 p-3 rounded-lg">
                                        <div className="text-xs text-slate-500 mb-1 flex items-center gap-1"><DollarSign className="w-3 h-3" /> 现金余额</div>
                                        <div className="font-mono text-sm">${selectedTrader.cash.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                    </div>
                                    <div className="bg-slate-900/50 p-3 rounded-lg">
                                        <div className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Briefcase className="w-3 h-3" /> 持仓数量</div>
                                        <div className="font-mono text-sm">{selectedTrader.shares.toLocaleString()}</div>
                                    </div>
                                    <div className="col-span-2 bg-slate-900/50 p-3 rounded-lg">
                                        <div className="text-xs text-slate-500 mb-1">总权益 (Total Equity)</div>
                                        <div className="font-mono text-lg font-bold text-white">
                                            ${(selectedTrader.cash + (selectedTrader.shares * currentPrice)).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                        </div>
                                        <div className={`text-xs mt-1 ${selectedTrader.pnlPercentage >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
                                            盈亏比 (PnL): {selectedTrader.pnlPercentage > 0 ? '+' : ''}{selectedTrader.pnlPercentage.toFixed(2)}%
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* TRANSACTION LOG */}
                            <h3 className="text-sm font-bold text-slate-400 uppercase mb-3 px-1">实时交易记录</h3>
                            <div className="space-y-2">
                                {selectedTrader.transactions.length === 0 ? (
                                    <div className="text-center py-8 text-slate-600 text-sm">暂无交易活动</div>
                                ) : (
                                    selectedTrader.transactions.map((tx) => (
                                        <div key={tx.id} className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-800/50 hover:border-slate-700 transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${tx.type === 'BUY' ? 'bg-[#0ECB81]/20 text-[#0ECB81]' : 'bg-[#F6465D]/20 text-[#F6465D]'}`}>
                                                    {tx.type === 'BUY' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                                                </div>
                                                <div>
                                                    <div className={`text-xs font-bold ${tx.type === 'BUY' ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
                                                        {tx.type === 'BUY' ? '买入' : '卖出'}
                                                    </div>
                                                    <div className="text-[10px] text-slate-500">
                                                        {new Date(tx.timestamp).toLocaleTimeString()}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-xs font-mono text-white">{tx.amount} 股</div>
                                                <div className="text-[10px] text-slate-500">@ ${tx.price.toFixed(2)}</div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="h-full flex flex-col">
                            <div className="mb-4 text-xs text-slate-400 bg-blue-500/10 border border-blue-500/20 p-3 rounded">
                                <Info className="w-3 h-3 inline mr-1 mb-0.5" />
                                编写 JavaScript 代码来控制该交易员。代码将在每个 Tick 执行。
                            </div>
                            <div className="flex-1 min-h-[400px]">
                                <StrategyEditor 
                                    code={selectedTrader.customStrategyCode || ''} 
                                    onSave={handleSaveStrategy}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>
            ) : (
                <div className="flex-1 border-l border-slate-800 bg-slate-900/50 flex items-center justify-center text-slate-600 text-sm">
                    请选择一名交易员查看详情
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default App;