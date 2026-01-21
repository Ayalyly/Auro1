
import React, { useState } from 'react';
import { Character, Mood, SaveStatus, Branch } from '../types';
import BranchList from './BranchList';

interface CharacterHeaderProps {
  character: Character;
  onBack: () => void;
  onSettings: () => void;
  onHome?: () => void;
  localStatus?: SaveStatus;
  cloudStatus?: SaveStatus;
  serverName?: string | null;
  // NEW PROPS
  currentBranchId?: string;
  onSwitchBranch?: (id: string) => void;
  // NEW PROP FOR CHAR CARD
  onOpenProfile?: () => void;
}

const getLevelConfig = (level: number) => {
  if (level <= 1) return { label: 'Sơ khai', color: 'from-slate-400 to-slate-500' };
  if (level <= 5) return { label: 'Thân thiết', color: 'from-[var(--accent)] to-[var(--secondary)]' };
  if (level <= 10) return { label: 'Tri kỷ', color: 'from-[var(--secondary)] to-[var(--primary-soft)]' };
  if (level <= 20) return { label: 'Ái Tình', color: 'from-[var(--primary-soft)] to-[var(--primary)]' };
  return { label: 'Vĩnh Cửu', color: 'from-[var(--primary)] to-rose-500' }; 
};

const renderStatusIcon = (type: 'local' | 'cloud', status: string | SaveStatus) => {
    const isLocal = type === 'local';
    const label = isLocal ? 'Disk' : 'Cloud';
    const baseIcon = isLocal ? 'fa-floppy-disk' : 'fa-cloud';

    // Placeholder for grid stability if disabled
    if (status === 'disabled') {
        return (
            <div title={`${label}: Disabled`} className="flex items-center justify-center w-7 h-7 rounded-lg bg-slate-50 border border-transparent opacity-30 text-slate-300 text-[10px]">
                <i className={`fa-solid ${baseIcon}`}></i>
            </div>
        );
    }

    let colorClass = '';
    let iconClass = baseIcon;
    let animation = '';

    switch (status) {
        case 'saving':
            colorClass = 'text-amber-500 bg-amber-50 border-amber-100';
            animation = 'animate-spin';
            iconClass = 'fa-circle-notch';
            break;
        case 'saved':
            colorClass = isLocal ? 'text-emerald-500 bg-emerald-50 border-emerald-100' : 'text-blue-500 bg-blue-50 border-blue-100';
            iconClass = isLocal ? 'fa-check' : 'fa-cloud-arrow-up';
            break;
        case 'error':
            colorClass = 'text-rose-500 bg-rose-50 border-rose-100';
            iconClass = 'fa-triangle-exclamation';
            animation = 'animate-pulse';
            break;
        default:
            colorClass = 'text-slate-400 bg-slate-50 border-slate-100';
    }

    return (
        <div title={label} className={`flex items-center justify-center w-7 h-7 rounded-lg border shadow-sm ${colorClass} text-[10px]`}>
            <i className={`fa-solid ${iconClass} ${animation}`}></i>
        </div>
    );
};

