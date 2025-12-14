import React, { useState, useEffect } from 'react';
import { Save, RotateCcw, Code, Play } from 'lucide-react';

interface StrategyEditorProps {
  code: string;
  onSave: (newCode: string) => void;
}

const DEFAULT_TEMPLATE = `// --- 动态量化策略 ---
// 可用变量:
// price: number (当前价格)
// cash: number (可用现金)
// shares: number (当前持仓)
// candles: Candle[] (K线历史, candles[candles.length-1]是最近一根)
//
// 返回对象: { action: 'BUY' | 'SELL' | 'HOLD', amount: number }

// 计算简单的移动平均线
function calculateSMA(period) {
    if (candles.length < period) return 0;
    let sum = 0;
    for(let i = 1; i <= period; i++) {
        sum += candles[candles.length - i].close;
    }
    return sum / period;
}

const currentPrice = price;
const sma7 = calculateSMA(7);

// 简单的均线策略
if (sma7 > 0 && currentPrice < sma7 * 0.98) {
    // 价格低于 MA7 2% 时买入
    return { action: 'BUY', amount: 10 };
} 

if (shares > 0 && currentPrice > sma7 * 1.02) {
    // 价格高于 MA7 2% 时止盈
    return { action: 'SELL', amount: shares };
}

return { action: 'HOLD', amount: 0 };
`;

export const StrategyEditor: React.FC<StrategyEditorProps> = ({ code, onSave }) => {
  const [localCode, setLocalCode] = useState(code || DEFAULT_TEMPLATE);
  const [isDirty, setIsDirty] = useState(false);

  // Sync if prop changes externally
  useEffect(() => {
    setLocalCode(code || DEFAULT_TEMPLATE);
    setIsDirty(false);
  }, [code]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setLocalCode(e.target.value);
    setIsDirty(true);
  };

  const handleSave = () => {
    onSave(localCode);
    setIsDirty(false);
  };

  const handleReset = () => {
    if (confirm("确定重置为默认模板吗？当前代码将丢失。")) {
        setLocalCode(DEFAULT_TEMPLATE);
        setIsDirty(true);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e] rounded-lg border border-slate-700 overflow-hidden shadow-inner">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-2 bg-[#252526] border-b border-black/50">
        <div className="flex items-center gap-2 text-xs text-slate-400">
           <Code className="w-4 h-4 text-blue-400" />
           <span>JavaScript 策略编辑器</span>
        </div>
        <div className="flex gap-2">
            <button 
                onClick={handleReset}
                className="p-1.5 rounded hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                title="重置模板"
            >
                <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button 
                onClick={handleSave}
                disabled={!isDirty}
                className={`flex items-center gap-1 px-3 py-1 rounded text-xs font-bold transition-all ${
                    isDirty 
                    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/50' 
                    : 'bg-slate-700 text-slate-500 cursor-not-allowed'
                }`}
            >
                <Save className="w-3.5 h-3.5" />
                {isDirty ? '保存策略' : '已保存'}
            </button>
        </div>
      </div>

      {/* Editor Area */}
      <div className="flex-1 relative">
        <textarea
            value={localCode}
            onChange={handleChange}
            spellCheck={false}
            className="w-full h-full bg-[#1e1e1e] text-[#d4d4d4] font-mono text-xs p-4 resize-none focus:outline-none leading-relaxed custom-scrollbar selection:bg-blue-500/30"
            style={{ tabSize: 2 }}
        />
      </div>
      
      {/* Footer Info */}
      <div className="p-2 bg-[#007acc] text-white text-[10px] flex items-center gap-2">
          <Play className="w-3 h-3" />
          <span>保存后策略将在下一个 Tick 自动生效</span>
      </div>
    </div>
  );
};