export enum TraderType {
  WHALE = '巨鲸', // > $10M
  INSTITUTION = '机构', // $1M - $10M
  RETAIL = '散户' // < $100k
}

export enum StrategyType {
  MOMENTUM = '趋势追踪', // Buys when green
  MEAN_REVERSION = '均值回归', // Sells when high, buys when low
  PUMP_AND_DUMP = '拉高出货', // Whale specific: Buy huge, wait, sell huge
  DCA = '定投策略', // Dollar Cost Average
  PANIC_SELLER = '恐慌抛售', // Sells on small drops
  HODL = '钻石手', // Rarely sells
  CUSTOM = '量化策略' // User defined code
}

export interface Transaction {
  id: string;
  type: 'BUY' | 'SELL';
  amount: number; // Share count
  price: number;
  timestamp: number;
}

export interface Trader {
  id: string;
  name: string;
  type: TraderType;
  cash: number;
  shares: number;
  strategy: StrategyType;
  transactions: Transaction[];
  initialCapital: number;
  personality: string; // New field for personality description
  isActive: boolean; // New field: Controls if the trader is currently trading
  customStrategyCode?: string; // JavaScript code string for CUSTOM strategy
  // Visual tracking
  lastAction?: 'BUY' | 'SELL' | 'HOLD';
  pnlPercentage: number;
}

export interface Candle {
  time: string; // Human readable string (HH:MM:SS)
  timestamp: number; // Unix timestamp in seconds (Required for lightweight-charts)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface NewsItem {
  id: string;
  headline: string;
  sentiment: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  timestamp: string;
  source: 'MarketSim AI' | 'System';
}