const CharacterHeader: React.FC<CharacterHeaderProps> = ({ character, onSettings, onHome, localStatus = 'idle', cloudStatus = 'disabled', serverName, currentBranchId = 'main', onSwitchBranch, onOpenProfile }) => {
  const level = Math.floor(character.relationshipScore / 100) + 1;
  const currentProgress = character.relationshipScore % 100;
  const levelConf = getLevelConfig(level);
  
  const [showBranches, setShowBranches] = useState(false);
  
  const currentBranchName = character.branches?.find(b => b.id === currentBranchId)?.name || (currentBranchId === 'main' ? "Nhánh chính" : "Nhánh ẩn");

  return (
    // GLASS HEADER - Taller for bigger avatar
    <div className="sticky top-0 z-40 bg-gradient-to-b from-white/95 to-blue-50/90 backdrop-blur-xl border-b border-white/50 px-4 py-3 shadow-sm animate-in slide-in-from-top-4 duration-500">
      
      {/* Show BranchList even if branches is undefined (it will fallback to just Main) */}
      {showBranches && onSwitchBranch && (
          <BranchList 
            branches={character.branches || []} 
            currentBranchId={currentBranchId} 
            onSwitchBranch={onSwitchBranch} 
            onClose={() => setShowBranches(false)} 
          />
      )}
      
      <div className="flex items-center gap-4 relative z-10 w-full">
          {/* BIG AVATAR - TRIGGER PROFILE VIEW */}
          <div 
            className="relative shrink-0 group cursor-pointer active:scale-95 transition-transform"
            onClick={onOpenProfile}
            title="Xem hồ sơ nhân vật"
          >
            <div className={`rounded-[1.2rem] p-[3px] bg-gradient-to-tr ${levelConf.color} shadow-lg`}>
                <div className="bg-white/80 backdrop-blur-sm p-0.5 rounded-[1rem]">
                    <img 
                    src={character.avatar} 
                    className="w-16 h-16 rounded-[0.9rem] object-cover bg-slate-50" 
                    alt={character.name} 
                    />
                </div>
            </div>
            {/* Status Dot */}
            <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow-sm border border-slate-100">
                <div className={`w-3 h-3 rounded-full ${cloudStatus !== 'disabled' ? 'bg-emerald-400' : 'bg-slate-300'} animate-pulse border-2 border-white`}></div>
            </div>
          </div>

          {/* INFO AREA - TRIGGER PROFILE VIEW */}
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
            {/* Tên nhân vật - Clickable */}
            <h1 
                className="font-black text-[var(--text-main)] text-xl leading-tight truncate drop-shadow-sm pb-0.5 cursor-pointer hover:text-indigo-600 transition-colors"
                onClick={onOpenProfile}
                title="Xem hồ sơ nhân vật"
            >
                {character.name}
            </h1>
            
            {/* EXP BAR - Đảo ngược vị trí: Thanh Bar lên trên, Text xuống dưới */}
            <div className="flex items-center gap-3">
                <div className="w-full max-w-[140px]">
                    {/* Thanh Bar */}
                    <div className="h-1.5 w-full bg-slate-200/60 rounded-full overflow-hidden border border-slate-100 mb-1">
                        <div 
                            className={`h-full bg-gradient-to-r ${levelConf.color} transition-all duration-1000 ease-out`}
                            style={{ width: `${currentProgress}%` }}
                        ></div>
                    </div>

                    {/* Text Chỉ số (Xuống dưới) */}
                    <div className="flex justify-between items-center px-0.5">
                        <span className={`text-[8px] font-black text-transparent bg-clip-text bg-gradient-to-r ${levelConf.color} uppercase tracking-wider`}>
                            LV.{level}
                        </span>
                        <span className="text-[8px] font-bold text-slate-400">{currentProgress}%</span>
                    </div>
                </div>
                
                {/* Branch Indicator */}
                <button 
                    onClick={() => setShowBranches(!showBranches)}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-[9px] font-bold text-indigo-500 uppercase hover:bg-indigo-100 transition-colors"
                >
                    <i className="fa-solid fa-code-branch"></i>
                    <span className="truncate max-w-[60px]">{currentBranchName}</span>
                </button>
            </div>
          </div>

          {/* 2x2 GRID LAYOUT (Status & Actions) */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/50 p-1.5 rounded-xl border border-white/60 shadow-inner h-fit">
              {/* Row 1: Statuses */}
              {renderStatusIcon('local', localStatus)}
              {renderStatusIcon('cloud', cloudStatus)}

              {/* Row 2: Actions */}
              <button onClick={onHome} className="flex items-center justify-center w-7 h-7 rounded-lg bg-white border border-slate-100 text-[var(--text-soft)] hover:text-indigo-500 hover:border-indigo-100 hover:shadow-md transition-all active:scale-90" title="Trang chủ">
                  <i className="fa-solid fa-house text-[10px]"></i>
              </button>
              
              <button onClick={onSettings} className="flex items-center justify-center w-7 h-7 rounded-lg bg-white border border-slate-100 text-[var(--text-soft)] hover:text-indigo-500 hover:border-indigo-100 hover:shadow-md transition-all active:scale-90" title="Cài đặt">
                  <i className="fa-solid fa-gear text-[10px]"></i>
              </button>
          </div>

      </div>
    </div>
  );
};

export default CharacterHeader;
