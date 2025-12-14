import React from 'react';
import { Trader, TraderType } from '../types';
import { Users, Briefcase, TrendingUp, Skull, Power, Trash2, PlusCircle } from 'lucide-react';

interface TraderListProps {
  traders: Trader[];
  onSelectTrader: (trader: Trader) => void;
  selectedTraderId?: string;
  onToggleTrader: (id: string) => void;
  onRemoveTrader: (id: string) => void;
  onAddTrader: () => void;
}

const TraderIcon = ({ type }: { type: TraderType }) => {
  switch (type) {
    case TraderType.WHALE: return <Skull className="w-5 h-5 text-purple-400" />;
    case TraderType.INSTITUTION: return <Briefcase className="w-5 h-5 text-blue-400" />;
    case TraderType.RETAIL: return <Users className="w-5 h-5 text-green-400" />;
    default: return <TrendingUp className="w-5 h-5" />;
  }
};

const TraderGroup = ({ title, groupTraders, onSelect, selectedId, onToggle, onRemove }: any) => {
    if (groupTraders.length === 0) return null;
    return (
        <div className="mb-6">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 px-2 flex justify-between items-center">
                {title} <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded-full">{groupTraders.length}</span>
            </h3>
            <div className="space-y-1">
                {groupTraders.map((t: Trader) => (
                    <div 
                        key={t.id}
                        className={`group relative flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all border border-transparent
                            ${selectedId === t.id 
                                ? 'bg-slate-700 text-white shadow-lg border-l-4 border-l-blue-500' 
                                : 'text-slate-300 hover:bg-slate-800 hover:text-white border-slate-800/50'
                            }
                            ${!t.isActive ? 'opacity-50 grayscale' : ''}
                        `}
                    >
                        {/* Main Clickable Area */}
                        <button 
                            onClick={() => onSelect(t)}
                            className="flex-1 flex items-center gap-3 text-left overflow-hidden"
                        >
                            <TraderIcon type={t.type} />
                            <div className="min-w-0">
                                <div className="font-medium truncate">{t.name}</div>
                                <div className="text-[10px] text-slate-500 truncate">{t.strategy}</div>
                            </div>
                        </button>

                        {/* Controls (Right Side) */}
                        <div className="flex items-center gap-1 ml-2">
                             {/* PnL Display (Hidden on hover on small screens, or always visible if space permits) */}
                            <div className={`text-xs font-mono mr-2 ${t.pnlPercentage >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                {t.pnlPercentage > 0 ? '+' : ''}{t.pnlPercentage.toFixed(1)}%
                            </div>

                            {/* Power Toggle */}
                            <button 
                                onClick={(e) => { e.stopPropagation(); onToggle(t.id); }}
                                className={`p-1.5 rounded-md transition-colors ${t.isActive ? 'text-green-500 hover:bg-green-500/20' : 'text-slate-600 hover:bg-slate-700'}`}
                                title={t.isActive ? "暂停交易" : "恢复交易"}
                            >
                                <Power className="w-3.5 h-3.5" />
                            </button>
                            
                            {/* Remove Button (Only visible on group hover) */}
                            <button 
                                onClick={(e) => { e.stopPropagation(); onRemove(t.id); }}
                                className="p-1.5 rounded-md text-slate-600 hover:text-red-500 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity"
                                title="移除交易员"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export const TraderList: React.FC<TraderListProps> = ({ traders, onSelectTrader, selectedTraderId, onToggleTrader, onRemoveTrader, onAddTrader }) => {
  const whales = traders.filter(t => t.type === TraderType.WHALE);
  const institutions = traders.filter(t => t.type === TraderType.INSTITUTION);
  const retail = traders.filter(t => t.type === TraderType.RETAIL);

  return (
    <div className="h-full bg-slate-900 border-r border-slate-800 w-80 flex-shrink-0 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-2 text-xl font-bold text-white tracking-tight">
            <TrendingUp className="w-6 h-6 text-blue-500" />
            <span>AI 股市模拟<span className="text-blue-500">系统</span></span>
          </div>
          <div className="mt-2 text-xs text-slate-500 flex justify-between items-center">
             <span>在线人数: {traders.length}</span>
             <span className="text-green-500/80">● 市场运行中</span>
          </div>
      </div>
      
      {/* Scrollable List */}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          <TraderGroup title="巨鲸 (> $10M)" groupTraders={whales} onSelect={onSelectTrader} selectedId={selectedTraderId} onToggle={onToggleTrader} onRemove={onRemoveTrader} />
          <TraderGroup title="机构" groupTraders={institutions} onSelect={onSelectTrader} selectedId={selectedTraderId} onToggle={onToggleTrader} onRemove={onRemoveTrader} />
          <TraderGroup title="散户" groupTraders={retail} onSelect={onSelectTrader} selectedId={selectedTraderId} onToggle={onToggleTrader} onRemove={onRemoveTrader} />
      </div>

      {/* Footer Actions */}
      <div className="p-4 border-t border-slate-800 bg-slate-900 z-10">
        <button 
            onClick={onAddTrader}
            className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-white hover:border-blue-500 hover:bg-slate-800 transition-all text-sm font-bold group"
        >
            <PlusCircle className="w-4 h-4 group-hover:text-blue-500 transition-colors" />
            随机入场新用户
        </button>
      </div>
    </div>
  );
};